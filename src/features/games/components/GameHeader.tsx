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
    <div className="space-y-2 border-b border-[var(--az-border)] pb-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h1 className="mr-1 font-display text-xl font-bold tracking-tight text-[var(--az-text)] sm:text-2xl">
              {title}
            </h1>
            <span className="rounded-full border border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--az-chartreuse-ink)]">
              LEVEL {levelNumber} / {band.label.toUpperCase()}
            </span>
            <span className="hidden rounded-full border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--az-text-muted)] sm:inline-flex">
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
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-3 py-2 text-xs font-bold text-[var(--az-text)] transition hover:border-[var(--az-lavender)] hover:text-[var(--az-lavender-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-surface)]"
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
