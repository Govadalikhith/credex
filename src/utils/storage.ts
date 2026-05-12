import type { AuditFormData } from '@/types'

const STORAGE_KEY = 'ai-spend-audit:form-draft'
const RESULTS_KEY = 'ai-spend-audit:results'

export function saveDraft(data: Partial<AuditFormData>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // storage may be unavailable
  }
}

export function loadDraft(): Partial<AuditFormData> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Partial<AuditFormData>) : null
  } catch {
    return null
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // noop
  }
}

export function saveResults(data: unknown): void {
  try {
    localStorage.setItem(RESULTS_KEY, JSON.stringify(data))
  } catch {
    // noop
  }
}

export function loadResults<T>(): T | null {
  try {
    const raw = localStorage.getItem(RESULTS_KEY)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
