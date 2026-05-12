import { describe, it, expect } from 'vitest'
import { runAuditEngine } from '@/utils/auditEngine'
import type { AuditFormData, ToolEntry } from '@/types'

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeEntry(toolId: ToolEntry['toolId'], overrides: Partial<ToolEntry> = {}): ToolEntry {
  return {
    toolId,
    planId: overrides.planId ?? 'cursor-pro',
    monthlySpend: overrides.monthlySpend ?? 20,
    seats: overrides.seats ?? 1,
    enabled: overrides.enabled ?? true,
    ...overrides,
  }
}

function makeForm(overrides: Partial<AuditFormData> = {}): AuditFormData {
  return {
    tools: [],
    teamSize: 5,
    useCase: 'coding',
    ...overrides,
  }
}

// ─── tests ────────────────────────────────────────────────────────────────────

describe('runAuditEngine', () => {
  describe('disabled tools', () => {
    it('ignores disabled tool entries', () => {
      const form = makeForm({
        tools: [makeEntry('cursor', { enabled: false, monthlySpend: 200 })],
      })
      const result = runAuditEngine(form)
      expect(result.recommendations).toHaveLength(0)
      expect(result.totalMonthlySavings).toBe(0)
    })
  })

  describe('team plan for small team', () => {
    it('flags cursor-business for solo dev', () => {
      const form = makeForm({
        teamSize: 1,
        tools: [
          makeEntry('cursor', {
            planId: 'cursor-business',
            monthlySpend: 40,
            seats: 1,
          }),
        ],
      })
      const result = runAuditEngine(form)
      const rec = result.recommendations.find((r) => r.toolId === 'cursor')
      expect(rec).toBeDefined()
      expect(rec?.type).toBe('downgrade-plan')
      expect(rec?.estimatedSavings).toBeGreaterThan(0)
    })

    it('does not flag pro plan for small team', () => {
      const form = makeForm({
        teamSize: 1,
        tools: [
          makeEntry('cursor', {
            planId: 'cursor-pro',
            monthlySpend: 20,
            seats: 1,
          }),
        ],
      })
      const result = runAuditEngine(form)
      const downgradeRecs = result.recommendations.filter(
        (r) => r.toolId === 'cursor' && r.type === 'downgrade-plan',
      )
      expect(downgradeRecs).toHaveLength(0)
    })
  })

  describe('enterprise plan for small team', () => {
    it('flags chatgpt-enterprise for a 5-person team', () => {
      const form = makeForm({
        teamSize: 5,
        tools: [
          makeEntry('chatgpt', {
            planId: 'chatgpt-enterprise',
            monthlySpend: 300,
            seats: 5,
          }),
        ],
      })
      const result = runAuditEngine(form)
      const rec = result.recommendations.find(
        (r) => r.toolId === 'chatgpt' && r.type === 'downgrade-plan',
      )
      expect(rec).toBeDefined()
      expect(rec?.estimatedSavings).toBeGreaterThan(0)
    })
  })

  describe('overlapping tools', () => {
    it('detects cursor + github-copilot overlap', () => {
      const form = makeForm({
        tools: [
          makeEntry('cursor', { planId: 'cursor-pro', monthlySpend: 20, seats: 1 }),
          makeEntry('github-copilot', { planId: 'copilot-individual', monthlySpend: 10, seats: 1 }),
        ],
      })
      const result = runAuditEngine(form)
      const overlapRec = result.recommendations.find((r) => r.type === 'consolidate')
      expect(overlapRec).toBeDefined()
    })

    it('does not flag a single IDE tool', () => {
      const form = makeForm({
        tools: [makeEntry('cursor', { planId: 'cursor-pro', monthlySpend: 20, seats: 1 })],
      })
      const result = runAuditEngine(form)
      const overlapRec = result.recommendations.find((r) => r.type === 'consolidate')
      expect(overlapRec).toBeUndefined()
    })
  })

  describe('seat right-sizing', () => {
    it('flags over-allocated seats', () => {
      const form = makeForm({
        teamSize: 3,
        tools: [
          makeEntry('cursor', {
            planId: 'cursor-pro',
            monthlySpend: 200,
            seats: 10,
          }),
        ],
      })
      const result = runAuditEngine(form)
      const rec = result.recommendations.find((r) => r.type === 'right-size-seats')
      expect(rec).toBeDefined()
      expect(rec?.estimatedSavings).toBeGreaterThan(0)
    })
  })

  describe('api vs subscription', () => {
    it('suggests API for heavy chatgpt usage across 5+ seats', () => {
      const form = makeForm({
        teamSize: 10,
        tools: [
          makeEntry('chatgpt', {
            planId: 'chatgpt-team',
            monthlySpend: 300,
            seats: 10,
          }),
        ],
      })
      const result = runAuditEngine(form)
      const rec = result.recommendations.find((r) => r.type === 'switch-to-api')
      expect(rec).toBeDefined()
    })
  })

  describe('savings calculations', () => {
    it('totalAnnualSavings is 12x totalMonthlySavings', () => {
      const form = makeForm({
        teamSize: 1,
        tools: [
          makeEntry('cursor', {
            planId: 'cursor-business',
            monthlySpend: 40,
            seats: 1,
          }),
        ],
      })
      const result = runAuditEngine(form)
      expect(result.totalAnnualSavings).toBe(result.totalMonthlySavings * 12)
    })

    it('returns zero savings for optimal stack', () => {
      const form = makeForm({
        teamSize: 1,
        tools: [
          makeEntry('cursor', {
            planId: 'cursor-pro',
            monthlySpend: 20,
            seats: 1,
          }),
        ],
      })
      const result = runAuditEngine(form)
      expect(result.totalMonthlySavings).toBe(0)
    })
  })

  describe('optimization score', () => {
    it('returns 100 for empty tools', () => {
      const result = runAuditEngine(makeForm({ tools: [] }))
      expect(result.optimizationScore).toBe(100)
    })

    it('returns a score between 0 and 100', () => {
      const form = makeForm({
        teamSize: 2,
        tools: [
          makeEntry('cursor', { planId: 'cursor-business', monthlySpend: 80, seats: 2 }),
          makeEntry('github-copilot', { planId: 'copilot-business', monthlySpend: 38, seats: 2 }),
          makeEntry('chatgpt', { planId: 'chatgpt-team', monthlySpend: 60, seats: 2 }),
          makeEntry('claude', { planId: 'claude-team', monthlySpend: 60, seats: 2 }),
        ],
      })
      const result = runAuditEngine(form)
      expect(result.optimizationScore).toBeGreaterThanOrEqual(0)
      expect(result.optimizationScore).toBeLessThanOrEqual(100)
    })
  })

  describe('deduplication', () => {
    it('does not produce duplicate recommendations for same toolId+type', () => {
      const form = makeForm({
        teamSize: 1,
        tools: [
          makeEntry('cursor', { planId: 'cursor-business', monthlySpend: 40, seats: 1 }),
        ],
      })
      const result = runAuditEngine(form)
      const seen = new Set<string>()
      for (const rec of result.recommendations) {
        const key = `${rec.toolId}:${rec.type}`
        expect(seen.has(key)).toBe(false)
        seen.add(key)
      }
    })
  })

  describe('edge cases', () => {
    it('handles zero monthlySpend without crashing', () => {
      const form = makeForm({
        tools: [makeEntry('cursor', { monthlySpend: 0, seats: 1 })],
      })
      expect(() => runAuditEngine(form)).not.toThrow()
    })

    it('handles very large seat counts', () => {
      const form = makeForm({
        teamSize: 5,
        tools: [makeEntry('cursor', { planId: 'cursor-pro', monthlySpend: 2000, seats: 100 })],
      })
      const result = runAuditEngine(form)
      expect(result.totalMonthlySavings).toBeGreaterThan(0)
    })

    it('handles all tools disabled', () => {
      const form = makeForm({
        tools: TOOL_IDS.map((id) =>
          makeEntry(id as ToolEntry['toolId'], { enabled: false, monthlySpend: 500 }),
        ),
      })
      const result = runAuditEngine(form)
      expect(result.totalMonthlySavings).toBe(0)
      expect(result.optimizationScore).toBe(100)
    })
  })
})

const TOOL_IDS = [
  'cursor',
  'github-copilot',
  'claude',
  'chatgpt',
  'anthropic-api',
  'openai-api',
  'gemini',
  'windsurf',
]
