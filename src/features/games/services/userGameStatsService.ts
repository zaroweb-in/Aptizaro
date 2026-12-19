import type { GameSlug } from '@/features/games/registry'
import type { RecordCompletedGameStatRow, UserGameStat } from '@/lib/database.types'
import { isSupabaseConfigured, requireSupabase, supabase } from '@/lib/supabase'
import { isMissingRpcError, isMissingStreakColumnError } from '@/lib/supabaseSchemaCompat'

const BASE_USER_GAME_STATS_COLUMNS =
  'id, user_id, game_id, games_played, last_completion_time_seconds, last_played_at, updated_at'

const STREAK_USER_GAME_STATS_COLUMNS = `${BASE_USER_GAME_STATS_COLUMNS}, current_streak, longest_streak, last_activity_date`

function normalizeUserGameStat(
  row: Omit<UserGameStat, 'current_streak' | 'longest_streak' | 'last_activity_date'> &
    Partial<Pick<UserGameStat, 'current_streak' | 'longest_streak' | 'last_activity_date'>>,
): UserGameStat {
  return {
    ...row,
    current_streak: typeof row.current_streak === 'number' ? row.current_streak : 0,
    longest_streak: typeof row.longest_streak === 'number' ? row.longest_streak : 0,
    last_activity_date: row.last_activity_date ?? null,
  }
}

export const STREAK_UPDATED_EVENT = 'aptizaro:streak-updated'

export function notifyStreakUpdated(row: RecordCompletedGameStatRow): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<RecordCompletedGameStatRow>(STREAK_UPDATED_EVENT, { detail: row }),
  )
}

const FIXED_TIMED_GAMES = new Set<GameSlug>([
  'motion-challenge',
  'geo-sudoku',
  'grid-challenge',
  'inductive-challenge',
  'switch-challenge',
])

export interface RecordCompletedGameStatInput {
  readonly gameId: GameSlug
  readonly isCompletedPlay: boolean
  readonly completionTimeSeconds?: number | null
  readonly pointsEarned?: number | null
  readonly playToken?: string
  readonly userId?: string | null
}

export interface RecordCompletedGameStatResult {
  readonly saved: boolean
  readonly reason?:
    'non-completed-play' | 'not-authenticated' | 'not-configured' | 'duplicate-skipped'
  readonly stat?: RecordCompletedGameStatRow
}

const statWriteQueue = new Map<string, Promise<unknown>>()
const inFlightStatSaves = new Set<Promise<unknown>>()
const recordedPlayTokens = new Set<string>()

function trackInFlightStatSave<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    () => undefined,
    () => undefined,
  )
  inFlightStatSaves.add(settled)
  void settled.finally(() => {
    inFlightStatSaves.delete(settled)
  })
  return promise
}

async function resolveAuthenticatedUserId(explicitUserId?: string | null): Promise<string | null> {
  if (explicitUserId === null) {
    return null
  }
  if (explicitUserId) {
    return explicitUserId
  }
  if (!supabase) {
    return null
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError?.name === 'AuthSessionMissingError' || !user) {
    return null
  }
  if (userError) {
    throw userError
  }
  return user.id
}

function normalizeCompletionTimeSeconds(
  gameId: GameSlug,
  rawSeconds: number | null | undefined,
): number | null {
  if (rawSeconds === undefined || rawSeconds === null || !Number.isFinite(rawSeconds)) {
    return null
  }
  const safeSeconds = Math.max(0, Math.floor(rawSeconds))
  const maxSeconds = FIXED_TIMED_GAMES.has(gameId) ? 360 : 86_400
  return Math.min(maxSeconds, safeSeconds)
}

const MAX_POINTS_BY_GAME: Readonly<Record<GameSlug, number>> = {
  'queens-challenge': 10,
  'grid-challenge': 500,
  'motion-challenge': 7710,
  'geo-sudoku': 5140,
  'switch-challenge': 4500,
  'inductive-challenge': 1000,
  'tab-based-di': 1000,
  'tab-based-rc': 1000,
}

function normalizePointsEarned(gameId: GameSlug, rawPoints: number | null | undefined): number {
  if (rawPoints === undefined || rawPoints === null) {
    return 0
  }
  if (!Number.isFinite(rawPoints)) {
    throw new Error('Points earned must be a finite number')
  }
  const rounded = Math.round(rawPoints)
  const maxPoints = MAX_POINTS_BY_GAME[gameId] ?? 1000
  if (rounded < 0 || rounded > maxPoints) {
    throw new Error('Points out of valid bounds')
  }
  return rounded
}

