import { HelpCircle } from 'lucide-react'
import { GameScore } from '@/features/games/components/GameScore'
import { GameTimer } from '@/features/games/components/GameTimer'
import {
  RoundDifficultyBadge,
  type DisplayDifficulty,
} from '@/features/games/components/RoundDifficultyBadge'
import { formatRoundLabel } from '@/features/games/services/difficultyScalingEngine'
import type { GameLifecycleState } from '@/features/games/types'

export interface GameHeaderProps {
  title: string
  category: string
  levelNumber: number
  difficulty?: DisplayDifficulty
  secondsRemaining: number
  totalDurationSeconds: number
  lifecycle: GameLifecycleState
  totalScore: number
  accuracyPercent: number
  rankedEligible: boolean
  onOpenInstructions: () => void
}

export function GameHeader({
  title,
  category,
  levelNumber,
  difficulty = 'easy',
  secondsRemaining,
  totalDurationSeconds,
  lifecycle,
  totalScore,
  accuracyPercent,
  rankedEligible,
  onOpenInstructions,
}: GameHeaderProps) {
  const isTimerActive =
    lifecycle === 'ACTIVE' || lifecycle === 'SUBMITTED' || lifecycle === 'SCORED'

  return (
    <div className="border-b border-[var(--border)] pb-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h1 className="font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-3xl">
              {title}
            </h1>
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text)] tabular-nums">
              {formatRoundLabel(levelNumber)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {category}
            </span>
            <RoundDifficultyBadge difficulty={difficulty} />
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
    </div>
  )
}
