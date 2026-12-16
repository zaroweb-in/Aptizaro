import { Calendar, Flame, Trophy } from 'lucide-react'
import type { GameSlug } from '@/features/games/registry'
import {
  formatStreakActivityDate,
  formatStreakCountLabel,
  getStreakPresentation,
} from '@/features/streaks/streakUtils'
import { useUserStreaks } from '@/features/streaks/useUserStreaks'
import { cn } from '@/lib/utils/cn'

export interface GameStartStreakBannerProps {
  readonly gameId: GameSlug
  readonly gameTitle: string
  readonly className?: string
}

/**
 * Displays ONLY this individual game's streak (current, longest, last qualifying date, prompt)
 * on the game's READY / start screen. Never substitutes the user's overall streak.
 */
export function GameStartStreakBanner({
  gameId,
  gameTitle,
  className,
}: GameStartStreakBannerProps) {
  const { timeZone, getGameStreak } = useUserStreaks()
  const gameStreak = getGameStreak(gameId)
  const presentation = getStreakPresentation(gameStreak, 'game')
  const lastActivityLabel = formatStreakActivityDate(presentation.lastActivityDate, timeZone)

  return (
    <div
      data-testid={`game-start-streak-${gameId}`}
      className={cn(
        'mx-auto mt-5 max-w-md rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
          <Flame
            className={cn(
              'size-3.5',
              presentation.isActive ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
            )}
            aria-hidden="true"
          />
          <span>{gameTitle} Streak</span>
        </span>

        <span
          className={cn(
            'font-mono text-[10px] font-medium',
            presentation.isCompletedToday ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
          )}
        >
          {presentation.isCompletedToday ? 'Active today' : 'Qualifying run = 1 day'}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono">
        <div className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-center">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Current</p>
          <p className="mt-0.5 text-sm font-medium tabular-nums text-[var(--text)]">
            {formatStreakCountLabel(presentation.effectiveCurrentStreak)}
          </p>
        </div>

        <div className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-center">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Longest</p>
          <p className="mt-0.5 inline-flex items-center justify-center gap-1 text-sm font-medium tabular-nums text-[var(--accent-text)]">
            <Trophy className="size-3" aria-hidden="true" />
            <span>{formatStreakCountLabel(presentation.longestStreak)}</span>
          </p>
        </div>

        <div className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-center">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Last</p>
          <p className="mt-0.5 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[var(--text)]">
            <Calendar className="size-3 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="truncate">{lastActivityLabel}</span>
          </p>
        </div>
      </div>

      <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
        {presentation.statusMessage}
      </p>
    </div>
  )
}
