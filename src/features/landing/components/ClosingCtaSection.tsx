import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'

export function ClosingCtaSection() {
  return (
    <section className="border-t border-[var(--border)] bg-[var(--surface)] py-12 sm:py-16">
      <Container className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
            Begin your session
          </p>
          <h2 className="mt-3 font-display text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-5xl">
            Your Next Breakthrough Starts Here.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)] sm:text-base">
            Build confidence, sharpen your thinking, and prepare for your next opportunity.
          </p>
        </div>

        <ButtonLink to="/games" variant="primary" size="lg">
          <span>Start playing free →</span>
        </ButtonLink>
      </Container>
    </section>
  )
}
