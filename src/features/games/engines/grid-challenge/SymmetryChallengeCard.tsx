import { CheckCircle2, FlipHorizontal2, XCircle } from 'lucide-react'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import type {
  SymmetryChoice,
  SymmetryEvaluation,
  SymmetryPattern,
} from '@/features/games/engines/grid-challenge/types'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import { cn } from '@/lib/utils/cn'

export interface SymmetryChallengeCardProps {
  pattern: SymmetryPattern
  secondsRemaining: number
  evaluation: SymmetryEvaluation | null
  disabled: boolean
  onAnswer: (choice: SymmetryChoice) => void
}

export function SymmetryChallengeCard({
  pattern,
  secondsRemaining,
  evaluation,
  disabled,
  onAnswer,
}: SymmetryChallengeCardProps) {
  const locked = disabled || evaluation !== null

  return (
    <div
      style={getGameAccentStyle('grid-challenge')}
      data-testid="grid-symmetry-challenge"
      className={cn(
        GAME_SURFACE_CLASSES.boardContainer,
        'flex flex-col items-center justify-center gap-5 py-6 sm:py-8 select-none',
      )}
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em]"
          style={{
            color: 'var(--game-color)',
            backgroundColor: 'var(--game-color-soft)',
            borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
          }}
        >
          <FlipHorizontal2 className="size-3.5" aria-hidden="true" />
          <span>Mirror symmetry check</span>
        </span>
        <span
          data-testid="symmetry-phase-timer"
          className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[var(--text)]"
        >
          {Math.max(0, secondsRemaining)}s left
        </span>
      </div>

      {/* Geometric pattern split across vertical mirror axis */}
      <div className="relative rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-2 left-1/2 w-0 -translate-x-1/2 border-l-2 border-dashed border-[var(--game-color)]/65"
        />

        <div
          role="img"
          aria-label={`Geometric pattern with ${pattern.rows} rows and ${pattern.cols} columns split across a vertical mirror axis`}
          className="grid gap-1.5 sm:gap-2"
          style={{
            gridTemplateColumns: `repeat(${pattern.cols}, minmax(0, 1fr))`,
          }}
        >
          {pattern.cells.map((row, rIdx) =>
            row.map((filled, cIdx) => (
              <div
                key={`sym-${rIdx}-${cIdx}`}
                data-sym-filled={filled ? 'true' : 'false'}
                className={cn(
                  'size-7 rounded-md border transition-colors sm:size-9',
                  filled
                    ? 'border-[var(--game-color)] bg-[var(--game-color)]/90 shadow-xs'
                    : 'border-[var(--border)] bg-[var(--bg)]/80',
                )}
              />
            )),
          )}
        </div>
      </div>

      <div className="space-y-4 text-center">
        <h3 className="font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-3xl">
          Is this shape vertically symmetrical?
        </h3>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {(['YES', 'NO'] as const).map((choice) => {
            const isChosen = evaluation?.answered === choice
            const choiceTone =
              evaluation && isChosen
                ? evaluation.isCorrect
                  ? 'border-[var(--success)] bg-[var(--success-bg)] text-[var(--success)]'
                  : 'border-[var(--danger)] bg-[var(--danger-bg)] text-[var(--danger)]'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--game-color)] hover:bg-[var(--surface-hover)]'

            return (
              <button
                key={choice}
                type="button"
                disabled={locked}
                aria-label={
                  choice === 'YES'
                    ? 'YES — shape is vertically symmetrical'
                    : 'NO — shape is not vertically symmetrical'
                }
                onClick={() => {
                  if (locked) return
                  onAnswer(choice)
                }}
                className={cn(
                  'min-w-[128px] rounded-md border px-6 py-3 font-mono text-sm font-semibold tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:cursor-default',
                  locked && !isChosen ? 'opacity-50' : '',
                  choiceTone,
                )}
              >
                {choice}
              </button>
            )
          })}
        </div>

        {evaluation && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              'mx-auto inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium',
              evaluation.isCorrect
                ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]',
            )}
          >
            {evaluation.isCorrect ? (
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>{evaluation.explanation}</span>
          </div>
        )}
      </div>
    </div>
  )
}
