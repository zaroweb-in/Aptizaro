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

  const statusLabel = lifecycle === 'ABANDONED' ? 'Run Ended Early' : 'Time Complete'
  const peakBand = getDifficultyBandForLevel(metrics.highestLevelReached, difficultyBands)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06081a]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
    >
      <div className="w-full max-w-xl rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-[#101536] to-[#1a1545] p-6 text-slate-100 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={
                lifecycle === 'ABANDONED'
                  ? 'grid size-12 place-items-center rounded-2xl bg-white/10 text-slate-200'
                  : 'grid size-12 place-items-center rounded-2xl bg-lime-300/20 text-lime-300'
              }
            >
              {lifecycle === 'ABANDONED' ? (
                <Flag className="size-6" aria-hidden="true" />
              ) : (
                <Award className="size-6" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-lime-300">
                {statusLabel} · Reached Level {metrics.highestLevelReached} ({peakBand.label})
              </p>
              <h2 id="game-result-title" className="text-2xl font-black text-white">
                {gameTitle} Summary
              </h2>
            </div>
          </div>

          {isNewBestScore && (
            <span className="inline-flex items-center gap-1 rounded-full border border-lime-300/50 bg-lime-300/20 px-3 py-1 text-xs font-extrabold text-lime-200">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>New Personal Best!</span>
            </span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Score
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-lime-300">
              {metrics.totalScore}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Levels Completed
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-white">
              {metrics.levelsCompleted}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Highest Level
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-cyan-200">
              {metrics.highestLevelReached}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Accuracy
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-white">
              {metrics.accuracyPercent}%
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/15 p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
              Correct
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-xl font-black tabular-nums text-emerald-300">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {metrics.correctCount}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/15 p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-200">
              Incorrect
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-xl font-black tabular-nums text-rose-300">
              <XCircle className="size-4" aria-hidden="true" />
              {metrics.incorrectCount}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs font-medium text-slate-300">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="size-3.5 text-cyan-300" aria-hidden="true" />
            Total time: {formatDurationSeconds(metrics.totalElapsedSeconds)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="size-3.5 text-lime-300" aria-hidden="true" />
            Best: {savedBestScore} pts · Peak Lvl {savedHighestLevel}
          </span>
          {!metrics.rankedEligible && (
            <span className="inline-flex items-center gap-1 font-bold text-orange-300">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Practice run (hint used)
            </span>
          )}
        </div>

        <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-[11px] leading-5 text-slate-400">
          Attempt ID: <code className="text-slate-300">{metrics.attemptId}</code>. Personal bests
          are saved locally in your browser; official leaderboard submissions will use server-side
          validation in a future update.
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link
            to="/games"
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-extrabold text-slate-200 transition hover:border-lime-300/60 hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
          >
            BACK TO GAMES
          </Link>
          <button
            ref={playAgainRef}
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-lime-300 px-6 py-2.5 text-xs font-extrabold text-slate-950 shadow-[0_0_20px_rgba(190,242,100,0.35)] transition hover:bg-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#101536]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>PLAY AGAIN</span>
          </button>
        </div>
      </div>
    </div>
  )
}
