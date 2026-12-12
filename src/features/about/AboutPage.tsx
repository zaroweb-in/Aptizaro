import { CheckCircle2, Shield } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

const roadmapPhases = [
  { phase: 'Phase 1', label: 'Foundation, tooling, and design system', status: 'Complete' },
  { phase: 'Phase 2', label: 'Shared layout, routing, and modular catalogue', status: 'Complete' },
  { phase: 'Phase 3', label: 'Supabase authentication, database, and RLS', status: 'Current' },
  {
    phase: 'Phase 4',
    label: 'Shared game shell and interactive challenge engines',
    status: 'Planned',
  },
  {
    phase: 'Phase 5',
    label: 'Student dashboards, daily challenges, and leaderboards',
    status: 'Planned',
  },
] as const

export function AboutPage() {
  return (
    <section className="py-14 sm:py-20">
      <Container size="narrow" className="space-y-10">
        <SectionHeading
          as="h1"
          eyebrow="About AptiZaro"
          title="Practice. Progress. Get placed."
          description="AptiZaro is built to help students strengthen logical reasoning, quantitative aptitude, working memory, and verbal evidence skills through structured interactive formats."
        />

        <Card surface="glass" padding="lg" className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[var(--az-text)]">
            Development Roadmap
          </h2>
          <p className="text-sm leading-6 text-[var(--az-text-muted)]">
            The platform is being built in focused, testable phases—prioritizing clean engineering,
            responsive UI, and authentic backend persistence.
          </p>
          <ul className="mt-4 divide-y divide-[var(--az-border)]">
            {roadmapPhases.map((item) => (
              <li
                key={item.phase}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className={
                      item.status === 'Complete'
                        ? 'size-4 text-[var(--az-success-ink)]'
                        : item.status === 'Current'
                          ? 'size-4 text-[var(--az-lavender-ink)]'
                          : 'size-4 text-[var(--az-text-muted)]'
                    }
                    aria-hidden="true"
                  />
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--az-lavender-ink)]">
                      {item.phase}
                    </span>
                    <p className="text-sm font-medium text-[var(--az-text)]">{item.label}</p>
                  </div>
                </div>
                <Badge
                  variant={
                    item.status === 'Complete'
                      ? 'success'
                      : item.status === 'Current'
                        ? 'brand'
                        : 'neutral'
                  }
                >
                  {item.status}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card surface="lavender" padding="lg">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-[var(--az-lavender-border)] bg-[var(--az-surface)] text-[var(--az-lavender-ink)]">
              <Shield className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--az-text)]">
                Independent Platform Notice
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--az-text-muted)]">
                AptiZaro is an independent aptitude and placement preparation platform. All
                challenge concepts, visuals, and practice workflows are original educational
                implementations and are not affiliated with, endorsed by, or sponsored by any
                third-party company or assessment provider.
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink to="/games" variant="primary" size="sm">
              Explore Games Catalogue
            </ButtonLink>
            <ButtonLink to="/companies" variant="outline" size="sm">
              Company Prep Overview
            </ButtonLink>
          </div>
        </Card>
      </Container>
    </section>
  )
}
