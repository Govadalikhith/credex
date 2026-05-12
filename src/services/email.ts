/**
 * Email Service (Cleaned)
 * ─────────────────────────────────────────────────────────────────────────────
 * Removed external email proxy logic.
 * Lead data is still saved to the database, but no automated email is sent.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { LeadFormData } from '@/types'

interface SendEmailOptions {
  lead: LeadFormData
  monthlySavings: number
  annualSavings: number
  auditId: string
  shareSlug?: string
}

export async function sendLeadEmail(_options: SendEmailOptions): Promise<boolean> {
  // External email sending disabled as per user request.
  // We return true so the UI knows the lead "process" is complete.
  console.info('[Email] Automated emails are disabled. Lead captured successfully.')
  return true
}
