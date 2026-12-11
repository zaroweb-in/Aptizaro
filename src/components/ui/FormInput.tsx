import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export interface FormInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id?: string
  label: string
  error?: string | null
  hint?: string
  rightSlot?: ReactNode
}

export function FormInput({
  id: providedId,
  label,
  error,
  hint,
  rightSlot,
  className,
  ...props
}: FormInputProps) {
  const generatedId = useId()
  const inputId = providedId ?? generatedId
  const errorId = `${inputId}-error`
  const hintId = `${inputId}-hint`

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full rounded-xl border bg-[var(--az-surface-inset)] px-4 py-3 text-sm text-[var(--az-text)] placeholder:text-[var(--az-text-muted)] transition focus:bg-[var(--az-surface)] focus:outline-none focus:ring-2',
            error
              ? 'border-[var(--az-danger-border)] focus:border-[var(--az-danger-ink)] focus:ring-[var(--az-danger-bg)]'
              : 'border-[var(--az-border-strong)] focus:border-[var(--az-lavender)] focus:ring-[var(--az-lavender-tint)]',
            rightSlot && 'pr-11',
            className,
          )}
          {...props}
        />
        {rightSlot && (
          <div className="absolute inset-y-0 right-2 flex items-center">{rightSlot}</div>
        )}
      </div>

      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--az-text-muted)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--az-danger-ink)]">
          {error}
        </p>
      )}
    </div>
  )
}
