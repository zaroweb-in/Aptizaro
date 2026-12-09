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
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">{eyebrow}</p>
        )}
        <HeadingTag
          className={cn(
            'mt-3 font-black tracking-tight text-slate-50',
            HeadingTag === 'h1' ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl',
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
                'max-w-md text-sm leading-6 text-slate-400',
                isCentered && 'text-center',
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
