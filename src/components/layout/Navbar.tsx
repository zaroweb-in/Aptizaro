import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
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
import { NavigationLink } from '@/components/ui/NavigationLink'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { PRIMARY_NAV_ITEMS } from '@/config/navigation'
import { useAuth } from '@/features/auth/useAuth'
import { useGameFocusMode } from '@/features/games/context/gameFocusMode'
import { useProfileIdentity } from '@/features/profile/useProfileIdentity'
import { NavbarStreakControl } from '@/features/streaks/NavbarStreakControl'
import { useTheme } from '@/features/theme/themeState'
import { cn } from '@/lib/utils/cn'

export function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, loading, signOut } = useAuth()
  const { identity, photoRetryKey } = useProfileIdentity()
  const { theme, toggleTheme } = useTheme()
  const { isFocusMode, isRunActive, gameTitle } = useGameFocusMode()

  const [openPathname, setOpenPathname] = useState<string | null>(null)
  const [profileMenuPathname, setProfileMenuPathname] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [pendingLeaveAction, setPendingLeaveAction] = useState<{
    label: string
    run: () => void | Promise<void>
  } | null>(null)

  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const profileButtonRef = useRef<HTMLButtonElement>(null)
  const profilePanelRef = useRef<HTMLDivElement>(null)
  const stayButtonRef = useRef<HTMLButtonElement>(null)

  const mobileOpen = openPathname === pathname && !isFocusMode
  const profileMenuOpen = profileMenuPathname === pathname
  const showLeaveConfirm = pendingLeaveAction !== null && isFocusMode && isRunActive

  function requestLeaveIfActive(label: string, action: () => void | Promise<void>): boolean {
    if (isFocusMode && isRunActive) {
      setOpenPathname(null)
      setProfileMenuPathname(null)
      setPendingLeaveAction({ label, run: action })
      return false
    }
    return true
  }

  useEffect(() => {
    if (showLeaveConfirm) {
      stayButtonRef.current?.focus()
    }
  }, [showLeaveConfirm])

  useEffect(() => {
    if (!mobileOpen && !profileMenuOpen && !showLeaveConfirm) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (showLeaveConfirm) {
          setPendingLeaveAction(null)
          return
        }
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
  }, [mobileOpen, profileMenuOpen, showLeaveConfirm])

  function handleProfileMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!profilePanelRef.current) return
    const items = Array.from(
      profilePanelRef.current.querySelectorAll<HTMLElement>('[data-profile-menu-item]'),
    )
    if (items.length === 0) return

    const currentIndex = items.findIndex((item) => item === document.activeElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const next = items[(currentIndex + 1) % items.length]
      next?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      const prev = items[(currentIndex - 1 + items.length) % items.length]
      prev?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      items[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      items[items.length - 1]?.focus()
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
    setOpenPathname(null)
    setProfileMenuPathname(null)
    navigate('/')
  }

  return (
    <header
      data-focus-header={isFocusMode ? 'true' : undefined}
      className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--nav-bg)] backdrop-blur-[8px]"
    >
      <div
        className={cn(
          'mx-auto flex w-full max-w-[1200px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6',
          isFocusMode ? 'h-14' : 'h-16',
        )}
      >
        <BrandLogo
          className="shrink-0 whitespace-nowrap"
          onClick={(event) => {
            setOpenPathname(null)
            setProfileMenuPathname(null)
            if (!requestLeaveIfActive('Leave game', () => navigate('/'))) {
              event.preventDefault()
            }
          }}
        />

        {!isFocusMode && (
          <nav
            aria-label="Primary navigation"
            className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex xl:gap-1"
          >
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
        )}

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2.5">
          {user && identity && (
            <NavbarStreakControl
              onBeforeNavigate={(to) =>
                requestLeaveIfActive('Leave game', () => {
                  navigate(to)
                })
              }
            />
          )}

          {loading ? (
            <span className="hidden whitespace-nowrap font-mono text-xs text-[var(--text-muted)] sm:inline-block">
              Checking...
            </span>
          ) : user && identity ? (
            <div className={cn('relative', !isFocusMode && 'hidden sm:block')}>
              <button
                ref={profileButtonRef}
                type="button"
                aria-expanded={profileMenuOpen}
                aria-controls="nav-profile-menu"
                aria-label="Open profile menu"
                onClick={() => {
                  setOpenPathname(null)
                  setProfileMenuPathname((prev) => (prev === pathname ? null : pathname))
                }}
                className={cn(
                  'inline-flex items-center gap-2 whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[14px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]',
                  isFocusMode ? 'h-9' : 'h-10',
                )}
              >
                <UserAvatar avatar={identity.avatar} photoRetryKey={photoRetryKey} size="xs" />
                <span className="hidden max-w-24 truncate xl:inline xl:max-w-28">
                  {identity.displayName}
                </span>
                <ChevronDown
                  className={cn(
                    'size-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150',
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
                  onKeyDown={handleProfileMenuKeyDown}
                  className="az-profile-menu-panel absolute right-0 top-full z-50 mt-2 w-72 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <div className="flex items-center gap-3 border-b border-[var(--border)] pb-3">
                    <UserAvatar
                      avatar={identity.avatar}
                      photoRetryKey={photoRetryKey}
                      size="md"
                      label={`${identity.displayName} avatar`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text)]">
                        {identity.displayName}
                      </p>
                      {identity.email && (
                        <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                          {identity.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 pt-3">
                    <Link
                      to="/profile"
                      data-profile-menu-item=""
                      onClick={(event) => {
                        setProfileMenuPathname(null)
                        if (!requestLeaveIfActive('Leave game', () => navigate('/profile'))) {
                          event.preventDefault()
                        }
                      }}
                      className="flex min-h-10 items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[14px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <UserIcon
                        className="size-4 shrink-0 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <span>Profile</span>
                    </Link>
                    <Link
                      to="/my-progress"
                      data-profile-menu-item=""
                      onClick={(event) => {
                        setProfileMenuPathname(null)
                        if (!requestLeaveIfActive('Leave game', () => navigate('/my-progress'))) {
                          event.preventDefault()
                        }
                      }}
                      className="flex min-h-10 items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[14px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <Activity
                        className="size-4 shrink-0 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <span>My Progress</span>
                    </Link>
                    <button
                      type="button"
                      data-profile-menu-item=""
                      onClick={toggleTheme}
                      aria-label={
                        theme === 'dark'
                          ? 'Theme: Dark. Switch to light theme'
                          : 'Theme: Light. Switch to dark theme'
                      }
                      className="flex min-h-10 w-full items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <span className="flex items-center gap-2.5">
                        {theme === 'dark' ? (
                          <Moon
                            className="size-4 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sun
                            className="size-4 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>Theme</span>
                      </span>
                      <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
                        {theme === 'dark' ? 'Dark' : 'Light'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-profile-menu-item=""
                      onClick={() => {
                        if (requestLeaveIfActive('Sign out & leave', handleSignOut)) {
                          void handleSignOut()
                        }
                      }}
                      disabled={signingOut}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-45"
                    >
                      <LogOut className="size-4 shrink-0" aria-hidden="true" />
                      <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : !isFocusMode ? (
            <Link
              to="/login"
              className="hidden h-10 items-center whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[14px] font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] max-[1179px]:px-2.5 sm:inline-flex"
            >
              Sign in
            </Link>
          ) : null}

          {!isFocusMode && (
            <>
              <button
                ref={menuButtonRef}
                type="button"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] lg:hidden"
                aria-expanded={mobileOpen}
                aria-controls="mobile-navigation-menu"
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                onClick={() => {
                  setProfileMenuPathname(null)
                  setOpenPathname((prev) => (prev === pathname ? null : pathname))
                }}
              >
                {mobileOpen ? (
                  <X className="size-4" aria-hidden="true" />
                ) : (
                  <Menu className="size-4" aria-hidden="true" />
                )}
              </button>

              <Link
                to="/games"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--accent)] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] sm:gap-2 sm:px-4 sm:text-[14px]"
              >
                <span className="hidden sm:inline">Start playing</span>
                <span className="sm:hidden">Play</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </div>

      {showLeaveConfirm &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-game-title"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
          >
            <div className="w-full max-w-sm space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-2xl">
              <div className="space-y-2 text-center">
                <h2 id="leave-game-title" className="font-display text-2xl font-normal">
                  Leave {gameTitle ?? 'active game'}?
                </h2>
                <p className="text-sm leading-6 text-[var(--text-muted)]">
                  Your active timed run is still in progress. Leaving now will exit without saving
                  this run.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  ref={stayButtonRef}
                  variant="primary"
                  size="sm"
                  className="min-w-[124px]"
                  onClick={() => setPendingLeaveAction(null)}
                >
                  Stay in game
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingLeaveAction
                    setPendingLeaveAction(null)
                    if (action) {
                      void action.run()
                    }
                  }}
                  className="inline-flex h-9 min-w-[124px] items-center justify-center rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 text-xs font-medium text-[var(--danger)] transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                >
                  {pendingLeaveAction?.label ?? 'Leave game'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {mobileOpen && (
        <div
          id="mobile-navigation-menu"
          className="absolute inset-x-0 top-full z-40 border-b border-[var(--border)] bg-[var(--surface)] lg:hidden"
        >
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-6 py-4">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavigationLink
                  key={item.label}
                  label={item.label}
                  to={item.to}
                  status={item.status}
                  title={item.description}
                  onClick={() => setOpenPathname(null)}
                  className="min-h-12 w-full justify-start px-3"
                />
              ))}
            </nav>

            <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
              {user && identity ? (
                <div className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] p-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar avatar={identity.avatar} photoRetryKey={photoRetryKey} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text)]">
                        {identity.displayName}
                      </p>
                      {identity.email && (
                        <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                          {identity.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <ButtonLink
                      to="/profile"
                      variant="outline"
                      size="sm"
                      className="min-h-12 w-full rounded-[8px] text-[14px]"
                      onClick={() => setOpenPathname(null)}
                    >
                      <UserIcon className="size-4" aria-hidden="true" />
                      <span>Profile &amp; avatars</span>
                    </ButtonLink>
                    <ButtonLink
                      to="/my-progress"
                      variant="outline"
                      size="sm"
                      className="min-h-12 w-full rounded-[8px] text-[14px]"
                      onClick={() => setOpenPathname(null)}
                    >
                      <Activity className="size-4" aria-hidden="true" />
                      <span>My Progress</span>
                    </ButtonLink>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="min-h-12 w-full rounded-[8px] text-[14px] text-[var(--danger)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
                      onClick={handleSignOut}
                      disabled={signingOut}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <ButtonLink
                  to="/login"
                  variant="outline"
                  size="md"
                  className="min-h-12 w-full rounded-[8px] text-[14px]"
                  onClick={() => setOpenPathname(null)}
                >
                  <span>Sign in</span>
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
