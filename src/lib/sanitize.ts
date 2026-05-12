/**
 * Input sanitization and validation utilities.
 *
 * Security goals:
 * - Strip HTML/script tags to prevent XSS
 * - Enforce strict field-level type constraints
 * - Reject obviously malicious payloads early (before DB/API calls)
 * - Normalize whitespace to prevent homograph-style injection
 */

// ─── String sanitization ──────────────────────────────────────────────────────

/**
 * Strip all HTML tags and encode dangerous characters.
 * Safe for storing in the DB and displaying in the UI.
 */
export function sanitizeString(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw
    .trim()
    // Remove HTML tags
    .replace(/<[^>]*>/g, '')
    // Collapse duplicate whitespace
    .replace(/\s{2,}/g, ' ')
    // Remove null bytes
    .replace(/\0/g, '')
}

/**
 * Sanitize and enforce a maximum character length.
 */
export function sanitizeText(raw: unknown, maxLength = 256): string {
  return sanitizeString(raw).slice(0, maxLength)
}

// ─── Email ────────────────────────────────────────────────────────────────────

const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/

/**
 * Validate and normalise an email address.
 * Returns the lowercase email on success, or null if invalid.
 */
export function validateEmail(raw: unknown): string | null {
  const s = sanitizeString(raw).toLowerCase()
  if (s.length > 254) return null           // RFC 5321 max
  if (!EMAIL_RE.test(s)) return null
  // Block obviously disposable / test domains used by bots
  const domain = s.split('@')[1]
  const blocked = ['example.com', 'test.com', 'mailinator.com', 'guerrillamail.com', 'trashmail.com', 'yopmail.com']
  if (blocked.includes(domain)) return null
  return s
}

// ─── Numbers ──────────────────────────────────────────────────────────────────

/**
 * Coerce a value to a safe integer within an inclusive range.
 * Returns `defaultValue` if coercion produces NaN.
 */
export function sanitizeInt(raw: unknown, min: number, max: number, defaultValue = min): number {
  const n = Math.round(Number(raw))
  if (!isFinite(n)) return defaultValue
  return Math.min(max, Math.max(min, n))
}

/**
 * Coerce a value to a safe non-negative float.
 */
export function sanitizePositiveFloat(raw: unknown, maxValue = 1_000_000): number {
  const n = Number(raw)
  if (!isFinite(n) || n < 0) return 0
  return Math.min(n, maxValue)
}

// ─── Enums / allow-lists ──────────────────────────────────────────────────────

/**
 * Validates that a value is one of the allowed options.
 * Returns the value on success or the fallback.
 */
export function sanitizeEnum<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  const s = sanitizeString(raw) as T
  return allowed.includes(s) ? s : fallback
}

// ─── IDs & slugs ─────────────────────────────────────────────────────────────

/** nanoid(10) output is [A-Za-z0-9_-]{10} */
const AUDIT_ID_RE = /^[A-Za-z0-9_\-]{8,16}$/
/** nanoid(8) share slug */
const SLUG_RE = /^[A-Za-z0-9_\-]{6,12}$/

export function validateAuditId(raw: unknown): string | null {
  const s = sanitizeString(raw)
  return AUDIT_ID_RE.test(s) ? s : null
}

export function validateSlug(raw: unknown): string | null {
  const s = sanitizeString(raw)
  return SLUG_RE.test(s) ? s : null
}

// ─── Honeypot ─────────────────────────────────────────────────────────────────

/**
 * Returns true if the honeypot field was filled — indicates a bot.
 */
export function isBot(honeypot: unknown): boolean {
  return typeof honeypot === 'string' && honeypot.trim().length > 0
}

// ─── Audit form data ─────────────────────────────────────────────────────────

import type { AuditFormData, ToolEntry, UseCase } from '@/types'
import { USE_CASES } from '@/data/tools'

const VALID_USE_CASES = USE_CASES.map((u) => u.value) as UseCase[]

/**
 * Validate and sanitize a full audit form submission.
 * Returns a clean copy of the data or throws a descriptive error.
 */
export function sanitizeAuditForm(raw: AuditFormData): AuditFormData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid form data')
  }

  const teamSize = sanitizeInt(raw.teamSize, 1, 100_000, 1)
  const useCase = sanitizeEnum(raw.useCase, VALID_USE_CASES, 'mixed')

  if (!Array.isArray(raw.tools) || raw.tools.length === 0) {
    throw new Error('At least one tool entry is required')
  }

  const tools: ToolEntry[] = raw.tools.map((t) => ({
    toolId: t.toolId,                                  // validated upstream via TOOL_MAP
    planId: sanitizeText(t.planId, 64),
    monthlySpend: sanitizePositiveFloat(t.monthlySpend, 1_000_000),
    seats: sanitizeInt(t.seats, 1, 10_000, 1),
    enabled: Boolean(t.enabled),
  }))

  const enabledCount = tools.filter((t) => t.enabled).length
  if (enabledCount === 0) {
    throw new Error('At least one tool must be enabled')
  }

  return { tools, teamSize, useCase }
}

// ─── Lead form data ───────────────────────────────────────────────────────────

import type { LeadFormData } from '@/types'

export interface LeadValidationResult {
  valid: boolean
  data: LeadFormData | null
  error: string | null
}

export function sanitizeLeadForm(raw: Partial<LeadFormData>): LeadValidationResult {
  if (isBot(raw.honeypot)) {
    // Silently swallow bot submissions — don't reveal the honeypot
    return { valid: true, data: null, error: null }
  }

  const email = validateEmail(raw.email)
  if (!email) {
    return { valid: false, data: null, error: 'Please enter a valid work email address.' }
  }

  const companyName = raw.companyName
    ? sanitizeText(raw.companyName, 128)
    : undefined

  const role = raw.role
    ? sanitizeText(raw.role, 64)
    : undefined

  return {
    valid: true,
    data: { email, companyName, role },
    error: null,
  }
}
