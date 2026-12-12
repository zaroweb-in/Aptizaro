import { ArrowLeft, CheckCircle2, Clock3, Layers } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GamePreview } from '@/features/games/components/GamePreview'
import { GeoSudokuGame } from '@/features/games/engines/geo-sudoku/GeoSudokuGame'
import { MotionChallengeGame } from '@/features/games/engines/motion-challenge/MotionChallengeGame'
import { SwitchChallengeGame } from '@/features/games/engines/switch-challenge/SwitchChallengeGame'
import { getGameBySlug } from '@/features/games/registry'

export function GameDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const game = getGameBySlug(slug)

  if (!game) {
    return (
      <section className="py-20">
        <Container size="narrow">
          <EmptyState
            title="Challenge not found"
            description="We could not find a challenge matching that route. Explore the eight planned AptiZaro challenges below."
            action={
              <ButtonLink to="/games" variant="primary">
                Back to Games Catalogue
              </ButtonLink>
            }
          />
        </Container>
      </section>
    )
  }

  if (
    game.slug === 'geo-sudoku' ||
    game.slug === 'switch-challenge' ||
    game.slug === 'motion-challenge'
  ) {
    return (
      <section className="py-2 sm:py-3">
        <Container className="max-w-5xl">
          <ButtonLink to="/games" variant="ghost" size="sm" className="-ml-3 mb-1.5">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Games Catalogue</span>
          </ButtonLink>
          {game.slug === 'geo-sudoku' ? (
            <GeoSudokuGame />
          ) : game.slug === 'switch-challenge' ? (
            <SwitchChallengeGame />
          ) : (
            <MotionChallengeGame />
          )}
        </Container>
      </section>
    )
  }

  return (
    <section className="py-14 sm:py-20">
      <Container size="narrow">
        <ButtonLink to="/games" variant="ghost" size="sm" className="-ml-3 mb-6">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Games Catalogue</span>
        </ButtonLink>

        <Card padding="lg" className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand" size="md">
                Challenge {game.number}
              </Badge>
              <Badge variant="neutral" size="md">
                {game.area}
              </Badge>
            </div>
            <DifficultyIndicator level={game.difficulty} />
          </div>

          <div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[var(--az-text)] sm:text-4xl">
              {game.name}
            </h1>
            <p className="mt-4 font-editorial text-lg leading-7 text-[var(--az-text-muted)]">
              {game.overview}
            </p>
          </div>

          <GamePreview slug={game.slug} className="h-36" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--az-lavender-ink)]">
                <Layers className="size-4" aria-hidden="true" />
                <span>Target Skills</span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {game.focusSkills.map((skill) => (
                  <li
                    key={skill}
                    className="flex items-center gap-2.5 text-sm text-[var(--az-text)]"
                  >
                    <CheckCircle2
                      className="size-4 shrink-0 text-[var(--az-chartreuse-ink)]"
                      aria-hidden="true"
                    />
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--az-text)]">
                <Clock3 className="size-4" aria-hidden="true" />
                <span>Planned Format</span>
              </div>
              <p className="mt-4 text-sm leading-6 text-[var(--az-text)]">{game.sessionFormat}</p>
              <p className="mt-3 text-xs leading-5 text-[var(--az-text-muted)]">
                Interactive gameplay, scoring, and session persistence will be implemented in later
                phases.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-[var(--az-text)]">
                Engine scheduled for a future phase
              </p>
              <p className="mt-1 text-xs text-[var(--az-text-muted)]">
                This overview page previews the challenge structure without mock gameplay or fake
                scores.
              </p>
            </div>
            <ButtonLink to="/companies" variant="outline" size="sm">
              View Company Prep
            </ButtonLink>
          </div>
        </Card>
      </Container>
    </section>
  )
}
