import { useCallback, useRef, useState } from 'react'
import type { GameSlug } from '@/features/games/registry'
import { recordCompletedGameStat } from '@/features/games/services/userGameStatsService'
import {
  buildStreakCelebration,
  type StreakCelebrationSummary,
} from '@/features/streaks/streakUtils'

export interface TriggerCompletionStreakParams {
  readonly gameId: GameSlug
  readonly gameName: string
  readonly isCompletedPlay: boolean
  readonly completionTimeSeconds?: number | null
  readonly pointsEarned?: number | null
  readonly playToken: string
  readonly userId?: string | null
}

/**
 * Coordinates server-confirmed completion stat saving and streak celebration updates
 * without showing optimistic/premature celebrations or stale responses after restart/next level.
 */
export function useCompletionStreakCelebration() {
  const [streakCelebration, setStreakCelebration] = useState<StreakCelebrationSummary | null>(null)
  const activeTokenRef = useRef<string | null>(null)

  const clearStreakCelebration = useCallback(() => {
    activeTokenRef.current = null
    setStreakCelebration(null)
  }, [])

  const recordCompletionWithStreak = useCallback(
    ({
      gameId,
      gameName,
      isCompletedPlay,
      completionTimeSeconds,
      pointsEarned,
      playToken,
      userId,
    }: TriggerCompletionStreakParams) => {
      if (!isCompletedPlay) return

      activeTokenRef.current = playToken
      setStreakCelebration(null)

      void recordCompletedGameStat({
        gameId,
        isCompletedPlay: true,
        completionTimeSeconds,
        pointsEarned,
        playToken,
        userId,
      })
        .then((result) => {
          if (activeTokenRef.current !== playToken) return
          if (!result.saved) {
            setStreakCelebration(null)
            return
          }
          setStreakCelebration(buildStreakCelebration(result.stat, gameName))
        })
        .catch((error: unknown) => {
          console.error(`Unable to save ${gameName} stats:`, error)
        })
    },
    [],
  )

  return {
    streakCelebration,
    clearStreakCelebration,
    recordCompletionWithStreak,
  }
}
