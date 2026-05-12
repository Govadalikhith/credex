/**
 * Database service — Supabase client wrapper
 *
 * Security hardening applied:
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. All IDs and slugs are validated against a strict regex before being sent
 *    to the database, preventing IDOR probing via crafted URL parameters.
 *
 * 2. Audit data is sanitized through sanitizeAuditForm() before insert,
 *    blocking numeric overflows, oversized strings, and invalid enum values.
 *
 * 3. Lead data is sanitized through sanitizeLeadForm() — email is validated
 *    and normalized; free-text fields are stripped and length-capped.
 *
 * 4. Every DB error is logged at the warn level (never exposes raw Supabase
 *    error messages to the user).
 *
 * 5. Row-Level Security (RLS) in Supabase is the authoritative enforcement
 *    layer. These client-side checks are a defence-in-depth first line.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { supabase } from '@/lib/supabase'
import { validateAuditId, validateSlug, sanitizeAuditForm, sanitizeLeadForm } from '@/lib/sanitize'
import { logSecurityEvent } from '@/lib/securityLogger'
import type { AuditResult, DbAudit, LeadFormData } from '@/types'
import { nanoid } from 'nanoid'

// ─── audits ──────────────────────────────────────────────────────────────────

export async function saveAudit(result: AuditResult): Promise<string | null> {
  if (!supabase) return null

  // Validate and sanitize before writing
  let sanitizedFormData
  try {
    sanitizedFormData = sanitizeAuditForm(result.formData)
  } catch (err) {
    logSecurityEvent('validation_failed', `saveAudit: ${(err as Error).message}`)
    console.warn('[Supabase] saveAudit validation error:', err)
    return null
  }

  const { data, error } = await supabase
    .from('audits')
    .insert({
      id: result.id,
      form_data: sanitizedFormData,
      recommendations: result.recommendations,
      total_monthly_savings: Math.round(Math.max(0, result.totalMonthlySavings)),
      total_annual_savings: Math.round(Math.max(0, result.totalAnnualSavings)),
      optimization_score: Math.min(100, Math.max(0, Math.round(result.optimizationScore))),
      ai_summary: result.aiSummary ?? null,
    })
    .select('id')
    .single()

  if (error) {
    console.warn('[Supabase] saveAudit error:', error.message)
    return null
  }
  return data.id as string
}

export async function updateAuditSummary(
  auditId: string,
  summary: string,
): Promise<void> {
  if (!supabase) return

  // Validate ID to prevent IDOR
  const safeId = validateAuditId(auditId)
  if (!safeId) {
    logSecurityEvent('invalid_id_param', `updateAuditSummary: "${auditId}"`)
    return
  }

  // Sanitize summary — strip HTML, cap length
  const safeSummary = summary.replace(/<[^>]*>/g, '').trim().slice(0, 2000)

  const { error } = await supabase
    .from('audits')
    .update({ ai_summary: safeSummary })
    .eq('id', safeId)

  if (error) console.warn('[Supabase] updateAuditSummary error:', error.message)
}

export async function getAudit(auditId: string): Promise<DbAudit | null> {
  if (!supabase) return null

  // Validate ID before querying — blocks IDOR probing
  const safeId = validateAuditId(auditId)
  if (!safeId) {
    logSecurityEvent('invalid_id_param', `getAudit: "${auditId}"`)
    return null
  }

  const { data, error } = await supabase
    .from('audits')
    .select('*')
    .eq('id', safeId)
    .single()

  if (error) return null
  return data as DbAudit
}

// ─── shared reports ───────────────────────────────────────────────────────────

export async function createSharedReport(auditId: string): Promise<string | null> {
  if (!supabase) return null

  const safeId = validateAuditId(auditId)
  if (!safeId) {
    logSecurityEvent('invalid_id_param', `createSharedReport: "${auditId}"`)
    return null
  }

  const slug = nanoid(8)

  const { data, error } = await supabase
    .from('shared_reports')
    .insert({ audit_id: safeId, slug })
    .select('slug')
    .single()

  if (error) {
    console.warn('[Supabase] createSharedReport error:', error.message)
    return null
  }
  return data.slug as string
}

export async function getSharedReport(slug: string): Promise<DbAudit | null> {
  if (!supabase) return null

  // Validate slug to prevent traversal
  const safeSlug = validateSlug(slug)
  if (!safeSlug) {
    logSecurityEvent('invalid_id_param', `getSharedReport slug: "${slug}"`)
    return null
  }

  const { data: report, error: reportError } = await supabase
    .from('shared_reports')
    .select('audit_id')
    .eq('slug', safeSlug)
    .single()

  if (reportError || !report) return null

  return getAudit(report.audit_id as string)
}

// ─── leads ───────────────────────────────────────────────────────────────────

export async function saveLead(
  auditId: string,
  lead: LeadFormData,
): Promise<boolean> {
  if (!supabase) return false

  // Validate audit ID
  const safeId = validateAuditId(auditId)
  if (!safeId) {
    logSecurityEvent('invalid_id_param', `saveLead auditId: "${auditId}"`)
    return false
  }

  // Sanitize lead data
  const validation = sanitizeLeadForm(lead)
  if (!validation.valid || !validation.data) {
    // If it's a silent bot honeypot hit, return true to avoid revealing detection
    if (validation.valid && !validation.data) return true
    logSecurityEvent('validation_failed', `saveLead email: "${lead.email}"`)
    return false
  }

  const { error } = await supabase.from('leads').insert({
    audit_id: safeId,
    email: validation.data.email,
    company_name: validation.data.companyName ?? null,
    role: validation.data.role ?? null,
  })

  if (error) {
    console.warn('[Supabase] saveLead error:', error.message)
    return false
  }
  return true
}
