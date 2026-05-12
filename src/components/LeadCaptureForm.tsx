/**
 * Lead capture form component
 *
 * Security hardening applied:
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. Honeypot field detects and silently drops bot submissions.
 * 2. Client-side rate limiting (LEAD_LIMITER: 3 / 30 min) prevents spam.
 * 3. All inputs sanitized via sanitizeLeadForm() before DB/email calls.
 * 4. Session-level dedup prevents accidental double-submit.
 * 5. Security events logged for blocked submissions.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Mail, Building2, UserCircle, CheckCircle2, ShieldAlert } from 'lucide-react'
import type { AuditResult } from '@/types'
import { saveLead } from '@/services/database'
import { sendLeadEmail } from '@/services/email'
import { sanitizeLeadForm } from '@/lib/sanitize'
import { consume, LEAD_LIMITER } from '@/lib/rateLimiter'
import { logSecurityEvent } from '@/lib/securityLogger'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

// Session-level dedup key (prevents double-submit within one browser tab)
const SUBMITTED_KEY = 'ai-spend-audit:lead-submitted'

interface Props {
  result: AuditResult
  shareSlug?: string
  onSuccess?: () => void
}

interface FormValues {
  email: string
  companyName?: string
  role?: string
  /** Honeypot — must remain empty */
  honeypot?: string
}

export default function LeadCaptureForm({ result, shareSlug, onSuccess }: Props) {
  const [submitted, setSubmitted] = useState(
    () => !!sessionStorage.getItem(SUBMITTED_KEY),
  )
  const [blockMessage, setBlockMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>()

  const onSubmit = async (values: FormValues) => {
    setBlockMessage(null)

    // ── Honeypot check ────────────────────────────────────────────────────────
    if (values.honeypot && values.honeypot.trim().length > 0) {
      logSecurityEvent('honeypot_triggered', 'LeadCaptureForm')
      // Silently pretend success — don't reveal the trap
      sessionStorage.setItem(SUBMITTED_KEY, '1')
      setSubmitted(true)
      onSuccess?.()
      return
    }

    // ── Session dedup ─────────────────────────────────────────────────────────
    if (sessionStorage.getItem(SUBMITTED_KEY)) {
      setSubmitted(true)
      onSuccess?.()
      return
    }

    // ── Rate-limit check ──────────────────────────────────────────────────────
    const rl = consume(LEAD_LIMITER)
    if (!rl.allowed) {
      logSecurityEvent('lead_submission_blocked', `resetAt=${rl.resetAt ?? 'unknown'}`)
      setBlockMessage(rl.message ?? 'Too many attempts. Please try again later.')
      return
    }

    // ── Sanitize inputs ───────────────────────────────────────────────────────
    const validation = sanitizeLeadForm({
      email: values.email,
      companyName: values.companyName,
      role: values.role,
      honeypot: values.honeypot,
    })

    if (!validation.valid) {
      setBlockMessage(validation.error ?? 'Invalid input. Please check your entries.')
      return
    }

    // Bot honeypot hit detected silently by sanitizeLeadForm
    if (!validation.data) {
      logSecurityEvent('honeypot_triggered', 'sanitizeLeadForm')
      sessionStorage.setItem(SUBMITTED_KEY, '1')
      setSubmitted(true)
      onSuccess?.()
      return
    }

    // ── Persist & notify ──────────────────────────────────────────────────────
    const [savedLead] = await Promise.all([
      saveLead(result.id, validation.data),
      sendLeadEmail({
        lead: validation.data,
        monthlySavings: result.totalMonthlySavings,
        annualSavings: result.totalAnnualSavings,
        auditId: result.id,
        shareSlug,
      }),
    ])

    if (!savedLead) {
      // Don't block UX on a DB error — email may still have succeeded
      console.warn('[LeadCapture] DB save failed but continuing')
    }

    sessionStorage.setItem(SUBMITTED_KEY, '1')
    setSubmitted(true)
    onSuccess?.()
  }

  if (submitted) {
    return (
      <div className="text-center py-4">
        <CheckCircle2 className="h-10 w-10 text-green-400 mx-auto mb-3" />
        <h3 className="font-semibold text-white mb-1">You're all set!</h3>
        <p className="text-sm text-surface-400">
          We'll send your audit report shortly.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {/* Honeypot — visually hidden from real users, filled only by bots */}
      <div
        style={{ position: 'absolute', left: '-9999px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }}
        aria-hidden="true"
      >
        <label htmlFor="lead-hp">Leave this field empty</label>
        <input
          id="lead-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register('honeypot')}
        />
      </div>

      <Input
        label="Work email *"
        id="lead-email"
        type="email"
        placeholder="you@company.com"
        icon={<Mail className="h-4 w-4" />}
        error={errors.email?.message}
        {...register('email', {
          required: 'Email is required',
          pattern: {
            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: 'Please enter a valid email address',
          },
          maxLength: {
            value: 254,
            message: 'Email is too long',
          },
        })}
      />

      <Input
        label="Company name"
        id="lead-company"
        type="text"
        placeholder="Acme Inc."
        icon={<Building2 className="h-4 w-4" />}
        {...register('companyName', {
          maxLength: { value: 128, message: 'Company name is too long' },
        })}
      />

      <Input
        label="Your role"
        id="lead-role"
        type="text"
        placeholder="CTO, Engineering Lead..."
        icon={<UserCircle className="h-4 w-4" />}
        {...register('role', {
          maxLength: { value: 64, message: 'Role is too long' },
        })}
      />

      {blockMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{blockMessage}</span>
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={isSubmitting}
        size="lg"
      >
        {isSubmitting ? 'Sending...' : 'Get my report'}
      </Button>

      <p className="text-xs text-surface-500 text-center">
        No spam. One email with your audit. Unsubscribe anytime.
      </p>
    </form>
  )
}
