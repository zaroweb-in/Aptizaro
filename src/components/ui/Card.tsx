import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export type CardSurface = 'default' | 'glass' | 'lavender' | 'dark'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean
  surface?: CardSurface
  padding?: 'none' | 'sm' | 'md' | 'lg'
  children: ReactNode
}

const paddingStyles = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-6 sm:p-8',
} as const

const surfaceStyles: Record<CardSurface, string> = {
  default: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
  glass: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
  lavender: 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]',
  dark: 'border-[#262626] bg-[#141414] text-[#F4F1EA]',
}

export function Card({
  interactive = false,
  surface = 'default',
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border',
        surfaceStyles[surface],
        interactive &&
          'transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] active:translate-y-0 motion-reduce:hover:translate-y-0',
        paddingStyles[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
