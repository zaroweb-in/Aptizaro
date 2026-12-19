import { lazy, Suspense } from 'react'
import { ArrowLeft, CheckCircle2, Clock3, Layers, Lock, Play } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { useAuth } from '@/features/auth/useAuth'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GameGuideSection } from '@/features/games/components/GameGuideSection'
import { GamePreview } from '@/features/games/components/GamePreview'
import { useGameFocusMode } from '@/features/games/context/gameFocusMode'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import { getGameBySlug } from '@/features/games/registry'
import { SeoHead } from '@/features/seo/SeoHead'

const GeoSudokuGame = lazy(() =>
  import('@/features/games/engines/geo-sudoku/GeoSudokuGame').then((m) => ({
    default: m.GeoSudokuGame,
  })),
)
const GridChallengeGame = lazy(() =>
  import('@/features/games/engines/grid-challenge/GridChallengeGame').then((m) => ({
    default: m.GridChallengeGame,
  })),
)
const InductiveChallengeGame = lazy(() =>
  import('@/features/games/engines/inductive-challenge/InductiveChallengeGame').then((m) => ({
    default: m.InductiveChallengeGame,
  })),
)
const MotionChallengeGame = lazy(() =>
  import('@/features/games/engines/motion-challenge/MotionChallengeGame').then((m) => ({
    default: m.MotionChallengeGame,
  })),
)
const MotionPracticeGame = lazy(() =>
  import('@/features/games/engines/motion-challenge/practice/MotionPracticeGame').then((m) => ({
    default: m.MotionPracticeGame,
  })),
)
const QueensChallengeGame = lazy(() =>
  import('@/features/games/engines/queens-challenge/QueensChallengeGame').then((m) => ({
    default: m.QueensChallengeGame,
  })),
)
const SwitchChallengeGame = lazy(() =>
  import('@/features/games/engines/switch-challenge/SwitchChallengeGame').then((m) => ({
    default: m.SwitchChallengeGame,
  })),
)

