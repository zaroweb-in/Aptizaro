import { ArrowRight, Briefcase, Compass, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { FOOTER_PRACTICE_GUIDE_LINKS } from '@/config/navigation'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { GAMES_CATALOGUE } from '@/features/games/registry'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Company Prep' }] as const

const tracks = [
  {
    title: 'Cognitive & game-based rounds',
    summary:
      'Many campus and graduate assessments include short interactive games measuring working memory, spatial planning, and rule deduction.',
    slugs: ['motion-challenge', 'grid-challenge', 'switch-challenge', 'inductive-challenge'],
  },
  {
    title: 'Quantitative & data interpretation rounds',
    summary:
      'Analytical rounds test speed and accuracy when extracting metrics from tables, charts, and constraint grids.',
    slugs: ['geo-sudoku', 'tab-based-di'],
  },
  {
    title: 'Verbal & strategic constraint rounds',
    summary:
      'Evaluate multi-tab passages objectively and solve structured constraint puzzles under time awareness.',
    slugs: ['tab-based-rc', 'queens-challenge'],
  },
] as const

export function CompaniesPage() {
  const meta = getPublicRouteMeta('/companies')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/companies"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />
      <section className="py-12 sm:py-16">
        <Container>
          <Breadcrumbs items={breadcrumbs} />
          <SectionHeading
            as="h1"
            eyebrow="Company preparation"
            title="Prepare by assessment pattern, not guesswork."
            description="Understand how modern placement tests combine cognitive games, data interpretation, and verbal evidence—mapped directly to AptiZaro’s eight challenge areas."
            action={
              <ButtonLink to="/games" variant="primary" size="md">
                <span>Explore all 8 games</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </ButtonLink>
            }
          />

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {tracks.map((track) => (
              <Card key={track.title} padding="lg" className="flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent-text)]">
                    <Briefcase className="size-3.5" aria-hidden="true" />
                    <span>Prep track</span>
                  </div>
                  <h2 className="mt-3 font-display text-2xl font-normal text-[var(--text)]">
                    {track.title}
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{track.summary}</p>
                </div>

                <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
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
                          className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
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

          <Card
            surface="lavender"
            padding="lg"
            className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
                <Compass className="size-4" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-sans text-sm font-medium text-[var(--text)]">
                    Independent preparation guide
                  </h3>
                  <Badge variant="neutral" size="sm">
                    Pattern guide
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                  AptiZaro does not reproduce proprietary employer tests or claim official company
                  endorsements. Dedicated timed company tracks will expand in later phases.
                </p>
              </div>
            </div>
            <ButtonLink to="/about" variant="outline" size="sm" className="shrink-0">
              <Layers className="size-3.5" aria-hidden="true" />
              <span>Read platform roadmap</span>
            </ButtonLink>
          </Card>

          <div className="mt-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
              Structured practice guides
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Read detailed independent training guides tailored to campus hiring and reasoning
              sections.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {FOOTER_PRACTICE_GUIDE_LINKS.map((guide) => (
                <Link
                  key={guide.to}
                  to={guide.to}
                  className="flex items-center justify-between rounded-md border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <span>{guide.label}</span>
                  <ArrowRight
                    className="size-3.5 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}
