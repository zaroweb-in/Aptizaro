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
              <Card key={item.title} padding="lg">
                <span className="grid size-10 place-items-center rounded-xl bg-lime-300/10 text-lime-300">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-bold text-slate-50">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">{item.description}</p>
              </Card>
            )
          })}
        </div>

        <EmptyState
          className="mt-10"
          icon={<Trophy className="size-5" aria-hidden="true" />}
          title="No leaderboard entries yet"
          description="AptiZaro does not display fabricated player rankings or sample scores. Rankings will appear automatically once real gameplay sessions are recorded."
          action={
            <>
              <Badge variant="neutral" size="md">
                Backed by Phase 3 &amp; 5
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