export function GameDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const isMotionPracticeMode = searchParams.get('mode') === 'practice'
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const { isFocusMode } = useGameFocusMode()
  const game = getGameBySlug(slug)

  if (!game) {
    return (
      <>
        <SeoHead
          title="Challenge Not Found — AptiZaro"
          description="We could not find a challenge matching that route on AptiZaro."
          canonicalPath="/games"
          robots="noindex, nofollow"
        />
        <section className="py-12">
          <Container size="narrow">
            <EmptyState
              title="Challenge not found"
              description="We could not find a challenge matching that route. Explore the eight planned AptiZaro challenges below."
              action={
                <ButtonLink to="/games" variant="primary">
                  Back to games catalogue
                </ButtonLink>
              }
            />
          </Container>
        </section>
      </>
    )
  }

  const gameRoute = `/games/${game.slug}`
  const seoMeta = getPublicRouteMeta(gameRoute)
  const breadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Games', to: '/games' },
    { label: game.name },
  ] as const

  const isPlayableEngine =
    game.slug === 'geo-sudoku' ||
    game.slug === 'grid-challenge' ||
    game.slug === 'inductive-challenge' ||
    game.slug === 'queens-challenge' ||
    game.slug === 'switch-challenge' ||
    game.slug === 'motion-challenge'

  const head = (
    <SeoHead
      title={seoMeta?.title ?? `${game.name} — AptiZaro`}
      description={seoMeta?.description ?? `${game.name}: ${game.overview}`}
      canonicalPath={gameRoute}
      robots={seoMeta?.indexable ? 'index, follow' : 'noindex, follow'}
      jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
    />
  )

  if (isPlayableEngine && authLoading) {
    return (
      <>
        {head}
        <section className="py-12">
          <Container size="narrow">
            <LoadingState label="Checking your session..." />
          </Container>
        </section>
      </>
    )
  }

  if (isPlayableEngine && user) {
    return (
      <>
        {head}
        <section className={isFocusMode ? 'py-2 sm:py-3' : 'py-4 sm:py-6'}>
          <Container size={game.slug === 'grid-challenge' ? 'wide' : 'default'}>
            {!isFocusMode && <Breadcrumbs items={breadcrumbs} className="mb-3" />}

            <Suspense fallback={<LoadingState label={`Loading ${game.name}...`} />}>
              {game.slug === 'geo-sudoku' ? (
                <GeoSudokuGame />
              ) : game.slug === 'grid-challenge' ? (
                <GridChallengeGame />
              ) : game.slug === 'inductive-challenge' ? (
                <InductiveChallengeGame />
              ) : game.slug === 'queens-challenge' ? (
                <QueensChallengeGame />
              ) : game.slug === 'switch-challenge' ? (
                <SwitchChallengeGame />
              ) : isMotionPracticeMode ? (
                <MotionPracticeGame key={user.id} playerId={user.id} />
              ) : (
                <MotionChallengeGame />
              )}
            </Suspense>

            {!isFocusMode && <GameGuideSection game={game} />}
          </Container>
        </section>
      </>
    )
  }

  return (
    <>
      {head}
      <section className="py-12 sm:py-16">
        <Container size="narrow">
          <Breadcrumbs items={breadcrumbs} />

          <ButtonLink to="/games" variant="ghost" size="sm" className="-ml-3 mb-6">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to games catalogue</span>
          </ButtonLink>

          <Card
            padding="lg"
            style={getGameAccentStyle(game.slug, !game.playable)}
            className="space-y-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center rounded border px-3 py-1 font-mono text-xs font-medium"
                  style={{
                    color: 'var(--game-color)',
                    backgroundColor: 'var(--game-color-soft)',
                    borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
                  }}
                >
                  Challenge {game.number}
                </span>
                <Badge variant="neutral" size="md">
                  {game.area}
                </Badge>
              </div>
              <DifficultyIndicator level={game.difficulty} useGameColor />
            </div>

            <div>
              <h1 className="font-display text-4xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-5xl">
                {game.name}
              </h1>
              <p className="mt-4 text-base leading-7 text-[var(--text-muted)]">{game.overview}</p>
            </div>

            <GamePreview slug={game.slug} muted={!game.playable} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  <Layers className="size-3.5" aria-hidden="true" />
                  <span>Target skills</span>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {game.focusSkills.map((skill) => (
                    <li
                      key={skill}
                      className="flex items-center gap-2.5 text-sm text-[var(--text)]"
                    >
                      <CheckCircle2
                        className="size-4 shrink-0 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  <Clock3 className="size-3.5" aria-hidden="true" />
                  <span>{isPlayableEngine ? 'Session format' : 'Planned format'}</span>
                </div>
                <p className="mt-4 text-sm leading-6 text-[var(--text)]">{game.sessionFormat}</p>
                <p className="mt-3 text-xs leading-5 text-[var(--text-muted)]">
                  {isPlayableEngine
                    ? 'Six-minute continuous timed run with automatic difficulty scaling and saved score history.'
                    : 'Interactive gameplay, scoring, and session persistence will be implemented in later phases.'}
                </p>
              </div>
            </div>

            {isPlayableEngine ? (
              <div className="flex flex-col justify-between gap-4 rounded-md border border-[var(--border)] bg-[var(--surface-hover)] p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <Lock
                    className="mt-0.5 size-4 shrink-0 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium text-[var(--text)]">
                      Sign in required to start {game.name}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                      Sign in or create an account to launch this 6-minute challenge and keep your
                      progress saved.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink
                    to="/register"
                    state={{ from: gameRoute }}
                    variant="outline"
                    size="md"
                  >
                    Create account
                  </ButtonLink>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    style={{
                      backgroundColor: 'var(--game-color)',
                      borderColor: 'var(--game-color)',
                      color: '#0B0B0B',
                    }}
                    onClick={() => navigate('/login', { state: { from: gameRoute } })}
                  >
                    <Play className="size-3.5" aria-hidden="true" />
                    <span>Start game</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--border)] bg-[var(--surface-hover)] px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-[var(--text)]">Challenge coming soon</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    This overview page previews the challenge structure without mock gameplay or
                    fake scores.
                  </p>
                </div>
                <ButtonLink to="/companies" variant="outline" size="sm">
                  View company prep
                </ButtonLink>
              </div>
            )}
          </Card>

          <GameGuideSection game={game} />
        </Container>
      </section>
    </>
  )
}
