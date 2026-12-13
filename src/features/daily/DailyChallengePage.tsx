import { Calendar, Flame, ShieldCheck } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Daily Challenge' }] as const

const dailyHighlights = [
  {
    icon: Calendar,
    title: 'Rotating daily format',
    description:
      'Each day highlights a focused challenge across reasoning, quantitative DI, verbal, or memory skills.',
  },
  {
    icon: Flame,
    title: 'Consistency without burnout',
    description:
      'Short, high-focus daily practice builds pattern recall faster than occasional cramming.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified once live',
    description:
      'Daily completion streaks and timed attempts will be stored securely via Supabase in Phases 3–5.',
  },
] as const

export function DailyChallengePage() {
  const meta = getPublicRouteMeta('/daily')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/daily"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />
      <section className="py-12 sm:py-16">
        <Container>
          <Breadcrumbs items={breadcrumbs} />
          <SectionHeading
            as="h1"
            eyebrow="Daily challenge"
            title="One focused challenge every day."
            description="Daily Challenge is designed to build steady placement momentum. Live daily rotations and streak persistence will launch in upcoming phases."
          />

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {dailyHighlights.map((item) => {
              const Icon = item.icon
              return (
                <Card key={item.title} padding="lg">
                  <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-2xl font-normal text-[var(--text)]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                    {item.description}
                  </p>
                </Card>
              )
            })}
          </div>

          <EmptyState
            className="mt-8"
            icon={<Calendar className="size-5" aria-hidden="true" />}
            title="Daily Challenge schedule is coming soon"
            description="No placeholder streaks or simulated daily timers are active right now. Practice the four live challenges while daily rotations are being prepared."
            action={
              <>
                <Badge variant="brand" size="md">
                  Coming soon
                </Badge>
                <ButtonLink to="/games" variant="primary" size="md">
                  Explore challenge catalogue
                </ButtonLink>
              </>
            }
          />
        </Container>
      </section>
    </>
  )
}
