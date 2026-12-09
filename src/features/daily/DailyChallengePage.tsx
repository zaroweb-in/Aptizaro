import { Calendar, Flame, ShieldCheck } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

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
  return (
    <section className="py-14 sm:py-20">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow="Daily challenge"
          title="One focused challenge every day."
          description="Daily Challenge is designed to build steady placement momentum. Live daily rotations and streak persistence will launch in upcoming phases."
        />

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {dailyHighlights.map((item) => {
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
          icon={<Calendar className="size-5" aria-hidden="true" />}
          title="Daily Challenge schedule launches in a future phase"
          description="No placeholder streaks or simulated daily timers are active in Phase 2. Preview all eight challenge areas while the interactive game engines are being prepared."
          action={
            <>
              <Badge variant="brand" size="md">
                Coming in Phases 4–5
              </Badge>
              <ButtonLink to="/games" variant="primary" size="md">
                Explore Challenge Catalogue
              </ButtonLink>
            </>
          }
        />
      </Container>
    </section>
  )
}
