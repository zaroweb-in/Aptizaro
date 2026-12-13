import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { Container } from '@/components/ui/Container'
import {
  FOOTER_ACCOUNT_LINKS,
  FOOTER_PLATFORM_LINKS,
  FOOTER_PRACTICE_GUIDE_LINKS,
  FOOTER_TRUST_LINKS,
} from '@/config/navigation'

export function Footer() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
      <Container className="py-12">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <BrandLogo />
            <p className="mt-4 text-sm leading-6 text-[var(--text-muted)]">
              Play. Solve. Improve. Get placement ready. Interactive cognitive games and structured
              aptitude practice built for placement aspirants.
            </p>
          </div>

          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Platform
            </p>
            <nav aria-label="Footer navigation" className="mt-4 flex flex-col gap-2">
              {FOOTER_PLATFORM_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="w-fit text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Practice guides
            </p>
            <nav aria-label="Practice guide navigation" className="mt-4 flex flex-col gap-2">
              {FOOTER_PRACTICE_GUIDE_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="w-fit text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="space-y-6">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Account &amp; progress
              </p>
              <nav aria-label="Account navigation" className="mt-4 flex flex-col gap-2">
                {FOOTER_ACCOUNT_LINKS.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="w-fit text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Trust &amp; legal
              </p>
              <nav
                aria-label="Trust and legal navigation"
                className="mt-3 flex flex-wrap gap-x-4 gap-y-2"
              >
                {FOOTER_TRUST_LINKS.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[var(--border)] pt-6 text-xs leading-5 text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono">© 2026 AptiZaro. All rights reserved.</p>
          <p className="max-w-xl">
            Independent platform disclaimer: AptiZaro is an independent educational preparation
            platform and is not affiliated with, endorsed by, or sponsored by any employer or
            assessment vendor.
          </p>
        </div>
      </Container>
    </footer>
  )
}
