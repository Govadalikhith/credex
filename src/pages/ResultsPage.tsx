import { useState, useEffect, useRef } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  TrendingDown,
  Share2,
  Download,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Info,
  Sparkles,
  ExternalLink,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import type { AuditResult, Recommendation } from '@/types'
import { TOOL_MAP } from '@/data/tools'
import { loadResults } from '@/utils/storage'
import { getAudit } from '@/services/database'
import { createSharedReport, updateAuditSummary } from '@/services/database'
import { generateAiSummary } from '@/services/aiSummary'
import { consume, SHARE_LIMITER } from '@/lib/rateLimiter'
import { validateAuditId } from '@/lib/sanitize'
import { logSecurityEvent } from '@/lib/securityLogger'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { LoadingSpinner, Skeleton } from '@/components/ui/LoadingSpinner'
import { Modal } from '@/components/ui/Modal'
import LeadCaptureForm from '@/components/LeadCaptureForm'
import { formatCurrency, scoreLabel, priorityColor } from '@/utils/helpers'
import { cn } from '@/utils/helpers'

// ─── animated counter ─────────────────────────────────────────────────────────

function AnimatedCounter({ target, prefix = '', suffix = '', duration = 1200 }: {
  target: number
  prefix?: string
  suffix?: string
  duration?: number
}) {
  const [display, setDisplay] = useState(0)
  const startRef = useRef<number | null>(null)
  const rafRef = useRef<number>(0)

  useEffect(() => {
    startRef.current = null
    const animate = (ts: number) => {
      if (!startRef.current) startRef.current = ts
      const elapsed = ts - startRef.current
      const progress = Math.min(elapsed / duration, 1)
      // ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(eased * target))
      if (progress < 1) rafRef.current = requestAnimationFrame(animate)
    }
    rafRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafRef.current)
  }, [target, duration])

  return (
    <span>
      {prefix}{display.toLocaleString()}{suffix}
    </span>
  )
}

// ─── score ring ───────────────────────────────────────────────────────────────

function ScoreRing({ score }: { score: number }) {
  const { label } = scoreLabel(score)
  const r = 40
  const circ = 2 * Math.PI * r
  const offset = circ - (score / 100) * circ

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-28 w-28">
        <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" strokeWidth="8" stroke="#27272a" />
          <motion.circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            strokeWidth="8"
            stroke="url(#scoreGrad)"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
          <defs>
            <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-white">{score}</span>
          <span className="text-xs text-surface-400">/100</span>
        </div>
      </div>
      <Badge
        variant={
          score >= 85 ? 'success' : score >= 70 ? 'info' : score >= 50 ? 'warning' : 'danger'
        }
      >
        {label}
      </Badge>
    </div>
  )
}

// ─── recommendation card ──────────────────────────────────────────────────────

function RecommendationCard({ rec }: { rec: Recommendation }) {
  const tool = TOOL_MAP.get(rec.toolId)
  const typeIcon =
    rec.type === 'consolidate' ? '🔗' :
    rec.type === 'downgrade-plan' ? '⬇️' :
    rec.type === 'right-size-seats' ? '👥' :
    rec.type === 'switch-to-api' ? '⚡' :
    rec.type === 'optimize' ? '🔍' : '💡'

  return (
    <Card hover className="relative overflow-hidden">
      {/* Priority accent */}
      <div
        className={cn(
          'absolute top-0 left-0 w-1 h-full rounded-l-xl',
          rec.priority === 'high' ? 'bg-red-500' :
          rec.priority === 'medium' ? 'bg-yellow-500' : 'bg-blue-500',
        )}
        aria-hidden="true"
      />
      <div className="pl-3">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">{tool?.logo ?? '🔧'}</span>
            <div>
              <div className="font-semibold text-white text-sm">{rec.toolName}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge className={cn('text-xs border', priorityColor(rec.priority))}>
                  {rec.priority} priority
                </Badge>
                <span className="text-xs text-surface-500">{typeIcon}</span>
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-green-400 font-bold text-lg">
              +{formatCurrency(rec.estimatedSavings)}/mo
            </div>
            <div className="text-xs text-surface-500">
              {formatCurrency(rec.estimatedSavings * 12)}/yr
            </div>
          </div>
        </div>

        <div className="bg-surface-800/50 rounded-lg p-3 mb-3">
          <div className="text-sm font-medium text-white mb-1">{rec.suggestedAction}</div>
          <div className="text-xs text-surface-400 leading-relaxed">{rec.explanation}</div>
        </div>

        <div className="flex items-center justify-between text-xs text-surface-500">
          <span>Current spend: {formatCurrency(rec.currentSpend)}/mo</span>
          <span>Save {formatCurrency(rec.estimatedSavings)}/mo</span>
        </div>
      </div>
    </Card>
  )
}

