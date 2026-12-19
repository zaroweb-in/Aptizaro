import { getLocalCalendarDateKey } from '@/features/streaks/streakUtils'
import type { DailyLeaderboardEntry, DailyTopPlayerRpcRow } from '@/lib/database.types'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { isMissingRpcError } from '@/lib/supabaseSchemaCompat'

export const SHARED_LEADERBOARD_TIMEZONE = 'Asia/Kolkata'
export const LEADERBOARD_PAGE_SIZE = 50

export type DailyTopThreeMode = 'today' | 'yesterday' | 'mixed' | 'empty'

export interface DailyTopPlayerSlot extends DailyLeaderboardEntry {
  readonly displayRank: 1 | 2 | 3
  readonly sourcePeriod: 'today' | 'yesterday'
  readonly isYesterdayFallback: boolean
}

export interface DailyTopThreeResult {
  readonly slots: readonly DailyTopPlayerSlot[]
  readonly mode: DailyTopThreeMode
  readonly badgeLabel: string
  readonly todayDate: string
  readonly yesterdayDate: string
  readonly schemaReady: boolean
}

export interface MyTodayAttemptSummary {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly activityDate: string
  readonly gamesCompleted: number
  readonly totalPoints: number
  readonly correctCount: number
  readonly incorrectCount: number
  readonly accuracyPercent: number | null
  readonly lastCompletedAt: string
}

export interface DailyLeaderboardResponse {
  readonly entries: readonly DailyLeaderboardEntry[]
  readonly currentUserEntry: DailyLeaderboardEntry | null
  readonly currentUserSummary: MyTodayAttemptSummary | null
  readonly totalPlayers: number
  readonly hasMore: boolean
  readonly offset: number
  readonly schemaReady: boolean
  readonly activityDate: string
  readonly streakTimezone: string
}

export function mergeLeaderboardEntries(
  existing: readonly DailyLeaderboardEntry[],
  incoming: readonly DailyLeaderboardEntry[],
): DailyLeaderboardEntry[] {
  const byUserId = new Map<string, DailyLeaderboardEntry>()
  for (const row of existing) {
    byUserId.set(row.user_id, row)
  }
  for (const row of incoming) {
    byUserId.set(row.user_id, row)
  }
  return [...byUserId.values()].sort(
    (a, b) => a.rank - b.rank || a.user_id.localeCompare(b.user_id),
  )
}

function getIstDayUtcBounds(dateKey: string): { startIso: string; endIso: string } {
  const parts = dateKey.split('-').map(Number)
  const year = parts[0] ?? 1970
  const month = parts[1] ?? 1
  const day = parts[2] ?? 1
  // Asia/Kolkata is fixed UTC+05:30 with no DST.
  const startIso = new Date(Date.UTC(year, month - 1, day, -5, -30, 0)).toISOString()
  const endIso = new Date(Date.UTC(year, month - 1, day + 1, -5, -30, 0)).toISOString()
  return { startIso, endIso }
}

interface RawAttemptAccuracyRow {
  readonly id?: string
  readonly status?: string
  readonly verification_status?: string
  readonly total_score?: number | null
  readonly correct_count?: number | null
  readonly incorrect_count?: number | null
  readonly ended_at?: string | null
}

async function fetchMyTodayAttemptSummary(
  userId: string,
  displayName: string,
  avatarUrl: string | null,
  activityDate: string,
): Promise<MyTodayAttemptSummary | null> {
  if (!supabase) return null

  const { startIso, endIso } = getIstDayUtcBounds(activityDate)
  try {
    const query = supabase.from('game_attempts')
    if (!query || typeof query.select !== 'function') return null

    const { data, error } = await query
      .select(
        'id, status, verification_status, total_score, correct_count, incorrect_count, ended_at',
      )
      .eq('user_id', userId)
      .in('status', ['completed', 'expired'])
      .neq('verification_status', 'rejected')
      .gte('ended_at', startIso)
      .lt('ended_at', endIso)

    if (error || !Array.isArray(data) || data.length === 0) {
      return null
    }

    const seenIds = new Set<string>()
    let gamesCompleted = 0
    let totalPoints = 0
    let correctCount = 0
    let incorrectCount = 0
    let lastCompletedAt = ''

    for (const row of data as readonly RawAttemptAccuracyRow[]) {
      if (row.id) {
        if (seenIds.has(row.id)) continue
        seenIds.add(row.id)
      }
      if (row.status !== 'completed' && row.status !== 'expired') continue
      if (row.verification_status === 'rejected') continue

      gamesCompleted += 1
      totalPoints += Math.max(0, Number(row.total_score) || 0)
      correctCount += Math.max(0, Number(row.correct_count) || 0)
      incorrectCount += Math.max(0, Number(row.incorrect_count) || 0)
      if (typeof row.ended_at === 'string' && row.ended_at > lastCompletedAt) {
        lastCompletedAt = row.ended_at
      }
    }

    if (gamesCompleted === 0) return null

    const answered = correctCount + incorrectCount
    const accuracyPercent =
      answered > 0
        ? Math.round(Math.min(100, Math.max(0, (correctCount / answered) * 100)) * 10) / 10
        : null

    return {
      userId,
      displayName,
      avatarUrl,
      activityDate,
      gamesCompleted,
      totalPoints,
      correctCount,
      incorrectCount,
      accuracyPercent,
      lastCompletedAt: lastCompletedAt || new Date().toISOString(),
    }
  } catch {
    return null
  }
}

