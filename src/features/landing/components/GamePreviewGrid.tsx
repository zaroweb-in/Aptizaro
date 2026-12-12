import { ArrowRight, ArrowUpRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GamePreview } from '@/features/games/components/GamePreview'
import { GAMES_CATALOGUE } from '@/features/games/registry'

const ARENA_PLAYABLE_COPY: Record<string, string> = {
  'motion-challenge':
    'Navigate challenging motion puzzles using logic, strategy, and spatial reasoning.',
  'geo-sudoku':
    'Strengthen numerical reasoning and pattern recognition through geometric Sudoku challenges.',
  'switch-challenge':
    'Test your logical thinking through engaging switching and sequencing puzzles.',
}

export function GamePreviewGrid() {
  const playableGames = GAMES_CATALOGUE.filter((game) => game.playable)
  const upcomingGames = GAMES_CATALOGUE.filter((game) => !game.playable)

  const motionGame = playableGames.find((g) => g.slug === 'motion-challenge')
  const secondaryPlayable = playableGames.filter((g) => g.slug !== 'motion-challenge')

  return (
    <section id="games" className="border-t border-[var(--az-border)] py-20 sm:py-24">
      <Container>
        <SectionHeading
          eyebrow="Interactive practice"
          title="The AptiZaro Arena"
          description="Think sharper. Solve smarter. Improve every day."
          action={
            <ButtonLink to="/games" variant="outline" size="sm">
              <span>Explore All Games</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />

        {/* 3 Live Playable Games */}
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {motionGame && (
            <Card
              interactive
              surface="default"
              padding="lg"
              className="group flex flex-col justify-between gap-6 lg:col-span-2"
            >
              <div className="grid items-center gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="brand" size="sm">
                      Featured · Playable
                    </Badge>
                    <DifficultyIndicator level={motionGame.difficulty} />
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--az-text-muted)]">
                      <Clock className="size-3.5" aria-hidden="true" />
                      <span>6:00 Timed Progression</span>
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-2xl font-bold text-[var(--az-text)] sm:text-3xl">
                    {motionGame.name}
                  </h3>
                  <p className="mt-2.5 max-w-xl font-editorial text-base leading-6 text-[var(--az-text-muted)]">
                    {ARENA_PLAYABLE_COPY[motionGame.slug] ?? motionGame.description}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {motionGame.focusSkills.map((skill) => (
                      <Badge key={skill} variant="neutral" size="sm">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <GamePreview slug={motionGame.slug} className="h-36 sm:h-40" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--az-border)] pt-4">
                <span className="text-xs font-medium text-[var(--az-text-muted)]">
                  {motionGame.sessionFormat}
                </span>
                <ButtonLink to={`/games/${motionGame.slug}`} variant="primary" size="md">
                  <span>Play Now</span>
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </ButtonLink>
              </div>
            </Card>
          )}

          {secondaryPlayable.map((game, index) => (
            <Card
              key={game.slug}
              interactive
              surface={index === 0 ? 'glass' : 'default'}
              padding="lg"
              className="group flex h-full flex-col justify-between gap-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="info" size="sm" className="uppercase tracking-wider">
                    {game.area}
                  </Badge>
                  <DifficultyIndicator level={game.difficulty} />
                </div>

                <GamePreview slug={game.slug} className="mt-4 h-32" />

                <h3 className="mt-5 font-display text-2xl font-bold text-[var(--az-text)]">
                  {game.name}
                </h3>
                <p className="mt-2 font-editorial text-base leading-6 text-[var(--az-text-muted)]">
                  {ARENA_PLAYABLE_COPY[game.slug] ?? game.description}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--az-border)] pt-4">
                <Badge variant="brand" size="sm">
                  Playable
                </Badge>
                <ButtonLink to={`/games/${game.slug}`} variant="primary" size="sm">
                  <span>Play Now</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </ButtonLink>
              </div>
            </Card>
          ))}
        </div>

        {/* Upcoming Non-Playable Roadmap Formats Clearly Labeled Coming Soon */}
        <div className="mt-10 rounded-2xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
                In Development
              </p>
              <p className="mt-0.5 text-sm font-medium text-[var(--az-text)]">
                Five additional assessment formats scheduled for upcoming releases.
              </p>
            </div>
            <Badge variant="neutral" size="sm">
              Coming Soon
            </Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {upcomingGames.map((game) => (
              <Link
                key={game.slug}
                to={`/games/${game.slug}`}
                className="flex flex-col justify-between rounded-xl border border-[var(--az-border)] bg-[var(--az-surface)] p-3.5 transition hover:border-[var(--az-lavender)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
              >
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
                    {game.area}
                  </span>
                  <p className="mt-1 font-display text-base font-bold text-[var(--az-text)]">
                    {game.name}
                  </p>
                </div>
                <span className="mt-2.5 text-[11px] font-semibold text-[var(--az-lavender-ink)]">
                  Coming Soon →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
