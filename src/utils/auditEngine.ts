import { TOOL_MAP } from '@/data/tools'
import type {
  AuditFormData,
  AuditResult,
  Recommendation,
  RecommendationType,
  ToolEntry,
} from '@/types'
import { nanoid } from 'nanoid'

// ─── helpers ────────────────────────────────────────────────────────────────

function getPlan(toolId: string, planId: string) {
  const tool = TOOL_MAP.get(toolId as never)
  return tool?.plans.find((p) => p.id === planId)
}

function makeRec(
  partial: Omit<Recommendation, 'priority'> & { estimatedSavings: number },
): Recommendation {
  const priority =
    partial.estimatedSavings >= 100
      ? 'high'
      : partial.estimatedSavings >= 30
        ? 'medium'
        : 'low'
  return { ...partial, priority }
}

// ─── individual rule checkers ────────────────────────────────────────────────

function checkTeamPlanForSmallTeam(entry: ToolEntry, teamSize: number): Recommendation | null {
  const tool = TOOL_MAP.get(entry.toolId)
  if (!tool) return null

  const plan = getPlan(entry.toolId, entry.planId)
  if (!plan) return null

  const isTeamOrEnterprisePlan =
    plan.name.toLowerCase().includes('team') ||
    plan.name.toLowerCase().includes('business') ||
    plan.name.toLowerCase().includes('enterprise')

  if (isTeamOrEnterprisePlan && teamSize <= 2 && entry.seats <= 2) {
    const individualPlan = tool.plans.find(
      (p) =>
        p.name.toLowerCase().includes('pro') ||
        p.name.toLowerCase().includes('individual') ||
        p.name.toLowerCase().includes('plus'),
    )

    if (individualPlan && individualPlan.monthlyPrice < plan.monthlyPrice) {
      const savings = (plan.monthlyPrice - individualPlan.monthlyPrice) * entry.seats

      return makeRec({
        toolId: entry.toolId,
        toolName: tool.name,
        type: 'downgrade-plan' as RecommendationType,
        currentSpend: entry.monthlySpend,
        suggestedAction: `Downgrade from ${plan.name} to ${individualPlan.name}`,
        estimatedSavings: savings,
        explanation: `Team/Business plans add overhead for solo developers or very small teams. The ${individualPlan.name} plan covers all essential features for teams of 1–2.`,
        alternativePlan: individualPlan.name,
      })
    }
  }
  return null
}

function checkEnterprisePlanForSmallTeam(entry: ToolEntry, teamSize: number): Recommendation | null {
  const tool = TOOL_MAP.get(entry.toolId)
  if (!tool) return null

  const plan = getPlan(entry.toolId, entry.planId)
  if (!plan) return null

  const isEnterprise = plan.name.toLowerCase().includes('enterprise')

  if (isEnterprise && teamSize < 10) {
    const betterPlan = tool.plans.find(
      (p) =>
        p.name.toLowerCase().includes('business') ||
        p.name.toLowerCase().includes('team') ||
        p.name.toLowerCase().includes('pro'),
    )

    if (betterPlan && betterPlan.monthlyPrice < plan.monthlyPrice) {
      const savings = (plan.monthlyPrice - betterPlan.monthlyPrice) * entry.seats

      return makeRec({
        toolId: entry.toolId,
        toolName: tool.name,
        type: 'downgrade-plan',
        currentSpend: entry.monthlySpend,
        suggestedAction: `Switch from Enterprise to ${betterPlan.name} plan`,
        estimatedSavings: savings,
        explanation: `Enterprise plans are designed for 10+ person organizations. For a team of ${teamSize}, the ${betterPlan.name} plan provides identical functionality at a significantly lower cost.`,
        alternativePlan: betterPlan.name,
      })
    }
  }
  return null
}

function checkOverlappingTools(
  entries: ToolEntry[],
): Recommendation[] {
  const recs: Recommendation[] = []
  const enabledEntries = entries.filter((e) => e.enabled && e.monthlySpend > 0)
  const processedPairs = new Set<string>()

  for (const entry of enabledEntries) {
    const tool = TOOL_MAP.get(entry.toolId)
    if (!tool?.overlaps) continue

    for (const overlapId of tool.overlaps) {
      const overlapEntry = enabledEntries.find((e) => e.toolId === overlapId)
      if (!overlapEntry) continue

      const pairKey = [entry.toolId, overlapId].sort().join(':')
      if (processedPairs.has(pairKey)) continue
      processedPairs.add(pairKey)

      const overlapTool = TOOL_MAP.get(overlapId)
      if (!overlapTool) continue

      // recommend dropping the more expensive one
      const cheaper = entry.monthlySpend <= overlapEntry.monthlySpend ? entry : overlapEntry
      const pricier = cheaper === entry ? overlapEntry : entry
      const pricierTool = cheaper === entry ? overlapTool : tool

      const savings = pricier.monthlySpend

      recs.push(
        makeRec({
          toolId: pricier.toolId,
          toolName: pricierTool.name,
          type: 'consolidate',
          currentSpend: pricier.monthlySpend,
          suggestedAction: `Consolidate — drop ${pricierTool.name}, use ${cheaper === entry ? tool.name : overlapTool.name}`,
          estimatedSavings: savings,
          explanation: `${tool.name} and ${overlapTool.name} have significant feature overlap. Consolidating to one tool eliminates redundant spending without sacrificing productivity.`,
        }),
      )
    }
  }
  return recs
}

