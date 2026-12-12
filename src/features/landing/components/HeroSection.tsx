import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'

const platformSpecs = [
  { metric: '03', label: 'Live cognitive games' },
  { metric: '06:00', label: 'Timed assessment runs' },
  { metric: '05', label: 'Formats coming soon' },
] as const

export function HeroSection() {
  return (
    <section className="relative overflow-hidden py-14 sm:py-20 lg:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70 [background-image:linear-gradient(to_right,var(--az-grid-line)_1px,transparent_1px),linear-gradient(to_bottom,var(--az-grid-line)_1px,transparent_1px)] [background-size:64px_64px]"
      />

      <Container className="relative grid items-center gap-14 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="animate-hero-reveal relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
            <span className="size-2 rounded-full bg-[#D4FF3F]" aria-hidden="true" />
            <span>Cognitive Aptitude &amp; Placement Arena</span>
          </div>

          <h1 className="mt-6 font-display text-4xl font-bold leading-[1.04] tracking-[-0.025em] text-[var(--az-text)] sm:text-6xl lg:text-[4.15rem]">
            Master Your Aptitude.
            <br />
            <span className="text-[var(--az-lavender-ink)]">Ace Your Placement.</span>
          </h1>

          <p className="mt-5 font-editorial text-xl font-medium tracking-[-0.01em] text-[var(--az-text)] sm:text-2xl">
            Play. Solve. Improve. Get placement ready.
          </p>

          <p className="mt-3 max-w-xl text-base leading-7 text-[var(--az-text-muted)]">
            Sharpen your reasoning, challenge your thinking, and build placement-ready skills
            through engaging cognitive games.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <ButtonLink to="/games/motion-challenge" variant="primary" size="lg">
              <span>Launch First Game →</span>
            </ButtonLink>
            <ButtonLink to="/games" variant="outline" size="lg">
              <span>Explore Games</span>
            </ButtonLink>
          </div>

          <div className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-[var(--az-border)] pt-7">
            {platformSpecs.map((item) => (
              <div key={item.label}>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--az-text)] sm:text-3xl">
                  {item.metric}
                </p>
                <p className="mt-1 text-xs leading-4 text-[var(--az-text-muted)]">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Floating Glass Composition — Previews of Motion Challenge, Geo Sudoku & Switch Challenge */}
        <div className="relative mx-auto w-full max-w-xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[2rem] border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)]"
          />

          <div className="relative grid gap-4 sm:grid-cols-2">
            {/* 1. Motion Challenge Preview */}
            <Link
              to="/games/motion-challenge"
              aria-label="Preview Motion Challenge game"
              className="az-glass group rounded-2xl p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#D4FF3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] sm:col-span-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
                    01 · Spatial Pathfinding
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[var(--az-text)]">
                    Motion Challenge
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D4FF3F] px-3 py-1 text-[11px] font-bold text-[#0B0B0B] transition group-hover:brightness-95">
                  <span>Play</span>
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </span>
              </div>

              <div className="mt-4 grid items-center gap-4 sm:grid-cols-[auto_1fr]">
                <div
                  aria-hidden="true"
                  className="grid w-44 grid-cols-5 gap-1.5 rounded-xl border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] p-2.5"
                >
                  <span className="grid size-6 place-items-center rounded-md bg-[var(--az-surface)]">
                    <span className="size-3.5 rounded-full bg-[#D4FF3F] shadow-[0_0_10px_rgba(212,255,63,0.75)]" />
                  </span>
                  <span className="size-6 rounded-md bg-[var(--az-surface)]" />
                  <span className="row-span-2 w-6 rounded-md bg-[#CBB3E8]" />
                  <span className="col-span-2 h-6 rounded-md border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)]" />

                  <span className="size-6 rounded-md bg-[var(--az-surface)]" />
                  <span className="size-6 rounded-md bg-[#333333]" />
                  <span className="size-6 rounded-md bg-[var(--az-surface)]" />
                  <span className="size-6 rounded-md bg-[var(--az-surface)]" />

                  <span className="col-span-2 h-6 rounded-md bg-[#CBB3E8]/75" />
                  <span className="size-6 rounded-md bg-[var(--az-surface)]" />
                  <span className="size-6 rounded-md bg-[var(--az-surface)]" />
                  <span className="grid size-6 place-items-center rounded-md border border-[#D4FF3F] bg-[var(--az-surface)]">
                    <span className="size-3 rounded-full border-2 border-[#D4FF3F]" />
                  </span>
                </div>

                <div className="space-y-2 text-xs text-[var(--az-text-muted)]">
                  <p className="font-medium text-[var(--az-text)]">
                    Clear sliding corridors to guide the chartreuse node into the target socket.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    <span className="rounded-md border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-2 py-0.5 text-[var(--az-text)]">
                      6×6 Board
                    </span>
                    <span className="rounded-md border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] px-2 py-0.5 text-[var(--az-lavender-ink)]">
                      BFS Optimal Target
                    </span>
                  </div>
                </div>
              </div>
            </Link>

            {/* 2. Geo Sudoku Preview */}
            <Link
              to="/games/geo-sudoku"
              aria-label="Preview Geo Sudoku game"
              className="az-glass group rounded-2xl p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#D4FF3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
            >
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--az-lavender-ink)]">
                  02 · Elimination
                </p>
                <ArrowUpRight
                  className="size-4 text-[var(--az-text-muted)] transition group-hover:text-[var(--az-text)]"
                  aria-hidden="true"
                />
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-[var(--az-text)]">
                Geo Sudoku
              </h2>

              <div
                aria-hidden="true"
                className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-2.5"
              >
                {[
                  'c',
                  't',
                  's',
                  'd',
                  'd',
                  'active',
                  't',
                  'c',
                  't',
                  'c',
                  'd',
                  's',
                  's',
                  'd',
                  'c',
                  't',
                ].map((token, idx) => (
                  <span
                    key={idx}
                    className={
                      token === 'active'
                        ? 'grid aspect-square place-items-center rounded-md border-2 border-[#D4FF3F] bg-[var(--az-chartreuse-tint)] text-xs font-bold text-[var(--az-chartreuse-ink)]'
                        : 'grid aspect-square place-items-center rounded-md bg-[var(--az-surface)]'
                    }
                  >
                    {token === 'c' && <span className="size-2.5 rounded-full bg-[#D4FF3F]" />}
                    {token === 's' && <span className="size-2.5 rounded-[2px] bg-[#CBB3E8]" />}
                    {token === 'd' && (
                      <span className="size-2.5 rotate-45 bg-[var(--az-text-muted)]" />
                    )}
                    {token === 't' && (
                      <span className="size-0 border-x-[5px] border-b-[9px] border-x-transparent border-b-[var(--az-text)]" />
                    )}
                    {token === 'active' && '?'}
                  </span>
                ))}
              </div>
            </Link>

            {/* 3. Switch Challenge Preview */}
            <Link
              to="/games/switch-challenge"
              aria-label="Preview Switch Challenge game"
              className="az-glass group rounded-2xl p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#D4FF3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
            >
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--az-lavender-ink)]">
                  03 · Sequencing
                </p>
                <ArrowUpRight
                  className="size-4 text-[var(--az-text-muted)] transition group-hover:text-[var(--az-text)]"
                  aria-hidden="true"
                />
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-[var(--az-text)]">
                Switch Challenge
              </h2>

              <div
                aria-hidden="true"
                className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="size-4 rounded-full bg-[#D4FF3F]" />
                  <span className="size-4 rounded-[3px] bg-[#CBB3E8]" />
                  <span className="size-4 rotate-45 rounded-[2px] bg-[var(--az-text-muted)]" />
                  <span className="size-0 border-x-[7px] border-b-[13px] border-x-transparent border-b-[var(--az-text)]" />
                </div>

                <ArrowDown className="size-3.5 text-[var(--az-lavender-ink)]" />

                <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-[var(--az-lavender-border)] bg-[var(--az-surface)] px-2.5 py-1 text-center text-xs font-bold tabular-nums text-[var(--az-text)]">
                  <span>1</span>
                  <span className="text-[var(--az-chartreuse-ink)]">4</span>
                  <span className="text-[var(--az-lavender-ink)]">2</span>
                  <span>3</span>
                </div>

                <ArrowDown className="size-3.5 text-[var(--az-lavender-ink)]" />

                <div className="flex items-center gap-2">
                  <span className="size-4 rounded-full bg-[#D4FF3F]" />
                  <span className="size-0 border-x-[7px] border-b-[13px] border-x-transparent border-b-[var(--az-text)]" />
                  <span className="size-4 rounded-[3px] bg-[#CBB3E8]" />
                  <span className="size-4 rotate-45 rounded-[2px] bg-[var(--az-text-muted)]" />
                </div>
              </div>
            </Link>
          </div>
        </div>
      </Container>
    </section>
  )
}
