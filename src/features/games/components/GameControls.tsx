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
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--az-border)] pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {lifecycle === 'ACTIVE' && (
          <>
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo || isSolving}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-3.5 py-1.5 text-xs font-bold text-[var(--az-text)] transition hover:border-[var(--az-lavender)] hover:text-[var(--az-lavender-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] disabled:pointer-events-none disabled:opacity-40"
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-3.5 py-1.5 text-xs font-bold text-[var(--az-text)] transition hover:border-[var(--az-lavender)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] disabled:pointer-events-none disabled:opacity-40"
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-3.5 py-1.5 text-xs font-bold text-[var(--az-text)] transition hover:border-[var(--az-warning-border)] hover:text-[var(--az-warning-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] disabled:pointer-events-none disabled:opacity-40"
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] px-3.5 py-1.5 text-xs font-bold text-[var(--az-lavender-ink)] transition hover:bg-[#CBB3E8] hover:text-[#0B0B0B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] disabled:pointer-events-none disabled:opacity-40"
              >
                <Wand2 className="size-3.5" aria-hidden="true" />
                <span>{isSolving ? 'Solving...' : 'Solve (0 pts)'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSkip}
              disabled={isSolving}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-3.5 py-1.5 text-xs font-bold text-[var(--az-text)] transition hover:border-[var(--az-lavender)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] disabled:pointer-events-none disabled:opacity-40"
            >
              <SkipForward className="size-3.5" aria-hidden="true" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              onClick={onAbandon}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--az-text-muted)] transition hover:bg-[var(--az-danger-bg)] hover:text-[var(--az-danger-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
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
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] px-3.5 py-1.5 text-xs font-bold text-[var(--az-text)] transition hover:border-[#D4FF3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Restart Run</span>
          </button>
        )}

        <Link
          to="/games"
          className="inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold text-[var(--az-text-muted)] transition hover:bg-[var(--az-lavender-tint)] hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
        >
          All Games
        </Link>
      </div>
    </div>
  )
}
