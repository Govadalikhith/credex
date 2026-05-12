import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, decimals = 0): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n)
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str
  return str.slice(0, maxLength - 3) + '...'
}

export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export function scoreLabel(score: number): {
  label: string
  color: string
  bg: string
} {
  if (score >= 85) return { label: 'Excellent', color: 'text-green-400', bg: 'bg-green-500/10' }
  if (score >= 70) return { label: 'Good', color: 'text-blue-400', bg: 'bg-blue-500/10' }
  if (score >= 50) return { label: 'Fair', color: 'text-yellow-400', bg: 'bg-yellow-500/10' }
  return { label: 'Poor', color: 'text-red-400', bg: 'bg-red-500/10' }
}

export function priorityColor(priority: 'high' | 'medium' | 'low'): string {
  switch (priority) {
    case 'high':
      return 'text-red-400 bg-red-500/10 border-red-500/20'
    case 'medium':
      return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'
    case 'low':
      return 'text-blue-400 bg-blue-500/10 border-blue-500/20'
  }
}
