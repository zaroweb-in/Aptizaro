import { CheckCircle2, Clock, SkipForward, XCircle } from 'lucide-react'
import type { ScoredRoundResult } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface GameFeedbackProps {
  result: ScoredRoundResult
  correctAnswerLabel?: string
  explanation?: string
  nextLevelLabel?: string
  className?: string
}

export function GameFeedback({
  result,
  correctAnswerLabel,
  explanation,
  nextLevelLabel,
  className,
}: GameFeedbackProps) {
  const isCorrect = result.outcome === 'correct'
  const isSkipped = result.outcome === 'skipped'

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'space-y-2 rounded-md border p-4 text-sm',
        isCorrect
          ? 'animate-feedback-correct motion-reduce:animate-none border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
          : isSkipped
            ? 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]'
            : 'animate-feedback-incorrect motion-reduce:animate-none border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
        <span className="inline-flex items-center gap-2">
          {isCorrect ? (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          ) : isSkipped ? (
            <SkipForward className="size-4" aria-hidden="true" />
          ) : (
            <XCircle className="size-4" aria-hidden="true" />
          )}
          <span>{isCorrect ? 'Correct!' : isSkipped ? 'Skipped' : 'Incorrect'}</span>
        </span>

        <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-[var(--text)]">
          +{result.pointsAwarded} pts
        </span>
      </div>

      {!isCorrect && correctAnswerLabel && (
        <p className="text-xs font-medium text-[var(--text)]">
          Correct answer:{' '}
          <span className="font-mono text-[var(--accent-text)] underline underline-offset-4">
            {correctAnswerLabel}
          </span>
        </p>
      )}

      {explanation && <p className="text-xs leading-5 text-[var(--text)]">{explanation}</p>}

      <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)]">
        <Clock className="size-3" aria-hidden="true" />
        <span>
          {nextLevelLabel
            ? `Advancing to ${nextLevelLabel}...`
            : isCorrect
              ? 'Advancing to next level...'
              : 'Generating a fresh puzzle...'}
        </span>
      </p>
    </div>
  )
}
