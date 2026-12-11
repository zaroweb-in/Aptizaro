import type { ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export interface SectionHeadingProps {
  eyebrow?: string
  title: string
  description?: string
  align?: 'left' | 'center'
  as?: 'h1' | 'h2'
  action?: ReactNode
  className?: string
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  as: HeadingTag = 'h2',
  action,
  className,
}: SectionHeadingProps) {
  const isCentered = align === 'center'

  return (
    <div
      className={cn(
        'flex flex-col gap-5',
        !isCentered && 'sm:flex-row sm:items-end sm:justify-between',
        isCentered && 'mx-auto max-w-2xl items-center text-center',
        className,
      )}
    >
      <div className={cn(isCentered && 'flex flex-col items-center')}>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--az-lavender-ink)]">
            {eyebrow}
          </p>
        )}
        <HeadingTag
          className={cn(
            'mt-2.5 font-display font-bold tracking-[-0.02em] text-[var(--az-text)]',
            HeadingTag === 'h1'
              ? 'text-4xl leading-[1.06] sm:text-5xl'
              : 'text-3xl leading-[1.1] sm:text-4xl',
          )}
        >
          {title}
        </HeadingTag>
      </div>
      {(description || action) && (
        <div className={cn('flex flex-col gap-3', isCentered ? 'items-center' : 'sm:items-end')}>
          {description && (
            <p
              className={cn(
                'max-w-md font-editorial text-base leading-6 text-[var(--az-text-muted)]',
                isCentered ? 'text-center' : 'sm:text-right',
              )}
            >
              {description}
            </p>
          )}
          {action}
        </div>
      )}
    </div>
  )
}
