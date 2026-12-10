import { HelpCircle } from 'lucide-react'
import { GameScore } from '@/features/games/components/GameScore'
import { GameTimer } from '@/features/games/components/GameTimer'
import { LevelProgress } from '@/features/games/components/LevelProgress'
import {
  ENDLESS_DIFFICULTY_BANDS,
  getDifficultyBandForLevel,
  type EndlessDifficultyBand,
} from '@/features/games/services/difficultyScalingEngine'
import type { GameLifecycleState } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface GameHeaderProps {
  title: string
  category: string
  levelNumber: number
  levelsCompleted: number
  highestLevelSaved?: number
  secondsRemaining: number
  totalDurationSeconds: number
  lifecycle: GameLifecycleState
  totalScore: number
  accuracyPercent: number
  rankedEligible: boolean
  difficultyBands?: readonly EndlessDifficultyBand[]
  onOpenInstructions: () => void
}

export function GameHeader({
  title,
  category,
  levelNumber,
  levelsCompleted,
  highestLevelSaved,
  secondsRemaining,
  totalDurationSeconds,
  lifecycle,
  totalScore,
  accuracyPercent,
  rankedEligible,
  difficultyBands = ENDLESS_DIFFICULTY_BANDS,
  onOpenInstructions,
}: GameHeaderProps) {
  const band = getDifficultyBandForLevel(levelNumber, difficultyBands)
  const isTimerActive =
    lifecycle === 'ACTIVE' || lifecycle === 'SUBMITTED' || lifecycle === 'SCORED'

  return (
    <div className="space-y-2.5 border-b border-white/10 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h1 className="mr-1 text-xl font-black tracking-tight text-white sm:text-2xl">
              {title}
            </h1>
            <span className="rounded-full border border-lime-300/35 bg-lime-300/15 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-lime-200">
              LEVEL {levelNumber} / {band.label.toUpperCase()}
            </span>
            <span className="hidden rounded-full border border-indigo-300/20 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200 sm:inline-flex">
              {category}
            </span>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                band.badgeClass,
              )}
            >
              {band.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GameScore
            totalScore={totalScore}
            accuracyPercent={accuracyPercent}
            rankedEligible={rankedEligible}
          />
          <GameTimer
            secondsRemaining={secondsRemaining}
            totalDurationSeconds={totalDurationSeconds}
            isActive={isTimerActive}
          />
          <button
            type="button"
            onClick={onOpenInstructions}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-bold text-slate-200 backdrop-blur-md transition hover:border-lime-300/60 hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131136]"
          >
            <HelpCircle className="size-3.5" aria-hidden="true" />
            <span>Rules</span>
          </button>
        </div>
      </div>

      <LevelProgress
        levelNumber={levelNumber}
        difficultyBandId={band.id}
        levelsCompleted={levelsCompleted}
        highestLevelSaved={highestLevelSaved}
        difficultyBands={difficultyBands}
      />
    </div>
  )
}
