import { cn } from '@/lib/utils/cn'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

export interface GameTimerProps {
  secondsRemaining: number
  totalDurationSeconds: number
  isActive: boolean
  className?: string
}

const RING_RADIUS = 14
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function GameTimer({
  secondsRemaining,
  totalDurationSeconds,
  isActive,
  className,
}: GameTimerProps) {
  const clampedSeconds = Math.max(0, secondsRemaining)
  const ratio =
    totalDurationSeconds > 0 ? Math.max(0, Math.min(1, clampedSeconds / totalDurationSeconds)) : 0
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio)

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
        'inline-flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-sm font-bold tabular-nums transition-colors',
        isCritical
          ? 'animate-pulse border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)] motion-reduce:animate-none'
          : isLow
            ? 'border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] text-[var(--az-warning-ink)]'
            : 'border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] text-[var(--az-text)]',
        className,
      )}
    >
      <svg className="size-8 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="3.2"
          className="stroke-[var(--az-border-strong)]"
        />
        <circle
          cx="18"
          cy="18"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={strokeDashoffset}
          className={cn(
            'transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none',
            isCritical
              ? 'stroke-red-500'
              : isLow
                ? 'stroke-amber-500'
                : 'stroke-[var(--az-chartreuse-ink)]',
          )}
        />
      </svg>

      <div className="leading-tight">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
          Timer
        </span>
        <span className="text-sm font-extrabold tracking-tight">
          {formatDurationSeconds(clampedSeconds)}
        </span>
      </div>
    </div>
  )
}
