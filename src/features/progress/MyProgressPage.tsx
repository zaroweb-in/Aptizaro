import { useEffect, useMemo, useState } from 'react'
import { Activity, Clock3, Gamepad2, Target, Trophy } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { useAuth } from '@/features/auth/useAuth'
import { GAMES_CATALOGUE, getGameBySlug } from '@/features/games/registry'
import { getMyGameAttemptHistory } from '@/features/games/services/myGameAttemptHistoryService'
import type { AttemptAnswer, GameAttempt } from '@/lib/database.types'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return minutes > 0 ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`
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
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</p>
        <span className="grid size-9 place-items-center rounded-xl bg-lime-300/10 text-lime-300">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="text-3xl font-black tracking-tight text-slate-50">{value}</p>
      <p className="text-xs text-slate-500">{detail}</p>
    </Card>
  )
}

function AnswerReview({ answer }: { answer: AttemptAnswer }) {
  const selected = answer.selected_answer
  const correct = answer.correct_answer
  const explanation = answer.explanation || (
    typeof answer.question_snapshot === 'object' &&
    answer.question_snapshot !== null &&
    !Array.isArray(answer.question_snapshot) &&
    typeof answer.question_snapshot.explanation === 'string'
      ? answer.question_snapshot.explanation
      : ''
  )

  return (
    <div className="border-t border-white/10 py-4 first:border-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-200">
          Level {answer.level_number} · Round {answer.round_index}
        </p>
        <span
          className={answer.outcome === 'correct' ? 'text-xs font-bold text-lime-300' : 'text-xs font-bold text-rose-300'}
        >
          {answer.outcome === 'correct' ? 'Correct' : answer.outcome === 'incorrect' ? 'Incorrect' : 'Skipped'}
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Your answer: <span className="text-slate-200">{selected === null ? 'No answer' : JSON.stringify(selected)}</span>
      </p>
      {answer.outcome !== 'correct' && (
        <p className="mt-1 text-xs text-slate-400">
          Correct answer: <span className="text-lime-200">{correct === null ? 'Not recorded' : JSON.stringify(correct)}</span>
        </p>
      )}
      {explanation && <p className="mt-2 text-xs leading-5 text-slate-400">{explanation}</p>}
      <p className="mt-2 text-[11px] text-slate-500">
        {answer.points_awarded} points · {formatDuration(answer.elapsed_seconds)}
        {answer.used_hint ? ' · Hint used' : ''}
      </p>
    </div>
  )
}

export function MyProgressPage() {
  const { user } = useAuth()
  const [attempts, setAttempts] = useState<GameAttempt[]>([])
  const [answers, setAnswers] = useState<AttemptAnswer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    setLoading(true)
    setError(null)

    void getMyGameAttemptHistory(user.id)
      .then((history) => {
        if (!active) return
        setAttempts(history.attempts)
        setAnswers(history.answers)
      })
      .catch((loadError: unknown) => {
        if (!active) return
        setError(loadError instanceof Error ? loadError.message : 'Unable to load your progress.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user])

  const summary = useMemo(() => {
    const totalScore = attempts.reduce((sum, attempt) => sum + attempt.total_score, 0)
    const averageAccuracy = attempts.length
      ? attempts.reduce((sum, attempt) => sum + attempt.accuracy_percent, 0) / attempts.length
      : 0
    const totalTime = attempts.reduce((sum, attempt) => sum + attempt.elapsed_seconds, 0)
    return { totalScore, averageAccuracy, totalTime }
  }, [attempts])

  const answersByAttempt = useMemo(() => {
    const grouped = new Map<string, AttemptAnswer[]>()
    for (const answer of answers) {
      const current = grouped.get(answer.attempt_id) ?? []
      current.push(answer)
      grouped.set(answer.attempt_id, current)
    }
    return grouped
  }, [answers])

  const gameStats = useMemo(() => {
    return GAMES_CATALOGUE.filter((game) => attempts.some((attempt) => attempt.game_slug === game.slug))
      .map((game) => {
        const gameAttempts = attempts.filter((attempt) => attempt.game_slug === game.slug)
        const score = gameAttempts.reduce((sum, attempt) => sum + attempt.total_score, 0)
        const accuracy = gameAttempts.reduce((sum, attempt) => sum + attempt.accuracy_percent, 0) / gameAttempts.length
        return { game, sessions: gameAttempts.length, score, accuracy }
      })
  }, [attempts])

  if (!user) return null

  return (
    <section className="py-14 sm:py-20">
      <Container className="space-y-9">
        <SectionHeading
          as="h1"
          eyebrow="Your learning analytics"
          title="My Progress"
          description="Every completed practice run adds to your personal learning history. Review your results, spot patterns, and keep improving."
          action={<ButtonLink to="/games" variant="primary" size="sm">Play a Game</ButtonLink>}
        />

        {loading ? (
          <LoadingState label="Loading your game history..." />
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-5 text-sm text-rose-200">
            {error}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard label="Total score" value={summary.totalScore.toLocaleString()} detail="Points across saved sessions" icon={Trophy} />
              <MetricCard label="Average accuracy" value={attempts.length ? `${summary.averageAccuracy.toFixed(1)}%` : '—'} detail="Average across your sessions" icon={Target} />
              <MetricCard label="Sessions played" value={String(attempts.length)} detail="Saved practice sessions" icon={Gamepad2} />
              <MetricCard label="Practice time" value={formatDuration(summary.totalTime)} detail="Time spent in recorded runs" icon={Clock3} />
            </div>

            {attempts.length === 0 ? (
              <EmptyState
                icon={<Activity className="size-5" aria-hidden="true" />}
                title="Your progress starts with your first game"
                description="You do not have any saved sessions yet. Finish a six-minute game run while signed in and your real results will appear here."
                action={<ButtonLink to="/games" variant="primary" size="md">Explore Practice Games</ButtonLink>}
              />
            ) : (
              <>
                <section className="space-y-4">
                  <SectionHeading as="h2" eyebrow="Performance by game" title="Where you're improving" description="Scores and accuracy calculated from your saved attempts." />
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {gameStats.map(({ game, sessions, score, accuracy }) => (
                      <Card key={game.slug} padding="lg" className="space-y-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-lime-300">{game.area}</p>
                        <h3 className="text-lg font-bold text-slate-50">{game.name}</h3>
                        <div className="flex items-end justify-between gap-3">
                          <div><p className="text-2xl font-black text-slate-50">{score.toLocaleString()}</p><p className="text-xs text-slate-500">Total points</p></div>
                          <div className="text-right"><p className="text-xl font-bold text-lime-200">{accuracy.toFixed(1)}%</p><p className="text-xs text-slate-500">Avg. accuracy</p></div>
                        </div>
                        <p className="text-xs text-slate-400">{sessions} saved {sessions === 1 ? 'session' : 'sessions'}</p>
                      </Card>
                    ))}
                  </div>
                </section>

                <section className="space-y-4">
                  <SectionHeading as="h2" eyebrow="Session history" title="Recent activity" description="Open any session to review answers, corrections, and time spent per round." />
                  <div className="space-y-3">
                    {attempts.map((attempt) => {
                      const game = getGameBySlug(attempt.game_slug)
                      const attemptAnswers = answersByAttempt.get(attempt.id) ?? []
                      return (
                        <Card key={attempt.id} padding="lg">
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div>
                              <p className="text-xs text-slate-500">{formatDate(attempt.ended_at)}</p>
                              <h3 className="mt-1 text-base font-bold text-slate-50">{game?.name ?? attempt.game_slug}</h3>
                              <p className="mt-1 text-xs text-slate-400">Level {attempt.highest_level_reached} reached · {attempt.levels_completed} rounds completed</p>
                            </div>
                            <div className="grid grid-cols-3 gap-4 text-left sm:text-right">
                              <div><p className="text-lg font-bold text-slate-50">{attempt.total_score}</p><p className="text-[11px] text-slate-500">Points</p></div>
                              <div><p className="text-lg font-bold text-lime-200">{attempt.accuracy_percent.toFixed(1)}%</p><p className="text-[11px] text-slate-500">Accuracy</p></div>
                              <div><p className="text-lg font-bold text-slate-50">{formatDuration(attempt.elapsed_seconds)}</p><p className="text-[11px] text-slate-500">Time</p></div>
                            </div>
                          </div>
                          <details className="mt-4 border-t border-white/10 pt-3">
                            <summary className="cursor-pointer text-xs font-semibold text-lime-200 hover:text-lime-100">
                              Review session ({attemptAnswers.length} rounds)
                            </summary>
                            <div className="mt-3">
                              {attemptAnswers.length ? attemptAnswers.map((answer) => <AnswerReview key={answer.id} answer={answer} />) : (
                                <p className="py-3 text-xs text-slate-400">No answer-level review was saved for this session.</p>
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
            <p className="text-xs leading-5 text-slate-500">
              Session scores are currently client-reported and marked unverified. They are not eligible for leaderboards.
            </p>
          </>
        )}
      </Container>
    </section>
  )
}
