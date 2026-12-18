import { ArrowUpRight, Calendar, Flame, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import type { GameSlug } from '@/features/games/registry'
import {
  PLAYABLE_STREAK_GAMES,
  formatStreakActivityDate,
  formatStreakCountLabel,
  getStreakPresentation,
} from '@/features/streaks/streakUtils'
import { useUserStreaks } from '@/features/streaks/useUserStreaks'
import type { Profile } from '@/lib/database.types'
import { cn } from '@/lib/utils/cn'

export interface ProfileStreaksSectionProps {
  readonly profile?: Profile | null
  readonly overrideTimeZone?: string
}

export function ProfileStreaksSection({ profile, overrideTimeZone }: ProfileStreaksSectionProps) {
  const { overall, gameStatsById, timeZone } = useUserStreaks()
  const activeTz = overrideTimeZone || profile?.streak_timezone || timeZone
  const baseOverall =
    overall.lastActivityDate === null && profile
      ? {
          currentStreak: profile.current_streak,
          longestStreak: profile.longest_streak,
          lastActivityDate: profile.last_activity_date,
          timeZone: activeTz,
        }
      : { ...overall, timeZone: activeTz }
  const overallPresentation = getStreakPresentation(baseOverall, 'overall')

  return (
    <Card id="daily-streaks" padding="lg" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--bg)]">
            <Flame
              className={cn(
                'size-5',
                overallPresentation.isActive ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
              )}
              aria-hidden="true"
            />
          </span>
          <div>
            <h2 className="font-display text-2xl font-normal text-[var(--text)]">Daily Streaks</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Complete any challenge daily to extend your overall AptiZaro streak, or play the same
              challenge on consecutive days to build game-specific streaks.
            </p>
          </div>
        </div>

        <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-muted)]">
          Timezone: {activeTz}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Overall current streak
          </p>
          <p
            data-testid="profile-overall-current-streak"
            className="mt-1.5 flex items-center gap-2 font-mono text-2xl font-medium tabular-nums text-[var(--text)]"
          >
            <Flame
              className={cn(
                'size-5 shrink-0',
                overallPresentation.isActive ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
              )}
              aria-hidden="true"
            />
            <span>{formatStreakCountLabel(overallPresentation.effectiveCurrentStreak)}</span>
          </p>
        </div>

        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Overall longest streak
          </p>
          <p
            data-testid="profile-overall-longest-streak"
            className="mt-1.5 flex items-center gap-2 font-mono text-2xl font-medium tabular-nums text-[var(--accent-text)]"
          >
            <Trophy className="size-5 shrink-0" aria-hidden="true" />
            <span>{formatStreakCountLabel(overallPresentation.longestStreak)}</span>
          </p>
        </div>

        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Overall last activity
          </p>
          <p
            data-testid="profile-overall-last-activity"
            className="mt-1.5 flex items-center gap-2 font-mono text-base font-medium text-[var(--text)]"
          >
            <Calendar className="size-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span>{formatStreakActivityDate(overallPresentation.lastActivityDate, activeTz)}</span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {overallPresentation.statusMessage}
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
          Playable challenges
        </p>

        <div className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-[var(--bg)]">
          {PLAYABLE_STREAK_GAMES.map((game) => {
            const stat = gameStatsById[game.slug as GameSlug]
            const gamePresentation = getStreakPresentation(
              {
                currentStreak: stat?.current_streak ?? 0,
                longestStreak: stat?.longest_streak ?? 0,
                lastActivityDate: stat?.last_activity_date ?? null,
                timeZone: activeTz,
              },
              'game',
            )

            return (
              <Link
                key={game.slug}
                to={`/games/${game.slug}`}
                data-testid={`profile-game-streak-${game.slug}`}
                aria-label={`Play ${game.name}`}
                className="group flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
              >
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text)] transition-colors group-hover:text-[var(--accent-text)]">
                    <span>{game.name}</span>
                    <ArrowUpRight
                      className="size-3.5 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-text)]"
                      aria-hidden="true"
                    />
                  </p>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">
                    Last activity:{' '}
                    {formatStreakActivityDate(gamePresentation.lastActivityDate, activeTz)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                    <Flame
                      className={cn(
                        'size-3.5 transition-transform duration-150 group-hover:scale-110',
                        gamePresentation.isActive ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
                      )}
                      aria-hidden="true"
                    />
                    <span>
                      Current: {formatStreakCountLabel(gamePresentation.effectiveCurrentStreak)}
                    </span>
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Longest: {formatStreakCountLabel(gamePresentation.longestStreak)}
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
