import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Clock3, Lock, RefreshCw, ShieldCheck, Trophy } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { useAuth } from '@/features/auth/useAuth'
import { STREAK_UPDATED_EVENT } from '@/features/games/services/userGameStatsService'
import {
  SHARED_LEADERBOARD_TIMEZONE,
  getDailyLeaderboard,
  type DailyLeaderboardResponse,
} from '@/features/leaderboard/dailyLeaderboardService'
import { resolveUserAvatar } from '@/features/profile/avatars'
import { PROFILE_UPDATED_EVENT } from '@/features/profile/useProfileIdentity'
import { SeoHead } from '@/features/seo/SeoHead'
import { getLocalCalendarDateKey } from '@/features/streaks/streakUtils'
import { cn } from '@/lib/utils/cn'

function formatLeaderboardDay(dateKey: string): string {
  const parts = dateKey.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateKey
  }
  const [year, month, day] = parts
  const utcDate = new Date(Date.UTC(year!, month! - 1, day!))
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate)
}

export function LeaderboardPage() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null

  const [state, setState] = useState<{
    loading: boolean
    error: string | null
    data: DailyLeaderboardResponse
  }>(() => ({
    loading: false,
    error: null,
    data: {
      entries: [],
      schemaReady: true,
      activityDate: getLocalCalendarDateKey(new Date(), SHARED_LEADERBOARD_TIMEZONE),
      streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
    },
  }))

  const loadLeaderboard = useCallback(async () => {
    if (!userId) {
      setState({
        loading: false,
        error: null,
        data: {
          entries: [],
          schemaReady: true,
          activityDate: getLocalCalendarDateKey(new Date(), SHARED_LEADERBOARD_TIMEZONE),
          streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
        },
      })
      return
    }

    setState((prev) => ({ ...prev, loading: true, error: null }))
    try {
      const response = await getDailyLeaderboard(50)
      setState({ loading: false, error: null, data: response })
    } catch (error: unknown) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error:
          error instanceof Error ? error.message : 'Unable to load today’s leaderboard right now.',
      }))
    }
  }, [userId])

  useEffect(() => {
    void loadLeaderboard()
  }, [loadLeaderboard])

  useEffect(() => {
    if (!userId || typeof window === 'undefined') return
    const handleRefresh = () => {
      void loadLeaderboard()
    }
    window.addEventListener(STREAK_UPDATED_EVENT, handleRefresh)
    window.addEventListener(PROFILE_UPDATED_EVENT, handleRefresh)
    return () => {
      window.removeEventListener(STREAK_UPDATED_EVENT, handleRefresh)
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleRefresh)
    }
  }, [loadLeaderboard, userId])

  const entries = state.data.entries
  const currentUserEntry = entries.find((entry) => entry.is_current_user) ?? null

  return (
    <>
      <SeoHead
        title="Leaderboard — AptiZaro"
        description="Today's live AptiZaro daily leaderboard ranked by completed games and total points."
        canonicalPath="/leaderboard"
      />
      <div className="py-12 sm:py-16">
        <Container className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading
              as="h1"
              eyebrow="Daily · Today only"
              title="Daily Leaderboard"
              description="Standings for today’s completed games across AptiZaro. Resets daily at midnight Asia/Kolkata (IST)."
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="brand">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Today · {formatLeaderboardDay(state.data.activityDate)}</span>
              </Badge>
              <Badge variant="neutral">
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{state.data.streakTimezone} (IST)</span>
              </Badge>
            </div>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                  <span>Daily Ranking Rules · Client-Reported</span>
                </div>
                <p className="text-sm text-[var(--text-muted)]">
                  Ranked by{' '}
                  <span className="font-medium text-[var(--text)]">1. Games completed today</span>,
                  then <span className="font-medium text-[var(--text)]">2. Total points</span>, with
                  earlier completion breaking exact ties. Scores are client-reported (unverified)
                  from completed sessions; abandoned or incomplete sessions do not count.
                </p>
              </div>

              {user && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadLeaderboard()}
                  disabled={state.loading}
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', state.loading && 'animate-spin')}
                    aria-hidden="true"
                  />
                  <span>Refresh today</span>
                </Button>
              )}
            </div>
          </Card>

          {authLoading ? (
            <LoadingState label="Checking your session..." />
          ) : !user ? (
            <div className="space-y-6">
              <Card className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-hover)] text-[var(--accent-text)]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h2 className="text-base font-medium text-[var(--text)]">
                      Sign in to join today’s leaderboard
                    </h2>
                    <p className="text-sm text-[var(--text-muted)]">
                      Only authenticated players with completed games appear on today’s daily
                      rankings (client-reported).
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2.5">
                  <ButtonLink to="/login" size="sm">
                    Sign in
                  </ButtonLink>
                  <ButtonLink to="/games" variant="secondary" size="sm">
                    Play today
                  </ButtonLink>
                </div>
              </Card>

              <EmptyState
                icon={<Trophy className="size-5" aria-hidden="true" />}
                title="No leaderboard entries yet"
                description="Sign in and complete any timed challenge or Queens puzzle today to post the first score."
                action={
                  <ButtonLink to="/games" size="sm">
                    Browse games
                  </ButtonLink>
                }
              />
            </div>
          ) : state.loading && entries.length === 0 ? (
            <LoadingState label="Loading today’s leaderboard..." />
          ) : state.error ? (
            <Card className="space-y-4 border-rose-500/30 p-6">
              <div className="space-y-1">
                <h2 className="text-base font-medium text-[var(--text)]">
                  Unable to load today’s leaderboard
                </h2>
                <p className="text-sm text-[var(--text-muted)]">{state.error}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void loadLeaderboard()}>
                Try again
              </Button>
            </Card>
          ) : entries.length === 0 ? (
            <EmptyState
              icon={<Trophy className="size-5" aria-hidden="true" />}
              title="No leaderboard entries yet"
              description={
                state.data.schemaReady
                  ? 'No authenticated games have been completed yet today. Finish a run or solve a Queens puzzle to take #1.'
                  : 'Daily leaderboard database schema is pending migration. Complete a game after running the latest Supabase migration.'
              }
              action={
                <ButtonLink to="/games" size="sm">
                  Browse games
                </ButtonLink>
              }
            />
          ) : (
            <div className="space-y-4">
              {currentUserEntry && (
                <Card className="border-[var(--accent-border)] bg-[var(--surface)] px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Badge variant="brand">Your rank #{currentUserEntry.rank}</Badge>
                      <span className="text-[var(--text-muted)]">
                        {currentUserEntry.games_completed}{' '}
                        {currentUserEntry.games_completed === 1 ? 'game' : 'games'} completed today
                      </span>
                    </div>
                    <span className="font-mono font-medium text-[var(--text)]">
                      {currentUserEntry.total_points.toLocaleString()} pts today
                    </span>
                  </div>
                </Card>
              )}

              <Card className="overflow-hidden p-0">
                <div className="border-b border-[var(--border)] px-5 py-3.5">
                  <div className="grid grid-cols-[56px_minmax(0,1fr)_96px_104px] items-center gap-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)] sm:grid-cols-[72px_minmax(0,1fr)_140px_132px]">
                    <span>Rank</span>
                    <span>Player</span>
                    <span className="text-right">Games</span>
                    <span className="text-right">Points</span>
                  </div>
                </div>

                <ol className="divide-y divide-[var(--border)]" aria-label="Today's rankings">
                  {entries.map((entry) => {
                    const avatar = resolveUserAvatar(entry.user_id, entry.avatar_url)
                    const isTopThree = entry.rank <= 3
                    return (
                      <li
                        key={entry.user_id}
                        data-leaderboard-rank={entry.rank}
                        data-current-user={entry.is_current_user ? 'true' : undefined}
                        className={cn(
                          'grid grid-cols-[56px_minmax(0,1fr)_96px_104px] items-center gap-3 px-5 py-3.5 transition-colors sm:grid-cols-[72px_minmax(0,1fr)_140px_132px]',
                          entry.is_current_user
                            ? 'bg-[var(--surface-hover)]'
                            : 'hover:bg-[var(--surface-hover)]/60',
                        )}
                      >
                        <div className="flex items-center">
                          <span
                            className={cn(
                              'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold tabular-nums',
                              isTopThree
                                ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]',
                            )}
                          >
                            #{entry.rank}
                          </span>
                        </div>

                        <div className="flex min-w-0 items-center gap-3">
                          <UserAvatar avatar={avatar} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-medium text-[var(--text)]">
                                {entry.display_name}
                              </span>
                              {entry.is_current_user && <Badge variant="brand">You</Badge>}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono text-sm font-medium tabular-nums text-[var(--text)]">
                          {entry.games_completed}
                        </div>

                        <div className="text-right font-mono text-sm font-medium tabular-nums text-[var(--accent-text)]">
                          {entry.total_points.toLocaleString()}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </Card>
            </div>
          )}
        </Container>
      </div>
    </>
  )
}

export { SHARED_LEADERBOARD_TIMEZONE as DEFAULT_LEADERBOARD_TIMEZONE }
