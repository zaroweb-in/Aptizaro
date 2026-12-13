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
    <div className={cn('flex flex-wrap items-center gap-2 font-mono', className)}>
      <div className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-1.5 text-xs font-medium tabular-nums text-[var(--accent-text)]">
        <Award className="size-3.5 shrink-0" aria-hidden="true" />
        <span>{totalScore} pts</span>
      </div>

      <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium tabular-nums text-[var(--text)]">
        {accuracyPercent}% accuracy
      </div>

      {!rankedEligible && (
        <div
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--warning)]"
          title="Hints disable ranked eligibility for this local session"
        >
          <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Unranked (hint used)</span>
        </div>
      )}
    </div>
  )
}
