import { Compass } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { SeoHead } from '@/features/seo/SeoHead'

export function NotFoundPage() {
  return (
    <>
      <SeoHead
        title="Page Not Found — AptiZaro"
        description="The requested page could not be found on AptiZaro."
        canonicalPath="/404"
        robots="noindex, nofollow"
      />
      <section className="py-12 sm:py-16">
        <Container size="narrow">
          <EmptyState
            icon={<Compass className="size-5" aria-hidden="true" />}
            title="Page not found"
            description="The page you are looking for does not exist or has not been published yet. Return home or explore the eight AptiZaro challenge areas."
            action={
              <>
                <ButtonLink to="/" variant="primary">
                  Back to home
                </ButtonLink>
                <ButtonLink to="/games" variant="outline">
                  Explore games
                </ButtonLink>
              </>
            }
          />
        </Container>
      </section>
    </>
  )
}
