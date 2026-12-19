import { Lightbulb } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils/cn'

export const HINT_COOLDOWN_MS = 3000

export interface HintCooldownButtonProps {
  disabled?: boolean
  onClick: () => void
  className?: string
  cooldownMs?: number
}

/**
 * Hint button with a 3-second YouTube-skip-style red horizontal loading bar.
 * Shows no countdown number while cooling down and returns to the normal box afterward.
 */
export function HintCooldownButton({
  disabled = false,
  onClick,
  className,
  cooldownMs = HINT_COOLDOWN_MS,
}: HintCooldownButtonProps) {
  const [isCoolingDown, setIsCoolingDown] = useState(false)
  const [cooldownCycle, setCooldownCycle] = useState(0)
  const timerRef = useRef<number | null>(null)

  const clearCooldownTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearCooldownTimer()
    }
  }, [clearCooldownTimer])

  const handleClick = useCallback(() => {
    if (disabled || isCoolingDown) return
    onClick()
    setIsCoolingDown(true)
    setCooldownCycle((prev) => prev + 1)
    clearCooldownTimer()
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setIsCoolingDown(false)
    }, cooldownMs)
  }, [clearCooldownTimer, cooldownMs, disabled, isCoolingDown, onClick])

  const isButtonDisabled = disabled || isCoolingDown

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isButtonDisabled}
      data-hint-cooling={isCoolingDown ? 'true' : undefined}
      aria-label={isCoolingDown ? 'Hint cooling down' : 'Hint'}
      className={cn(
        'relative inline-flex items-center gap-1.5 overflow-hidden rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
        isCoolingDown
          ? 'cursor-not-allowed border-red-500 bg-red-600/20 text-white'
          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--warning-border)] hover:text-[var(--warning)] disabled:pointer-events-none disabled:opacity-45',
        className,
      )}
    >
      {isCoolingDown && (
        <span
          key={cooldownCycle}
          aria-hidden="true"
          data-testid="hint-cooldown-fill"
          className="hint-cooldown-fill pointer-events-none absolute inset-y-0 left-0 bg-red-600 motion-reduce:animate-none"
          style={{
            animationDuration: `${cooldownMs}ms`,
          }}
        />
      )}
      <Lightbulb className="relative z-10 size-3.5 shrink-0" aria-hidden="true" />
      <span className="relative z-10">Hint</span>
    </button>
  )
}
