/**
 * Email service
 *
 * Security hardening applied:
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. The Resend API key is NEVER present in the frontend. All email sending
 *    goes through VITE_SEND_EMAIL_URL (a server-side route).
 *
 * 2. Only sanitized, numeric/allow-listed values are forwarded — no raw
 *    user-provided strings except the already-validated email address.
 *
 * 3. A 10-second timeout prevents slow-loris style hangs.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { LeadFormData } from '@/types'
import { validateEmail } from '@/lib/sanitize'
import { logSecurityEvent } from '@/lib/securityLogger'

interface SendEmailOptions {
  lead: LeadFormData
  monthlySavings: number
  annualSavings: number
  auditId: string
  shareSlug?: string
}

export async function sendLeadEmail(options: SendEmailOptions): Promise<boolean> {
  const { lead, monthlySavings, annualSavings, auditId, shareSlug } = options

  const edgeFunctionUrl = import.meta.env.VITE_SEND_EMAIL_URL as string | undefined
  if (!edgeFunctionUrl) {
    console.warn('[Email] VITE_SEND_EMAIL_URL not set — skipping email')
    return true // don't fail the lead capture UX
  }

  // Re-validate email before forwarding to the backend
  const safeEmail = validateEmail(lead.email)
  if (!safeEmail) {
    logSecurityEvent('validation_failed', 'sendLeadEmail: invalid email')
    return false
  }

  // Build a minimal, sanitized payload — only controlled values forwarded
  const payload = {
    email: safeEmail,
    companyName: lead.companyName
      ? lead.companyName.replace(/<[^>]*>/g, '').trim().slice(0, 128)
      : undefined,
    monthlySavings: Math.round(Math.max(0, monthlySavings)),
    annualSavings: Math.round(Math.max(0, annualSavings)),
    auditId,
    shareSlug,
  }

  try {
    const res = await fetch(edgeFunctionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000), // 10 s hard timeout
    })

    if (!res.ok) {
      console.warn('[Email] sendLeadEmail non-OK response:', res.status)
    }

    return res.ok
  } catch (err) {
    console.error('[Email] sendLeadEmail failed:', (err as Error).message)
    return false
  }
}
