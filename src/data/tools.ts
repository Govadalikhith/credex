import type { ToolConfig } from '@/types'

export const TOOLS: ToolConfig[] = [
  {
    id: 'cursor',
    name: 'Cursor',
    logo: '⚡',
    category: 'ide',
    overlaps: ['github-copilot', 'windsurf'],
    plans: [
      { id: 'cursor-free', name: 'Free', monthlyPrice: 0, seats: 'per-seat', description: '2000 completions/month' },
      { id: 'cursor-pro', name: 'Pro', monthlyPrice: 20, seats: 'per-seat', description: 'Unlimited completions, GPT-4' },
      { id: 'cursor-business', name: 'Business', monthlyPrice: 40, seats: 'per-seat', description: 'Team features, SSO, analytics' },
    ],
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    logo: '🐙',
    category: 'ide',
    overlaps: ['cursor', 'windsurf'],
    plans: [
      { id: 'copilot-individual', name: 'Individual', monthlyPrice: 10, seats: 'per-seat', description: 'Code completion & chat' },
      { id: 'copilot-business', name: 'Business', monthlyPrice: 19, seats: 'per-seat', description: 'Policy management, audit logs' },
      { id: 'copilot-enterprise', name: 'Enterprise', monthlyPrice: 39, seats: 'per-seat', description: 'Personalization, security' },
    ],
  },
  {
    id: 'claude',
    name: 'Claude',
    logo: '🧠',
    category: 'chat',
    overlaps: ['chatgpt', 'gemini'],
    plans: [
      { id: 'claude-free', name: 'Free', monthlyPrice: 0, seats: 'flat', description: 'Limited Claude access' },
      { id: 'claude-pro', name: 'Pro', monthlyPrice: 20, seats: 'per-seat', description: 'Unlimited Claude 3.5 Sonnet' },
      { id: 'claude-team', name: 'Team', monthlyPrice: 30, seats: 'per-seat', description: 'Shared workspace, admin tools' },
    ],
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    logo: '💬',
    category: 'chat',
    overlaps: ['claude', 'gemini'],
    plans: [
      { id: 'chatgpt-free', name: 'Free', monthlyPrice: 0, seats: 'flat', description: 'GPT-3.5 access' },
      { id: 'chatgpt-plus', name: 'Plus', monthlyPrice: 20, seats: 'per-seat', description: 'GPT-4o, advanced features' },
      { id: 'chatgpt-team', name: 'Team', monthlyPrice: 30, seats: 'per-seat', description: 'Shared workspace, admin panel' },
      { id: 'chatgpt-enterprise', name: 'Enterprise', monthlyPrice: 60, seats: 'per-seat', description: 'Custom pricing, security' },
    ],
  },
  {
    id: 'anthropic-api',
    name: 'Anthropic API',
    logo: '🔬',
    category: 'api',
    overlaps: ['openai-api'],
    plans: [
      { id: 'anthropic-pay-as-you-go', name: 'Pay-as-you-go', monthlyPrice: 0, seats: 'usage', description: '$3–$15 per million tokens' },
      { id: 'anthropic-credits', name: 'Prepaid Credits', monthlyPrice: 0, seats: 'usage', description: 'Discounted rate with credits' },
    ],
  },
  {
    id: 'openai-api',
    name: 'OpenAI API',
    logo: '🤖',
    category: 'api',
    overlaps: ['anthropic-api'],
    plans: [
      { id: 'openai-pay-as-you-go', name: 'Pay-as-you-go', monthlyPrice: 0, seats: 'usage', description: '$0.15–$15 per million tokens' },
      { id: 'openai-prepaid', name: 'Prepaid Credits', monthlyPrice: 0, seats: 'usage', description: 'No expiry, same rate' },
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    logo: '✨',
    category: 'chat',
    overlaps: ['claude', 'chatgpt'],
    plans: [
      { id: 'gemini-free', name: 'Free', monthlyPrice: 0, seats: 'flat', description: 'Gemini 1.5 Flash access' },
      { id: 'gemini-advanced', name: 'Advanced', monthlyPrice: 20, seats: 'per-seat', description: 'Gemini Ultra, workspace integration' },
      { id: 'gemini-business', name: 'Business', monthlyPrice: 30, seats: 'per-seat', description: 'Admin controls, data protection' },
    ],
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    logo: '🌊',
    category: 'ide',
    overlaps: ['cursor', 'github-copilot'],
    plans: [
      { id: 'windsurf-free', name: 'Free', monthlyPrice: 0, seats: 'per-seat', description: '5 flows, 10 credits/day' },
      { id: 'windsurf-pro', name: 'Pro', monthlyPrice: 15, seats: 'per-seat', description: 'Unlimited flows, priority access' },
      { id: 'windsurf-teams', name: 'Teams', monthlyPrice: 30, seats: 'per-seat', description: 'Team management, SSO' },
    ],
  },
]

export const TOOL_MAP = new Map(TOOLS.map((t) => [t.id, t]))

export const USE_CASES = [
  { value: 'coding', label: 'Software Development', icon: '💻' },
  { value: 'writing', label: 'Content & Writing', icon: '✍️' },
  { value: 'research', label: 'Research & Analysis', icon: '🔍' },
  { value: 'mixed', label: 'Mixed Usage', icon: '🔀' },
  { value: 'data-analysis', label: 'Data Analysis', icon: '📊' },
] as const
