import { useContext } from 'react'
import { ArrowRight, ArrowUpRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { AuthContext } from '@/features/auth/authContext'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GamePreview } from '@/features/games/components/GamePreview'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import { GAMES_CATALOGUE } from '@/features/games/registry'

const ARENA_PLAYABLE_COPY: Record<string, string> = {
  'motion-challenge':
    'Navigate challenging motion puzzles using logic, strategy, and spatial reasoning.',
  'geo-sudoku':
    'Strengthen numerical reasoning and pattern recognition through geometric Sudoku challenges.',
  'switch-challenge':
    'Test your logical thinking through engaging switching and sequencing puzzles.',
  'grid-challenge':
    'Memorize target dots in 4s, solve a 3s vertical symmetry check, and recall exact order on 6×6–10×10 grids.',
  'queens-challenge':
    'Place one queen per row, column, and colored region across 4×4–10×10 boards with no diagonal attacks.',
}

export function GamePreviewGrid() {
  const auth = useContext(AuthContext)
  const user = auth?.user ?? null

  const playableGames = GAMES_CATALOGUE.filter((game) => game.playable)
  const upcomingGames = GAMES_CATALOGUE.filter((game) => !game.playable)

  const motionGame = playableGames.find((g) => g.slug === 'motion-challenge')
  const secondaryPlayable = playableGames.filter((g) => g.slug !== 'motion-challenge')

  return (
    <section id="games" className="border-t border-[var(--border)] py-12 sm:py-16">
      <Container>
        <SectionHeading
          eyebrow="Interactive practice"
          title="The AptiZaro Arena"
          description="Think sharper. Solve smarter. Improve every day."
          action={
            <ButtonLink to="/games" variant="outline" size="sm">
              <span>Explore all games</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />

        {/* 4 Live Playable Games */}
        <div className="mt-8 space-y-6">
          {motionGame && (
            <Card
              interactive
              data-selected="true"
              padding="lg"
              style={getGameAccentStyle(motionGame.slug)}
              className="az-game-card-hover group flex h-full flex-col justify-between gap-6 border-[var(--accent-border)] bg-[var(--surface-hover)]"
            >
              <div className="grid items-center gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className="inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium"
                      style={{
                        color: 'var(--game-color)',
                        backgroundColor: 'var(--game-color-soft)',
                        borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
                      }}
                    >
                      Featured · Playable
                    </span>
                    <span className="inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text)]">
                      Selected
                    </span>
                    <DifficultyIndicator level={motionGame.difficulty} useGameColor />
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--text-muted)]">
                      <Clock className="size-3.5" aria-hidden="true" />
                      <span>06:00 Timed</span>
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-3xl font-normal text-[var(--text)]">
                    <Link
                      to={`/games/${motionGame.slug}`}
                      className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {motionGame.name}
                    </Link>
                  </h3>
                  <p className="mt-2.5 max-w-xl text-sm leading-6 text-[var(--text-muted)]">
                    {ARENA_PLAYABLE_COPY[motionGame.slug] ?? motionGame.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {motionGame.focusSkills.map((skill) => (
                      <Badge key={skill} variant="neutral" size="sm">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <GamePreview slug={motionGame.slug} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-4">
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {motionGame.sessionFormat}
                </span>
                <div className="flex items-center gap-3">
                  <Link
                    to={`/games/${motionGame.slug}`}
                    className="inline-flex h-9 items-center whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    View overview
                  </Link>
                  <Link
                    to={user ? `/games/${motionGame.slug}` : '/login'}
                    state={user ? undefined : { from: `/games/${motionGame.slug}` }}
                    style={{
                      backgroundColor: 'var(--game-color)',
                      borderColor: 'var(--game-color)',
                      color: '#0B0B0B',
                    }}
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-3.5 text-xs font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                  >
                    <span>Play now</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {secondaryPlayable.map((game) => (
              <Card
                key={game.slug}
                interactive
                data-selected="false"
                padding="lg"
                style={getGameAccentStyle(game.slug)}
                className="az-game-card-hover group flex h-full flex-col justify-between gap-6"
              >
                <div className="flex flex-1 flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider"
                      style={{
                        color: 'var(--game-color)',
                        backgroundColor: 'var(--game-color-soft)',
                        borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
                      }}
                    >
                      {game.area}
                    </span>
                    <DifficultyIndicator level={game.difficulty} useGameColor />
                  </div>

                  <GamePreview slug={game.slug} className="mt-4" />

                  <h3 className="mt-5 font-display text-2xl font-normal text-[var(--text)]">
                    <Link
                      to={`/games/${game.slug}`}
                      className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {game.name}
                    </Link>
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                    {ARENA_PLAYABLE_COPY[game.slug] ?? game.description}
                  </p>
                  {game.slug === 'grid-challenge' && (
                    <div className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                      <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                        Memorize: 4s
                      </span>
                      <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                        Symmetry: 3s
                      </span>
                      <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                        Recall: 10s
                      </span>
                      <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                        Result: 3s
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
                  <Link
                    to={`/games/${game.slug}`}
                    className="inline-flex h-9 items-center whitespace-nowrap rounded-[8px] px-1 font-mono text-xs text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Overview
                  </Link>
                  <Link
                    to={user ? `/games/${game.slug}` : '/login'}
                    state={user ? undefined : { from: `/games/${game.slug}` }}
                    style={{
                      backgroundColor: 'var(--game-color)',
                      borderColor: 'var(--game-color)',
                      color: '#0B0B0B',
                    }}
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-3 text-xs font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                  >
                    <span>Play now</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Upcoming Non-Playable Roadmap Formats */}
        <div className="mt-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                In development
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--text)]">
                Four additional assessment formats scheduled for upcoming releases.
              </p>
            </div>
            <Badge variant="neutral" size="sm">
              Coming soon
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {upcomingGames.map((game) => (
              <Link
                key={game.slug}
                to={`/games/${game.slug}`}
                style={getGameAccentStyle(game.slug, true)}
                className="az-game-card-hover group flex h-full flex-col justify-between rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div>
                  <span
                    className="inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider opacity-80"
                    style={{
                      color: 'var(--game-color)',
                      backgroundColor: 'var(--game-color-soft)',
                      borderColor: 'color-mix(in srgb, var(--game-color) 30%, transparent)',
                    }}
                  >
                    {game.area}
                  </span>
                  <p className="mt-2 font-display text-lg font-normal text-[var(--text)]">
                    {game.name}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Coming soon →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