// ─── AI summary block ─────────────────────────────────────────────────────────

function AiSummaryBlock({ result }: { result: AuditResult }) {
  const [summary, setSummary] = useState(result.aiSummary ?? '')
  const [loading, setLoading] = useState(!result.aiSummary)
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    if (result.aiSummary || summary) return

    const fetch = async () => {
      setLoading(true)
      const text = await generateAiSummary({ result })
      setSummary(text)
      // Persist to db
      await updateAuditSummary(result.id, text)
      setLoading(false)
    }
    fetch()
  }, [result])

  const retry = async () => {
    setRetrying(true)
    const text = await generateAiSummary({ result, retries: 1 })
    setSummary(text)
    setRetrying(false)
  }

  return (
    <Card glass className="relative">
      <div className="flex items-center gap-2 mb-4">
        <div className="h-8 w-8 rounded-full bg-brand-600/20 border border-brand-500/30 flex items-center justify-center">
          <Sparkles className="h-4 w-4 text-brand-400" />
        </div>
        <div>
          <div className="text-sm font-semibold text-white">AI Audit Summary</div>
          <div className="text-xs text-surface-500">Generated by GPT-4o</div>
        </div>
      </div>

      {loading || retrying ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
          <div className="flex items-center gap-2 mt-3">
            <LoadingSpinner size="sm" />
            <span className="text-xs text-surface-500">Generating personalized summary...</span>
          </div>
        </div>
      ) : summary ? (
        <p className="text-surface-300 text-sm leading-relaxed">{summary}</p>
      ) : (
        <div className="flex items-center gap-3">
          <Info className="h-4 w-4 text-surface-500 shrink-0" />
          <p className="text-surface-400 text-sm">Summary unavailable.</p>
          <Button variant="ghost" size="sm" onClick={retry}>Retry</Button>
        </div>
      )}
    </Card>
  )
}

// ─── savings chart ────────────────────────────────────────────────────────────