function normalizeAccuracyPercent(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  const clamped = Math.max(0, Math.min(100, num))
  return Math.round(clamped * 10) / 10
}

function normalizeRow(
  raw: DailyLeaderboardEntry,
  currentUserId?: string | null,
): DailyLeaderboardEntry {
  const parsedTotalPlayers = Number(raw.total_players)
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
    is_current_user:
      Boolean(raw.is_current_user) || (Boolean(currentUserId) && raw.user_id === currentUserId),
    today_accuracy_percent: normalizeAccuracyPercent(raw.today_accuracy_percent),
    ...(Number.isFinite(parsedTotalPlayers) && parsedTotalPlayers >= 0
      ? { total_players: Math.floor(parsedTotalPlayers) }
      : {}),
  }
}

async function fetchMyDailyLeaderboardEntry(userId: string): Promise<DailyLeaderboardEntry | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('get_my_daily_leaderboard_entry')
  if (error) {
    if (isMissingRpcError(error, 'get_my_daily_leaderboard_entry')) {
      return null
    }
    throw error
  }
  if (!Array.isArray(data) || data.length === 0) return null
  return normalizeRow(data[0]!, userId)
}

export async function getDailyLeaderboard(
  limit = LEADERBOARD_PAGE_SIZE,
  offset = 0,
): Promise<DailyLeaderboardResponse> {
  const sharedTodayDate = getLocalCalendarDateKey(new Date(), SHARED_LEADERBOARD_TIMEZONE)
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
  const safeOffset = Math.max(0, Math.floor(offset))

  if (!isSupabaseConfigured || !supabase) {
    return {
      entries: [],
      currentUserEntry: null,
      currentUserSummary: null,
      totalPlayers: 0,
      hasMore: false,
      offset: safeOffset,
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
      currentUserEntry: null,
      currentUserSummary: null,
      totalPlayers: 0,
      hasMore: false,
      offset: safeOffset,
      schemaReady: true,
      activityDate: sharedTodayDate,
      streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
    }
  }

  if (userError) {
    throw userError
  }

  const primaryRes = await supabase.rpc('get_daily_leaderboard', {
    p_limit: safeLimit,
    p_offset: safeOffset,
  })
  let data: unknown = primaryRes.data
  let error: unknown = primaryRes.error
  let usedLegacySingleArgRpc = false

  // Backward-compatible fallback if live Supabase still has the 1-arg RPC signature.
  if (error && isMissingRpcError(error, 'get_daily_leaderboard')) {
    if (safeOffset === 0) {
      const legacyRes = await supabase.rpc('get_daily_leaderboard', {
        p_limit: safeLimit,
      })
      data = legacyRes.data
      error = legacyRes.error
      usedLegacySingleArgRpc = true
    } else {
      return {
        entries: [],
        currentUserEntry: null,
        currentUserSummary: null,
        totalPlayers: 0,
        hasMore: false,
        offset: safeOffset,
        schemaReady: false,
        activityDate: sharedTodayDate,
        streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
      }
    }
  }

  if (error) {
    if (isMissingRpcError(error, 'get_daily_leaderboard')) {
      return {
        entries: [],
        currentUserEntry: null,
        currentUserSummary: null,
        totalPlayers: 0,
        hasMore: false,
        offset: safeOffset,
        schemaReady: false,
        activityDate: sharedTodayDate,
        streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
      }
    }
    throw error
  }

  const rows = Array.isArray(data)
    ? (data as DailyLeaderboardEntry[]).map((row) => normalizeRow(row, user.id))
    : []
  const activityDate = rows[0]?.activity_date ?? sharedTodayDate
  const myLeaderboardRow = rows.find((row) => row.is_current_user) ?? null

  // If the current user isn't on this page (e.g. rank #75 while loading page 1),
  // fetch their own global ranked entry independently via get_my_daily_leaderboard_entry().
  let currentUserEntry: DailyLeaderboardEntry | null = myLeaderboardRow
  if (!currentUserEntry && !usedLegacySingleArgRpc && safeOffset === 0) {
    try {
      currentUserEntry = await fetchMyDailyLeaderboardEntry(user.id)
    } catch {
      currentUserEntry = null
    }
  }

  const reportedTotal = rows[0]?.total_players ?? currentUserEntry?.total_players
  const totalPlayers =
    typeof reportedTotal === 'number' && Number.isFinite(reportedTotal)
      ? Math.max(reportedTotal, safeOffset + rows.length)
      : safeOffset + rows.length
  const hasMore =
    typeof reportedTotal === 'number' && Number.isFinite(reportedTotal)
      ? safeOffset + rows.length < reportedTotal
      : !usedLegacySingleArgRpc && rows.length === safeLimit

  // When the user is missing from daily_leaderboard_entries OR their accuracy is null,
  // read ONLY their own today's eligible game_attempts (RLS-scoped to auth.uid() = user_id).
  const needsMySummary = !currentUserEntry || currentUserEntry.today_accuracy_percent === null
  const displayName =
    (typeof user.user_metadata?.display_name === 'string' &&
      user.user_metadata.display_name.trim()) ||
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    user.email?.split('@')[0] ||
    'AptiZaro Player'
  const avatarUrl =
    typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null

  const currentUserSummary =
    safeOffset === 0 && needsMySummary
      ? await fetchMyTodayAttemptSummary(user.id, displayName, avatarUrl, activityDate)
      : null

  const hydratedRows =
    myLeaderboardRow &&
    myLeaderboardRow.today_accuracy_percent === null &&
    currentUserSummary?.accuracyPercent !== null &&
    currentUserSummary?.accuracyPercent !== undefined
      ? rows.map((row) =>
          row.is_current_user
            ? { ...row, today_accuracy_percent: currentUserSummary.accuracyPercent }
            : row,
        )
      : rows

  const hydratedCurrentUserEntry =
    currentUserEntry &&
    currentUserEntry.today_accuracy_percent === null &&
    currentUserSummary?.accuracyPercent !== null &&
    currentUserSummary?.accuracyPercent !== undefined
      ? { ...currentUserEntry, today_accuracy_percent: currentUserSummary.accuracyPercent }
      : currentUserEntry

  return {
    entries: hydratedRows,
    currentUserEntry: hydratedCurrentUserEntry,
    currentUserSummary: hydratedCurrentUserEntry ? null : currentUserSummary,
    totalPlayers,
    hasMore,
    offset: safeOffset,
    schemaReady: true,
    activityDate,
    streakTimezone: SHARED_LEADERBOARD_TIMEZONE,
  }
}

