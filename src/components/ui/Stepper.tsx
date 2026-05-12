import { Check } from 'lucide-react'
import { cn } from '@/utils/helpers'

interface Step {
  id: number
  label: string
  description?: string
}

interface StepperProps {
  steps: Step[]
  currentStep: number
  className?: string
}

export function Stepper({ steps, currentStep, className }: StepperProps) {
  return (
    <nav
      aria-label="Progress steps"
      className={cn('flex items-center', className)}
    >
      {steps.map((step, idx) => {
        const isCompleted = step.id < currentStep
        const isCurrent = step.id === currentStep
        const isUpcoming = step.id > currentStep
        const isLast = idx === steps.length - 1

        return (
          <div key={step.id} className="flex items-center flex-1">
            {/* Step indicator */}
            <div className="flex flex-col items-center gap-1">
              <div
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                  'text-sm font-semibold border-2 transition-all duration-300',
                  isCompleted &&
                    'bg-brand-600 border-brand-600 text-white',
                  isCurrent &&
                    'bg-surface-900 border-brand-500 text-brand-400 shadow-[0_0_12px_rgba(99,102,241,0.4)]',
                  isUpcoming && 'bg-surface-900 border-surface-700 text-surface-500',
                )}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <span>{step.id}</span>
                )}
              </div>
              <span
                className={cn(
                  'hidden sm:block text-xs font-medium whitespace-nowrap',
                  isCurrent && 'text-white',
                  isCompleted && 'text-brand-400',
                  isUpcoming && 'text-surface-500',
                )}
              >
                {step.label}
              </span>
            </div>

            {/* Connector */}
            {!isLast && (
              <div
                className={cn(
                  'flex-1 h-px mx-2 mt-[-10px] transition-colors duration-300',
                  isCompleted ? 'bg-brand-600' : 'bg-surface-800',
                )}
                aria-hidden="true"
              />
            )}
          </div>
        )
      })}
    </nav>
  )
}
