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
    <div className="space-y-3 border-b border-[var(--border)] pb-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="mr-1 font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-3xl">
              {title}
            </h1>
            <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--accent-text)]">
              LEVEL {levelNumber} / {band.label.toUpperCase()}
            </span>
            <span className="hidden rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] sm:inline-flex">
              {category}
            </span>
            <span
              className={cn(
                'rounded border px-2 py-0.5 font-mono text-[10px] font-medium',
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
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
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
