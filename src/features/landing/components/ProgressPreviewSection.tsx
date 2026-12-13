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
    <section className="border-y border-[var(--border)] bg-[var(--surface)] py-12 sm:py-16">
      <Container>
        <SectionHeading
          eyebrow="Performance analytics"
          title="Your Progress. Your Growth."
          description="Track real scores, accuracy trends, and round-by-round answer reviews backed securely by your account."
          action={
            user ? (
              <ButtonLink to="/my-progress" variant="primary" size="sm">
                <span>Open full dashboard</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </ButtonLink>
            ) : undefined
          }
        />

        {authLoading || historyLoading ? (
          <div className="mt-8 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-8 text-center text-sm text-[var(--text-muted)]">
            Checking your saved practice history...
          </div>
        ) : !user ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card padding="lg" className="flex flex-col justify-between gap-6 bg-[var(--bg)]">
              <div>
                <Badge variant="neutral" size="sm">
                  <Lock className="size-3" aria-hidden="true" />
                  <span>Private student analytics</span>
                </Badge>
                <h3 className="mt-4 font-display text-2xl font-normal text-[var(--text)]">
                  Sign in to record and review every 6-minute run.
                </h3>
                <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
                  AptiZaro only displays genuine metrics saved from your own practice sessions — no
                  sample leaderboards or simulated scores. Sign in once to unlock timed games,
                  persistent session history, and question-level reviews.
                </p>
              </div>

              <div className="grid gap-3 border-t border-[var(--border)] pt-5 sm:grid-cols-3">
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Session metric
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">
                    Total score &amp; level
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Precision metric
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">Accuracy by game</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Deep review
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">Round explanations</p>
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
                  Challenge, and Grid Challenge and save every attempt automatically.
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
        ) : attempts.length === 0 ? (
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
                  No recorded sessions yet
                </h3>
                <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                  Complete a six-minute challenge run while signed in to populate your score,
                  accuracy, and game-by-game mastery chart here.
                </p>
              </div>
            </div>
            <ButtonLink to="/games/motion-challenge" variant="primary" size="md">
              <span>Play your first run</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          </Card>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Card padding="md" className="bg-[var(--bg)]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      Total score
                    </span>
                    <Trophy className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
                    {summary.totalScore.toLocaleString()}
                  </p>
                </Card>
                <Card padding="md" className="bg-[var(--bg)]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      Avg accuracy
                    </span>
                    <Target className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
                    {summary.averageAccuracy !== null
                      ? `${summary.averageAccuracy.toFixed(1)}%`
                      : '—'}
                  </p>
                </Card>
                <Card padding="md" className="bg-[var(--bg)]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      Games played
                    </span>
                    <TrendingUp className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
                    {summary.gamesPlayed}
                  </p>
                </Card>
              </div>

              <Card padding="lg" className="space-y-4 bg-[var(--bg)]">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Game-specific accuracy
                </p>
                <div className="space-y-4">
                  {summary.perGame.map(({ game, sessions, score, accuracy }) => (
                    <div key={game.slug} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text)]">{game.name}</span>
                        <span className="font-mono tabular-nums text-[var(--text-muted)]">
                          {sessions > 0
                            ? `${accuracy !== null ? `${accuracy.toFixed(0)}%` : '—'} · ${score} pts (${sessions} runs)`
                            : 'No runs yet'}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-hover)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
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

            <Card padding="lg" className="flex flex-col justify-between gap-4 bg-[var(--bg)]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Recent game activity
                  </p>
                  <Link
                    to="/my-progress"
                    className="font-mono text-xs text-[var(--accent-text)] underline-offset-4 hover:underline"
                  >
                    See all runs →
                  </Link>
                </div>

                <div className="mt-4 divide-y divide-[var(--border)]">
                  {summary.recent.map((attempt) => {
                    const game = getGameBySlug(attempt.game_slug)
                    const isPartial = attempt.status === 'abandoned'
                    return (
                      <div
                        key={attempt.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-[var(--text)]">
                              {game?.name ?? attempt.game_slug}
                            </p>
                            <Badge variant={isPartial ? 'neutral' : 'success'} size="sm">
                              {isPartial ? 'Ended early' : 'Completed'}
                            </Badge>
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                            Level {attempt.highest_level_reached} · {attempt.correct_count} solved ·{' '}
                            {formatDuration(attempt.elapsed_seconds)}
                          </p>
                        </div>
                        <div className="text-right font-mono">
                          <p className="text-sm font-medium tabular-nums text-[var(--text)]">
                            {attempt.total_score} pts
                          </p>
                          <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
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
