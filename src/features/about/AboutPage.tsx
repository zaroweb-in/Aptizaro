import { Brain, Compass, LineChart, Shield, Timer, Users } from 'lucide-react'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'About' }] as const

const corePillars = [
  {
    icon: Brain,
    title: 'Interactive cognitive games',
    description:
      'Build sharper mental agility across five playable challenges: Motion Challenge (spatial block pathfinding), Geo Sudoku (row and column elimination), Switch Challenge (sequential operator logic), Grid Challenge (4s memorize, 3s vertical mirror symmetry, 10s ordered recall, and 3s result feedback), and Queens Challenge (Region Queens constraint deduction).',
  },
  {
    icon: Timer,
    title: 'Timed practice & steady pacing',
    description:
      'Assessments combine focused six-minute runs with upward per-round stopwatch tracking in Queens Challenge. Students build decision speed, accuracy discipline, and composure under structured pacing.',
  },
  {
    icon: Compass,
    title: 'Placement-aligned preparation',
    description:
      'Alongside live interactive drills, AptiZaro organizes company assessment pattern guides covering logical reasoning, spatial problem solving, tabular data interpretation, and reading comprehension workflows.',
  },
  {
    icon: LineChart,
    title: 'Real progress & round review',
    description:
      'Signing into a student account records authentic run scores, accuracy percentages, highest levels reached, and round-by-round answer explanations—giving you clear visibility into what to drill next.',
  },
] as const

const audienceHighlights = [
  'College students preparing early for internship and campus placement drives.',
  'Final-year candidates targeting cognitive game rounds, aptitude screeners, and reasoning tests.',
  'Graduates rebuilding speed, spatial accuracy, and calm execution under timed test conditions.',
] as const

export function AboutPage() {
  const meta = getPublicRouteMeta('/about')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/about"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />
      <section className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-8">
          <Breadcrumbs items={breadcrumbs} />

          <SectionHeading
            as="h1"
            eyebrow="About AptiZaro"
            title="Focused cognitive practice for aptitude and placement readiness."
            description="AptiZaro is an independent aptitude preparation platform helping students strengthen logical reasoning, spatial planning, working memory, and decision speed through structured timed games."
          />

          <Card padding="lg" className="space-y-4">
            <h2 className="font-display text-2xl font-normal text-[var(--text)]">
              Why AptiZaro exists
            </h2>
            <p className="text-sm leading-6 text-[var(--text-muted)]">
              Modern campus hiring and aptitude assessments increasingly test how quickly and
              systematically you think under time constraints—often using interactive puzzle formats
              where memorized shortcuts are not enough. AptiZaro turns those underlying reasoning
              skills into clean, distraction-free six-minute practice sessions you can revisit every
              day.
            </p>
            <p className="text-sm leading-6 text-[var(--text-muted)]">
              Whether you are brushing up before a screening test or building long-term analytical
              confidence across the semester, each challenge combines automatic difficulty scaling
              with transparent round explanations so every practice run teaches something concrete.
            </p>
          </Card>

          <div className="grid gap-6 sm:grid-cols-2">
            {corePillars.map((pillar) => {
              const Icon = pillar.icon
              return (
                <Card key={pillar.title} padding="lg" className="space-y-3">
                  <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                    {pillar.title}
                  </h2>
                  <p className="text-sm leading-6 text-[var(--text-muted)]">{pillar.description}</p>
                </Card>
              )
            })}
          </div>

          <Card padding="lg" className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                <Users className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Who AptiZaro is built for
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  AptiZaro is designed for learners who want structured, consistent aptitude
                  training without noisy clutter or inflated claims:
                </p>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--text-muted)]">
                  {audienceHighlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>

          <Card surface="lavender" padding="lg">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
                <Shield className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Independent platform notice
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  AptiZaro is an independent educational aptitude and placement preparation
                  platform. All puzzle formats, visuals, study guides, and practice workflows are
                  original implementations and are not affiliated with, endorsed by, or sponsored by
                  any employer or third-party assessment provider.
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink to="/games" variant="primary" size="sm">
                Explore games catalogue
              </ButtonLink>
              <ButtonLink to="/companies" variant="outline" size="sm">
                Company prep overview
              </ButtonLink>
              <ButtonLink to="/contact" variant="outline" size="sm">
                Contact us
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    </>
  )
}
