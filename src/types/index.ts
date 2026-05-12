// Core tool definition
export type ToolId =
  | 'cursor'
  | 'github-copilot'
  | 'claude'
  | 'chatgpt'
  | 'anthropic-api'
  | 'openai-api'
  | 'gemini'
  | 'windsurf'

export type UseCase =
  | 'coding'
  | 'writing'
  | 'research'
  | 'mixed'
  | 'data-analysis'

export interface ToolPlan {
  id: string
  name: string
  monthlyPrice: number
  annualPrice?: number
  seats?: 'per-seat' | 'flat' | 'usage'
  description: string
}

export interface ToolConfig {
  id: ToolId
  name: string
  logo: string
  category: 'ide' | 'chat' | 'api'
  plans: ToolPlan[]
  overlaps?: ToolId[]
}

// Form state
export interface ToolEntry {
  toolId: ToolId
  planId: string
  monthlySpend: number
  seats: number
  enabled: boolean
}

export interface AuditFormData {
  tools: ToolEntry[]
  teamSize: number
  useCase: UseCase
}

// Audit engine types
export type RecommendationType =
  | 'downgrade-plan'
  | 'remove-tool'
  | 'switch-to-api'
  | 'consolidate'
  | 'right-size-seats'
  | 'optimize'

export interface Recommendation {
  toolId: ToolId
  toolName: string
  type: RecommendationType
  currentSpend: number
  suggestedAction: string
  estimatedSavings: number
  explanation: string
  priority: 'high' | 'medium' | 'low'
  alternativePlan?: string
}

export interface AuditResult {
  id: string
  formData: AuditFormData
  recommendations: Recommendation[]
  totalMonthlySavings: number
  totalAnnualSavings: number
  optimizationScore: number
  createdAt: string
  aiSummary?: string
}

// Database types
export interface DbAudit {
  id: string
  form_data: AuditFormData
  recommendations: Recommendation[]
  total_monthly_savings: number
  total_annual_savings: number
  optimization_score: number
  ai_summary: string | null
  created_at: string
}

export interface DbLead {
  id: string
  audit_id: string
  email: string
  company_name: string | null
  role: string | null
  created_at: string
}

export interface DbSharedReport {
  id: string
  audit_id: string
  slug: string
  created_at: string
}

// Lead capture
export interface LeadFormData {
  email: string
  companyName?: string
  role?: string
  honeypot?: string
}
