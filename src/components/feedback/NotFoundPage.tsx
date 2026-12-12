import { Compass } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/feedback/EmptyState'

export function NotFoundPage() {
  return (
    <section className="py-20 sm:py-28">
      <Container size="narrow">
        <EmptyState
          icon={<Compass className="size-6" aria-hidden="true" />}
          title="Page not found"
          description="The page you are looking for does not exist or has not been published yet. Return home or explore the eight AptiZaro challenge areas."
          action={
            <>
              <ButtonLink to="/" variant="primary">
                Back to Home
              </ButtonLink>
              <ButtonLink to="/games" variant="outline">
                Explore Games
              </ButtonLink>
            </>
          }
        />
      </Container>
    </section>
  )
}
