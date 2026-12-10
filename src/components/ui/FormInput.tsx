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
        className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full rounded-xl border bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 transition focus:outline-none focus:ring-2',
            error
              ? 'border-rose-400/70 focus:border-rose-400 focus:ring-rose-400/30'
              : 'border-white/10 focus:border-lime-300 focus:ring-lime-300/30',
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
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
