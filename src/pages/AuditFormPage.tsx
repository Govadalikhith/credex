import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, Plus, Minus, ToggleLeft, ToggleRight, ShieldAlert } from 'lucide-react'
import { TOOLS, USE_CASES } from '@/data/tools'
import type { AuditFormData, ToolEntry, UseCase } from '@/types'
import { runAuditEngine } from '@/utils/auditEngine'
import { saveDraft, loadDraft, clearDraft, saveResults } from '@/utils/storage'
import { saveAudit } from '@/services/database'
import { consume, AUDIT_LIMITER } from '@/lib/rateLimiter'
import { sanitizeAuditForm } from '@/lib/sanitize'
import { logSecurityEvent } from '@/lib/securityLogger'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Stepper } from '@/components/ui/Stepper'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/utils/helpers'

// ─── constants ────────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: 'Select Tools' },
  { id: 2, label: 'Tool Details' },
  { id: 3, label: 'Team Info' },
]

function defaultToolEntries(): ToolEntry[] {
  return TOOLS.map((tool) => ({
    toolId: tool.id,
    planId: tool.plans[1]?.id ?? tool.plans[0].id,
    monthlySpend: 0,
    seats: 1,
    enabled: false,
  }))
}

function buildInitialForm(draft: Partial<AuditFormData> | null): AuditFormData {
  return {
    tools: draft?.tools ?? defaultToolEntries(),
    teamSize: draft?.teamSize ?? 1,
    useCase: draft?.useCase ?? 'mixed',
  }
}

// ─── slide animation ──────────────────────────────────────────────────────────

const slideVariants = {
  enter: (dir: 1 | -1) => ({
    x: dir > 0 ? 48 : -48,
    opacity: 0,
  }),
  center: { x: 0, opacity: 1 },
  exit: (dir: 1 | -1) => ({
    x: dir > 0 ? -48 : 48,
    opacity: 0,
  }),
}

// ─── Step 1: Select Tools ─────────────────────────────────────────────────────

function StepSelectTools({
  form,
  onChange,
}: {
  form: AuditFormData
  onChange: (f: AuditFormData) => void
}) {
  const toggle = (toolId: string) => {
    onChange({
      ...form,
      tools: form.tools.map((t) =>
        t.toolId === toolId ? { ...t, enabled: !t.enabled } : t,
      ),
    })
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-white mb-1">Which AI tools does your team use?</h2>
      <p className="text-surface-400 text-sm mb-6">Select all that apply. You can add spend details in the next step.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {TOOLS.map((tool) => {
          const entry = form.tools.find((t) => t.toolId === tool.id)!
          const isEnabled = entry.enabled

          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => toggle(tool.id)}
              className={cn(
                'flex items-center gap-3 p-4 rounded-xl border text-left transition-all duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                isEnabled
                  ? 'bg-brand-600/10 border-brand-500/50 shadow-sm shadow-brand-500/10'
                  : 'bg-surface-900 border-surface-800 hover:border-surface-700 hover:bg-surface-800/60',
              )}
              aria-pressed={isEnabled}
            >
              <span className="text-2xl" aria-hidden="true">{tool.logo}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-white text-sm">{tool.name}</div>
                <div className="text-xs text-surface-500 capitalize">{tool.category}</div>
              </div>
              <div className={cn('shrink-0 transition-colors', isEnabled ? 'text-brand-400' : 'text-surface-700')}>
                {isEnabled ? (
                  <ToggleRight className="h-6 w-6" />
                ) : (
                  <ToggleLeft className="h-6 w-6" />
                )}
              </div>
            </button>
          )
        })}
      </div>

      {form.tools.filter((t) => t.enabled).length === 0 && (
        <p className="text-sm text-yellow-400/80 mt-4 text-center">
          Select at least one tool to continue
        </p>
      )}
    </div>
  )
}

// ─── Step 2: Tool Details ─────────────────────────────────────────────────────

