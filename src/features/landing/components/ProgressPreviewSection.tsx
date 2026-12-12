import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowRight, Lock, Target, TrendingUp, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { useAuth } from '@/features/auth/useAuth'
import { GAMES_CATALOGUE, getGameBySlug } from '@/features/games/registry'
import { getMyGameAttemptHistory } from '@/features/games/services/myGameAttemptHistoryService'
import type { GameAttempt } from '@/lib/database.types'

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

export function ProgressPreviewSection() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const [attempts, setAttempts] = useState<GameAttempt[]>([])
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const historyLoading = Boolean(userId && resolvedUserId !== userId)

  useEffect(() => {
    if (!userId) return
    let active = true

    void getMyGameAttemptHistory(userId)
      .then((history) => {
        if (!active) return
        setAttempts(history.attempts)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoadError(error instanceof Error ? error.message : 'Unable to load your recent history.')
      })
      .finally(() => {
        if (active) setResolvedUserId(userId)
      })

    return () => {
      active = false
    }
  }, [userId])

  const summary = useMemo(() => {
    const totalScore = attempts.reduce((sum, attempt) => sum + attempt.total_score, 0)
    const withRounds = attempts.filter(
      (attempt) => attempt.correct_count + attempt.incorrect_count + attempt.skipped_count > 0,
    )
    const averageAccuracy = withRounds.length
      ? withRounds.reduce((sum, attempt) => sum + attempt.accuracy_percent, 0) / withRounds.length
      : null

    const perGame = GAMES_CATALOGUE.filter((game) => game.playable).map((game) => {
      const gameAttempts = attempts.filter((attempt) => attempt.game_slug === game.slug)
      const gameWithRounds = gameAttempts.filter(
        (attempt) => attempt.correct_count + attempt.incorrect_count + attempt.skipped_count > 0,
      )
      const accuracy = gameWithRounds.length
        ? gameWithRounds.reduce((sum, attempt) => sum + attempt.accuracy_percent, 0) /
          gameWithRounds.length
        : null
      const score = gameAttempts.reduce((sum, attempt) => sum + attempt.total_score, 0)

      return {
        game,
        sessions: gameAttempts.length,
        score,
        accuracy,
      }
    })

    return {
      totalScore,
      averageAccuracy,
      gamesPlayed: attempts.length,
      perGame,
      recent: attempts.slice(0, 3),
    }
  }, [attempts])

  return (
    <section className="border-y border-[var(--az-border)] bg-[var(--az-surface-inset)] py-20 sm:py-24">
      <Container>
        <SectionHeading
          eyebrow="Performance analytics"
          title="Your Progress. Your Growth."
          description="Track real scores, accuracy trends, and round-by-round answer reviews backed securely by your account."
          action={
            user ? (
              <ButtonLink to="/my-progress" variant="primary" size="sm">
                <span>Open Full Dashboard</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </ButtonLink>
            ) : undefined
          }
        />

        {authLoading || historyLoading ? (
          <div className="az-glass mt-10 rounded-2xl p-8 text-center text-sm text-[var(--az-text-muted)]">
            Checking your saved practice history...
          </div>
        ) : !user ? (
          <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card surface="glass" padding="lg" className="flex flex-col justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] px-3 py-1 text-xs font-semibold text-[var(--az-lavender-ink)]">
                  <Lock className="size-3.5" aria-hidden="true" />
                  <span>Private Student Analytics</span>
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold text-[var(--az-text)]">
                  Sign in to record and review every 6-minute run.
                </h3>
                <p className="mt-3 text-sm leading-6 text-[var(--az-text-muted)]">
                  AptiZaro only shows genuine metrics saved from your own practice sessions — no
                  sample leaderboards or simulated scores. Sign in once to unlock persistent session
                  history, accuracy breakdowns, and question-level answer reviews.
                </p>
              </div>

              <div className="grid gap-3 border-t border-[var(--az-border)] pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
                    Session Metric
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--az-text)]">
                    Total Score &amp; Level
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
                    Precision Metric
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--az-text)]">
                    Accuracy by Game
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
                    Deep Review
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--az-text)]">
                    Round Explanations
                  </p>
                </div>
              </div>
            </Card>

            <Card surface="default" padding="lg" className="flex flex-col justify-between gap-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
                  Get Started
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-[var(--az-text)]">
                  Keep your placement preparation in one place.
                </h3>
                <p className="mt-2 text-sm leading-6 text-[var(--az-text-muted)]">
                  Practice Motion Challenge, Geo Sudoku, and Switch Challenge immediately or create
                  an account to save every run automatically.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <ButtonLink to="/login" variant="primary" size="md">
                  <span>Sign In to View Progress</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink to="/register" variant="outline" size="md">
                  <span>Create Account</span>
                </ButtonLink>
              </div>
            </Card>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="mt-10 rounded-2xl border border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] p-6 text-sm text-[var(--az-danger-ink)]"
          >
            {loadError}
          </div>
        ) : attempts.length === 0 ? (
          <Card
            surface="glass"
            padding="lg"
            className="mt-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]">
                <Activity className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold text-[var(--az-text)]">
                  No recorded sessions yet
                </h3>
                <p className="mt-1 text-sm leading-6 text-[var(--az-text-muted)]">
                  Complete a six-minute challenge run while signed in to populate your score,
                  accuracy, and game-by-game mastery chart here.
                </p>
              </div>
            </div>
            <ButtonLink to="/games/motion-challenge" variant="primary" size="md">
              <span>Play Your First Run</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          </Card>
        ) : (
          <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Card surface="default" padding="md">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
                      Total Score
                    </span>
                    <Trophy className="size-4 text-[var(--az-chartreuse-ink)]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--az-text)]">
                    {summary.totalScore.toLocaleString()}
                  </p>
                </Card>
                <Card surface="default" padding="md">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
                      Avg Accuracy
                    </span>
                    <Target className="size-4 text-[var(--az-lavender-ink)]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--az-text)]">
                    {summary.averageAccuracy !== null
                      ? `${summary.averageAccuracy.toFixed(1)}%`
                      : '—'}
                  </p>
                </Card>
                <Card surface="default" padding="md">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
                      Games Played
                    </span>
                    <TrendingUp
                      className="size-4 text-[var(--az-lavender-ink)]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--az-text)]">
                    {summary.gamesPlayed}
                  </p>
                </Card>
              </div>

              <Card surface="default" padding="lg" className="space-y-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--az-text-muted)]">
                  Game-specific accuracy
                </p>
                <div className="space-y-4">
                  {summary.perGame.map(({ game, sessions, score, accuracy }) => (
                    <div key={game.slug} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--az-text)]">{game.name}</span>
                        <span className="tabular-nums text-[var(--az-text-muted)]">
                          {sessions > 0
                            ? `${accuracy !== null ? `${accuracy.toFixed(0)}%` : '—'} · ${score} pts (${sessions} runs)`
                            : 'No runs yet'}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--az-surface-inset)]">
                        <div
                          className="h-full rounded-full bg-[#CBB3E8] transition-all duration-300"
                          style={{
                            width: `${accuracy !== null ? Math.min(100, Math.max(6, accuracy)) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <Card surface="default" padding="lg" className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--az-text-muted)]">
                    Recent game activity
                  </p>
                  <Link
                    to="/my-progress"
                    className="text-xs font-semibold text-[var(--az-lavender-ink)] transition hover:text-[var(--az-text)]"
                  >
                    See all runs →
                  </Link>
                </div>

                <div className="mt-4 divide-y divide-[var(--az-border)]">
                  {summary.recent.map((attempt) => {
                    const game = getGameBySlug(attempt.game_slug)
                    const isPartial = attempt.status === 'abandoned'
                    return (
                      <div
                        key={attempt.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-[var(--az-text)]">
                              {game?.name ?? attempt.game_slug}
                            </p>
                            <Badge variant={isPartial ? 'neutral' : 'success'} size="sm">
                              {isPartial ? 'Ended early' : 'Completed'}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--az-text-muted)]">
                            Level {attempt.highest_level_reached} · {attempt.correct_count} solved ·{' '}
                            {formatDuration(attempt.elapsed_seconds)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold tabular-nums text-[var(--az-text)]">
                            {attempt.total_score} pts
                          </p>
                          <p className="text-[11px] tabular-nums text-[var(--az-text-muted)]">
                            {attempt.accuracy_percent.toFixed(0)}% accuracy
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </Card>
          </div>
        )}
      </Container>
    </section>
  )
}
