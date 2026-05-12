/**
 * AI Summary Service
 *
 * Security hardening applied:
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. OpenAI API key is NEVER used in the browser.
 *    Requests go through VITE_AI_SUMMARY_URL (a Vercel API route / Supabase
 *    Edge Function) that holds the key server-side only.
 *
 * 2. Client-side rate limiting (AI_LIMITER: 3 calls / 5 min) blocks
 *    rapid automated calls before they ever hit the backend.
 *
 * 3. Only a minimal, pre-built prompt is sent to the proxy — no raw user
 *    strings are forwarded, preventing prompt injection.
 *
 * 4. All security events are logged via securityLogger.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { AuditResult } from '@/types'
import { sleep } from '@/utils/helpers'
import { consume, AI_LIMITER } from '@/lib/rateLimiter'
import { logSecurityEvent } from '@/lib/securityLogger'

interface SummaryOptions {
  result: AuditResult
  retries?: number
}

export async function generateAiSummary(options: SummaryOptions): Promise<string> {
  const { result, retries = 2 } = options

  // ── Rate-limit check ────────────────────────────────────────────────────────
  const rl = consume(AI_LIMITER)
  if (!rl.allowed) {
    logSecurityEvent('ai_request_blocked', `resetAt=${rl.resetAt ?? 'unknown'}`)
    return buildFallbackSummary(result)
  }

  // ── Resolve the proxy URL ────────────────────────────────────────────────────
  // VITE_AI_SUMMARY_URL points to a server-side endpoint that holds the
  // OpenAI API key. The OpenAI key itself MUST NOT appear in any VITE_ variable.
  const proxyUrl = import.meta.env.VITE_AI_SUMMARY_URL as string | undefined

  if (!proxyUrl) {
    // No proxy configured — use deterministic fallback (safe, no key needed)
    return buildFallbackSummary(result)
  }

  // ── Build a sanitized payload ────────────────────────────────────────────────
  // Send only computed numbers and controlled enum values — never raw user text.
  const payload = {
    teamSize: Math.min(Math.max(1, Math.round(Number(result.formData.teamSize))), 100_000),
    useCase: result.formData.useCase,
    totalMonthlySavings: Math.round(Math.max(0, result.totalMonthlySavings)),
    totalAnnualSavings: Math.round(Math.max(0, result.totalAnnualSavings)),
    optimizationScore: Math.min(100, Math.max(0, Math.round(result.optimizationScore))),
    topRecommendations: result.recommendations.slice(0, 3).map((r) => ({
      suggestedAction: r.suggestedAction,
      estimatedSavings: Math.round(r.estimatedSavings),
    })),
  }

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000), // 15 s hard timeout
      })

      if (!res.ok) {
        throw new Error(`Proxy error: ${res.status}`)
      }

      const json = (await res.json()) as { summary?: string }

      if (typeof json.summary === 'string' && json.summary.trim()) {
        return json.summary.trim()
      }

      throw new Error('Empty summary in proxy response')
    } catch (err) {
      console.warn(`[AI Summary] Attempt ${attempt + 1} failed:`, err)
      if (attempt < retries) await sleep(1000 * (attempt + 1))
    }
  }

  return buildFallbackSummary(result)
}

function buildFallbackSummary(result: AuditResult): string {
  const { totalMonthlySavings, optimizationScore, recommendations, formData } = result

  if (recommendations.length === 0) {
    return `Your AI stack is already well-optimized for a ${formData.teamSize}-person team. With an optimization score of ${optimizationScore}/100, you're getting strong value from your current tools. Continue monitoring usage as your team grows to ensure your plans scale efficiently.`
  }

  const topRec = recommendations[0]
  return `Your ${formData.teamSize}-person team has a ${optimizationScore}/100 optimization score, leaving $${totalMonthlySavings}/month on the table. The highest-impact action is to ${topRec.suggestedAction.toLowerCase()}, saving $${topRec.estimatedSavings}/month alone. ${topRec.explanation} Implementing all ${recommendations.length} recommendations would save $${result.totalAnnualSavings.toLocaleString()} annually.`
}
