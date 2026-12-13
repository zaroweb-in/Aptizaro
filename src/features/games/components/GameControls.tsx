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
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {lifecycle === 'ACTIVE' && (
          <>
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo || isSolving}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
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
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Restart board</span>
              </button>
            )}

            {onHint && (
              <button
                type="button"
                onClick={onHint}
                disabled={!canUseHint || isSolving}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--warning-border)] hover:text-[var(--warning)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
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
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-hover)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
              >
                <Wand2 className="size-3.5" aria-hidden="true" />
                <span>{isSolving ? 'Solving...' : 'Solve (0 pts)'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSkip}
              disabled={isSolving}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
            >
              <SkipForward className="size-3.5" aria-hidden="true" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              onClick={onAbandon}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Flag className="size-3.5" aria-hidden="true" />
              <span>End run</span>
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {lifecycle !== 'READY' && (
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Restart run</span>
          </button>
        )}

        <Link
          to="/games"
          className="inline-flex items-center rounded-md px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          All games
        </Link>
      </div>
    </div>
  )
}
