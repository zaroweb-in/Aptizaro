import { useEffect, useRef, useState } from 'react'
import { Lock, Menu, X } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { NavigationLink } from '@/components/ui/NavigationLink'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { PRIMARY_NAV_ITEMS } from '@/config/navigation'

export function Navbar() {
  const { pathname } = useLocation()
  const [openPathname, setOpenPathname] = useState<string | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const mobileOpen = openPathname === pathname

  useEffect(() => {
    if (!mobileOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPathname(null)
        menuButtonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen])

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101827]/90 backdrop-blur-md">
      <Container className="flex items-center justify-between gap-4 py-4">
        <BrandLogo onClick={() => setOpenPathname(null)} />

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavigationLink
              key={item.label}
              label={item.label}
              to={item.to}
              status={item.status}
              title={item.description}
            />
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Button
            variant="outline"
            size="sm"
            disabled
            aria-label="Sign In (coming in Phase 3)"
            title="Authentication launches in Phase 3 with Supabase"
          >
            <Lock className="size-3.5" aria-hidden="true" />
            <span>Sign In</span>
          </Button>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-xl border border-white/15 text-slate-200 transition hover:border-lime-300/60 hover:text-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 lg:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation-menu"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setOpenPathname((prev) => (prev === pathname ? null : pathname))}
        >
          {mobileOpen ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </Container>

      {mobileOpen && (
        <div
          id="mobile-navigation-menu"
          className="border-t border-white/10 bg-slate-900/95 lg:hidden"
        >
          <Container className="flex flex-col gap-3 py-5">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavigationLink
                  key={item.label}
                  label={item.label}
                  to={item.to}
                  status={item.status}
                  title={item.description}
                  onClick={() => setOpenPathname(null)}
                  className="py-1 text-base"
                />
              ))}
            </nav>
            <div className="border-t border-white/10 pt-4">
              <Button
                variant="outline"
                size="md"
                disabled
                className="w-full"
                aria-label="Sign In (coming in Phase 3)"
                title="Authentication launches in Phase 3 with Supabase"
              >
                <Lock className="size-4" aria-hidden="true" />
                <span>Sign In (Phase 3)</span>
              </Button>
            </div>
          </Container>
        </div>
      )}
    </header>
  )
}
