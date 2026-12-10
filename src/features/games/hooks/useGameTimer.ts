import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseGameTimerOptions {
  durationSeconds: number
  isRunning: boolean
  onExpire?: () => void
}

export interface UseGameTimerResult {
  totalDurationSeconds: number
  secondsRemaining: number
  elapsedSeconds: number
  progressRatio: number
  resetTimer: (nextDuration?: number) => void
}

export function useGameTimer({
  durationSeconds,
  isRunning,
  onExpire,
}: UseGameTimerOptions): UseGameTimerResult {
  const safeInitial = Math.max(0, Math.floor(durationSeconds))
  const [totalDurationSeconds, setTotalDurationSeconds] = useState(safeInitial)
  const [secondsRemaining, setSecondsRemaining] = useState(safeInitial)
  const onExpireRef = useRef(onExpire)
  const expiredFiredRef = useRef(false)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  const resetTimer = useCallback(
    (nextDuration = durationSeconds) => {
      const safeNext = Math.max(0, Math.floor(nextDuration))
      expiredFiredRef.current = false
      setTotalDurationSeconds(safeNext)
      setSecondsRemaining(safeNext)
    },
    [durationSeconds],
  )

  const hasTimeRemaining = secondsRemaining > 0

  useEffect(() => {
    if (!isRunning || !hasTimeRemaining) {
      return
    }

    const intervalId = window.setInterval(() => {
      setSecondsRemaining((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [isRunning, hasTimeRemaining])

  useEffect(() => {
    if (isRunning && secondsRemaining === 0 && !expiredFiredRef.current) {
      expiredFiredRef.current = true
      onExpireRef.current?.()
    }
  }, [isRunning, secondsRemaining])

  const elapsedSeconds = Math.max(0, totalDurationSeconds - secondsRemaining)
  const progressRatio =
    totalDurationSeconds > 0 ? Math.max(0, Math.min(1, secondsRemaining / totalDurationSeconds)) : 0

  return {
    totalDurationSeconds,
    secondsRemaining,
    elapsedSeconds,
    progressRatio,
    resetTimer,
  }
}
