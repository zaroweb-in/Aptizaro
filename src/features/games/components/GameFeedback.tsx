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
        'space-y-2 rounded-2xl border p-4 text-sm backdrop-blur-md',
        isCorrect
          ? 'animate-feedback-correct motion-reduce:animate-none border-emerald-400/50 bg-emerald-500/20 text-emerald-50 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
          : isSkipped
            ? 'border-white/15 bg-white/10 text-slate-100'
            : 'animate-feedback-incorrect motion-reduce:animate-none border-rose-400/50 bg-rose-500/20 text-rose-50 shadow-[0_0_24px_rgba(244,63,94,0.22)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
        <span className="inline-flex items-center gap-2">
          {isCorrect ? (
            <CheckCircle2 className="size-4 text-emerald-300" aria-hidden="true" />
          ) : isSkipped ? (
            <SkipForward className="size-4 text-slate-300" aria-hidden="true" />
          ) : (
            <XCircle className="size-4 text-rose-300" aria-hidden="true" />
          )}
          <span>{isCorrect ? 'Correct!' : isSkipped ? 'Skipped' : 'Incorrect'}</span>
        </span>

        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-black tabular-nums text-white">
          +{result.pointsAwarded} pts
        </span>
      </div>

      {!isCorrect && correctAnswerLabel && (
        <p className="text-xs font-bold text-white">
          Correct answer:{' '}
          <span className="text-lime-300 underline decoration-lime-300/70">
            {correctAnswerLabel}
          </span>
        </p>
      )}

      {explanation && <p className="text-xs leading-5 text-slate-200">{explanation}</p>}

      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-200/80">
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
