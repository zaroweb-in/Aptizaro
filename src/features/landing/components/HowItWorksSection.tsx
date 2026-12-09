import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'

const steps = [
  {
    eyebrow: '01 / Practise',
    title: 'Learn by doing.',
    description: 'Work through focused challenges designed around important placement skills.',
  },
  {
    eyebrow: '02 / Improve',
    title: 'Build consistency.',
    description: 'Use structured practice to develop accuracy, speed, and confidence.',
  },
  {
    eyebrow: '03 / Progress',
    title: 'Move toward your goal.',
    description: 'Grow your skills one session at a time and prepare for what comes next.',
  },
] as const

export function HowItWorksSection() {
  return (
    <section id="approach" className="border-t border-white/10 bg-slate-900/30 py-20">
      <Container>
        <SectionHeading
          eyebrow="How AptiZaro works"
          title="A simple cycle for measurable growth."
          action={
            <ButtonLink to="/about" variant="ghost" size="sm">
              Learn about our approach
            </ButtonLink>
          }
        />

        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.eyebrow}
              className="rounded-2xl border border-white/10 bg-slate-900/60 p-6"
            >
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">
                {step.eyebrow}
              </p>
              <h3 className="mt-3 text-2xl font-bold text-slate-50">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">{step.description}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
