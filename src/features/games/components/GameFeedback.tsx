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
        'space-y-2 rounded-2xl border p-4 text-sm',
        isCorrect
          ? 'animate-feedback-correct motion-reduce:animate-none border-[var(--az-success-border)] bg-[var(--az-success-bg)] text-[var(--az-success-ink)]'
          : isSkipped
            ? 'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-text)]'
            : 'animate-feedback-incorrect motion-reduce:animate-none border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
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

        <span className="rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--az-text)]">
          +{result.pointsAwarded} pts
        </span>
      </div>

      {!isCorrect && correctAnswerLabel && (
        <p className="text-xs font-bold text-[var(--az-text)]">
          Correct answer:{' '}
          <span className="text-[var(--az-lavender-ink)] underline">{correctAnswerLabel}</span>
        </p>
      )}

      {explanation && <p className="text-xs leading-5 text-[var(--az-text)]">{explanation}</p>}

      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--az-text-muted)]">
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
