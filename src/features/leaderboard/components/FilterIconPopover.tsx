import { useEffect, useId, useRef, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import type { LeaderboardTimeframe } from '@/features/leaderboard/leaderboardHelpers'
import { cn } from '@/lib/utils/cn'

export interface FilterIconPopoverProps {
  readonly timeframe: LeaderboardTimeframe
  readonly onTimeframeChange: (timeframe: LeaderboardTimeframe) => void
}

const TIMEFRAME_OPTIONS: readonly { readonly id: LeaderboardTimeframe; readonly label: string }[] = [
  { id: 'all-time', label: 'All time' },
  { id: 'this-week', label: 'This week' },
  { id: 'today', label: 'Today' },
]

export function FilterIconPopover({ timeframe, onTimeframeChange }: FilterIconPopoverProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)
  const menuId = useId()

  const activeLabel = TIMEFRAME_OPTIONS.find((opt) => opt.id === timeframe)?.label ?? 'Today'

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const handleMouseEnter = () => {
    clearCloseTimer()
    setOpen(true)
  }

  const handleMouseLeave = () => {
    clearCloseTimer()
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false)
    }, 150)
  }

  useEffect(() => {
    return () => clearCloseTimer()
  }, [])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleMouseEnter}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
          handleMouseLeave()
        }
      }}
    >
      <button
        type="button"
        aria-label="Change time range"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={`Showing: ${activeLabel}`}
        onClick={() => {
          clearCloseTimer()
          setOpen((prev) => !prev)
        }}
        className={cn(
          'grid size-10 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
          open && 'border-[var(--accent-border)] bg-[var(--surface-hover)]',
        )}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Time range options"
          className="lb-popover-enter absolute right-0 top-full z-50 mt-2 w-[160px] rounded-[12px] border-[0.5px] border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-lg"
        >
          <p className="px-2 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Showing: {activeLabel}
          </p>
          <div className="space-y-0.5">
            {TIMEFRAME_OPTIONS.map((option) => {
              const isSelected = timeframe === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onTimeframeChange(option.id)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                    isSelected
                      ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                  )}
                >
                  <span>{option.label}</span>
                  {isSelected && (
                    <Check
                      className="size-3.5 text-[var(--accent-text)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
