import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { AuthContext } from '@/features/auth/authContext'
import type { GameSlug } from '@/features/games/registry'
import {
  getMyGameStats,
  STREAK_UPDATED_EVENT,
} from '@/features/games/services/userGameStatsService'
import { getMyProfile } from '@/features/profile/profileService'
import { PROFILE_UPDATED_EVENT } from '@/features/profile/useProfileIdentity'
import {
  DEFAULT_STREAK_TIMEZONE,
  PLAYABLE_STREAK_GAMES,
  type StreakSnapshot,
} from '@/features/streaks/streakUtils'
import type { Profile, RecordCompletedGameStatRow, UserGameStat } from '@/lib/database.types'

interface LiveOverallOverride {
  readonly userId: string
  readonly currentStreak: number
  readonly longestStreak: number
  readonly lastActivityDate: string | null
}

export interface UserStreaksState {
  readonly isSignedIn: boolean
  readonly loading: boolean
  readonly timeZone: string
  readonly overall: StreakSnapshot
  readonly gameStatsById: Readonly<Partial<Record<GameSlug, UserGameStat>>>
  readonly getGameStreak: (gameId: GameSlug) => StreakSnapshot
}

export function useUserStreaks(): UserStreaksState {
  const authContext = useContext(AuthContext)
  const userId = authContext?.user?.id ?? null
  const isConfigured = authContext?.isConfigured ?? false

  const [profile, setProfile] = useState<Profile | null>(null)
  const [gameStats, setGameStats] = useState<UserGameStat[]>([])
  const [overallOverride, setOverallOverride] = useState<LiveOverallOverride | null>(null)
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!userId || !isConfigured) return

    const [profileResult, statsResult] = await Promise.allSettled([
      getMyProfile(userId),
      getMyGameStats(userId),
    ])

    if (profileResult.status === 'fulfilled' && profileResult.value) {
      setProfile(profileResult.value)
    }
    if (statsResult.status === 'fulfilled') {
      setGameStats(statsResult.value)
    }
    setResolvedUserId(userId)
  }, [isConfigured, userId])

  useEffect(() => {
    if (!userId || !isConfigured) return
    let active = true

    void Promise.allSettled([getMyProfile(userId), getMyGameStats(userId)]).then(
      ([profileResult, statsResult]) => {
        if (!active) return
        if (profileResult.status === 'fulfilled' && profileResult.value) {
          setProfile(profileResult.value)
        }
        if (statsResult.status === 'fulfilled') {
          setGameStats(statsResult.value)
        }
        setResolvedUserId(userId)
      },
    )

    const handleProfileUpdated = (event: Event) => {
      const custom = event as CustomEvent<Profile>
      if (custom.detail?.id === userId) {
        setProfile(custom.detail)
      }
    }

    const handleStreakUpdated = (event: Event) => {
      const row = (event as CustomEvent<RecordCompletedGameStatRow>).detail
      if (!row || row.user_id !== userId) return

      const hasStreakFields =
        typeof row.overall_current_streak === 'number' &&
        typeof row.overall_longest_streak === 'number' &&
        typeof row.current_streak === 'number' &&
        typeof row.longest_streak === 'number'

      if (hasStreakFields) {
        setOverallOverride((prev) => {
          if (
            prev &&
            prev.userId === userId &&
            prev.lastActivityDate &&
            row.overall_last_activity_date &&
            row.overall_last_activity_date < prev.lastActivityDate
          ) {
            return prev
          }
          return {
            userId,
            currentStreak: row.overall_current_streak,
            longestStreak: row.overall_longest_streak,
            lastActivityDate: row.overall_last_activity_date ?? null,
          }
        })

        setProfile((prev) =>
          prev && prev.id === userId
            ? {
                ...prev,
                current_streak: row.overall_current_streak,
                longest_streak: row.overall_longest_streak,
                last_activity_date: row.overall_last_activity_date ?? null,
              }
            : prev,
        )
      }

      setGameStats((prev) => {
        const idx = prev.findIndex((item) => item.game_id === row.game_id)
        const existing = idx >= 0 ? prev[idx] : undefined
        const nextRow: UserGameStat = {
          id: row.id,
          user_id: row.user_id,
          game_id: row.game_id,
          games_played: row.games_played,
          last_completion_time_seconds: row.last_completion_time_seconds,
          last_played_at: row.last_played_at,
          updated_at: row.updated_at,
          current_streak: hasStreakFields ? row.current_streak : (existing?.current_streak ?? 0),
          longest_streak: hasStreakFields ? row.longest_streak : (existing?.longest_streak ?? 0),
          last_activity_date: hasStreakFields
            ? (row.last_activity_date ?? null)
            : (existing?.last_activity_date ?? null),
        }
        if (idx === -1) return [nextRow, ...prev]
        const copy = [...prev]
        copy[idx] = nextRow
        return copy
      })
    }

    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated)
    window.addEventListener(STREAK_UPDATED_EVENT, handleStreakUpdated)
    return () => {
      active = false
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated)
      window.removeEventListener(STREAK_UPDATED_EVENT, handleStreakUpdated)
    }
  }, [isConfigured, refresh, userId])

  const activeProfile = userId && profile?.id === userId ? profile : null
  const activeOverride = userId && overallOverride?.userId === userId ? overallOverride : null
  const timeZone = activeProfile?.streak_timezone || DEFAULT_STREAK_TIMEZONE

  const overall = useMemo<StreakSnapshot>(
    () => ({
      currentStreak: activeOverride?.currentStreak ?? activeProfile?.current_streak ?? 0,
      longestStreak: activeOverride?.longestStreak ?? activeProfile?.longest_streak ?? 0,
      lastActivityDate:
        activeOverride?.lastActivityDate ?? activeProfile?.last_activity_date ?? null,
      timeZone,
    }),
    [activeOverride, activeProfile, timeZone],
  )

  const gameStatsById = useMemo<Readonly<Partial<Record<GameSlug, UserGameStat>>>>(() => {
    if (!userId) return {}
    const map: Partial<Record<GameSlug, UserGameStat>> = {}
    for (const row of gameStats) {
      if (row.user_id !== userId) continue
      const match = PLAYABLE_STREAK_GAMES.find((g) => g.slug === row.game_id)
      if (match) {
        map[match.slug] = row
      }
    }
    return map
  }, [gameStats, userId])

  const getGameStreak = useCallback(
    (gameId: GameSlug): StreakSnapshot => {
      const stat = gameStatsById[gameId]
      return {
        currentStreak: stat?.current_streak ?? 0,
        longestStreak: stat?.longest_streak ?? 0,
        lastActivityDate: stat?.last_activity_date ?? null,
        timeZone,
      }
    },
    [gameStatsById, timeZone],
  )

  return {
    isSignedIn: Boolean(userId),
    loading: Boolean(userId && isConfigured && resolvedUserId !== userId),
    timeZone,
    overall,
    gameStatsById,
    getGameStreak,
  }
}
