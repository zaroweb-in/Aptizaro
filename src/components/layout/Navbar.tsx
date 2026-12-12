import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { NavigationLink } from '@/components/ui/NavigationLink'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { PRIMARY_NAV_ITEMS } from '@/config/navigation'
import { useAuth } from '@/features/auth/useAuth'
import { useProfileIdentity } from '@/features/profile/useProfileIdentity'
import { useTheme } from '@/features/theme/themeState'
import { cn } from '@/lib/utils/cn'

export function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, loading, signOut } = useAuth()
  const { identity } = useProfileIdentity()
  const { theme, setTheme } = useTheme()

  const [openPathname, setOpenPathname] = useState<string | null>(null)
  const [profileMenuPathname, setProfileMenuPathname] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const profileButtonRef = useRef<HTMLButtonElement>(null)
  const profilePanelRef = useRef<HTMLDivElement>(null)

  const mobileOpen = openPathname === pathname
  const profileMenuOpen = profileMenuPathname === pathname

  useEffect(() => {
    if (!mobileOpen && !profileMenuOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (profileMenuOpen) {
          setProfileMenuPathname(null)
          profileButtonRef.current?.focus()
        }
        if (mobileOpen) {
          setOpenPathname(null)
          menuButtonRef.current?.focus()
        }
      }
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuOpen &&
        profilePanelRef.current &&
        !profilePanelRef.current.contains(event.target as Node) &&
        !profileButtonRef.current?.contains(event.target as Node)
      ) {
        setProfileMenuPathname(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mousedown', handleClickOutside)
    }
  }, [mobileOpen, profileMenuOpen])

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
    setOpenPathname(null)
    setProfileMenuPathname(null)
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <Container className="px-0 sm:px-0">
        <div className="az-glass-nav flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 sm:px-6">
          <BrandLogo
            onClick={() => {
              setOpenPathname(null)
              setProfileMenuPathname(null)
            }}
          />

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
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

          <div className="hidden items-center gap-2.5 lg:flex">
            {loading ? (
              <span className="text-xs font-medium text-[var(--az-text-muted)]">
                Checking session...
              </span>
            ) : user && identity ? (
              <div className="relative">
                <button
                  ref={profileButtonRef}
                  type="button"
                  aria-expanded={profileMenuOpen}
                  aria-controls="nav-profile-menu"
                  aria-label="Open profile menu"
                  onClick={() =>
                    setProfileMenuPathname((prev) => (prev === pathname ? null : pathname))
                  }
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface)] py-1 pl-1.5 pr-3 text-xs font-semibold text-[var(--az-text)] transition hover:border-[var(--az-lavender)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
                >
                  <UserAvatar avatar={identity.avatar} size="xs" />
                  <span className="max-w-32 truncate">{identity.displayName}</span>
                  <ChevronDown
                    className={cn(
                      'size-3.5 text-[var(--az-text-muted)] transition-transform duration-150',
                      profileMenuOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    id="nav-profile-menu"
                    ref={profilePanelRef}
                    role="region"
                    aria-label="Profile menu"
                    className="az-profile-menu-panel absolute right-0 z-50 mt-2.5 w-72 rounded-2xl p-4"
                  >
                    <div className="flex items-center gap-3 border-b border-[var(--az-border)] pb-3.5">
                      <UserAvatar
                        avatar={identity.avatar}
                        size="md"
                        label={`${identity.displayName} avatar`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--az-text)]">
                          {identity.displayName}
                        </p>
                        {identity.email && (
                          <p className="truncate text-xs text-[var(--az-text-muted)]">
                            {identity.email}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Profile-only Appearance setting */}
                    <div className="border-b border-[var(--az-border)] py-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--az-text-muted)]">
                        Appearance
                      </p>
                      <div
                        role="group"
                        aria-label="Theme appearance"
                        className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-1"
                      >
                        <button
                          type="button"
                          aria-pressed={theme === 'dark'}
                          onClick={() => setTheme('dark')}
                          className={cn(
                            'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]',
                            theme === 'dark'
                              ? 'bg-[#D4FF3F] text-[#0B0B0B] shadow-sm'
                              : 'text-[var(--az-text-muted)] hover:text-[var(--az-text)]',
                          )}
                        >
                          <Moon className="size-3.5" aria-hidden="true" />
                          <span>Dark</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={theme === 'light'}
                          onClick={() => setTheme('light')}
                          className={cn(
                            'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]',
                            theme === 'light'
                              ? 'bg-[#D4FF3F] text-[#0B0B0B] shadow-sm'
                              : 'text-[var(--az-text-muted)] hover:text-[var(--az-text)]',
                          )}
                        >
                          <Sun className="size-3.5" aria-hidden="true" />
                          <span>Light</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1 pt-3">
                      <Link
                        to="/profile"
                        onClick={() => setProfileMenuPathname(null)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--az-text)] transition hover:bg-[var(--az-lavender-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
                      >
                        <UserIcon
                          className="size-3.5 text-[var(--az-lavender-ink)]"
                          aria-hidden="true"
                        />
                        <span>Profile &amp; Avatars</span>
                      </Link>
                      <Link
                        to="/my-progress"
                        onClick={() => setProfileMenuPathname(null)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--az-text)] transition hover:bg-[var(--az-lavender-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
                      >
                        <Activity
                          className="size-3.5 text-[var(--az-lavender-ink)]"
                          aria-hidden="true"
                        />
                        <span>My Progress</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--az-danger-ink)] transition hover:bg-[var(--az-danger-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] disabled:opacity-50"
                      >
                        <LogOut className="size-3.5" aria-hidden="true" />
                        <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <ButtonLink to="/login" variant="outline" size="sm">
                <span>Sign In</span>
              </ButtonLink>
            )}

            <ButtonLink to="/games" variant="primary" size="sm">
              <span>Start Playing</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </ButtonLink>
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-[var(--az-border-strong)] bg-[var(--az-surface)] text-[var(--az-text)] transition hover:border-[var(--az-lavender)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] lg:hidden"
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
        </div>
      </Container>

      {mobileOpen && (
        <Container className="px-0 pt-2 sm:px-0 lg:hidden">
          <div id="mobile-navigation-menu" className="az-glass flex flex-col gap-3 rounded-2xl p-5">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavigationLink
                  key={item.label}
                  label={item.label}
                  to={item.to}
                  status={item.status}
                  title={item.description}
                  onClick={() => setOpenPathname(null)}
                  className="py-2 text-base"
                />
              ))}
            </nav>

            <div className="flex flex-col gap-3 border-t border-[var(--az-border)] pt-4">
              <ButtonLink
                to="/games"
                variant="primary"
                size="md"
                className="w-full"
                onClick={() => setOpenPathname(null)}
              >
                <span>Start Playing</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </ButtonLink>

              {user && identity ? (
                <div className="space-y-3 rounded-2xl border border-[var(--az-border)] bg-[var(--az-surface)] p-3.5">
                  <div className="flex items-center gap-3">
                    <UserAvatar avatar={identity.avatar} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--az-text)]">
                        {identity.displayName}
                      </p>
                      {identity.email && (
                        <p className="truncate text-xs text-[var(--az-text-muted)]">
                          {identity.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--az-text-muted)]">
                      Appearance
                    </p>
                    <div
                      role="group"
                      aria-label="Mobile theme appearance"
                      className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-1"
                    >
                      <button
                        type="button"
                        aria-pressed={theme === 'dark'}
                        onClick={() => setTheme('dark')}
                        className={cn(
                          'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition',
                          theme === 'dark'
                            ? 'bg-[#D4FF3F] text-[#0B0B0B]'
                            : 'text-[var(--az-text-muted)]',
                        )}
                      >
                        <Moon className="size-3.5" aria-hidden="true" />
                        <span>Dark</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={theme === 'light'}
                        onClick={() => setTheme('light')}
                        className={cn(
                          'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition',
                          theme === 'light'
                            ? 'bg-[#D4FF3F] text-[#0B0B0B]'
                            : 'text-[var(--az-text-muted)]',
                        )}
                      >
                        <Sun className="size-3.5" aria-hidden="true" />
                        <span>Light</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <ButtonLink
                      to="/profile"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setOpenPathname(null)}
                    >
                      <UserIcon className="size-3.5" aria-hidden="true" />
                      <span>Profile</span>
                    </ButtonLink>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={handleSignOut}
                      disabled={signingOut}
                    >
                      <LogOut className="size-3.5" aria-hidden="true" />
                      <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
                    </Button>
                  </div>
                </div>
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
          </div>
        </Container>
      )}
    </header>
  )
}
