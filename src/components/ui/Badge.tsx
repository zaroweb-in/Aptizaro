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
  brand: 'border-lime-300/25 bg-lime-300/10 text-lime-200',
  neutral: 'border-white/10 bg-white/5 text-slate-300',
  info: 'border-cyan-300/25 bg-cyan-300/10 text-cyan-200',
  warning: 'border-amber-300/25 bg-amber-300/10 text-amber-200',
  success: 'border-emerald-300/25 bg-emerald-300/10 text-emerald-200',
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