function shiftDateKeyByDays(dateKey: string, deltaDays: number): string {
  const parts = dateKey.split('-').map(Number)
  const year = parts[0] ?? 1970
  const month = (parts[1] ?? 1) - 1
  const day = parts[2] ?? 1
  const shifted = new Date(Date.UTC(year, month, day + deltaDays))
  return shifted.toISOString().slice(0, 10)
}

export function getSharedLeaderboardDates(now: Date = new Date()): {
  todayDate: string
  yesterdayDate: string
} {
  const todayDate = getLocalCalendarDateKey(now, SHARED_LEADERBOARD_TIMEZONE)
  return {
    todayDate,
    yesterdayDate: shiftDateKeyByDays(todayDate, -1),
  }
}

function compareByDailyRank(a: DailyLeaderboardEntry, b: DailyLeaderboardEntry): number {
  if (b.total_points !== a.total_points) return b.total_points - a.total_points
  const timeA = Date.parse(a.last_completed_at) || 0
  const timeB = Date.parse(b.last_completed_at) || 0
  if (timeA !== timeB) return timeA - timeB
  return a.user_id.localeCompare(b.user_id)
}

export function buildDailyTopThree(
  todayEntries: readonly DailyLeaderboardEntry[],
  yesterdayEntries: readonly DailyLeaderboardEntry[],
  todayDate: string,
  yesterdayDate: string,
  schemaReady = true,
): DailyTopThreeResult {
  const sortedToday = [...todayEntries]
    .filter((entry) => entry.games_completed > 0)
    .sort(compareByDailyRank)
  const sortedYesterday = [...yesterdayEntries]
    .filter((entry) => entry.games_completed > 0)
    .sort(compareByDailyRank)

  const slots: DailyTopPlayerSlot[] = []
  const seenUserIds = new Set<string>()

  // Case A: place today's eligible players first in exact rank order
  for (const entry of sortedToday) {
    if (slots.length >= 3) break
    if (seenUserIds.has(entry.user_id)) continue
    seenUserIds.add(entry.user_id)
    slots.push({
      ...entry,
      displayRank: (slots.length + 1) as 1 | 2 | 3,
      sourcePeriod: 'today',
      isYesterdayFallback: false,
    })
  }

  const todayCount = slots.length

  // Case B & C: fill remaining slots with yesterday's eligible players without duplicating user_id
  if (slots.length < 3) {
    for (const entry of sortedYesterday) {
      if (slots.length >= 3) break
      if (seenUserIds.has(entry.user_id)) continue
      seenUserIds.add(entry.user_id)
      slots.push({
        ...entry,
        displayRank: (slots.length + 1) as 1 | 2 | 3,
        sourcePeriod: 'yesterday',
        isYesterdayFallback: todayCount > 0,
      })
    }
  }

  const hasYesterday = slots.some((slot) => slot.sourcePeriod === 'yesterday')
  const mode: DailyTopThreeMode =
    slots.length === 0 ? 'empty' : todayCount === 0 ? 'yesterday' : hasYesterday ? 'mixed' : 'today'

  const badgeLabel =
    mode === 'yesterday'
      ? "Yesterday's Top 3"
      : mode === 'mixed'
        ? "Today's Top · Prev. Day Fill"
        : "Today's Top 3"

  return {
    slots,
    mode,
    badgeLabel,
    todayDate,
    yesterdayDate,
    schemaReady,
  }
}

