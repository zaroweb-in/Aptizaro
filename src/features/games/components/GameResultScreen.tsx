import { useEffect, useRef } from 'react'
import {
  Award,
  CheckCircle2,
  Clock,
  Flag,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  ENDLESS_DIFFICULTY_BANDS,
  getDifficultyBandForLevel,
  type EndlessDifficultyBand,
} from '@/features/games/services/difficultyScalingEngine'
import { formatPercentDisplay } from '@/features/games/services/performanceAnalytics'
import type { GameLifecycleState, GameRunMetrics } from '@/features/games/types'
import { GameStreakCelebration } from '@/features/streaks/GameStreakCelebration'
import type { StreakCelebrationSummary } from '@/features/streaks/streakUtils'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

export interface GameResultScreenProps {
  open: boolean
  gameTitle: string
  lifecycle: GameLifecycleState
  metrics: GameRunMetrics
  isNewBestScore: boolean
  savedBestScore: number
  savedHighestLevel: number
  streakCelebration?: StreakCelebrationSummary | null
  difficultyBands?: readonly EndlessDifficultyBand[]
  onPlayAgain: () => void
}

export function GameResultScreen({
  open,
  gameTitle,
  lifecycle,
  metrics,
  isNewBestScore,
  savedBestScore,
  savedHighestLevel,
  streakCelebration,
  difficultyBands = ENDLESS_DIFFICULTY_BANDS,
  onPlayAgain,
}: GameResultScreenProps) {
  const playAgainRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    playAgainRef.current?.focus()
  }, [open])

  if (!open) return null

  const isEarlyStop = lifecycle === 'ABANDONED' || lifecycle === 'INTERRUPTED'
  const statusLabel =
    lifecycle === 'INTERRUPTED'
      ? 'Session Interrupted'
      : lifecycle === 'ABANDONED'
        ? 'Run Ended Early'
        : 'Time Complete'
  const peakBand = getDifficultyBandForLevel(metrics.highestLevelReached, difficultyBands)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
    >
      <div className="w-full max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={
                isEarlyStop
                  ? 'grid size-11 place-items-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]'
                  : 'grid size-11 place-items-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]'
              }
            >
              {isEarlyStop ? (
                <Flag className="size-5" aria-hidden="true" />
              ) : (
                <Award className="size-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {statusLabel} · Reached Level {metrics.highestLevelReached} ({peakBand.label})
              </p>
              <h2 id="game-result-title" className="font-display text-3xl font-normal">
                {gameTitle} summary
              </h2>
            </div>
          </div>

          {isNewBestScore && (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--accent-text)]">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>New personal best</span>
            </span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 text-center">
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Total score
            </p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--accent-text)]">
              {metrics.totalScore}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 text-center">
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Levels completed
            </p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
              {metrics.levelsCompleted}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 text-center">
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Highest level
            </p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
              {metrics.highestLevelReached}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 text-center">
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Accuracy
            </p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
              {metrics.results.length > 0 ? formatPercentDisplay(metrics.accuracyPercent) : '—'}
            </p>
          </div>
          <div className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-center">
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--success)]">
              Correct
            </p>
            <p className="mt-1 inline-flex items-center gap-1 font-mono text-xl font-medium tabular-nums text-[var(--success)]">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {metrics.correctCount}
            </p>
          </div>
          <div className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-center">
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--danger)]">
              Incorrect / Extra
            </p>
            <p className="mt-1 inline-flex items-center gap-1 font-mono text-xl font-medium tabular-nums text-[var(--danger)]">
              <XCircle className="size-4" aria-hidden="true" />
              {metrics.extraMovesOrMistakesCount ?? metrics.incorrectCount}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5 tabular-nums text-[var(--text)]">
            <Clock className="size-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            Total time: {formatDurationSeconds(metrics.totalElapsedSeconds)}
            {metrics.timeEfficiencyPercent !== null && metrics.timeEfficiencyPercent !== undefined
              ? ` · Time efficiency: ${formatPercentDisplay(metrics.timeEfficiencyPercent)}`
              : ''}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
            <Trophy className="size-3.5 text-[var(--accent-text)]" aria-hidden="true" />
            Best: {savedBestScore} pts · Peak Lvl {savedHighestLevel}
          </span>
          {!metrics.rankedEligible && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--warning)]">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Practice run (hint used)
            </span>
          )}
        </div>

        <p className="mt-3 rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-[11px] leading-5 text-[var(--text-muted)]">
          Attempt ID: <code className="font-mono text-[var(--text)]">{metrics.attemptId}</code>.
          Personal bests are saved locally in your browser; official leaderboard submissions will
          use server-side validation in a future update.
        </p>

        <GameStreakCelebration celebration={streakCelebration} />

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link
            to="/games"
            className="inline-flex items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            Back to games
          </Link>
          <button
            ref={playAgainRef}
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Play again</span>
          </button>
        </div>
      </div>
    </div>
  )
}
