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
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--az-chartreuse)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-bg)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]'

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--az-chartreuse)] text-[var(--az-cta-ink)] font-bold shadow-[0_12px_28px_-14px_rgba(212,255,63,0.55)] hover:-translate-y-0.5 hover:brightness-95',
    secondary:
      'border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)] hover:bg-[var(--az-lavender)] hover:text-[#0B0B0B]',
    outline:
      'border border-[var(--az-border-strong)] bg-[var(--az-surface)] text-[var(--az-text)] hover:border-[var(--az-lavender)]',
    ghost:
      'text-[var(--az-text-muted)] hover:bg-[var(--az-lavender-tint)] hover:text-[var(--az-text)]',
  }

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-4 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-sm',
  }

  return cn(base, variants[variant], sizes[size], className)
}
