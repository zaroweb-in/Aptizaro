import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { OWNER_CONTACT_EMAIL, OWNER_ENTITY_NAME } from '@/config/site'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Terms of Use' }] as const

export function TermsOfUsePage() {
  const meta = getPublicRouteMeta('/terms-of-use')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/terms-of-use"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />

      <section className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-8">
          <Breadcrumbs items={breadcrumbs} />

          <SectionHeading
            as="h1"
            eyebrow="Platform terms"
            title="Terms of Use"
            description="Guidelines for using AptiZaro for personal aptitude and placement preparation."
          />

          <Card padding="lg" className="space-y-6 text-sm leading-6 text-[var(--text-muted)]">
            <section className="space-y-2">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                1. Educational purpose &amp; independence
              </h2>
              <p>
                AptiZaro provides interactive cognitive games and study resources strictly for
                independent educational practice. AptiZaro is not affiliated with, endorsed by, or
                sponsored by TCS, Infosys, any corporate recruiter, or any proprietary assessment
                vendor. None of our challenges reproduce official company test items or guarantee
                placement outcomes.
              </p>
            </section>

            <section className="space-y-2 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                2. Accounts and acceptable use
              </h2>
              <p>
                Browsing landing pages, game overviews, and study guides does not require an
                account. Entering timed playable sessions and saving history requires registration
                or sign-in. Users must not automate gameplay submissions, attempt unauthorized
                access to other accounts, or submit abusive content in profile fields.
              </p>
            </section>

            <section className="space-y-2 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                3. Service availability
              </h2>
              <p>
                Features labeled &ldquo;Coming soon&rdquo; (including upcoming games, Daily
                Challenge rotations, and public leaderboards) are scheduled roadmap items and are
                provided without warranty until launched. Recorded practice history depends on
                service availability and active sign-in status.
              </p>
            </section>

            <section className="space-y-2 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                4. Operator &amp; contact details
              </h2>
              <p>
                Operated by{' '}
                <strong className="font-medium text-[var(--text)]">{OWNER_ENTITY_NAME}</strong> ·
                Support email:{' '}
                <a
                  href={`mailto:${OWNER_CONTACT_EMAIL}`}
                  className="font-mono text-xs text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {OWNER_CONTACT_EMAIL}
                </a>
              </p>
            </section>

            <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
              <ButtonLink to="/privacy-policy" variant="outline" size="sm">
                Privacy policy
              </ButtonLink>
              <ButtonLink to="/about" variant="outline" size="sm">
                About AptiZaro
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    </>
  )
}
