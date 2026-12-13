import { cn } from '@/lib/utils/cn'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

export interface GameTimerProps {
  secondsRemaining: number
  totalDurationSeconds: number
  isActive: boolean
  className?: string
}

export function GameTimer({
  secondsRemaining,
  totalDurationSeconds,
  isActive,
  className,
}: GameTimerProps) {
  const clampedSeconds = Math.max(0, secondsRemaining)
  const ratio =
    totalDurationSeconds > 0 ? Math.max(0, Math.min(1, clampedSeconds / totalDurationSeconds)) : 0
  const percent = Math.round(ratio * 100)

  const lowThreshold = Math.min(60, Math.max(20, Math.round(totalDurationSeconds * 0.15)))
  const isCritical = isActive && clampedSeconds <= 10
  const isLow = isActive && clampedSeconds > 10 && clampedSeconds <= lowThreshold

  const statusState = isCritical ? 'critical' : isLow ? 'low' : 'normal'

  return (
    <div
      role="timer"
      data-timer-state={statusState}
      aria-label={`Time remaining: ${clampedSeconds} seconds`}
      className={cn(
        'min-w-[116px] rounded-md border px-3 py-1.5 font-mono tabular-nums transition-colors motion-reduce:animate-none',
        isCritical
          ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
          : isLow
            ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]',
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
          Timer
        </span>
        <span className="text-sm font-medium tracking-tight">
          {formatDurationSeconds(clampedSeconds)}
        </span>
      </div>
      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className={cn(
            'h-full transition-[width] duration-1000 ease-linear motion-reduce:transition-none',
            isCritical
              ? 'bg-[var(--danger)]'
              : isLow
                ? 'bg-[var(--warning)]'
                : 'bg-[var(--accent)]',
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
