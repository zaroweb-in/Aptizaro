import { useEffect, useMemo, useState } from 'react'
import { Activity, Clock3, Gamepad2, Target, Trophy } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { useAuth } from '@/features/auth/useAuth'
import { GAMES_CATALOGUE, getGameBySlug } from '@/features/games/registry'
import { getMyGameAttemptHistory } from '@/features/games/services/myGameAttemptHistoryService'
import {
  computeProgressAnalytics,
  evaluateStoredAnswerMetrics,
  evaluateStoredAttemptMetrics,
  extractAnswerPerformance,
  formatPercentDisplay,
} from '@/features/games/services/performanceAnalytics'
import { useProfileIdentity } from '@/features/profile/useProfileIdentity'
import { SeoHead } from '@/features/seo/SeoHead'
import type { AttemptAnswer, GameAttempt } from '@/lib/database.types'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(safeSeconds / 60)
  const remainingSeconds = safeSeconds % 60
  return minutes > 0 ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`
}

function getAttemptTotalRounds(attempt: GameAttempt): number {
  return attempt.correct_count + attempt.incorrect_count + attempt.skipped_count
}

function getAttemptRemainingSeconds(attempt: GameAttempt): number {
  return Math.max(0, attempt.duration_seconds - attempt.elapsed_seconds)
}

function getAttemptStatusMeta(status: GameAttempt['status']): {
  label: string
  variant: BadgeVariant
  isPartialRun: boolean
} {
  switch (status) {
    case 'abandoned':
      return { label: 'Ended early', variant: 'neutral', isPartialRun: true }
    case 'expired':
    case 'completed':
      return { label: 'Completed (6m)', variant: 'success', isPartialRun: false }
  }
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

function formatAnswerValue(
  value: AttemptAnswer['selected_answer'] | AttemptAnswer['correct_answer'],
): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(' → ')
  }
  return JSON.stringify(value)
}

function AnswerReview({
  answer,
  gameSlug,
}: {
  answer: AttemptAnswer
  gameSlug: AttemptAnswer extends never ? never : string
}) {
  const selected = answer.selected_answer
  const correct = answer.correct_answer
  const perf = extractAnswerPerformance(answer)
  const roundEval = evaluateStoredAnswerMetrics(
    gameSlug as Parameters<typeof evaluateStoredAnswerMetrics>[0],
    answer,
  )
  const explanation =
    answer.explanation ||
    (typeof answer.question_snapshot === 'object' &&
    answer.question_snapshot !== null &&
    !Array.isArray(answer.question_snapshot) &&
    typeof answer.question_snapshot.explanation === 'string'
      ? answer.question_snapshot.explanation
      : '')

  return (
    <div className="border-t border-[var(--border)] py-4 first:border-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs font-medium text-[var(--text)]">
          Level {answer.level_number} · Round {answer.round_index}
        </p>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-[var(--accent-text)]">
            {roundEval.accuracyPercent !== null
              ? `${formatPercentDisplay(roundEval.accuracyPercent)} acc`
              : 'Accuracy unavailable'}
          </span>
          <span
            className={
              answer.outcome === 'correct'
                ? 'font-medium text-[var(--success)]'
                : 'font-medium text-[var(--danger)]'
            }
          >
            {answer.outcome === 'correct'
              ? 'Correct'
              : answer.outcome === 'incorrect'
                ? 'Incorrect'
                : 'Skipped'}
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        Your answer:{' '}
        <span className="font-mono text-[var(--text)]">
          {selected === null ? 'No answer' : formatAnswerValue(selected)}
        </span>
      </p>
      {answer.outcome !== 'correct' && (
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Correct answer:{' '}
          <span className="font-mono text-[var(--success)]">
            {correct === null ? 'Not recorded' : formatAnswerValue(correct)}
          </span>
        </p>
      )}
      {perf && (
        <p className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)]">
          {perf.gameSlug === 'motion-challenge' &&
            `Optimal ${perf.optimalMoves ?? '—'} · Moves ${perf.actualMoves ?? '—'} · Invalid ${perf.invalidAttempts ?? 0}${perf.extraMoves ? ` · Extra ${perf.extraMoves}` : ''}`}
          {perf.gameSlug === 'geo-sudoku' &&
            `Placements: ${perf.correctPlacements ?? 0} correct · ${perf.wrongPlacements ?? 0} wrong`}
          {perf.gameSlug === 'switch-challenge' &&
            `Scored: ${perf.correctAnswers ?? 0}/${perf.scoredQuestions ?? 1} correct`}
          {perf.gameSlug === 'grid-challenge' &&
            `Symmetry: ${formatPercentDisplay(perf.symmetryAccuracyPercent ?? 0)} · Recall: ${formatPercentDisplay(perf.recallAccuracyPercent ?? 0)} (${perf.recallMatchedPositions ?? 0}/${perf.recallRequiredPositions ?? 0})`}
          {perf.gameSlug === 'queens-challenge' &&
            `${perf.queensDifficulty ? `${perf.queensDifficulty.charAt(0).toUpperCase()}${perf.queensDifficulty.slice(1)}` : 'Classic'}${perf.boardSize ? ` (${perf.boardSize}×${perf.boardSize})` : ''} · Placements: ${perf.correctPlacements ?? 0} valid · ${perf.wrongPlacements ?? 0} ${(perf.wrongPlacements ?? 0) === 1 ? 'mismatch' : 'mismatches'}`}
          {perf.timeEfficiencyPercent !== null
            ? ` · Time efficiency: ${formatPercentDisplay(perf.timeEfficiencyPercent)}`
            : ''}
        </p>
      )}
      {explanation && (
        <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">{explanation}</p>
      )}
      <p className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
        {answer.points_awarded} points · {formatDuration(answer.elapsed_seconds)}
        {answer.used_hint ? ' · Hint used' : ''}
      </p>
    </div>
  )
}

export function MyProgressPage() {
  const { user } = useAuth()
  const { identity } = useProfileIdentity()
  const userId = user?.id
  const [attempts, setAttempts] = useState<GameAttempt[]>([])
  const [answers, setAnswers] = useState<AttemptAnswer[]>([])
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loading = Boolean(userId && resolvedUserId !== userId)

  useEffect(() => {
    if (!userId) return
    let active = true

    void getMyGameAttemptHistory(userId)
      .then((history) => {
        if (!active) return
        setAttempts(history.attempts)
        setAnswers(history.answers)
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

  const answersByAttempt = useMemo(() => {
    const grouped = new Map<string, AttemptAnswer[]>()
    for (const answer of answers) {
      const current = grouped.get(answer.attempt_id) ?? []
      current.push(answer)
      grouped.set(answer.attempt_id, current)
    }
    return grouped
  }, [answers])

  const analytics = useMemo(
    () => computeProgressAnalytics(attempts, answersByAttempt),
    [attempts, answersByAttempt],
  )

  const summary = useMemo(() => {
    const totalScore = attempts.reduce((sum, attempt) => sum + attempt.total_score, 0)
    const totalTime = attempts.reduce((sum, attempt) => sum + attempt.elapsed_seconds, 0)
    const interruptedCount = attempts.filter(
      (attempt) => getAttemptStatusMeta(attempt.status).isPartialRun,
    ).length
    return {
      totalScore,
      averageAccuracy: analytics.overallAverageAccuracy,
      timeEfficiency: analytics.overallTimeEfficiency,
      totalSolvedRounds: analytics.totalSolvedRounds,
      totalMistakesOrExtraMoves: analytics.totalMistakesOrExtraMoves,
      totalTime,
      interruptedCount,
    }
  }, [analytics, attempts])

  const gameStats = useMemo(() => {
    return GAMES_CATALOGUE.filter((game) => analytics.byGame.has(game.slug)).map((game) => {
      const agg = analytics.byGame.get(game.slug)!
      return {
        game,
        sessions: agg.sessions,
        endedEarlyCount: agg.endedEarlyCount,
        solvedRounds: agg.solvedRounds,
        score: agg.totalScore,
        accuracy: agg.averageAccuracy,
        timeEfficiency: agg.averageTimeEfficiency,
        mistakesOrExtraMoves: agg.totalMistakesOrExtraMoves,
      }
    })
  }, [analytics])

  if (!user) return null

  return (
    <>
      <SeoHead
        title="My Progress — AptiZaro"
        description="Review your personal AptiZaro scores, accuracy trends, and round-by-round answer reviews."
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
                  size="lg"
                  label={`${identity.displayName} avatar`}
                />
              )}
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
                  {identity?.displayName ?? 'Your learning analytics'}
                </p>
                <h1 className="mt-1 font-display text-4xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-5xl">
                  My Progress
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">
                  Every completed or interrupted practice run adds to your personal learning
                  history. Review your results, spot patterns, and keep improving.
                </p>
              </div>
            </div>

            <ButtonLink to="/games" variant="primary" size="sm">
              Play a game
            </ButtonLink>
          </div>

          {loading ? (
            <LoadingState label="Loading your game history..." />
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
                  label="Total points"
                  value={summary.totalScore.toLocaleString()}
                  detail={`${summary.totalSolvedRounds} rounds completed across ${attempts.length} ${attempts.length === 1 ? 'session' : 'sessions'}`}
                  icon={Trophy}
                />
                <MetricCard
                  label="Average accuracy"
                  value={
                    summary.averageAccuracy !== null
                      ? formatPercentDisplay(summary.averageAccuracy)
                      : '—'
                  }
                  detail="Mean of available game-level round accuracies"
                  icon={Target}
                />
                <MetricCard
                  label="Time efficiency"
                  value={
                    summary.timeEfficiency !== null
                      ? formatPercentDisplay(summary.timeEfficiency)
                      : '—'
                  }
                  detail={`Separate from accuracy · ${formatDuration(summary.totalTime)} total time`}
                  icon={Clock3}
                />
                <MetricCard
                  label="Mistakes / extra moves"
                  value={
                    summary.totalMistakesOrExtraMoves !== null
                      ? String(summary.totalMistakesOrExtraMoves)
                      : '—'
                  }
                  detail={
                    summary.interruptedCount > 0
                      ? `${attempts.length} sessions (${summary.interruptedCount} ended early)`
                      : 'Recorded wrong actions & extra moves'
                  }
                  icon={Gamepad2}
                />
              </div>

              {attempts.length === 0 ? (
                <EmptyState
                  icon={<Activity className="size-5" aria-hidden="true" />}
                  title="Your progress starts with your first game"
                  description="You do not have any saved sessions yet. Complete a six-minute run or end a session early while signed in and your real results will appear here."
                  action={
                    <ButtonLink to="/games" variant="primary" size="md">
                      Explore practice games
                    </ButtonLink>
                  }
                />
              ) : (
                <>
                  <section className="space-y-4">
                    <SectionHeading
                      as="h2"
                      eyebrow="Performance by game"
                      title="Where you're improving"
                      description="Scores, solved rounds, and accuracy calculated from your saved attempts."
                    />
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {gameStats.map(
                        ({
                          game,
                          sessions,
                          endedEarlyCount,
                          solvedRounds,
                          score,
                          accuracy,
                          timeEfficiency,
                          mistakesOrExtraMoves,
                        }) => (
                          <Card key={game.slug} padding="lg" className="space-y-3">
                            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                              {game.area}
                            </p>
                            <h3 className="font-display text-2xl font-normal text-[var(--text)]">
                              {game.name}
                            </h3>
                            <div className="flex items-end justify-between gap-3">
                              <div>
                                <p className="font-mono text-2xl font-medium tabular-nums text-[var(--text)]">
                                  {score.toLocaleString()}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">Total points</p>
                              </div>
                              <div className="text-right">
                                <p className="font-mono text-xl font-medium tabular-nums text-[var(--accent-text)]">
                                  {accuracy !== null ? formatPercentDisplay(accuracy) : '—'}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">Avg. accuracy</p>
                              </div>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-hover)]">
                              <div
                                className="h-full rounded-full bg-[var(--accent)]"
                                style={{
                                  width: `${accuracy !== null ? Math.min(100, Math.max(6, accuracy)) : 0}%`,
                                }}
                              />
                            </div>
                            <p className="font-mono text-[11px] text-[var(--text-muted)]">
                              {sessions} {sessions === 1 ? 'session' : 'sessions'} · {solvedRounds}{' '}
                              completed
                              {timeEfficiency !== null
                                ? ` · ${formatPercentDisplay(timeEfficiency)} time eff.`
                                : ''}
                              {mistakesOrExtraMoves !== null
                                ? ` · ${mistakesOrExtraMoves} mistakes/extra`
                                : ''}
                              {endedEarlyCount > 0 ? ` · ${endedEarlyCount} ended early` : ''}
                            </p>
                          </Card>
                        ),
                      )}
                    </div>
                  </section>

                  <section className="space-y-4">
                    <SectionHeading
                      as="h2"
                      eyebrow="Session history"
                      title="Recent activity"
                      description="Open any session to review answers, corrections, and time spent per round."
                    />
                    <div className="space-y-3">
                      {attempts.map((attempt) => {
                        const game = getGameBySlug(attempt.game_slug)
                        const attemptAnswers = answersByAttempt.get(attempt.id) ?? []
                        const statusMeta = getAttemptStatusMeta(attempt.status)
                        const totalRounds = getAttemptTotalRounds(attempt)
                        const remainingSeconds = getAttemptRemainingSeconds(attempt)
                        const evaluated = evaluateStoredAttemptMetrics(attempt, attemptAnswers)

                        return (
                          <Card key={attempt.id} padding="lg">
                            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-mono text-xs text-[var(--text-muted)]">
                                    {formatDate(attempt.ended_at)}
                                  </p>
                                  <Badge variant={statusMeta.variant} size="sm">
                                    {statusMeta.label}
                                  </Badge>
                                  {evaluated.accuracySource === 'unavailable' &&
                                    totalRounds > 0 && (
                                      <Badge variant="neutral" size="sm">
                                        Legacy run · accuracy unavailable
                                      </Badge>
                                    )}
                                </div>
                                <h3 className="mt-1 font-display text-2xl font-normal text-[var(--text)]">
                                  {game?.name ?? attempt.game_slug}
                                </h3>
                                <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                                  Level {attempt.highest_level_reached} reached ·{' '}
                                  {attempt.correct_count} solved
                                  {totalRounds > 0
                                    ? ` of ${totalRounds} ${totalRounds === 1 ? 'round' : 'rounds'}`
                                    : ' (0 rounds answered)'}
                                  {attempt.incorrect_count > 0
                                    ? ` · ${attempt.incorrect_count} incorrect`
                                    : ''}
                                  {attempt.skipped_count > 0
                                    ? ` · ${attempt.skipped_count} skipped`
                                    : ''}
                                  {evaluated.mistakesOrExtraMoves !== null &&
                                  evaluated.mistakesOrExtraMoves > 0
                                    ? ` · ${evaluated.mistakesOrExtraMoves} mistakes/extra`
                                    : ''}
                                  {statusMeta.isPartialRun
                                    ? ` · ${formatDuration(remainingSeconds)} remaining`
                                    : ''}
                                </p>
                              </div>
                              <div className="grid grid-cols-2 gap-4 font-mono text-left sm:grid-cols-4 sm:text-right">
                                <div>
                                  <p className="text-lg font-medium tabular-nums text-[var(--text)]">
                                    {attempt.total_score}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-muted)]">Points</p>
                                </div>
                                <div>
                                  <p className="text-lg font-medium tabular-nums text-[var(--accent-text)]">
                                    {evaluated.accuracyPercent !== null
                                      ? formatPercentDisplay(evaluated.accuracyPercent)
                                      : '—'}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-muted)]">Accuracy</p>
                                </div>
                                <div>
                                  <p className="text-lg font-medium tabular-nums text-[var(--text)]">
                                    {evaluated.timeEfficiencyPercent !== null
                                      ? formatPercentDisplay(evaluated.timeEfficiencyPercent)
                                      : '—'}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-muted)]">Time eff.</p>
                                </div>
                                <div>
                                  <p className="text-lg font-medium tabular-nums text-[var(--text)]">
                                    {formatDuration(attempt.elapsed_seconds)}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-muted)]">
                                    {statusMeta.isPartialRun ? 'Elapsed' : 'Time'}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <details className="mt-4 border-t border-[var(--border)] pt-3">
                              <summary className="cursor-pointer font-mono text-xs font-medium text-[var(--accent-text)] hover:underline">
                                Review session ({attemptAnswers.length}{' '}
                                {attemptAnswers.length === 1 ? 'round' : 'rounds'})
                              </summary>
                              <div className="mt-3">
                                {attemptAnswers.length ? (
                                  attemptAnswers.map((answer) => (
                                    <AnswerReview
                                      key={answer.id}
                                      answer={answer}
                                      gameSlug={attempt.game_slug}
                                    />
                                  ))
                                ) : (
                                  <p className="py-3 text-xs text-[var(--text-muted)]">
                                    No answered rounds were saved for this session.
                                  </p>
                                )}
                              </div>
                            </details>
                          </Card>
                        )
                      })}
                    </div>
                  </section>
                </>
              )}
              <p className="text-xs leading-5 text-[var(--text-muted)]">
                Session scores are currently client-reported and marked unverified. They are not
                eligible for leaderboards.
              </p>
            </>
          )}
        </Container>
      </section>
    </>
  )
}
