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
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-lime-300/40 bg-lime-300/15 px-3 py-1.5 text-sm font-extrabold tabular-nums text-lime-200 shadow-[0_0_16px_rgba(190,242,100,0.16)]">
        <Award className="size-4 shrink-0 text-lime-300" aria-hidden="true" />
        <span>{totalScore} pts</span>
      </div>

      <div className="inline-flex items-center rounded-xl border border-indigo-300/20 bg-white/[0.06] px-3 py-1.5 text-xs font-bold tabular-nums text-slate-200">
        {accuracyPercent}% accuracy
      </div>

      {!rankedEligible && (
        <div
          className="inline-flex items-center gap-1.5 rounded-xl border border-orange-400/40 bg-orange-500/15 px-2.5 py-1.5 text-xs font-bold text-orange-200"
          title="Hints disable ranked eligibility for this local session"
        >
          <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Unranked (hint used)</span>
        </div>
      )}
    </div>
  )
}
