import { ArrowUpRight, Bug, ExternalLink, Mail, MessageSquare, ShieldCheck } from 'lucide-react'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { OWNER_CONTACT_EMAIL, OWNER_LINKEDIN_URL } from '@/config/site'
import { SeoHead } from '@/features/seo/SeoHead'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Contact' }] as const

function buildMailtoHref(subject: string, body: string): string {
  return `mailto:${OWNER_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

const directEmailHref = `mailto:${OWNER_CONTACT_EMAIL}`

const bugReportHref = buildMailtoHref(
  'AptiZaro Bug Report',
  [
    'Hello AptiZaro team,',
    '',
    'Affected page or game (e.g., /games/grid-challenge): ',
    'Device (e.g., Windows laptop, Android phone): ',
    'Browser (e.g., Chrome, Edge, Safari): ',
    'Description of what happened: ',
    '',
  ].join('\n'),
)

const feedbackHref = buildMailtoHref(
  'AptiZaro Feedback',
  [
    'Hello AptiZaro team,',
    '',
    'Page or game (optional): ',
    'Device: ',
    'Browser: ',
    'Your feedback or suggestion: ',
    '',
  ].join('\n'),
)

export function ContactPage() {
  const meta = getPublicRouteMeta('/contact')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/contact"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />

      <section className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-8">
          <Breadcrumbs items={breadcrumbs} />

          <SectionHeading
            as="h1"
            eyebrow="Contact"
            title="Reach the AptiZaro team."
            description="Questions about challenge mechanics, accessibility, bug reports, or privacy requests? Connect with us directly via email or LinkedIn."
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <Card padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                  <Mail className="size-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Direct email support
                </h2>
                <p className="text-sm leading-6 text-[var(--text-muted)]">
                  Reach out anytime for general questions, account assistance, privacy inquiries, or
                  accessibility support.
                </p>
              </div>

              <a
                href={directEmailHref}
                aria-label={`Send an email to ${OWNER_CONTACT_EMAIL}`}
                className="inline-flex w-fit items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 font-mono text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
              >
                <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{OWNER_CONTACT_EMAIL}</span>
                <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
              </a>
            </Card>

            <Card padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                  <ExternalLink className="size-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  LinkedIn profile
                </h2>
                <p className="text-sm leading-6 text-[var(--text-muted)]">
                  Connect with Zaro Web Development on LinkedIn for updates, collaborations, and
                  platform announcements.
                </p>
              </div>

              <a
                href={OWNER_LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visit Zaro Web Development on LinkedIn (opens in a new tab)"
                className="inline-flex w-fit items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 font-mono text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
              >
                <span>Connect on LinkedIn</span>
                <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
              </a>
            </Card>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <Card padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                  <Bug className="size-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Report a bug
                </h2>
                <p className="text-sm leading-6 text-[var(--text-muted)]">
                  Spotted a layout glitch, keyboard focus issue, or timer bug? Open your email app
                  with a prefilled template asking for the affected page/game, device, browser, and
                  steps to reproduce.
                </p>
              </div>

              <a
                href={bugReportHref}
                className="inline-flex w-fit items-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
              >
                <Bug className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Send bug report</span>
              </a>
            </Card>

            <Card padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <span className="grid size-9 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]">
                  <MessageSquare className="size-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Share product feedback
                </h2>
                <p className="text-sm leading-6 text-[var(--text-muted)]">
                  Have suggestions for existing challenges, company prep guides, or upcoming
                  practice formats? Send structured feedback with your device, browser, and game
                  route notes.
                </p>
              </div>

              <a
                href={feedbackHref}
                className="inline-flex w-fit items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
              >
                <MessageSquare className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Send feedback</span>
              </a>
            </Card>
          </div>

          <Card surface="lavender" padding="lg" className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Independent platform notice
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  AptiZaro is an independent educational practice platform and is not affiliated
                  with, sponsored by, or acting on behalf of any recruitment agency, assessment
                  vendor, or hiring employer.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <ButtonLink to="/games" variant="primary" size="sm">
                Explore games
              </ButtonLink>
              <ButtonLink to="/privacy-policy" variant="outline" size="sm">
                Privacy policy
              </ButtonLink>
              <ButtonLink to="/terms-of-use" variant="outline" size="sm">
                Terms of use
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    </>
  )
}
