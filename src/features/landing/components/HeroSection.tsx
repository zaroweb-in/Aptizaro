import { useContext } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { AuthContext } from '@/features/auth/authContext'
import { GamePreview } from '@/features/games/components/GamePreview'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import type { GameSlug } from '@/features/games/registry'

const platformSpecs = [
  { metric: '05', label: 'Live cognitive games' },
  { metric: '06:00', label: 'Timed assessment runs' },
  { metric: '03', label: 'Formats coming soon' },
] as const

const heroPreviewGames: readonly {
  slug: GameSlug
  tag: string
  name: string
  summary: string
}[] = [
  {
    slug: 'motion-challenge',
    tag: '01 · Spatial pathfinding',
    name: 'Motion Challenge',
    summary: 'Clear 6×6 sliding corridors in optimal moves.',
  },
  {
    slug: 'geo-sudoku',
    tag: '02 · Elimination',
    name: 'Geo Sudoku',
    summary: 'Solve row & column symbol exclusion on 4×4–6×6 grids.',
  },
  {
    slug: 'switch-challenge',
    tag: '03 · Sequencing',
    name: 'Switch Challenge',
    summary: 'Trace 1- to 3-layer positional permutation codes.',
  },
  {
    slug: 'grid-challenge',
    tag: '04 · Memory & symmetry',
    name: 'Grid Challenge',
    summary: '4s memorize · 3s mirror check · 10s recall · 3s result.',
  },
]

export function HeroSection() {
  const auth = useContext(AuthContext)
  const user = auth?.user ?? null

  return (
    <section className="py-12 sm:py-16 lg:py-20">
      <Container className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
        <div className="animate-hero-reveal">
          <div className="inline-flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            <span className="size-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            <span>Cognitive aptitude &amp; placement arena</span>
          </div>

          <h1 className="mt-6 font-display text-4xl font-normal leading-[1.04] tracking-[-0.02em] text-[var(--text)] sm:text-6xl">
            Master your aptitude.
            <br />
            <span className="italic text-[var(--accent-text)]">Ace your placement.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base font-medium leading-7 text-[var(--text)] sm:text-lg">
            Play. Solve. Improve. Get placement ready.
          </p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--text-muted)] sm:text-base">
            Sharpen spatial reasoning, deductive elimination, operator sequencing, and multi-phase
            memory with structured six-minute cognitive challenges built for campus placements.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink
              to={user ? '/games/motion-challenge' : '/login'}
              state={user ? undefined : { from: '/games/motion-challenge' }}
              variant="primary"
              size="lg"
            >
              <span>Start your game →</span>
            </ButtonLink>
            <ButtonLink to="/games" variant="outline" size="lg">
              <span>Explore games</span>
            </ButtonLink>
          </div>

          <div className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-[var(--border)] pt-6">
            {platformSpecs.map((item) => (
              <div key={item.label}>
                <p className="font-mono text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                  {item.metric}
                </p>
                <p className="mt-1 text-xs leading-4 text-[var(--text-muted)]">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Hero 2x2 Animated Game Preview Bento across all 4 live games */}
        <div className="mx-auto w-full max-w-xl">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {heroPreviewGames.map((item, index) => (
              <Link
                key={item.slug}
                to={`/games/${item.slug}`}
                aria-label={`Preview ${item.name} game`}
                style={{
                  ...getGameAccentStyle(item.slug),
                  ['--stagger-delay' as string]: `${index * 60}ms`,
                }}
                className="az-game-card-hover animate-stagger-in group flex h-full flex-col justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className="font-mono text-[10px] font-medium uppercase tracking-[0.14em]"
                      style={{ color: 'var(--game-color)' }}
                    >
                      {item.tag}
                    </p>
                    <ArrowUpRight
                      className="size-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--text)] motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="mt-1 font-display text-xl font-normal text-[var(--text)]">
                    {item.name}
                  </h2>
                </div>

                <GamePreview slug={item.slug} />

                <p className="text-xs leading-5 text-[var(--text-muted)]">{item.summary}</p>
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
