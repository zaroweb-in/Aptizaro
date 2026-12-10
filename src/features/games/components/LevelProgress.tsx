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
                    ? cn(band.badgeClass, 'font-extrabold shadow-sm ring-1 ring-white/25')
                    : isReached
                      ? 'border-white/15 bg-white/10 text-slate-200'
                      : 'border-white/5 bg-white/[0.03] text-slate-500',
                )}
              >
                {band.shortLabel}
              </span>
              {index < difficultyBands.length - 1 && (
                <ArrowRight className="size-3 text-slate-600" aria-hidden="true" />
              )}
            </span>
          )
        })}
      </div>

      <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-300">
        <span>
          Completed: <strong className="text-white">{levelsCompleted}</strong>{' '}
          {levelsCompleted === 1 ? 'level' : 'levels'}
        </span>
        {highestLevelSaved !== undefined && highestLevelSaved > 1 && (
          <span className="text-cyan-200">Personal best level: {highestLevelSaved}</span>
        )}
      </div>

      <p className="sr-only">
        Current level {levelNumber}: {difficultyBands[activeIndex]?.label ?? 'Easy'}
      </p>
    </div>
  )
}
