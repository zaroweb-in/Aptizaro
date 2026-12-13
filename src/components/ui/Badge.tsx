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
  brand: 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]',
  neutral: 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text-muted)]',
  info: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
  warning: 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]',
  success: 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]',
}

const sizeStyles: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-3 py-1 text-xs',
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
        'inline-flex items-center gap-1.5 rounded border font-mono font-medium',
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
