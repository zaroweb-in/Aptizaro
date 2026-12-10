import { useEffect, useRef, useState } from 'react'
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { NavigationLink } from '@/components/ui/NavigationLink'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { PRIMARY_NAV_ITEMS } from '@/config/navigation'
import { useAuth } from '@/features/auth/useAuth'

export function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, loading, signOut } = useAuth()
  const [openPathname, setOpenPathname] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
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

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
    setOpenPathname(null)
    navigate('/')
  }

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
          {loading ? (
            <span className="text-xs font-medium text-slate-400">Checking session...</span>
          ) : user ? (
            <>
              <ButtonLink to="/profile" variant="outline" size="sm">
                <UserIcon className="size-3.5" aria-hidden="true" />
                <span>Profile</span>
              </ButtonLink>
              <Button variant="ghost" size="sm" onClick={handleSignOut} disabled={signingOut}>
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
              </Button>
            </>
          ) : (
            <ButtonLink to="/login" variant="outline" size="sm">
              <span>Sign In</span>
            </ButtonLink>
          )}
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
            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-4">
              {user ? (
                <>
                  <ButtonLink
                    to="/profile"
                    variant="outline"
                    size="md"
                    className="w-full"
                    onClick={() => setOpenPathname(null)}
                  >
                    <UserIcon className="size-4" aria-hidden="true" />
                    <span>Profile</span>
                  </ButtonLink>
                  <Button
                    variant="ghost"
                    size="md"
                    className="w-full"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
                  </Button>
                </>
              ) : (
                <ButtonLink
                  to="/login"
                  variant="outline"
                  size="md"
                  className="w-full"
                  onClick={() => setOpenPathname(null)}
                >
                  <span>Sign In</span>
                </ButtonLink>
              )}
            </div>
          </Container>
        </div>
      )}
    </header>
  )
}
