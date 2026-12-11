import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

export interface EmptyStateProps {
  title: string
  description: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'az-glass flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center',
        className,
      )}
    >
      <div className="grid size-12 place-items-center rounded-2xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]">
        {icon ?? <Inbox className="size-5" aria-hidden="true" />}
      </div>
      <h3 className="mt-4 font-display text-xl font-bold text-[var(--az-text)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-[var(--az-text-muted)]">{description}</p>
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}
