import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

export interface LoadingStateProps {
  label?: string
  className?: string
}

export function LoadingState({ label = 'Loading...', className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'az-glass flex flex-col items-center justify-center gap-3 rounded-2xl px-6 py-12 text-center',
        className,
      )}
    >
      <Loader2 className="size-6 animate-spin text-[var(--az-lavender)]" aria-hidden="true" />
      <p className="text-sm font-medium text-[var(--az-text-muted)]">{label}</p>
    </div>
  )
}
