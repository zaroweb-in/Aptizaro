import { getLocalCalendarDateKey } from '@/features/streaks/streakUtils'
import type { DailyLeaderboardEntry } from '@/lib/database.types'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { isMissingRpcError } from '@/lib/supabaseSchemaCompat'

export const SHARED_LEADERBOARD_TIMEZONE = 'Asia/Kolkata'

export interface DailyLeaderboardResponse {
  readonly entries: readonly DailyLeaderboardEntry[]
  readonly schemaReady: boolean
  readonly activityDate: string
  readonly streakTimezone: string
}

function normalizeRow(raw: DailyLeaderboardEntry): DailyLeaderboardEntry {
  return {
    rank: Number(raw.rank),
    user_id: raw.user_id,
    display_name: raw.display_name || 'AptiZaro Player',
    avatar_url: raw.avatar_url ?? null,
    games_completed: Number(raw.games_completed) || 0,
    total_points: Number(raw.total_points) || 0,
    last_completed_at: raw.last_completed_at,
    activity_date: raw.activity_date,
    streak_timezone: SHARED_LEADERBOARD_TIMEZONE,
    is_current_user: Boolean(raw.is_current_user),
  }
}

export async function getDailyLeaderboard(limit = 50): Promise<DailyLeaderboardResponse> {
  const sharedTodayDate = getLocalCalendarDateKey(new Date(), SHARED_LEADERBOARD_TIMEZONE)

  if (!isSupabaseConfigured || !supabase) {
    return {
      entries: [],
      schemaReady: true,
      activityDate: sharedTodayDate,
      streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
    }
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError?.name === 'AuthSessionMissingError' || !user) {
    return {
      entries: [],
      schemaReady: true,
      activityDate: sharedTodayDate,
      streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
    }
  }

  if (userError) {
    throw userError
  }

  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
  const { data, error } = await supabase.rpc('get_daily_leaderboard', {
    p_limit: safeLimit,
  })

  if (error) {
    if (isMissingRpcError(error, 'get_daily_leaderboard')) {
      return {
        entries: [],
        schemaReady: false,
        activityDate: sharedTodayDate,
        streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
      }
    }
    throw error
  }

  const rows = Array.isArray(data) ? data.map(normalizeRow) : []
  const firstRow = rows[0]

  return {
    entries: rows,
    schemaReady: true,
    activityDate: firstRow?.activity_date ?? sharedTodayDate,
    streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
  }
}
