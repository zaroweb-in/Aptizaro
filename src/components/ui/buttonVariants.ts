import { cn } from '@/lib/utils/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

export function buttonVariants({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}): string {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-md font-sans font-medium tracking-[-0.01em] transition-all duration-150 active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:pointer-events-none disabled:opacity-45'

  const variants: Record<ButtonVariant, string> = {
    primary:
      'border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-90',
    secondary:
      'border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)] hover:border-[var(--text-muted)]',
    outline:
      'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]',
    ghost: 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
  }

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-sm',
  }

  return cn(base, variants[variant], sizes[size], className)
}
