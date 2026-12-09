import { ArrowRight, Briefcase, Compass, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { GAMES_CATALOGUE } from '@/features/games/registry'

const tracks = [
  {
    title: 'Cognitive & Game-Based Rounds',
    summary:
      'Many campus and graduate assessments include short interactive games measuring working memory, spatial planning, and rule deduction.',
    slugs: ['motion-challenge', 'grid-challenge', 'switch-challenge', 'inductive-challenge'],
  },
  {
    title: 'Quantitative & Data Interpretation Rounds',
    summary:
      'Analytical rounds test speed and accuracy when extracting metrics from tables, charts, and constraint grids.',
    slugs: ['geo-sudoku', 'tab-based-di'],
  },
  {
    title: 'Verbal & Strategic Constraint Rounds',
    summary:
      'Evaluate multi-tab passages objectively and solve structured constraint puzzles under time awareness.',
    slugs: ['tab-based-rc', 'queens-challenge'],
  },
] as const

export function CompaniesPage() {
  return (
    <section className="py-14 sm:py-20">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow="Company preparation"
          title="Prepare by assessment pattern, not guesswork."
          description="Understand how modern placement tests combine cognitive games, data interpretation, and verbal evidence—mapped directly to AptiZaro’s eight challenge areas."
          action={
            <ButtonLink to="/games" variant="primary" size="md">
              <span>Explore All 8 Games</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          }
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {tracks.map((track) => (
            <Card key={track.title} padding="lg" className="flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-lime-300">
                  <Briefcase className="size-4" aria-hidden="true" />
                  <span>Prep Track</span>
                </div>
                <h2 className="mt-3 text-xl font-bold text-slate-50">{track.title}</h2>
                <p className="mt-3 text-sm leading-6 text-slate-400">{track.summary}</p>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Mapped challenges
                </p>
                <div className="flex flex-wrap gap-2">
                  {track.slugs.map((slug) => {
                    const game = GAMES_CATALOGUE.find((item) => item.slug === slug)
                    if (!game) return null
                    return (
                      <Link
                        key={slug}
                        to={`/games/${slug}`}
                        className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-lime-300/60 hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
                      >
                        {game.name}
                      </Link>
                    )
                  })}
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="mt-10 flex flex-col justify-between gap-4 border-lime-300/20 bg-slate-900/80 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-lime-300/10 text-lime-300">
              <Compass className="size-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-100">Independent preparation guide</h3>
                <Badge variant="neutral" size="sm">
                  Phase 2 Overview
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                AptiZaro does not reproduce proprietary employer tests or claim official company
                endorsements. Dedicated timed company tracks will expand in later phases.
              </p>
            </div>
          </div>
          <ButtonLink to="/about" variant="outline" size="sm" className="shrink-0">
            <Layers className="size-3.5" aria-hidden="true" />
            <span>Read Platform Roadmap</span>
          </ButtonLink>
        </Card>
      </Container>
    </section>
  )
}
