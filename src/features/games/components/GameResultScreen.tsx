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
import type { GameLifecycleState, GameRunMetrics } from '@/features/games/types'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

export interface GameResultScreenProps {
  open: boolean
  gameTitle: string
  lifecycle: GameLifecycleState
  metrics: GameRunMetrics
  isNewBestScore: boolean
  savedBestScore: number
  savedHighestLevel: number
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
    >
      <div className="az-glass w-full max-w-xl rounded-3xl p-6 text-[var(--az-text)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={
                isEarlyStop
                  ? 'grid size-12 place-items-center rounded-2xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]'
                  : 'grid size-12 place-items-center rounded-2xl border border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]'
              }
            >
              {isEarlyStop ? (
                <Flag className="size-6" aria-hidden="true" />
              ) : (
                <Award className="size-6" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
                {statusLabel} · Reached Level {metrics.highestLevelReached} ({peakBand.label})
              </p>
              <h2 id="game-result-title" className="font-display text-2xl font-bold">
                {gameTitle} Summary
              </h2>
            </div>
          </div>

          {isNewBestScore && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] px-3 py-1 text-xs font-bold text-[var(--az-chartreuse-ink)]">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>New Personal Best!</span>
            </span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
              Total Score
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--az-chartreuse-ink)]">
              {metrics.totalScore}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
              Levels Completed
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--az-text)]">
              {metrics.levelsCompleted}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
              Highest Level
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--az-lavender-ink)]">
              {metrics.highestLevelReached}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
              Accuracy
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--az-text)]">
              {metrics.accuracyPercent}%
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--az-success-border)] bg-[var(--az-success-bg)] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-success-ink)]">
              Correct
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-xl font-bold tabular-nums text-[var(--az-success-ink)]">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {metrics.correctCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-danger-ink)]">
              Incorrect
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-xl font-bold tabular-nums text-[var(--az-danger-ink)]">
              <XCircle className="size-4" aria-hidden="true" />
              {metrics.incorrectCount}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-4 py-3 text-xs font-medium text-[var(--az-text-muted)]">
          <span className="inline-flex items-center gap-1.5 tabular-nums text-[var(--az-text)]">
            <Clock className="size-3.5 text-[var(--az-lavender-ink)]" aria-hidden="true" />
            Total time: {formatDurationSeconds(metrics.totalElapsedSeconds)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--az-text)]">
            <Trophy className="size-3.5 text-[var(--az-chartreuse-ink)]" aria-hidden="true" />
            Best: {savedBestScore} pts · Peak Lvl {savedHighestLevel}
          </span>
          {!metrics.rankedEligible && (
            <span className="inline-flex items-center gap-1 font-bold text-[var(--az-warning-ink)]">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Practice run (hint used)
            </span>
          )}
        </div>

        <p className="mt-3 rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-4 py-2.5 text-[11px] leading-5 text-[var(--az-text-muted)]">
          Attempt ID: <code className="text-[var(--az-text)]">{metrics.attemptId}</code>. Personal
          bests are saved locally in your browser; official leaderboard submissions will use
          server-side validation in a future update.
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link
            to="/games"
            className="inline-flex items-center justify-center rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-5 py-2.5 text-xs font-bold text-[var(--az-text)] transition hover:border-[var(--az-lavender)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
          >
            BACK TO GAMES
          </Link>
          <button
            ref={playAgainRef}
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#D4FF3F] px-6 py-2.5 text-xs font-bold text-[#0B0B0B] transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-surface)]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>PLAY AGAIN</span>
          </button>
        </div>
      </div>
    </div>
  )
}
