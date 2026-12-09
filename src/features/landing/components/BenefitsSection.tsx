import { Brain, Compass, Layers, Target } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

const benefits = [
  {
    icon: Brain,
    title: 'Cognitive pattern fluency',
    description:
      'Build familiarity with spatial pathfinding, rule induction, and symbolic switching before assessment day.',
  },
  {
    icon: Target,
    title: 'Assessment-aligned categories',
    description:
      'Practice across reasoning, quantitative DI, verbal evidence, and memory tasks commonly tested in campus drives.',
  },
  {
    icon: Layers,
    title: 'Focused, clutter-free space',
    description:
      'Clean dark-mode layouts keep your attention on logic, constraints, and decision accuracy rather than visual noise.',
  },
  {
    icon: Compass,
    title: 'Structured progression path',
    description:
      'Move cleanly from foundational memory and reading rounds to multi-constraint strategic puzzles.',
  },
] as const

export function BenefitsSection() {
  return (
    <section className="py-20">
      <Container>
        <SectionHeading
          eyebrow="Why AptiZaro"
          title="Built for deliberate placement prep."
          description="Every challenge format targets a distinct cognitive or analytical skill tested in modern hiring assessments."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit) => {
            const Icon = benefit.icon
            return (
              <Card key={benefit.title} className="flex flex-col gap-4">
                <span className="grid size-10 place-items-center rounded-xl border border-lime-300/20 bg-lime-300/10 text-lime-300">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-50">{benefit.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{benefit.description}</p>
                </div>
              </Card>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
