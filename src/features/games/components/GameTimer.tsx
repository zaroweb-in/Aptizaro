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
        'inline-flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-sm font-extrabold tabular-nums backdrop-blur-md transition-colors',
        isCritical
          ? 'animate-pulse border-rose-400/50 bg-rose-500/20 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.3)] motion-reduce:animate-none'
          : isLow
            ? 'border-orange-400/50 bg-orange-500/15 text-orange-200 shadow-[0_0_16px_rgba(249,115,22,0.2)]'
            : 'border-indigo-300/25 bg-white/[0.06] text-slate-100',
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
          className="stroke-white/15"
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
            isCritical ? 'stroke-rose-400' : isLow ? 'stroke-orange-400' : 'stroke-lime-300',
          )}
        />
      </svg>

      <div className="leading-tight">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-300/80">
          Timer
        </span>
        <span className="text-sm font-black tracking-tight">
          {formatDurationSeconds(clampedSeconds)}
        </span>
      </div>
    </div>
  )
}
