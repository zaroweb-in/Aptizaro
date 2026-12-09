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
        'flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-slate-900/70 px-6 py-12 text-center',
        className,
      )}
    >
      <Loader2 className="size-6 animate-spin text-lime-300" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-300">{label}</p>
    </div>
  )
}
