import { useState } from 'react'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { OWNER_CONTACT_EMAIL, OWNER_ENTITY_NAME } from '@/config/site'
import {
  readAnalyticsConsent,
  saveAnalyticsConsent,
  type AnalyticsConsentState,
} from '@/features/analytics/consentService'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Privacy Policy' }] as const

export function PrivacyPolicyPage() {
  const meta = getPublicRouteMeta('/privacy-policy')
  const [consent, setConsent] = useState<AnalyticsConsentState>(() => readAnalyticsConsent())

  function handleConsentUpdate(choice: 'accepted' | 'declined') {
    saveAnalyticsConsent(choice)
    setConsent(choice)
  }

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/privacy-policy"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />

      <section className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-8">
          <Breadcrumbs items={breadcrumbs} />

          <SectionHeading
            as="h1"
            eyebrow="Privacy & data handling"
            title="Privacy Policy"
            description="A transparent explanation of what AptiZaro stores when you browse, authenticate, play timed cognitive games, or manage optional analytics consent."
          />

          <Card padding="lg" className="space-y-6 text-sm leading-6 text-[var(--text-muted)]">
            <section className="space-y-2">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                1. Operator information
              </h2>
              <p>
                AptiZaro is operated by{' '}
                <strong className="font-medium text-[var(--text)]">{OWNER_ENTITY_NAME}</strong>. For
                privacy requests, feedback, or data inquiries, contact{' '}
                <a
                  href={`mailto:${OWNER_CONTACT_EMAIL}`}
                  className="font-mono text-xs text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {OWNER_CONTACT_EMAIL}
                </a>
                .
              </p>
            </section>

            <section className="space-y-2 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                2. Authentication and account data
              </h2>
              <p>
                Public informational pages and game descriptions can be browsed without signing in.
                When you register or sign in via email and password or Google, we store your chosen
                display name and avatar selection in your private account profile so only your
                signed-in session can read or update it.
              </p>
            </section>

            <section className="space-y-2 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                3. Practice session history
              </h2>
              <p>
                When you play Motion Challenge, Geo Sudoku, Switch Challenge, or Grid Challenge
                while signed in, session summaries (score, highest level reached, accuracy, elapsed
                time, and round answers) are saved to your personal attempt history. Account access
                controls restrict read and write operations strictly to your own user account.
              </p>
            </section>

            <section className="space-y-2 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                4. Browser storage
              </h2>
              <p>
                AptiZaro uses browser{' '}
                <code className="font-mono text-xs text-[var(--text)]">localStorage</code> for
                essential interface preferences such as dark/light theme selection (
                <code className="font-mono text-xs text-[var(--text)]">aptizaro:theme</code>), local
                personal-best display counters, recent puzzle-uniqueness fingerprints, and your
                analytics consent state.
              </p>
            </section>

            <section className="space-y-3 border-t border-[var(--border)] pt-5">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                5. Optional Google Analytics consent
              </h2>
              <p>
                Optional Google Analytics 4 integration is never loaded unless you explicitly click{' '}
                <strong>Accept analytics</strong> and a live measurement ID is configured. Current
                status on this browser:{' '}
                <strong className="font-mono text-xs text-[var(--text)]">{consent}</strong>.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={consent === 'accepted' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => handleConsentUpdate('accepted')}
                >
                  Accept analytics
                </Button>
                <Button
                  type="button"
                  variant={consent === 'declined' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => handleConsentUpdate('declined')}
                >
                  Decline analytics
                </Button>
              </div>
            </section>

            <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
              <ButtonLink to="/terms-of-use" variant="outline" size="sm">
                Read terms of use
              </ButtonLink>
              <ButtonLink to="/contact" variant="outline" size="sm">
                Contact information
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    </>
  )
}
