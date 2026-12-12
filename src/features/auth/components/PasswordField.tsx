import { useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { FormInput } from '@/components/ui/FormInput'

export interface PasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'id'
> {
  id?: string
  label: string
  error?: string | null
  hint?: string
}

export function PasswordField({ label, error, hint, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <FormInput
      {...props}
      label={label}
      error={error}
      hint={hint}
      type={visible ? 'text' : 'password'}
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="grid size-8 place-items-center rounded-lg text-[var(--az-text-muted)] transition hover:bg-[var(--az-lavender-tint)] hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      }
    />
  )
}