function checkOverspendVsActualUsage(entry: ToolEntry, teamSize: number): Recommendation | null {
  const tool = TOOL_MAP.get(entry.toolId)
  if (!tool) return null

  const plan = getPlan(entry.toolId, entry.planId)
  if (!plan || plan.seats !== 'per-seat') return null

  // Seats purchased vs team size mismatch
  if (entry.seats > teamSize * 1.2 && entry.seats > 1) {
    const optimalSeats = teamSize
    const savings = (entry.seats - optimalSeats) * plan.monthlyPrice

    if (savings > 0) {
      return makeRec({
        toolId: entry.toolId,
        toolName: tool.name,
        type: 'right-size-seats',
        currentSpend: entry.monthlySpend,
        suggestedAction: `Reduce seats from ${entry.seats} to ${optimalSeats}`,
        estimatedSavings: savings,
        explanation: `You have ${entry.seats} seats but only ${teamSize} team members. Removing unused seats is immediate savings with zero productivity impact.`,
      })
    }
  }
  return null
}

function checkApiVsSubscription(entry: ToolEntry): Recommendation | null {
  if (entry.toolId === 'chatgpt' || entry.toolId === 'claude') {
    const plan = getPlan(entry.toolId, entry.planId)
    if (!plan) return null

    // Suggest API if spending >$100/month on subscriptions
    if (entry.monthlySpend > 100 && entry.seats >= 3) {
      const estimatedApiCost = entry.monthlySpend * 0.6 // API typically 40% cheaper for heavy usage
      const savings = entry.monthlySpend - estimatedApiCost

      return makeRec({
        toolId: entry.toolId,
        toolName: TOOL_MAP.get(entry.toolId)!.name,
        type: 'switch-to-api',
        currentSpend: entry.monthlySpend,
        suggestedAction: `Consider API access instead of per-seat subscriptions`,
        estimatedSavings: Math.round(savings),
        explanation: `At your usage level, direct API access can be significantly cheaper than per-seat subscriptions. Build a lightweight internal interface or use OpenRouter for $0.15–$3 per million tokens.`,
      })
    }
  }
  return null
}

function checkHighSpendWithLowROI(entry: ToolEntry): Recommendation | null {
  const tool = TOOL_MAP.get(entry.toolId)
  if (!tool) return null

  const plan = getPlan(entry.toolId, entry.planId)
  if (!plan) return null

  // Flag if spend dramatically exceeds plan price (likely manual entry error or unknown charges)
  const expectedSpend = plan.monthlyPrice * entry.seats
  if (entry.monthlySpend > expectedSpend * 1.5 && expectedSpend > 0) {
    const savings = entry.monthlySpend - expectedSpend

    return makeRec({
      toolId: entry.toolId,
      toolName: tool.name,
      type: 'optimize',
      currentSpend: entry.monthlySpend,
      suggestedAction: `Audit actual usage — spending $${entry.monthlySpend} but plan costs $${expectedSpend}`,
      estimatedSavings: Math.round(savings),
      explanation: `Your reported spend ($${entry.monthlySpend}/mo) is significantly higher than the plan rate ($${expectedSpend}/mo). Review your billing for overages, add-ons, or unused seats that may have crept in.`,
    })
  }
  return null
}

// ─── scoring ─────────────────────────────────────────────────────────────────

function calculateScore(
  totalSpend: number,
  totalSavings: number,
  recs: Recommendation[],
): number {
  if (totalSpend === 0) return 100

  const savingsRatio = totalSavings / totalSpend
  const highPriorityCount = recs.filter((r) => r.priority === 'high').length

  let score = 100
  score -= savingsRatio * 60 // up to -60 for inefficiency
  score -= highPriorityCount * 5 // -5 per high-priority issue

  return Math.max(0, Math.min(100, Math.round(score)))
}

// ─── main engine ─────────────────────────────────────────────────────────────

export function runAuditEngine(formData: AuditFormData): AuditResult {
  const { tools, teamSize } = formData
  const enabledTools = tools.filter((t) => t.enabled)
  const recommendations: Recommendation[] = []

  for (const entry of enabledTools) {
    // Rule 1: Team plan for small team
    const r1 = checkTeamPlanForSmallTeam(entry, teamSize)
    if (r1) recommendations.push(r1)

    // Rule 2: Enterprise for small team
    const r2 = checkEnterprisePlanForSmallTeam(entry, teamSize)
    if (r2) recommendations.push(r2)

    // Rule 3: Over-seat allocation
    const r3 = checkOverspendVsActualUsage(entry, teamSize)
    if (r3) recommendations.push(r3)

    // Rule 4: API vs subscription
    const r4 = checkApiVsSubscription(entry)
    if (r4) recommendations.push(r4)

    // Rule 5: Spend anomaly
    const r5 = checkHighSpendWithLowROI(entry)
    if (r5) recommendations.push(r5)
  }

  // Rule 6: Overlapping tools
  const overlapRecs = checkOverlappingTools(enabledTools)
  recommendations.push(...overlapRecs)

  // Deduplicate by toolId + type
  const seen = new Set<string>()
  const dedupedRecs = recommendations.filter((r) => {
    const key = `${r.toolId}:${r.type}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  const totalMonthlySavings = dedupedRecs.reduce((acc, r) => acc + r.estimatedSavings, 0)
  const totalAnnualSavings = totalMonthlySavings * 12
  const totalSpend = enabledTools.reduce((acc, t) => acc + t.monthlySpend, 0)
  const optimizationScore = calculateScore(totalSpend, totalMonthlySavings, dedupedRecs)

  return {
    id: nanoid(10),
    formData,
    recommendations: dedupedRecs.sort((a, b) => b.estimatedSavings - a.estimatedSavings),
    totalMonthlySavings,
    totalAnnualSavings,
    optimizationScore,
    createdAt: new Date().toISOString(),
  }
}
