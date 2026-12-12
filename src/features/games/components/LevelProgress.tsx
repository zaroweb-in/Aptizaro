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

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5', className)}>
      <div
        aria-label="Automatic difficulty progression stages"
        className="flex flex-wrap items-center gap-1 text-[11px] font-semibold"
      >
        {difficultyBands.map((band, index) => {
          const isCurrent = band.id === difficultyBandId
          const isReached = index < activeIndex
          return (
            <span key={band.id} className="inline-flex items-center gap-1">
              <span
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'rounded-md border px-1.5 py-0.5 select-none',
                  isCurrent
                    ? cn(band.badgeClass, 'font-bold ring-1 ring-[var(--az-chartreuse)]')
                    : isReached
                      ? 'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]'
                      : 'border-[var(--az-border)] bg-[var(--az-surface-inset)] text-[var(--az-text-muted)]',
                )}
              >
                {band.shortLabel}
              </span>
              {index < difficultyBands.length - 1 && (
                <ArrowRight className="size-3 text-[var(--az-text-muted)]" aria-hidden="true" />
              )}
            </span>
          )
        })}
      </div>

      <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--az-text-muted)]">
        <span>
          Completed: <strong className="text-[var(--az-text)]">{levelsCompleted}</strong>{' '}
          {levelsCompleted === 1 ? 'level' : 'levels'}
        </span>
        {highestLevelSaved !== undefined && highestLevelSaved > 1 && (
          <span className="text-[var(--az-lavender-ink)]">
            Personal best level: {highestLevelSaved}
          </span>
        )}
      </div>

      <p className="sr-only">
        Current level {levelNumber}: {difficultyBands[activeIndex]?.label ?? 'Easy'}
      </p>
    </div>
  )
}
