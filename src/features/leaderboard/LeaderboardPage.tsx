import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CalendarDays, Clock3, RefreshCw, ShieldCheck, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/features/auth/useAuth'
import { STREAK_UPDATED_EVENT } from '@/features/games/services/userGameStatsService'
import { FilterIconPopover } from '@/features/leaderboard/components/FilterIconPopover'
import { Podium } from '@/features/leaderboard/components/Podium'
import { RankRow } from '@/features/leaderboard/components/RankRow'
import { YouCard } from '@/features/leaderboard/components/YouCard'
import {
  SHARED_LEADERBOARD_TIMEZONE,
  getDailyLeaderboard,
  type DailyLeaderboardResponse,
} from '@/features/leaderboard/dailyLeaderboardService'
import {
  mapLeaderboardEntryToPlayer,
  type LeaderboardTimeframe,
} from '@/features/leaderboard/leaderboardHelpers'
import { PROFILE_UPDATED_EVENT } from '@/features/profile/useProfileIdentity'
import { SeoHead } from '@/features/seo/SeoHead'
import { getLocalCalendarDateKey } from '@/features/streaks/streakUtils'
import { cn } from '@/lib/utils/cn'

const INITIAL_VISIBLE_ROWS = 20
const LOAD_MORE_STEP = 20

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

function LeaderboardSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[0.45fr_0.55fr] lg:items-start">
      <div className="space-y-4">
        <div className="h-[290px] animate-pulse rounded-[20px] border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-[88px] animate-pulse rounded-[20px] border border-[var(--border)] bg-[var(--surface)]" />
      </div>
      <div className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)]">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5 last:border-b-0"
          >
            <div className="flex items-center gap-3">
              <div className="h-5 w-8 animate-pulse rounded bg-[var(--surface-hover)]" />
              <div className="size-10 animate-pulse rounded-full bg-[var(--surface-hover)]" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--surface-hover)]" />
                <div className="h-3 w-16 animate-pulse rounded bg-[var(--surface-hover)]" />
              </div>
            </div>
            <div className="size-8 animate-pulse rounded-lg bg-[var(--surface-hover)]" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function LeaderboardPage() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null

  const [timeframe, setTimeframe] = useState<LeaderboardTimeframe>('today')
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_VISIBLE_ROWS)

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

  const players = useMemo(
    () => state.data.entries.map(mapLeaderboardEntryToPlayer),
    [state.data.entries],
  )
  const currentUserPlayer = useMemo(
    () => players.find((player) => player.isCurrentUser) ?? null,
    [players],
  )

  const listPlayers = useMemo(() => players.filter((player) => player.rank >= 4), [players])
  const visibleListPlayers = useMemo(
    () => listPlayers.slice(0, visibleCount),
    [listPlayers, visibleCount],
  )
  const hasMoreRows = listPlayers.length > visibleCount

  const showStickyMobileYou = Boolean(
    user &&
      currentUserPlayer &&
      currentUserPlayer.rank >= 4 &&
      !visibleListPlayers.some((p) => p.isCurrentUser),
  )

  const isFilterLimited = timeframe !== 'today'

  return (
    <>
      <SeoHead
        title="Leaderboard — AptiZaro"
        description="Today's live AptiZaro daily leaderboard ranked by total points today."
        canonicalPath="/leaderboard"
      />
      <div className={cn('py-8 sm:py-12', showStickyMobileYou && 'pb-24 sm:pb-12')}>
        <div className="mx-auto w-full max-w-[480px] space-y-6 px-4 sm:max-w-[640px] sm:px-6 lg:max-w-[1100px]">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
            <div className="flex items-center gap-3">
              <Link
                to="/games"
                aria-label="Back to games"
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Daily · Today only
                </p>
                <h1 className="font-display text-3xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-4xl">
                  Leaderboard
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Today · {formatLeaderboardDay(state.data.activityDate)}</span>
              </Badge>
              <Badge variant="neutral">
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{state.data.streakTimezone} (IST)</span>
              </Badge>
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
              <FilterIconPopover timeframe={timeframe} onTimeframeChange={setTimeframe} />
            </div>
          </header>

          {isFilterLimited && (
            <p className="font-mono text-[11px] text-[var(--text-muted)]">
              Showing today&apos;s overall daily standings; multi-day filters are coming soon.
            </p>
          )}

          {/* Main Content */}
          {authLoading || (state.loading && players.length === 0) ? (
            <LeaderboardSkeleton />
          ) : !user ? (
            <div className="space-y-6">
              <Podium players={[]} />
              <YouCard isAuthenticated={false} player={null} />
              <EmptyState
                icon={<Trophy className="size-5" aria-hidden="true" />}
                title="No leaderboard entries yet"
                description="No scores yet. Play a game to join the board."
                action={
                  <ButtonLink to="/games" size="sm">
                    Browse games
                  </ButtonLink>
                }
              />
            </div>
          ) : state.error ? (
            <Card className="space-y-4 rounded-[20px] border-[var(--danger-border)] p-6">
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
          ) : players.length === 0 ? (
            <div className="space-y-6">
              <Podium players={[]} />
              <YouCard isAuthenticated player={null} />
              <EmptyState
                icon={<Trophy className="size-5" aria-hidden="true" />}
                title="No leaderboard entries yet"
                description={
                  state.data.schemaReady
                    ? 'No scores yet. Play a game to join the board.'
                    : 'Daily leaderboard database schema is pending migration. Complete a game after running the latest Supabase migration.'
                }
                action={
                  <ButtonLink to="/games" size="sm">
                    Browse games
                  </ButtonLink>
                }
              />
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[0.45fr_0.55fr] lg:items-start">
              {/* Left column: Podium + You Card (sticky on desktop) */}
              <div className="space-y-4 lg:sticky lg:top-20">
                <Podium players={players} />
                <YouCard isAuthenticated player={currentUserPlayer} />
              </div>

              {/* Right column: Ranked List (rank 4+) + Ranking Rules */}
              <div className="space-y-4">
                <div className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)]">
                  <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
                    <div className="flex items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      <span className="w-10">Rank</span>
                      <span>Player</span>
                    </div>
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Points / Tier
                    </span>
                  </div>

                  {visibleListPlayers.length > 0 ? (
                    <ol aria-label="Today's rankings">
                      {visibleListPlayers.map((player) => (
                        <RankRow key={player.userId} player={player} />
                      ))}
                    </ol>
                  ) : (
                    <div className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">
                      Top 3 players are featured on the podium. Complete a challenge to grow the
                      board.
                    </div>
                  )}

                  {hasMoreRows && (
                    <div className="border-t border-[var(--border)] p-3 text-center">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_STEP)}
                      >
                        Load more ({listPlayers.length - visibleCount} remaining)
                      </Button>
                    </div>
                  )}
                </div>

                {/* Ranking Rules Footer */}
                <Card className="rounded-[20px] p-4 sm:p-5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      <ShieldCheck
                        className="h-4 w-4 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>Daily Ranking Rules · Client-Reported</span>
                    </div>
                    <p className="text-xs leading-5 text-[var(--text-muted)]">
                      Ranked by <span className="font-medium text-[var(--text)]">1. Total points</span>
                      , with earlier completion breaking exact ties. Games completed are displayed
                      for information only and do not affect ranking. Scores are client-reported
                      (unverified) from completed sessions; abandoned or incomplete sessions do not
                      count.
                    </p>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>

      {showStickyMobileYou && (
        <div className="fixed inset-x-4 bottom-4 z-40 sm:hidden">
          <YouCard isAuthenticated player={currentUserPlayer} compact />
        </div>
      )}
    </>
  )
}

export { SHARED_LEADERBOARD_TIMEZONE as DEFAULT_LEADERBOARD_TIMEZONE }
