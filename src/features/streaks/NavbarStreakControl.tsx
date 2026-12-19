import { useEffect, useRef, useState } from 'react'
import { Calendar, Flame, Trophy } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import {
  formatStreakActivityDate,
  formatStreakCountLabel,
  getStreakPresentation,
} from '@/features/streaks/streakUtils'
import { useUserStreaks } from '@/features/streaks/useUserStreaks'
import { cn } from '@/lib/utils/cn'

export interface NavbarStreakControlProps {
  onBeforeNavigate?: (to: string) => boolean
}

export function NavbarStreakControl({ onBeforeNavigate }: NavbarStreakControlProps = {}) {
  const { pathname } = useLocation()
  const { isSignedIn, overall, timeZone } = useUserStreaks()
  const [openPathname, setOpenPathname] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const open = openPathname === pathname

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPathname(null)
        triggerRef.current?.focus()
      }
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(event.target as Node) &&
        !triggerRef.current?.contains(event.target as Node)
      ) {
        setOpenPathname(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open])

  if (!isSignedIn) {
    return null
  }

  const presentation = getStreakPresentation(overall, 'overall')
  const count = presentation.effectiveCurrentStreak
  const lastPlayedLabel = formatStreakActivityDate(presentation.lastActivityDate, timeZone)

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls="nav-streak-popover"
        aria-label={`Daily streak: ${formatStreakCountLabel(count)}`}
        title={`Daily streak: ${formatStreakCountLabel(count)}`}
        onClick={() => setOpenPathname((prev) => (prev === pathname ? null : pathname))}
        className={cn(
          'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs font-medium tabular-nums transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]',
          presentation.isCompletedToday
            ? 'border-[#F59E0B]/40 text-[var(--text)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text)]',
        )}
      >
        <Flame
          className={cn(
            'size-4 shrink-0',
            presentation.isActive ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
          )}
          aria-hidden="true"
        />
        <span data-testid="navbar-streak-count">{count}</span>
      </button>

      {open && (
        <div
          id="nav-streak-popover"
          ref={panelRef}
          role="region"
          aria-label="Daily streak summary"
          className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--text)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-md border border-[var(--border)] bg-[var(--bg)]">
                <Flame
                  className={cn(
                    'size-4',
                    presentation.isActive ? 'text-[#F59E0B]' : 'text-[var(--text-muted)]',
                  )}
                  aria-hidden="true"
                />
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  AptiZaro Streak
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-[var(--text)]">
                  {formatStreakCountLabel(count)}
                </p>
              </div>
            </div>

            <span
              className={cn(
                'rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
                presentation.isCompletedToday
                  ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]',
              )}
            >
              {presentation.isCompletedToday ? 'Done today' : 'Pending today'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 font-mono">
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Current
              </p>
              <p className="mt-1 text-base font-medium tabular-nums text-[var(--text)]">
                {formatStreakCountLabel(count)}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Longest
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-base font-medium tabular-nums text-[var(--accent-text)]">
                <Trophy className="size-3.5" aria-hidden="true" />
                <span>{formatStreakCountLabel(presentation.longestStreak)}</span>
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-5 text-[var(--text-muted)]">
            {presentation.statusMessage}
          </p>

          <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1 font-mono">
              <Calendar className="size-3" aria-hidden="true" />
              <span>Last: {lastPlayedLabel}</span>
            </span>
            <Link
              to="/profile#daily-streaks"
              onClick={(event) => {
                setOpenPathname(null)
                if (onBeforeNavigate && !onBeforeNavigate('/profile#daily-streaks')) {
                  event.preventDefault()
                }
              }}
              className="font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              All streaks
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
