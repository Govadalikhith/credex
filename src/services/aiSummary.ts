/**
 * AI Summary Service (Cleaned)
 * ─────────────────────────────────────────────────────────────────────────────
 * Removed external OpenAI proxy logic to keep the app 100% serverless.
 * Uses a deterministic, logic-based summary based on audit results.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { AuditResult } from '@/types'

/**
 * Builds a data-driven summary based on the audit results.
 * No API keys or external calls required.
 */
function buildFallbackSummary(result: AuditResult): string {
  const toolCount = result.formData.tools.filter((t) => t.enabled).length
  const score = Math.round(result.optimizationScore)
  const monthly = Math.round(result.totalMonthlySavings)

  let assessment = ''
  if (score > 80) assessment = 'Your AI stack is exceptionally well-optimized.'
  else if (score > 50) assessment = 'Your AI stack is performing well, but has room for efficiency gains.'
  else assessment = 'Your AI stack shows significant opportunities for cost consolidation.'

  return `${assessment} With ${toolCount} active tools and a ${score}/100 optimization score, you can save approximately $${monthly.toLocaleString()} per month. By following the recommendations below—particularly around seat right-sizing and plan consolidation—you can maintain full capability while reducing your overhead significantly.`
}

export async function generateAiSummary(result: AuditResult): Promise<string> {
  // Return the logic-based summary immediately
  return buildFallbackSummary(result)
}
