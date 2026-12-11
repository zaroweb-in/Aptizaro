import { Award, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

export interface GameScoreProps {
  totalScore: number
  accuracyPercent: number
  rankedEligible: boolean
  className?: string
}

export function GameScore({
  totalScore,
  accuracyPercent,
  rankedEligible,
  className,
}: GameScoreProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] px-3 py-1.5 text-sm font-bold tabular-nums text-[var(--az-chartreuse-ink)]">
        <Award className="size-4 shrink-0" aria-hidden="true" />
        <span>{totalScore} pts</span>
      </div>

      <div className="inline-flex items-center rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-3 py-1.5 text-xs font-bold tabular-nums text-[var(--az-text)]">
        {accuracyPercent}% accuracy
      </div>

      {!rankedEligible && (
        <div
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] px-2.5 py-1.5 text-xs font-bold text-[var(--az-warning-ink)]"
          title="Hints disable ranked eligibility for this local session"
        >
          <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Unranked (hint used)</span>
        </div>
      )}
    </div>
  )
}
