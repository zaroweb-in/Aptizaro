import { Award, BarChart2, Trophy } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Leaderboard' }] as const

const rankingCriteria = [
  {
    icon: Trophy,
    title: 'Per-game & global rankings',
    description:
      'Compare verified performance separately for each of the eight challenge areas or across your overall profile.',
  },
  {
    icon: BarChart2,
    title: 'Accuracy and speed balanced',
    description:
      'Scoring rewards clean deductive accuracy alongside completion time rather than blind guessing.',
  },
  {
    icon: Award,
    title: 'Verified account history',
    description:
      'Rankings will only display authentic session results tied cleanly to verified student accounts.',
  },
] as const

export function LeaderboardPage() {
  const meta = getPublicRouteMeta('/leaderboard')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/leaderboard"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />
      <section className="py-12 sm:py-16">
        <Container>
          <Breadcrumbs items={breadcrumbs} />
          <SectionHeading
            as="h1"
            eyebrow="Leaderboard"
            title="Transparent skill rankings."
            description="Leaderboards will showcase verified student sessions once ranked score verification opens."
          />

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {rankingCriteria.map((item) => {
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
            icon={<Trophy className="size-5" aria-hidden="true" />}
            title="No leaderboard entries yet"
            description="AptiZaro does not display fabricated player rankings or sample scores. Rankings will appear automatically once verified session ranking launches."
            action={
              <>
                <Badge variant="neutral" size="md">
                  Coming soon
                </Badge>
                <ButtonLink to="/games" variant="outline" size="md">
                  Browse eight games
                </ButtonLink>
              </>
            }
          />
        </Container>
      </section>
    </>
  )
}