function SavingsChart({ recommendations }: { recommendations: Recommendation[] }) {
  const data = recommendations
    .filter((r) => r.estimatedSavings > 0)
    .slice(0, 8)
    .map((r) => ({
      name: r.toolName,
      savings: r.estimatedSavings,
      priority: r.priority,
    }))

  if (data.length === 0) return null

  const barColor = (priority: string) =>
    priority === 'high' ? '#f87171' : priority === 'medium' ? '#fbbf24' : '#60a5fa'

  return (
    <Card>
      <CardHeader>
        <CardTitle>Savings by Tool</CardTitle>
        <CardDescription>Monthly savings potential per recommendation</CardDescription>
      </CardHeader>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis
              dataKey="name"
              tick={{ fill: '#71717a', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#71717a', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `$${v}`}
            />
            <RechartsTooltip
              contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: '8px', color: '#fafafa' }}
              formatter={(value: any) => [`$${Number(value).toLocaleString()}/mo`, 'Savings']}
            />
            <Bar dataKey="savings" radius={[4, 4, 0, 0]}>
              {data.map((entry, i) => (
                <Cell key={i} fill={barColor(entry.priority)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ─── lead capture modal ───────────────────────────────────────────────────────

function LeadCaptureSection({ result, shareSlug }: { result: AuditResult; shareSlug?: string }) {
  const [open, setOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  return (
    <>
      <Card glass className="text-center py-8">
        <div className="h-12 w-12 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center text-green-400 mx-auto mb-4">
          <TrendingDown className="h-6 w-6" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">
          {submitted ? '🎉 Report sent to your inbox!' : 'Get your full report by email'}
        </h3>
        <p className="text-surface-400 text-sm mb-6 max-w-sm mx-auto">
          {submitted
            ? 'Check your inbox for the detailed audit report with next steps.'
            : 'Receive a formatted PDF of this audit with implementation guidance.'}
        </p>
        {!submitted && (
          <Button
            variant="primary"
            size="lg"
            onClick={() => setOpen(true)}
          >
            Send me the report
          </Button>
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Get your audit report"
        description="We'll email you the full savings breakdown."
      >
        <LeadCaptureForm
          result={result}
          shareSlug={shareSlug}
          onSuccess={() => {
            setOpen(false)
            setSubmitted(true)
          }}
        />
      </Modal>
    </>
  )
}

// ─── credex CTA ───────────────────────────────────────────────────────────────

function CredexCta({ savings }: { savings: number }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-brand-500/30 bg-gradient-to-br from-brand-950/60 to-surface-900 p-6 glow-brand">
      <div
        className="absolute top-0 right-0 h-32 w-32 rounded-full bg-brand-500/10 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <Badge variant="brand" dot className="mb-2">Save {formatCurrency(savings)}/month</Badge>
          <h3 className="text-lg font-bold text-white mb-1">
            Ready to implement these changes?
          </h3>
          <p className="text-sm text-surface-400">
            Credex helps startups consolidate, renegotiate, and manage their AI spend — automatically.
          </p>
        </div>
        <Button
          variant="primary"
          size="lg"
          icon={<ExternalLink className="h-4 w-4" />}
          iconPosition="right"
          className="shrink-0"
          onClick={() => window.open('https://credex.ai', '_blank', 'noopener,noreferrer')}
        >
          Try Credex
        </Button>
      </div>
    </div>
  )
}

// ─── main page ────────────────────────────────────────────────────────────────

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const [result, setResult] = useState<AuditResult | null>(
    (location.state as { result?: AuditResult })?.result ?? null,
  )
  const [loading, setLoading] = useState(!result)
  const [shareSlug, setShareSlug] = useState<string | undefined>()
  const [sharing, setSharing] = useState(false)
  const [copied, setCopied] = useState(false)

  // Load from DB if navigated directly
  useEffect(() => {
    if (result || !id) return

    // Validate the ID param before using it in a DB query
    const safeId = validateAuditId(id)
    if (!safeId) {
      logSecurityEvent('invalid_id_param', `ResultsPage id="${id}"`)
      setLoading(false)
      return
    }

    const stored = loadResults<AuditResult>()
    if (stored && stored.id === safeId) {
      setResult(stored)
      setLoading(false)
      return
    }
    getAudit(safeId).then((db) => {
      if (db) {
        setResult({
          id: db.id,
          formData: db.form_data,
          recommendations: db.recommendations,
          totalMonthlySavings: db.total_monthly_savings,
          totalAnnualSavings: db.total_annual_savings,
          optimizationScore: db.optimization_score,
          aiSummary: db.ai_summary ?? undefined,
          createdAt: db.created_at,
        })
      }
      setLoading(false)
    })
  }, [id, result])

  const handleShare = async () => {
    if (!result) return

    // Rate-limit share creation
    const rl = consume(SHARE_LIMITER)
    if (!rl.allowed) {
      logSecurityEvent('share_creation_blocked', `resetAt=${rl.resetAt ?? 'unknown'}`)
      // Show rate limit message in the copied state temporarily
      setCopied(false)
      return
    }

    setSharing(true)
    try {
      const slug = await createSharedReport(result.id)
      if (slug) {
        setShareSlug(slug)
        const url = `${window.location.origin}/audit/${slug}`
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 3000)
      }
    } finally {
      setSharing(false)
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-surface-950 flex items-center justify-center">
        <LoadingSpinner size="lg" label="Loading your audit results..." />
      </main>
    )
  }

  if (!result) {
    return (
      <main className="min-h-screen bg-surface-950 flex items-center justify-center px-4">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-yellow-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Audit not found</h1>
          <p className="text-surface-400 mb-6">This audit report may have expired or doesn't exist.</p>
          <Link to="/audit"><Button variant="primary">Run a new audit</Button></Link>
        </div>
      </main>
    )
  }

  const { totalMonthlySavings, totalAnnualSavings, optimizationScore, recommendations } = result
  const showCredexCta = totalMonthlySavings > 500
  const showScoreOnly = totalMonthlySavings < 100
  const totalSpend = result.formData.tools
    .filter((t) => t.enabled)
    .reduce((acc, t) => acc + t.monthlySpend, 0)

  return (
    <main className="min-h-screen bg-surface-950 pt-24 pb-16 px-4">
      {/* Glow bg */}
      <div
        className="fixed inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background: 'radial-gradient(ellipse 70% 40% at 50% 0%, rgba(99,102,241,0.07) 0%, transparent 70%)',
        }}
      />

      <div className="relative max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-5 w-5 text-green-400" />
              <span className="text-sm font-medium text-green-400">Audit Complete</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">Your Savings Report</h1>
            <p className="text-surface-400 text-sm mt-1">
              Based on {result.formData.tools.filter((t) => t.enabled).length} AI tools · {result.formData.teamSize} person team
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Share2 className="h-4 w-4" />}
              loading={sharing}
              onClick={handleShare}
            >
              {copied ? 'Link copied!' : 'Share report'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<Download className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Export
            </Button>
          </div>
        </motion.div>

        {/* Stats row */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6"
        >
          <Card glass className="text-center py-6">
            <div className="text-xs font-medium text-surface-500 uppercase tracking-wider mb-2">
              Monthly Savings
            </div>
            <div className="text-4xl font-black text-green-400">
              <AnimatedCounter target={totalMonthlySavings} prefix="$" />
            </div>
          </Card>
          <Card glass className="text-center py-6">
            <div className="text-xs font-medium text-surface-500 uppercase tracking-wider mb-2">
              Annual Savings
            </div>
            <div className="text-4xl font-black text-white">
              <AnimatedCounter target={totalAnnualSavings} prefix="$" />
            </div>
          </Card>
          <Card glass className="text-center py-6">
            <div className="text-xs font-medium text-surface-500 uppercase tracking-wider mb-2">
              Optimization Score
            </div>
            <ScoreRing score={optimizationScore} />
          </Card>
        </motion.div>

        {/* Credex CTA (if savings > $500) */}
        {showCredexCta && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-6"
          >
            <CredexCta savings={totalMonthlySavings} />
          </motion.div>
        )}

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: recommendations */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Recommendations ({recommendations.length})
              </h2>
              <div className="flex items-center gap-2 text-xs text-surface-500">
                <span className="h-2 w-2 rounded-full bg-red-400" />High
                <span className="h-2 w-2 rounded-full bg-yellow-400" />Med
                <span className="h-2 w-2 rounded-full bg-blue-400" />Low
              </div>
            </div>

            {recommendations.length === 0 ? (
              <Card className="text-center py-12">
                <CheckCircle2 className="h-10 w-10 text-green-400 mx-auto mb-3" />
                <h3 className="font-semibold text-white mb-1">Stack looks well-optimized!</h3>
                <p className="text-surface-400 text-sm">
                  No major inefficiencies detected. Keep monitoring as your team grows.
                </p>
              </Card>
            ) : (
              recommendations.map((rec) => (
                <motion.div
                  key={`${rec.toolId}-${rec.type}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 }}
                >
                  <RecommendationCard rec={rec} />
                </motion.div>
              ))
            )}

            {/* Chart */}
            {recommendations.length > 0 && (
              <SavingsChart recommendations={recommendations} />
            )}

            {/* Lead capture */}
            <LeadCaptureSection result={result} shareSlug={shareSlug} />
          </div>

          {/* Right sidebar */}
          <div className="space-y-4">
            {/* AI summary */}
            <AiSummaryBlock result={result} />

            {/* Spend overview */}
            <Card>
              <CardHeader>
                <CardTitle>Current Spend</CardTitle>
              </CardHeader>
              <div className="space-y-2">
                {result.formData.tools
                  .filter((t) => t.enabled && t.monthlySpend > 0)
                  .sort((a, b) => b.monthlySpend - a.monthlySpend)
                  .map((t) => {
                    const tool = TOOL_MAP.get(t.toolId)
                    const pct = totalSpend > 0 ? (t.monthlySpend / totalSpend) * 100 : 0
                    return (
                      <div key={t.toolId}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <div className="flex items-center gap-1.5">
                            <span aria-hidden="true">{tool?.logo}</span>
                            <span className="text-surface-300">{tool?.name}</span>
                          </div>
                          <span className="text-white font-medium">
                            {formatCurrency(t.monthlySpend)}
                          </span>
                        </div>
                        <div className="h-1.5 bg-surface-800 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-brand-500 rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut' }}
                          />
                        </div>
                      </div>
                    )
                  })}
                <div className="border-t border-surface-800 pt-2 mt-2 flex items-center justify-between text-sm font-medium">
                  <span className="text-surface-400">Total</span>
                  <span className="text-white">{formatCurrency(totalSpend)}/mo</span>
                </div>
              </div>
            </Card>

            {/* Honest score section for low-savings */}
            {showScoreOnly && (
              <Card glass>
                <div className="text-center">
                  <Info className="h-6 w-6 text-blue-400 mx-auto mb-2" />
                  <h3 className="font-semibold text-white text-sm mb-1">
                    Your stack is fairly optimized
                  </h3>
                  <p className="text-xs text-surface-400">
                    Savings potential is under $100/month. Focus on team adoption and ROI tracking rather than plan changes.
                  </p>
                </div>
              </Card>
            )}

            {/* Run new audit */}
            <Link to="/audit">
              <Button variant="outline" fullWidth icon={<ArrowRight className="h-4 w-4" />} iconPosition="right">
                Run another audit
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
