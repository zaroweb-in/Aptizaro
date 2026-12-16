import { Award, Flame } from 'lucide-react'
import {
  formatStreakCountLabel,
  type StreakCelebrationSummary,
} from '@/features/streaks/streakUtils'

export interface GameStreakCelebrationProps {
  readonly celebration: StreakCelebrationSummary | null | undefined
}

/**
 * Renders only after server-confirmed streak extension (`overallExtended` or `gameExtended`).
 * Never celebrates repeatedly when completing additional games without advancing a streak.
 */
export function GameStreakCelebration({ celebration }: GameStreakCelebrationProps) {
  if (!celebration) return null
  if (!celebration.overallExtended && !celebration.gameExtended) return null

  return (
    <div
      role="status"
      data-testid="game-streak-celebration"
      className="mt-4 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-[var(--text)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded border border-[#F59E0B]/40 bg-[var(--bg)] text-[#F59E0B]">
            <Flame className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#F59E0B]">
              {celebration.overallExtended
                ? `Overall Streak: ${formatStreakCountLabel(celebration.overallCurrentStreak)}`
                : `${celebration.gameName} Streak: ${formatStreakCountLabel(celebration.gameCurrentStreak)}`}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {celebration.overallExtended && celebration.gameExtended
                ? `${celebration.gameName} is now at ${formatStreakCountLabel(celebration.gameCurrentStreak)} (Longest overall: ${formatStreakCountLabel(celebration.overallLongestStreak)}).`
                : celebration.overallExtended
                  ? `Daily AptiZaro streak secured for today.`
                  : `New streak day earned in ${celebration.gameName} (Overall: ${formatStreakCountLabel(celebration.overallCurrentStreak)}).`}
            </p>
          </div>
        </div>

        {celebration.milestoneLabel && (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--accent-text)]">
            <Award className="size-3.5" aria-hidden="true" />
            <span>{celebration.milestoneLabel}</span>
          </span>
        )}
      </div>
    </div>
  )
}