export function resetUserGameStatsQueueForTests(): void {
  statWriteQueue.clear()
  inFlightStatSaves.clear()
  recordedPlayTokens.clear()
}

export async function flushPendingGameStatSaves(): Promise<void> {
  while (inFlightStatSaves.size > 0) {
    await Promise.all([...inFlightStatSaves])
  }
}

/**
 * Records a completed play into `public.user_game_stats` via the atomic
 * `record_completed_game_stat` RPC.
 * - For timed 6-minute games, call only when the full run completes (`EXPIRED`), not per round or on `ABANDONED`.
 * - For Queens Challenge, call only when a puzzle is solved cleanly, not on `skipped` or `ABANDONED`.
 */
export async function recordCompletedGameStat({
  gameId,
  isCompletedPlay,
  completionTimeSeconds,
  pointsEarned,
  playToken,
  userId: explicitUserId,
}: RecordCompletedGameStatInput): Promise<RecordCompletedGameStatResult> {
  if (!isCompletedPlay) {
    return { saved: false, reason: 'non-completed-play' }
  }

  if (explicitUserId === null) {
    return { saved: false, reason: 'not-authenticated' }
  }

  if (!isSupabaseConfigured || !supabase) {
    return { saved: false, reason: 'not-configured' }
  }

  const client = supabase
  const userId = await resolveAuthenticatedUserId(explicitUserId)
  if (!userId) {
    return { saved: false, reason: 'not-authenticated' }
  }

  const normalizedToken = playToken?.trim() || undefined
  if (!normalizedToken) {
    throw new Error('A non-empty round token is required')
  }

  const scopedTokenKey = `${userId}:${gameId}:${normalizedToken}`
  const queueKey = `${userId}:${gameId}`
  const previousQueued = statWriteQueue.get(queueKey) ?? Promise.resolve()

  const runTask = previousQueued
    .catch(() => undefined)
    .then(async (): Promise<RecordCompletedGameStatResult> => {
      if (recordedPlayTokens.has(scopedTokenKey)) {
        return { saved: false, reason: 'duplicate-skipped' }
      }

      const safeCompletionSeconds = normalizeCompletionTimeSeconds(gameId, completionTimeSeconds)
      const safePointsEarned = normalizePointsEarned(gameId, pointsEarned)
      let { data, error } = await client.rpc('record_completed_game_stat', {
        p_game_id: gameId,
        p_round_token: normalizedToken,
        p_completion_time_seconds: safeCompletionSeconds,
        p_points_earned: safePointsEarned,
      })

      if (error && isMissingRpcError(error, 'record_completed_game_stat')) {
        const legacyRpc = await client.rpc('record_completed_game_stat', {
          p_game_id: gameId,
          p_round_token: normalizedToken,
          p_completion_time_seconds: safeCompletionSeconds,
        })
        data = legacyRpc.data
        error = legacyRpc.error
      }

      if (error) {
        throw error
      }

      recordedPlayTokens.add(scopedTokenKey)

      const row = (Array.isArray(data) ? data[0] : data) as RecordCompletedGameStatRow | undefined
      if (row) {
        notifyStreakUpdated(row)
      }
      return {
        saved: true,
        stat: row,
      }
    })

  statWriteQueue.set(queueKey, runTask)
  return trackInFlightStatSave(runTask)
}

/**
 * Loads the authenticated user's compact per-game progress summaries from `public.user_game_stats`.
 * Falls back transparently to the pre-streak 7-column schema when the Daily Streak migration
 * (`20261216000001`) has not yet been applied in PostgreSQL (`42703` / `PGRST204`), without
 * masking genuine database, auth, RLS, or network errors.
 */
export async function getMyGameStats(userId: string): Promise<UserGameStat[]> {
  await flushPendingGameStatSaves()

  const client = requireSupabase()
  const { data, error } = await client
    .from('user_game_stats')
    .select(STREAK_USER_GAME_STATS_COLUMNS)
    .eq('user_id', userId)
    .order('last_played_at', { ascending: false })

  if (!error) {
    return (data ?? []).map(normalizeUserGameStat)
  }

  if (!isMissingStreakColumnError(error)) {
    throw new Error(error.message)
  }

  const fallback = await client
    .from('user_game_stats')
    .select(BASE_USER_GAME_STATS_COLUMNS)
    .eq('user_id', userId)
    .order('last_played_at', { ascending: false })

  if (fallback.error) {
    throw new Error(fallback.error.message)
  }

  return (fallback.data ?? []).map((row) => normalizeUserGameStat(row))
}
