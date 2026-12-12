import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export type BadgeVariant = 'brand' | 'neutral' | 'info' | 'warning' | 'success'
export type BadgeSize = 'sm' | 'md'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  children: ReactNode
}

const variantStyles: Record<BadgeVariant, string> = {
  brand:
    'border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]',
  neutral: 'border-[var(--az-border)] bg-[var(--az-surface-elevated)] text-[var(--az-text-muted)]',
  info: 'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
  warning:
    'border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] text-[var(--az-warning-ink)]',
  success:
    'border-[var(--az-success-border)] bg-[var(--az-success-bg)] text-[var(--az-success-ink)]',
}

const sizeStyles: Record<BadgeSize, string> = {
  sm: 'px-2.5 py-0.5 text-[11px]',
  md: 'px-3.5 py-1.5 text-xs',
}

export function Badge({
  variant = 'neutral',
  size = 'sm',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
