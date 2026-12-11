import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export interface GameInstructionsProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

export function GameInstructions({ open, title, onClose, children }: GameInstructionsProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const previousActive = document.activeElement as HTMLElement | null
    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      previousActive?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-instructions-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className="az-glass w-full max-w-lg rounded-3xl p-6 text-[var(--az-text)]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--az-border)] pb-4">
          <h2 id="game-instructions-title" className="font-display text-2xl font-bold">
            {title}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="grid size-8 place-items-center rounded-lg text-[var(--az-text-muted)] transition hover:bg-[var(--az-lavender-tint)] hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-6 text-[var(--az-text-muted)]">
          {children}
        </div>

        <div className="mt-6 flex justify-end border-t border-[var(--az-border)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#D4FF3F] px-5 py-2.5 text-xs font-bold text-[#0B0B0B] transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-surface)]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
