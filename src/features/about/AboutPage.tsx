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

        <Card padding="lg" className="space-y-4">
          <h2 className="text-xl font-bold text-slate-50">Development Roadmap</h2>
          <p className="text-sm leading-6 text-slate-400">
            The platform is being built in focused, testable phases—prioritizing clean engineering,
            responsive UI, and authentic backend persistence.
          </p>
          <ul className="mt-4 divide-y divide-white/10">
            {roadmapPhases.map((item) => (
              <li
                key={item.phase}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className={
                      item.status === 'Complete'
                        ? 'size-4 text-emerald-400'
                        : item.status === 'Current'
                          ? 'size-4 text-lime-300'
                          : 'size-4 text-slate-600'
                    }
                    aria-hidden="true"
                  />
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-lime-300">
                      {item.phase}
                    </span>
                    <p className="text-sm font-medium text-slate-200">{item.label}</p>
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

        <Card padding="lg" className="border-white/10 bg-slate-900/70">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-lime-300/10 text-lime-300">
              <Shield className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-50">Independent Platform Notice</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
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
