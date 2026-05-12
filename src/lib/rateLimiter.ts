/**
 * Client-side rate limiter using localStorage with a sliding-window algorithm.
 *
 * This is a best-effort abuse deterrent — true server-side enforcement happens
 * in Supabase Row-Level Security policies and (optionally) an Edge Function.
 *
 * Strategy: store an array of timestamps in localStorage. On each attempt,
 * prune timestamps older than `windowMs`, then check count against `maxAttempts`.
 */

export interface RateLimitConfig {
  /** Storage key namespace */
  key: string
  /** Max allowed attempts within the window */
  maxAttempts: number
  /** Window size in milliseconds */
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  /** Remaining attempts in the current window */
  remaining: number
  /** ISO timestamp when the oldest attempt expires (i.e. when next slot opens) */
  resetAt: string | null
  /** Human-readable wait message */
  message: string | null
}

const LS_PREFIX = 'ai-spend-audit:rl:'

function getTimestamps(key: string): number[] {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key)
    return raw ? (JSON.parse(raw) as number[]) : []
  } catch {
    return []
  }
}

function setTimestamps(key: string, timestamps: number[]): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(timestamps))
  } catch {
    // localStorage unavailable — silently allow (server-side guards still apply)
  }
}

/**
 * Check whether an action is allowed by the rate limiter.
 * Call `consume()` only when you are about to perform the action.
 */
export function check(config: RateLimitConfig): RateLimitResult {
  const now = Date.now()
  const all = getTimestamps(config.key)
  const active = all.filter((t) => now - t < config.windowMs)
  const remaining = Math.max(0, config.maxAttempts - active.length)

  if (active.length >= config.maxAttempts) {
    const oldestActive = Math.min(...active)
    const resetAt = new Date(oldestActive + config.windowMs).toISOString()
    const waitSec = Math.ceil((oldestActive + config.windowMs - now) / 1000)
    const waitStr =
      waitSec < 60
        ? `${waitSec} second${waitSec !== 1 ? 's' : ''}`
        : `${Math.ceil(waitSec / 60)} minute${Math.ceil(waitSec / 60) !== 1 ? 's' : ''}`

    return {
      allowed: false,
      remaining: 0,
      resetAt,
      message: `Too many attempts. Please wait ${waitStr} before trying again.`,
    }
  }

  return { allowed: true, remaining, resetAt: null, message: null }
}

/**
 * Consume one slot in the rate-limit window.
 * Returns the result *after* consuming.
 */
export function consume(config: RateLimitConfig): RateLimitResult {
  const result = check(config)
  if (!result.allowed) return result

  const now = Date.now()
  const all = getTimestamps(config.key)
  const active = all.filter((t) => now - t < config.windowMs)
  active.push(now)
  setTimestamps(config.key, active)

  return {
    ...result,
    remaining: Math.max(0, result.remaining - 1),
  }
}

/**
 * Clear all rate-limit history for a given key (useful after successful auth).
 */
export function reset(key: string): void {
  try {
    localStorage.removeItem(LS_PREFIX + key)
  } catch {
    // noop
  }
}

// ─── Pre-configured limiters ──────────────────────────────────────────────────

/** Audit form submissions: max 5 per 10 minutes */
export const AUDIT_LIMITER: RateLimitConfig = {
  key: 'audit-submit',
  maxAttempts: 5,
  windowMs: 10 * 60 * 1000,
}

/** AI summary generation: max 3 per 5 minutes */
export const AI_LIMITER: RateLimitConfig = {
  key: 'ai-generate',
  maxAttempts: 3,
  windowMs: 5 * 60 * 1000,
}

/** Lead capture form: max 3 per 30 minutes */
export const LEAD_LIMITER: RateLimitConfig = {
  key: 'lead-submit',
  maxAttempts: 3,
  windowMs: 30 * 60 * 1000,
}

/** Share report creation: max 10 per 10 minutes */
export const SHARE_LIMITER: RateLimitConfig = {
  key: 'share-create',
  maxAttempts: 10,
  windowMs: 10 * 60 * 1000,
}