function StepToolDetails({
  form,
  onChange,
}: {
  form: AuditFormData
  onChange: (f: AuditFormData) => void
}) {
  const enabledTools = TOOLS.filter((t) =>
    form.tools.find((e) => e.toolId === t.id)?.enabled,
  )

  const updateEntry = (toolId: string, patch: Partial<ToolEntry>) => {
    onChange({
      ...form,
      tools: form.tools.map((t) => (t.toolId === toolId ? { ...t, ...patch } : t)),
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white mb-1">Tell us about each tool</h2>
        <p className="text-surface-400 text-sm mb-6">Enter your plan, monthly spend, and seat count.</p>
      </div>

      {enabledTools.map((tool) => {
        const entry = form.tools.find((e) => e.toolId === tool.id)!
        const planOptions = tool.plans.map((p) => ({
          value: p.id,
          label: `${p.name} — ${p.monthlyPrice === 0 ? 'Free / Usage-based' : `$${p.monthlyPrice}/seat`}`,
        }))

        return (
          <Card key={tool.id} className="space-y-4">
            <div className="flex items-center gap-3 mb-1">
              <span className="text-2xl" aria-hidden="true">{tool.logo}</span>
              <h3 className="font-semibold text-white">{tool.name}</h3>
              {tool.overlaps && tool.overlaps.length > 0 && (
                <Badge variant="warning" className="text-xs ml-auto">
                  Overlaps with {tool.overlaps.length} tool{tool.overlaps.length > 1 ? 's' : ''}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                label="Plan"
                id={`${tool.id}-plan`}
                options={planOptions}
                value={entry.planId}
                onChange={(e) => updateEntry(tool.id, { planId: e.target.value })}
              />
              <Input
                label="Monthly spend ($)"
                id={`${tool.id}-spend`}
                type="number"
                min={0}
                step={1}
                value={entry.monthlySpend || ''}
                onChange={(e) =>
                  updateEntry(tool.id, { monthlySpend: Math.max(0, Number(e.target.value)) })
                }
                placeholder="0"
                hint="Actual amount charged per month"
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${tool.id}-seats`} className="text-sm font-medium text-surface-200">
                  Seats / users
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateEntry(tool.id, { seats: Math.max(1, entry.seats - 1) })}
                    className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg border border-surface-700 bg-surface-900 text-surface-300 hover:text-white hover:border-surface-600 transition-colors"
                    aria-label={`Decrease seats for ${tool.name}`}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id={`${tool.id}-seats`}
                    type="number"
                    min={1}
                    value={entry.seats}
                    onChange={(e) =>
                      updateEntry(tool.id, { seats: Math.max(1, Number(e.target.value)) })
                    }
                    className="flex-1 h-10 rounded-lg border border-surface-700 bg-surface-900 text-surface-100 text-center text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500"
                    aria-label={`${tool.name} seat count`}
                  />
                  <button
                    type="button"
                    onClick={() => updateEntry(tool.id, { seats: entry.seats + 1 })}
                    className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg border border-surface-700 bg-surface-900 text-surface-300 hover:text-white hover:border-surface-600 transition-colors"
                    aria-label={`Increase seats for ${tool.name}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </Card>
        )
      })}
    </div>
  )
}

// ─── Step 3: Team Info ────────────────────────────────────────────────────────

function StepTeamInfo({
  form,
  onChange,
}: {
  form: AuditFormData
  onChange: (f: AuditFormData) => void
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white mb-1">Tell us about your team</h2>
        <p className="text-surface-400 text-sm mb-6">This helps us detect seat mismatches and right-size recommendations.</p>
      </div>

      <Card className="space-y-5">
        <div>
          <label className="text-sm font-medium text-surface-200 block mb-1.5">
            Total team size
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onChange({ ...form, teamSize: Math.max(1, form.teamSize - 1) })}
              className="h-11 w-11 shrink-0 flex items-center justify-center rounded-lg border border-surface-700 bg-surface-900 text-surface-300 hover:text-white hover:border-surface-600 transition-colors"
              aria-label="Decrease team size"
            >
              <Minus className="h-5 w-5" />
            </button>
            <input
              type="number"
              min={1}
              value={form.teamSize}
              onChange={(e) => onChange({ ...form, teamSize: Math.max(1, Number(e.target.value)) })}
              className="flex-1 h-11 rounded-lg border border-surface-700 bg-surface-900 text-surface-100 text-center text-xl font-bold focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500"
              aria-label="Team size"
            />
            <button
              type="button"
              onClick={() => onChange({ ...form, teamSize: form.teamSize + 1 })}
              className="h-11 w-11 shrink-0 flex items-center justify-center rounded-lg border border-surface-700 bg-surface-900 text-surface-300 hover:text-white hover:border-surface-600 transition-colors"
              aria-label="Increase team size"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <p className="text-xs text-surface-500 mt-1.5">Total people in your organization using AI tools</p>
        </div>

        <div>
          <label className="text-sm font-medium text-surface-200 block mb-3">
            Primary use case
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {USE_CASES.map(({ value, label, icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ ...form, useCase: value as UseCase })}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-lg border text-left transition-all duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  form.useCase === value
                    ? 'bg-brand-600/10 border-brand-500/50 text-white'
                    : 'bg-surface-800/40 border-surface-700 text-surface-400 hover:border-surface-600 hover:text-surface-200',
                )}
                aria-pressed={form.useCase === value}
              >
                <span className="text-xl" aria-hidden="true">{icon}</span>
                <span className="text-sm font-medium">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}

// ─── main page ────────────────────────────────────────────────────────────────

export default function AuditFormPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [form, setForm] = useState<AuditFormData>(() =>
    buildInitialForm(loadDraft()),
  )
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // persist draft on change
  useEffect(() => {
    saveDraft(form)
  }, [form])

  const goNext = useCallback(() => {
    setDirection(1)
    setStep((s) => Math.min(s + 1, STEPS.length))
  }, [])

  const goPrev = useCallback(() => {
    setDirection(-1)
    setStep((s) => Math.max(s - 1, 1))
  }, [])

  const canProceedStep1 = form.tools.some((t) => t.enabled)
  const canProceedStep2 = form.tools
    .filter((t) => t.enabled)
    .every((t) => t.monthlySpend >= 0)

  const handleSubmit = async () => {
    setSubmitError(null)

    // ── Rate-limit check ──────────────────────────────────────────────────────
    const rl = consume(AUDIT_LIMITER)
    if (!rl.allowed) {
      logSecurityEvent('audit_submission_blocked', `resetAt=${rl.resetAt ?? 'unknown'}`)
      setSubmitError(rl.message ?? 'Too many submissions. Please wait before trying again.')
      return
    }

    setSubmitting(true)
    try {
      // ── Sanitize inputs before processing ─────────────────────────────────
      let sanitizedForm: AuditFormData
      try {
        sanitizedForm = sanitizeAuditForm(form)
      } catch (err) {
        logSecurityEvent('validation_failed', `AuditForm: ${(err as Error).message}`)
        setSubmitError('Some form values are invalid. Please review your entries and try again.')
        return
      }

      const result = runAuditEngine(sanitizedForm)
      saveResults(result)
      await saveAudit(result)
      clearDraft()
      navigate(`/results/${result.id}`, { state: { result } })
    } catch (err) {
      console.error('[AuditForm] handleSubmit error:', err)
      setSubmitError('Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-surface-950 pt-24 pb-16 px-4">
      {/* Background */}
      <div
        className="fixed inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(99,102,241,0.08) 0%, transparent 70%)',
        }}
      />

      <div className="relative max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white mb-2">Audit Your AI Stack</h1>
          <p className="text-surface-400 text-sm">
            Takes about 2 minutes. All data stays in your browser.
          </p>
        </div>

        {/* Stepper */}
        <Stepper steps={STEPS} currentStep={step} className="mb-10" />

        {/* Form steps */}
        <div className="relative overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.28, ease: 'easeInOut' }}
            >
              {step === 1 && <StepSelectTools form={form} onChange={setForm} />}
              {step === 2 && <StepToolDetails form={form} onChange={setForm} />}
              {step === 3 && <StepTeamInfo form={form} onChange={setForm} />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-surface-800">
          <Button
            variant="ghost"
            onClick={goPrev}
            disabled={step === 1}
            icon={<ArrowLeft className="h-4 w-4" />}
          >
            Back
          </Button>

          {step < STEPS.length ? (
            <Button
              variant="primary"
              onClick={goNext}
              disabled={step === 1 ? !canProceedStep1 : step === 2 ? !canProceedStep2 : false}
              icon={<ArrowRight className="h-4 w-4" />}
              iconPosition="right"
            >
              Continue
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={handleSubmit}
              loading={submitting}
              icon={<ArrowRight className="h-4 w-4" />}
              iconPosition="right"
            >
              {submitting ? 'Analyzing...' : 'Run Audit'}
            </Button>
          )}
        </div>

        {/* Rate-limit / validation error */}
        {submitError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Step info */}
        <p className="text-center text-xs text-surface-600 mt-4">
          Step {step} of {STEPS.length}
        </p>
      </div>
    </main>
  )
}
