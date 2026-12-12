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
  md: 'p-5',
  lg: 'p-6 sm:p-8',
} as const

const surfaceStyles: Record<CardSurface, string> = {
  default:
    'border-[var(--az-border)] bg-[var(--az-surface)] text-[var(--az-text)] shadow-[var(--az-shadow)]',
  glass: 'az-glass text-[var(--az-text)]',
  lavender: 'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-text)]',
  dark: 'border-white/12 bg-[#191919] text-white shadow-[0_24px_56px_-24px_rgba(0,0,0,0.75)]',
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
        'rounded-2xl border',
        surfaceStyles[surface],
        interactive &&
          'transition duration-200 hover:-translate-y-0.5 hover:border-[var(--az-lavender)]',
        paddingStyles[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
