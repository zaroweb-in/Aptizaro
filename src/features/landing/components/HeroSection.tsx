import { useContext } from 'react'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { AuthContext } from '@/features/auth/authContext'
import { DailyTopPlayersHero } from '@/features/landing/components/DailyTopPlayersHero'

const platformSpecs = [
  { metric: '05', label: 'Live cognitive games' },
  { metric: '06:00', label: 'Timed assessment runs' },
  { metric: '03', label: 'Formats coming soon' },
] as const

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

        {/* Daily Top 3 Players Podium */}
        <DailyTopPlayersHero />
      </Container>
    </section>
  )
}
