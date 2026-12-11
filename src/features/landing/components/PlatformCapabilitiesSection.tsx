import { ArrowUpRight, Briefcase, Calendar, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

const ecosystemModules = [
  {
    icon: Briefcase,
    title: 'Company Assessment Patterns',
    status: 'Available',
    description:
      'See how modern campus drives combine spatial pathfinding, deductive grids, DI, and verbal evidence — mapped directly to AptiZaro modules.',
    to: '/companies',
    cta: 'Explore Company Prep',
  },
  {
    icon: Trophy,
    title: 'Verified Skill Leaderboard',
    status: 'Coming Soon',
    description:
      'Transparent rankings backed by verified PostgreSQL session history and anti-cheat checks once official ranked verification launches.',
    to: '/leaderboard',
    cta: 'View Ranking Roadmap',
  },
  {
    icon: Calendar,
    title: 'Daily Rotating Challenge',
    status: 'Coming Soon',
    description:
      'Focused daily cognitive prompts designed for steady campus-placement consistency without burnout.',
    to: '/daily',
    cta: 'Preview Daily Format',
  },
] as const

export function PlatformCapabilitiesSection() {
  return (
    <section className="py-20 sm:py-24">
      <Container>
        <SectionHeading
          eyebrow="Platform ecosystem"
          title="Designed for focused, honest preparation."
          description="Available study guides and transparently labeled upcoming modules — built step by step with zero fabricated claims."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {ecosystemModules.map((item) => {
            const Icon = item.icon
            const available = item.status === 'Available'
            return (
              <Card
                key={item.title}
                surface="default"
                padding="lg"
                className="flex flex-col justify-between gap-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid size-10 place-items-center rounded-xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <Badge variant={available ? 'brand' : 'neutral'} size="sm">
                      {item.status}
                    </Badge>
                  </div>

                  <h3 className="mt-5 font-display text-xl font-bold text-[var(--az-text)]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-[var(--az-text-muted)]">
                    {item.description}
                  </p>
                </div>

                <Link
                  to={item.to}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--az-lavender-ink)] transition hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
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
