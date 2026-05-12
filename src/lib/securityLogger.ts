/**
 * Security audit logger.
 *
 * In a pure client-side SPA there is no server to write logs to, so we:
 *  1. Always log to the browser console (structured JSON for easy parsing).
 *  2. Optionally forward security events to a Supabase Edge Function / Vercel
 *     API route so they can be persisted, alerted on, or piped to a SIEM.
 *
 * All events are fire-and-forget — a logging failure never breaks the UX.
 */

export type SecurityEventType =
  | 'rate_limit_hit'
  | 'honeypot_triggered'
  | 'validation_failed'
  | 'invalid_id_param'
  | 'ai_request_blocked'
  | 'lead_submission_blocked'
  | 'audit_submission_blocked'
  | 'share_creation_blocked'
  | 'suspicious_input'

export interface SecurityEvent {
  type: SecurityEventType
  /** Optional short context string — never include PII */
  context?: string
  /** ISO timestamp */
  timestamp: string
  /** Current page path */
  path: string
}

const ENDPOINT = import.meta.env.VITE_SECURITY_LOG_URL as string | undefined

/**
 * Log a security event.
 * Safe to call from any component or service — never throws.
 */
export function logSecurityEvent(
  type: SecurityEventType,
  context?: string,
): void {
  const event: SecurityEvent = {
    type,
    context,
    timestamp: new Date().toISOString(),
    path: window.location.pathname,
  }

  // Always log locally for devs
  console.warn('[Security]', JSON.stringify(event))

  // Forward to backend if configured
  if (ENDPOINT) {
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      // keepalive ensures the request survives page unloads
      keepalive: true,
    }).catch(() => {
      // swallow — logging must never break the app
    })
  }
}
