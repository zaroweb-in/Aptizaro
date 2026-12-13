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
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center',
        className,
      )}
    >
      <Loader2
        className="size-5 animate-spin text-[var(--accent-text)] motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-sm font-normal text-[var(--text-muted)]">{label}</p>
    </div>
  )
}
