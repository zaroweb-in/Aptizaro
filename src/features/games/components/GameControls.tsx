import { Flag, Lightbulb, RotateCcw, SkipForward, Undo2, Wand2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { GameLifecycleState } from '@/features/games/types'

export interface GameControlsProps {
  lifecycle: GameLifecycleState
  canUseHint: boolean
  canUndo?: boolean
  canSolve?: boolean
  isSolving?: boolean
  onStart?: () => void
  onHint?: () => void
  onUndo?: () => void
  onResetBoard?: () => void
  onSolve?: () => void
  onSkip: () => void
  onAbandon: () => void
  onRestart: () => void
}

export function GameControls({
  lifecycle,
  canUseHint,
  canUndo = false,
  canSolve = true,
  isSolving = false,
  onHint,
  onUndo,
  onResetBoard,
  onSolve,
  onSkip,
  onAbandon,
  onRestart,
}: GameControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {lifecycle === 'ACTIVE' && (
          <>
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo || isSolving}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-cyan-300/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 disabled:pointer-events-none disabled:opacity-40"
              >
                <Undo2 className="size-3.5" aria-hidden="true" />
                <span>Undo</span>
              </button>
            )}

            {onResetBoard && (
              <button
                type="button"
                onClick={onResetBoard}
                disabled={isSolving}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 disabled:pointer-events-none disabled:opacity-40"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Restart Board</span>
              </button>
            )}

            {onHint && (
              <button
                type="button"
                onClick={onHint}
                disabled={!canUseHint || isSolving}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-300/60 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 disabled:pointer-events-none disabled:opacity-40"
              >
                <Lightbulb className="size-3.5" aria-hidden="true" />
                <span>Hint</span>
              </button>
            )}

            {onSolve && (
              <button
                type="button"
                onClick={onSolve}
                disabled={!canSolve || isSolving}
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/35 bg-violet-500/15 px-3.5 py-1.5 text-xs font-bold text-violet-200 transition hover:border-violet-300/75 hover:bg-violet-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:pointer-events-none disabled:opacity-40"
              >
                <Wand2 className="size-3.5" aria-hidden="true" />
                <span>{isSolving ? 'Solving...' : 'Solve (0 pts)'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSkip}
              disabled={isSolving}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 disabled:pointer-events-none disabled:opacity-40"
            >
              <SkipForward className="size-3.5" aria-hidden="true" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              onClick={onAbandon}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <Flag className="size-3.5" aria-hidden="true" />
              <span>End Run</span>
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {lifecycle !== 'READY' && (
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-lime-300/60 hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Restart Run</span>
          </button>
        )}

        <Link
          to="/games"
          className="inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
        >
          All Games
        </Link>
      </div>
    </div>
  )
}
