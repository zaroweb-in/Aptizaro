import { Link } from 'react-router-dom'
import { Container } from '@/components/ui/Container'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { FOOTER_NAV_LINKS } from '@/config/navigation'

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-slate-950/40">
      <Container className="py-12">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <BrandLogo />
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Practice. Progress. Get placed. Focused aptitude, reasoning, and placement-readiness
              challenges.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-10 gap-y-3 sm:grid-cols-3"
          >
            {FOOTER_NAV_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="text-sm text-slate-400 transition hover:text-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs leading-5 text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AptiZaro. Practice. Progress. Get placed.</p>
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
