import { ArrowRight, Award, Clock, Layers, RotateCcw, Star } from 'lucide-react'
import { useEffect, useRef } from 'react'
import {
  QUEENS_DIFFICULTY_LABELS,
  type QueensDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { GameStreakCelebration } from '@/features/streaks/GameStreakCelebration'
import type { StreakCelebrationSummary } from '@/features/streaks/streakUtils'
import { cn } from '@/lib/utils/cn'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

export interface QueensRoundCompletionSummary {
  readonly difficulty: QueensDifficulty
  readonly levelNumber: number
  readonly boardSize: number
  readonly solvingTimeSeconds: number
  readonly accuracyPercent: number
  readonly mismatchCount: number
  readonly roundScore: number
  readonly totalSessionScore: number
  readonly stars: 1 | 2 | 3
}

export interface QueensCompletionModalProps {
  readonly open: boolean
  readonly summary: QueensRoundCompletionSummary | null
  readonly nextDifficulty: QueensDifficulty | null
  readonly streakCelebration?: StreakCelebrationSummary | null
  readonly onNextLevel: () => void
  readonly onNextDifficulty: () => void
  readonly onReplayLevel: () => void
  readonly onEndRun: () => void
}

export function QueensCompletionModal({
  open,
  summary,
  nextDifficulty,
  streakCelebration,
  onNextLevel,
  onNextDifficulty,
  onReplayLevel,
  onEndRun,
}: QueensCompletionModalProps) {
  const nextLevelButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    nextLevelButtonRef.current?.focus()
  }, [open])

  if (!open || !summary) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="queens-completion-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
              {QUEENS_DIFFICULTY_LABELS[summary.difficulty]} · Level {summary.levelNumber} ·{' '}
              {summary.boardSize}×{summary.boardSize}
            </p>
            <h2 id="queens-completion-title" className="mt-1 font-display text-3xl font-normal">
              Puzzle Solved
            </h2>
          </div>

          <div
            className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5"
            aria-label={`${summary.stars} out of 3 stars`}
          >
            {([1, 2, 3] as const).map((index) => {
              const filled = index <= summary.stars
              return (
                <Star
                  key={index}
                  className={cn(
                    'size-5',
                    filled
                      ? 'fill-[var(--accent)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] opacity-35',
                  )}
                  aria-hidden="true"
                />
              )
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Round Score
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-lg font-medium tabular-nums text-[var(--accent-text)]">
              <Award className="size-4" aria-hidden="true" />
              <span>+{summary.roundScore} pts</span>
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
              Session: {summary.totalSessionScore} pts
            </p>
          </div>

          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Solving Time
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-lg font-medium tabular-nums">
              <Clock className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
              <span>{formatDurationSeconds(summary.solvingTimeSeconds)}</span>
            </p>
          </div>

          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Accuracy
            </p>
            <p className="mt-1 font-mono text-lg font-medium tabular-nums">
              {summary.accuracyPercent}%
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
              {summary.mismatchCount} {summary.mismatchCount === 1 ? 'mismatch' : 'mismatches'}
            </p>
          </div>
        </div>

        <GameStreakCelebration celebration={streakCelebration} />

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            ref={nextLevelButtonRef}
            type="button"
            onClick={onNextLevel}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
          >
            <span>Next Level</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>

          {nextDifficulty && (
            <button
              type="button"
              onClick={onNextDifficulty}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Layers className="size-3.5" aria-hidden="true" />
              <span>Next Difficulty ({QUEENS_DIFFICULTY_LABELS[nextDifficulty]})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReplayLevel}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Replay Level</span>
          </button>
        </div>

        <div className="mt-4 flex justify-end border-t border-[var(--border)] pt-3">
          <button
            type="button"
            onClick={onEndRun}
            className="text-xs font-medium text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            Finish &amp; view run summary
          </button>
        </div>
      </div>
    </div>
  )
}
