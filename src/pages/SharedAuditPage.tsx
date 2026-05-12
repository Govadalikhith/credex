import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Share2, AlertTriangle, TrendingDown } from 'lucide-react'
import type { DbAudit, AuditResult, Recommendation } from '@/types'
import { getSharedReport } from '@/services/database'
import { validateSlug } from '@/lib/sanitize'
import { logSecurityEvent } from '@/lib/securityLogger'
import { TOOL_MAP } from '@/data/tools'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatCurrency, priorityColor } from '@/utils/helpers'
import { cn } from '@/utils/helpers'

function dbToResult(db: DbAudit): AuditResult {
  return {
    id: db.id,
    formData: db.form_data,
    recommendations: db.recommendations,
    totalMonthlySavings: db.total_monthly_savings,
    totalAnnualSavings: db.total_annual_savings,
    optimizationScore: db.optimization_score,
    aiSummary: db.ai_summary ?? undefined,
    createdAt: db.created_at,
  }
}

export default function SharedAuditPage() {
  const { slug } = useParams<{ slug: string }>()
  const [result, setResult] = useState<AuditResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!slug) return

    // Validate slug to prevent IDOR probing via crafted URLs
    const safeSlug = validateSlug(slug)
    if (!safeSlug) {
      logSecurityEvent('invalid_id_param', `SharedAuditPage slug="${slug}"`)
      setLoading(false)
      return
    }

    getSharedReport(safeSlug).then((db) => {
      if (db) setResult(dbToResult(db))
      setLoading(false)
    })
  }, [slug])

  const handleCopy = async () => {
    await navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 3000)
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-surface-950 flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </main>
    )
  }

  if (!result) {
    return (
      <main className="min-h-screen bg-surface-950 flex flex-col items-center justify-center px-4">
        <AlertTriangle className="h-12 w-12 text-yellow-400 mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">Report not found</h1>
        <p className="text-surface-400 mb-6">This shared report may have expired.</p>
        <Link to="/audit"><Button variant="primary">Create your own audit</Button></Link>
      </main>
    )
  }

  return (
    <>
      {/* Open Graph meta — injected by the head via react-helmet-async in production */}
      <main className="min-h-screen bg-surface-950 pt-20 pb-16 px-4">
        <div
          className="fixed inset-0 pointer-events-none"
          aria-hidden="true"
          style={{ background: 'radial-gradient(ellipse 60% 40% at 50% 0%, rgba(99,102,241,0.06) 0%, transparent 70%)' }}
        />

        <div className="relative max-w-3xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-10"
          >
            <Badge variant="brand" dot className="mb-4">Shared Audit Report</Badge>
            <h1 className="text-3xl sm:text-4xl font-black text-white mb-3">
              AI Spend Audit Results
            </h1>
            <p className="text-surface-400 text-sm">
              {result.formData.tools.filter((t) => t.enabled).length} tools audited ·{' '}
              {result.formData.teamSize} person team ·{' '}
              {new Date(result.createdAt).toLocaleDateString()}
            </p>
          </motion.div>

          {/* Savings headline */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 gap-4 mb-8"
          >
            <Card glass className="text-center py-6">
              <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Monthly Savings</div>
              <div className="text-3xl font-black text-green-400">
                {formatCurrency(result.totalMonthlySavings)}
              </div>
            </Card>
            <Card glass className="text-center py-6">
              <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Annual Savings</div>
              <div className="text-3xl font-black text-white">
                {formatCurrency(result.totalAnnualSavings)}
              </div>
            </Card>
          </motion.div>

          {/* AI summary */}
          {result.aiSummary && (
            <Card glass className="mb-6">
              <p className="text-surface-300 text-sm leading-relaxed">{result.aiSummary}</p>
            </Card>
          )}

          {/* Recommendations (tools only — no personal info) */}
          <div className="space-y-3 mb-8">
            <h2 className="text-lg font-semibold text-white">
              Recommendations
            </h2>
            {result.recommendations.map((rec: Recommendation) => {
              const tool = TOOL_MAP.get(rec.toolId)
              return (
                <Card key={`${rec.toolId}-${rec.type}`} hover>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="text-xl mt-0.5" aria-hidden="true">{tool?.logo}</span>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-white">{rec.toolName}</span>
                          <Badge className={cn('text-xs border', priorityColor(rec.priority))}>
                            {rec.priority}
                          </Badge>
                        </div>
                        <p className="text-xs text-surface-400">{rec.suggestedAction}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-green-400 font-bold">
                        +{formatCurrency(rec.estimatedSavings)}/mo
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>

          {/* CTA */}
          <div className="text-center space-y-4">
            <p className="text-surface-400 text-sm">Want to audit your own AI stack?</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/audit">
                <Button variant="primary" size="lg" icon={<TrendingDown className="h-4 w-4" />}>
                  Audit My Stack — Free
                </Button>
              </Link>
              <Button variant="secondary" size="lg" icon={<Share2 className="h-4 w-4" />} onClick={handleCopy}>
                {copied ? 'Copied!' : 'Copy link'}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