function normalizeTopPlayerRpcRow(raw: DailyTopPlayerRpcRow): DailyLeaderboardEntry {
  return normalizeRow({
    rank: raw.rank,
    user_id: raw.user_id,
    display_name: raw.display_name,
    avatar_url: raw.avatar_url,
    games_completed: raw.games_completed,
    total_points: raw.total_points,
    last_completed_at: raw.last_completed_at,
    activity_date: raw.activity_date,
    streak_timezone: SHARED_LEADERBOARD_TIMEZONE,
    is_current_user: raw.is_current_user,
  })
}

export async function getDailyTopThreePlayers(
  now: Date = new Date(),
): Promise<DailyTopThreeResult> {
  const { todayDate, yesterdayDate } = getSharedLeaderboardDates(now)

  if (!isSupabaseConfigured || !supabase) {
    return buildDailyTopThree([], [], todayDate, yesterdayDate, true)
  }

  const { data, error } = await supabase.rpc('get_daily_top_players')

  if (error) {
    if (isMissingRpcError(error, 'get_daily_top_players')) {
      // Backward-compatible fallback to the existing authenticated RPC until migration is applied.
      try {
        const legacy = await getDailyLeaderboard(3)
        return buildDailyTopThree(legacy.entries, [], todayDate, yesterdayDate, legacy.schemaReady)
      } catch {
        return buildDailyTopThree([], [], todayDate, yesterdayDate, false)
      }
    }
    throw error
  }

  const rows = Array.isArray(data) ? data : []
  const todayRows: DailyLeaderboardEntry[] = []
  const yesterdayRows: DailyLeaderboardEntry[] = []

  for (const raw of rows) {
    if (raw.period === 'today') {
      todayRows.push(normalizeTopPlayerRpcRow(raw))
    } else if (raw.period === 'yesterday') {
      yesterdayRows.push(normalizeTopPlayerRpcRow(raw))
    }
  }

  return buildDailyTopThree(todayRows, yesterdayRows, todayDate, yesterdayDate, true)
}
