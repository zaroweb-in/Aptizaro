import { useEffect, useMemo, useState } from 'react'
import { Activity, Calendar, CheckCircle2, Clock3, Gamepad2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { useAuth } from '@/features/auth/useAuth'
import { getGameBySlug } from '@/features/games/registry'
import { getMyGameStats } from '@/features/games/services/userGameStatsService'
import { useProfileIdentity } from '@/features/profile/useProfileIdentity'
import { SeoHead } from '@/features/seo/SeoHead'
import type { UserGameStat } from '@/lib/database.types'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

function formatLastPlayedDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string
  value: string
  detail: string
  icon: LucideIcon
}) {
  return (
    <Card padding="lg" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
          {label}
        </p>
        <span className="grid size-8 place-items-center rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="font-mono text-2xl font-medium tabular-nums tracking-tight text-[var(--text)]">
        {value}
      </p>
      <p className="text-xs text-[var(--text-muted)]">{detail}</p>
    </Card>
  )
}

export function MyProgressPage() {
  const { user } = useAuth()
  const { identity, photoRetryKey } = useProfileIdentity()
  const userId = user?.id
  const [stats, setStats] = useState<UserGameStat[]>([])
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loading = Boolean(userId && resolvedUserId !== userId)

  useEffect(() => {
    if (!userId) return
    let active = true

    void getMyGameStats(userId)
      .then((rows) => {
        if (!active) return
        setStats(rows)
        setError(null)
      })
      .catch((loadError: unknown) => {
        if (!active) return
        setError(loadError instanceof Error ? loadError.message : 'Unable to load your progress.')
      })
      .finally(() => {
        if (active) setResolvedUserId(userId)
      })

    return () => {
      active = false
    }
  }, [userId])

  const summary = useMemo(() => {
    const totalCompletedRounds = stats.reduce((sum, item) => sum + item.games_played, 0)
    const latestStat = stats[0] ?? null
    const latestGame = latestStat ? getGameBySlug(latestStat.game_id) : undefined

    return {
      totalCompletedRounds,
      gamesPracticed: stats.length,
      latestCompletionTime:
        latestStat && latestStat.last_completion_time_seconds !== null
          ? formatDurationSeconds(latestStat.last_completion_time_seconds)
          : '—',
      latestGameName: latestGame?.name ?? latestStat?.game_id ?? 'No completed rounds yet',
      lastPlayedDate: latestStat ? formatLastPlayedDate(latestStat.last_played_at) : '—',
    }
  }, [stats])

  if (!user) return null

  return (
    <>
      <SeoHead
        title="My Progress — AptiZaro"
        description="View your compact AptiZaro game progress summary, completed round counts, and latest completion times."
        canonicalPath="/my-progress"
        robots="noindex, nofollow"
      />
      <section className="py-12 sm:py-16">
        <Container className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
            <div className="flex items-center gap-4">
              {identity && (
                <UserAvatar
                  avatar={identity.avatar}
                  photoRetryKey={photoRetryKey}
                  size="lg"
                  label={`${identity.displayName} avatar`}
                />
              )}
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
                  {identity?.displayName ?? 'Your progress summary'}
                </p>
                <h1 className="mt-1 font-display text-4xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-5xl">
                  My Progress
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">
                  One compact summary per game showing completed rounds, your latest round
                  completion time, and when you last played.
                </p>
              </div>
            </div>

            <ButtonLink to="/games" variant="primary" size="sm">
              Play a game
            </ButtonLink>
          </div>

          {loading ? (
            <LoadingState label="Loading your game summary..." />
          ) : error ? (
            <div
              role="alert"
              className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] p-5 text-sm text-[var(--danger)]"
            >
              {error}
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Completed rounds"
                  value={summary.totalCompletedRounds.toLocaleString()}
                  detail="Only successfully completed rounds count"
                  icon={CheckCircle2}
                />
                <MetricCard
                  label="Games practiced"
                  value={String(summary.gamesPracticed)}
                  detail="Games with at least one completed round"
                  icon={Gamepad2}
                />
                <MetricCard
                  label="Latest completion time"
                  value={summary.latestCompletionTime}
                  detail={summary.latestGameName}
                  icon={Clock3}
                />
                <MetricCard
                  label="Last played"
                  value={summary.lastPlayedDate}
                  detail="Most recent completed round"
                  icon={Calendar}
                />
              </div>

              {stats.length === 0 ? (
                <EmptyState
                  icon={<Activity className="size-5" aria-hidden="true" />}
                  title="Your progress starts with your first completed round"
                  description="Complete a puzzle or round while signed in and your compact per-game progress summary will appear here."
                  action={
                    <ButtonLink to="/games" variant="primary" size="md">
                      Explore practice games
                    </ButtonLink>
                  }
                />
              ) : (
                <section className="space-y-4">
                  <SectionHeading
                    as="h2"
                    eyebrow="Compact summary by game"
                    title="Your practiced games"
                    description="Completed round counts, latest completion durations, and last played dates."
                  />
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {stats.map((stat) => {
                      const game = getGameBySlug(stat.game_id)
                      const isQueens = stat.game_id === 'queens-challenge'
                      const formattedTime =
                        stat.last_completion_time_seconds !== null
                          ? formatDurationSeconds(stat.last_completion_time_seconds)
                          : null
                      const formattedDate = formatLastPlayedDate(stat.last_played_at)

                      return (
                        <Card
                          key={stat.id}
                          padding="lg"
                          className="flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                                {game?.area ?? 'Aptitude game'}
                              </p>
                              <Badge variant="success" size="sm">
                                Played {stat.games_played}{' '}
                                {stat.games_played === 1 ? 'time' : 'times'}
                              </Badge>
                            </div>
                            <h3 className="font-display text-2xl font-normal text-[var(--text)]">
                              {game?.name ?? stat.game_id}
                            </h3>
                          </div>

                          <dl className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3">
                            <div>
                              <dt className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                                Latest completion time
                              </dt>
                              <dd
                                className={
                                  isQueens
                                    ? 'mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--accent-text)]'
                                    : 'mt-1 font-mono text-lg font-medium tabular-nums text-[var(--text)]'
                                }
                              >
                                {formattedTime ?? '—'}
                              </dd>
                            </div>
                            <div className="text-right">
                              <dt className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                                Completed rounds
                              </dt>
                              <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-[var(--text)]">
                                {stat.games_played}
                              </dd>
                            </div>
                          </dl>

                          <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 font-mono text-xs text-[var(--text-muted)]">
                            <span>Last played: {formattedDate}</span>
                            <ButtonLink to={`/games/${stat.game_id}`} variant="ghost" size="sm">
                              Play
                            </ButtonLink>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </Container>
      </section>
    </>
  )
}
