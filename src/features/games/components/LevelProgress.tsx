import { ArrowRight } from 'lucide-react'
import {
  ENDLESS_DIFFICULTY_BANDS,
  type EndlessDifficultyBand,
} from '@/features/games/services/difficultyScalingEngine'
import type { EndlessDifficultyBandId } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface LevelProgressProps {
  levelNumber: number
  difficultyBandId: EndlessDifficultyBandId
  levelsCompleted: number
  highestLevelSaved?: number
  difficultyBands?: readonly EndlessDifficultyBand[]
  className?: string
}

export function LevelProgress({
  levelNumber,
  difficultyBandId,
  levelsCompleted,
  highestLevelSaved,
  difficultyBands = ENDLESS_DIFFICULTY_BANDS,
  className,
}: LevelProgressProps) {
  const activeIndex = difficultyBands.findIndex((b) => b.id === difficultyBandId)
  const progressPercent =
    difficultyBands.length > 0
      ? Math.round(((Math.max(0, activeIndex) + 1) / difficultyBands.length) * 100)
      : 0

  return (
    <div className={cn('space-y-2', className)}>
      <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-300 motion-reduce:transition-none"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <div
          aria-label="Automatic difficulty progression stages"
          className="flex flex-wrap items-center gap-1 font-mono text-[11px] font-medium"
        >
          {difficultyBands.map((band, index) => {
            const isCurrent = band.id === difficultyBandId
            const isReached = index < activeIndex
            return (
              <span key={band.id} className="inline-flex items-center gap-1">
                <span
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(
                    'select-none rounded border px-1.5 py-0.5',
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent-tint)] font-medium text-[var(--accent-text)]'
                      : isReached
                        ? 'border-[var(--border-strong)] bg-[var(--surface-hover)] text-[var(--text)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]',
                  )}
                >
                  {band.shortLabel}
                </span>
                {index < difficultyBands.length - 1 && (
                  <ArrowRight className="size-3 text-[var(--text-muted)]" aria-hidden="true" />
                )}
              </span>
            )
          })}
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
          <span>
            Completed: <strong className="text-[var(--text)]">{levelsCompleted}</strong>{' '}
            {levelsCompleted === 1 ? 'level' : 'levels'}
          </span>
          {highestLevelSaved !== undefined && highestLevelSaved > 1 && (
            <span className="text-[var(--accent-text)]">Best level: {highestLevelSaved}</span>
          )}
        </div>

        <p className="sr-only">
          Current level {levelNumber}: {difficultyBands[activeIndex]?.label ?? 'Easy'}
        </p>
      </div>
    </div>
  )
}
