import { Award, BarChart2, Trophy } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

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
    title: 'Real PostgreSQL persistence',
    description:
      'Rankings will only display authentic session results backed by Supabase Authentication and Row-Level Security.',
  },
] as const

export function LeaderboardPage() {
  return (
    <section className="py-14 sm:py-20">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow="Leaderboard"
          title="Transparent skill rankings."
          description="Leaderboards will showcase verified student sessions once authentication, database schemas, and playable game engines are connected."
        />

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {rankingCriteria.map((item) => {
            const Icon = item.icon
            return (
              <Card key={item.title} surface="glass" padding="lg">
                <span className="grid size-10 place-items-center rounded-xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-display text-xl font-bold text-[var(--az-text)]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--az-text-muted)]">
                  {item.description}
                </p>
              </Card>
            )
          })}
        </div>

        <EmptyState
          className="mt-10"
          icon={<Trophy className="size-5" aria-hidden="true" />}
          title="No leaderboard entries yet"
          description="AptiZaro does not display fabricated player rankings or sample scores. Rankings will appear automatically once verified session ranking launches."
          action={
            <>
              <Badge variant="neutral" size="md">
                Coming Soon
              </Badge>
              <ButtonLink to="/games" variant="outline" size="md">
                Browse Eight Games
              </ButtonLink>
            </>
          }
        />
      </Container>
    </section>
  )
}
