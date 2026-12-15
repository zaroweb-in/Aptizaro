import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowRight, Calendar, Clock3, Lock, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { useAuth } from '@/features/auth/useAuth'
import { getGameBySlug } from '@/features/games/registry'
import { getMyGameStats } from '@/features/games/services/userGameStatsService'
import type { UserGameStat } from '@/lib/database.types'
import { formatDurationSeconds } from '@/lib/utils/formatTime'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))
}

export function ProgressPreviewSection() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const [stats, setStats] = useState<UserGameStat[]>([])
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const historyLoading = Boolean(userId && resolvedUserId !== userId)

  useEffect(() => {
    if (!userId) return
    let active = true

    void getMyGameStats(userId)
      .then((rows) => {
        if (!active) return
        setStats(rows)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoadError(error instanceof Error ? error.message : 'Unable to load your summary.')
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
    return {
      totalCompletedRounds,
      gamesPracticed: stats.length,
      latestCompletionTime:
        latestStat && latestStat.last_completion_time_seconds !== null
          ? formatDurationSeconds(latestStat.last_completion_time_seconds)
          : '—',
      lastPlayedDate: latestStat ? formatDate(latestStat.last_played_at) : '—',
    }
  }, [stats])

  return (
    <section className="border-y border-[var(--border)] bg-[var(--surface)] py-12 sm:py-16">
      <Container>
        <SectionHeading
          eyebrow="Compact progress tracking"
          title="Your Progress. Your Growth."
          description="Track completed rounds, latest completion times, and last played dates backed securely by your account."
          action={
            user ? (
              <ButtonLink to="/my-progress" variant="primary" size="sm">
                <span>Open My Progress</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </ButtonLink>
            ) : undefined
          }
        />

        {authLoading || historyLoading ? (
          <div className="mt-8 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-8 text-center text-sm text-[var(--text-muted)]">
            Checking your saved practice summary...
          </div>
        ) : !user ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card padding="lg" className="flex flex-col justify-between gap-6 bg-[var(--bg)]">
              <div>
                <Badge variant="neutral" size="sm">
                  <Lock className="size-3" aria-hidden="true" />
                  <span>Private student progress</span>
                </Badge>
                <h3 className="mt-4 font-display text-2xl font-normal text-[var(--text)]">
                  Sign in to record and review every 6-minute run.
                </h3>
                <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
                  AptiZaro saves one clean summary per game — completed round count, latest
                  completion time, and last played date — with no sample data or bloated logs.
                </p>
              </div>

              <div className="grid gap-3 border-t border-[var(--border)] pt-5 sm:grid-cols-3">
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Rounds metric
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">Completed rounds</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Pace metric
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">
                    Latest completion time
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Recency metric
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">Last played date</p>
                </div>
              </div>
            </Card>

            <Card padding="lg" className="flex flex-col justify-between gap-6 bg-[var(--bg)]">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
                  Get started
                </p>
                <h3 className="mt-2 font-display text-2xl font-normal text-[var(--text)]">
                  Keep your placement preparation in one place.
                </h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  Create a free student account to enter Motion Challenge, Geo Sudoku, Switch
                  Challenge, Grid Challenge, and Queens Challenge and keep a clean summary per game.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <ButtonLink to="/login" variant="primary" size="md">
                  <span>Sign in to play</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink to="/register" variant="outline" size="md">
                  <span>Create account</span>
                </ButtonLink>
              </div>
            </Card>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="mt-8 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-6 text-sm text-[var(--danger)]"
          >
            {loadError}
          </div>
        ) : stats.length === 0 ? (
          <Card
            padding="lg"
            className="mt-8 flex flex-col items-start justify-between gap-6 bg-[var(--bg)] sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
                <Activity className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-2xl font-normal text-[var(--text)]">
                  No completed rounds yet
                </h3>
                <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                  Complete your first round while signed in to start tracking your per-game summary
                  here.
                </p>
              </div>
            </div>
            <ButtonLink to="/games/motion-challenge" variant="primary" size="md">
              <span>Play your first round</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          </Card>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="grid gap-4 sm:grid-cols-3">
              <Card padding="md" className="bg-[var(--bg)]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Completed rounds
                  </span>
                  <TrendingUp className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
                  {summary.totalCompletedRounds}
                </p>
              </Card>
              <Card padding="md" className="bg-[var(--bg)]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Latest time
                  </span>
                  <Clock3 className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
                  {summary.latestCompletionTime}
                </p>
              </Card>
              <Card padding="md" className="bg-[var(--bg)]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Last played
                  </span>
                  <Calendar className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-sm font-medium text-[var(--text)]">
                  {summary.lastPlayedDate}
                </p>
              </Card>
            </div>

            <Card padding="lg" className="flex flex-col justify-between gap-4 bg-[var(--bg)]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Game summaries
                </p>
                <Link
                  to="/my-progress"
                  className="font-mono text-xs text-[var(--accent-text)] underline-offset-4 hover:underline"
                >
                  Open My Progress →
                </Link>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {stats.map((stat) => {
                  const game = getGameBySlug(stat.game_id)
                  return (
                    <div
                      key={stat.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-[var(--text)]">
                          {game?.name ?? stat.game_id}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          Last played: {formatDate(stat.last_played_at)}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <p className="text-sm font-medium tabular-nums text-[var(--text)]">
                          Played {stat.games_played} {stat.games_played === 1 ? 'time' : 'times'}
                        </p>
                        <p className="text-[11px] tabular-nums text-[var(--accent-text)]">
                          {stat.last_completion_time_seconds !== null
                            ? formatDurationSeconds(stat.last_completion_time_seconds)
                            : '—'}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>
        )}
      </Container>
    </section>
  )
}
