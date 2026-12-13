import { ArrowUpRight, Briefcase, Calendar, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

const ecosystemModules = [
  {
    icon: Briefcase,
    title: 'Company assessment patterns',
    status: 'Available',
    description:
      'See how modern campus drives combine spatial pathfinding, deductive grids, DI, and verbal evidence — mapped directly to AptiZaro modules.',
    to: '/companies',
    cta: 'Explore company prep',
  },
  {
    icon: Trophy,
    title: 'Verified skill leaderboard',
    status: 'Coming soon',
    description:
      'Transparent rankings backed by verified account session history and consistency checks once ranked leaderboards open.',
    to: '/leaderboard',
    cta: 'View ranking roadmap',
  },
  {
    icon: Calendar,
    title: 'Daily rotating challenge',
    status: 'Coming soon',
    description:
      'Focused daily cognitive prompts designed for steady campus-placement consistency without burnout.',
    to: '/daily',
    cta: 'Preview daily format',
  },
] as const

export function PlatformCapabilitiesSection() {
  return (
    <section className="py-12 sm:py-16">
      <Container>
        <SectionHeading
          eyebrow="Platform ecosystem"
          title="Designed for focused, honest preparation."
          description="Available study guides and clearly labeled upcoming formats — structured around real timed practice and genuine student metrics."
        />

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {ecosystemModules.map((item) => {
            const Icon = item.icon
            const available = item.status === 'Available'
            return (
              <Card key={item.title} padding="lg" className="flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <Badge variant={available ? 'brand' : 'neutral'} size="sm">
                      {item.status}
                    </Badge>
                  </div>

                  <h3 className="mt-5 font-display text-2xl font-normal text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-[var(--text-muted)]">
                    {item.description}
                  </p>
                </div>

                <Link
                  to={item.to}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <span>{item.cta}</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Card>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
