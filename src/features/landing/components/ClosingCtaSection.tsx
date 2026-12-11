import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'

export function ClosingCtaSection() {
  return (
    <section className="relative overflow-hidden border-t border-[var(--az-border)] bg-[#191919] py-20 text-white sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#CBB3E8]/70 to-transparent"
      />

      <Container className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#CBB3E8]">
            Begin your session
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] text-white sm:text-5xl">
            Your Next Breakthrough Starts Here.
          </h2>
          <p className="mt-4 max-w-xl font-editorial text-lg leading-7 text-[#CBB3E8]/85">
            Build confidence, sharpen your thinking, and prepare for your next opportunity.
          </p>
        </div>

        <ButtonLink to="/games" variant="primary" size="lg">
          <span>Start Playing Free →</span>
        </ButtonLink>
      </Container>
    </section>
  )
}
