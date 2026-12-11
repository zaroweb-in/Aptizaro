import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { Container } from '@/components/ui/Container'
import { FOOTER_ACCOUNT_LINKS, FOOTER_PLATFORM_LINKS } from '@/config/navigation'

export function Footer() {
  return (
    <footer className="border-t border-[var(--az-border)] bg-[var(--az-surface)] text-[var(--az-text)]">
      <Container className="py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm">
            <BrandLogo />
            <p className="mt-4 font-editorial text-base leading-6 text-[var(--az-text-muted)]">
              Play. Solve. Improve. Get placement ready. Interactive cognitive games and structured
              aptitude practice built for placement aspirants.
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
              Platform
            </p>
            <nav aria-label="Footer navigation" className="mt-4 flex flex-col gap-2.5">
              {FOOTER_PLATFORM_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="text-sm text-[var(--az-text-muted)] transition hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--az-lavender-ink)]">
              Account &amp; Progress
            </p>
            <nav aria-label="Account navigation" className="mt-4 flex flex-col gap-2.5">
              {FOOTER_ACCOUNT_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="text-sm text-[var(--az-text-muted)] transition hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[var(--az-border)] pt-6 text-xs leading-5 text-[var(--az-text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 AptiZaro. All rights reserved.</p>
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
