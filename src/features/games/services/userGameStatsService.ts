import type { GameSlug } from '@/features/games/registry'
import type { UserGameStat } from '@/lib/database.types'
import { isSupabaseConfigured, requireSupabase, supabase } from '@/lib/supabase'

const FIXED_TIMED_GAMES = new Set<GameSlug>([
  'motion-challenge',
  'geo-sudoku',
  'grid-challenge',
  'switch-challenge',
])

export interface RecordCompletedGameStatInput {
  readonly gameId: GameSlug
  readonly isCompletedPlay: boolean
  readonly completionTimeSeconds?: number | null
  readonly playToken?: string
  readonly userId?: string | null
}

export interface RecordCompletedGameStatResult {
  readonly saved: boolean
  readonly reason?:
    'non-completed-play' | 'not-authenticated' | 'not-configured' | 'duplicate-skipped'
  readonly stat?: UserGameStat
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
      const { data, error } = await client.rpc('record_completed_game_stat', {
        p_game_id: gameId,
        p_round_token: normalizedToken,
        p_completion_time_seconds: safeCompletionSeconds,
      })

      if (error) {
        throw error
      }

      recordedPlayTokens.add(scopedTokenKey)

      const row = Array.isArray(data) ? data[0] : data
      return {
        saved: true,
        stat: row ?? undefined,
      }
    })

  statWriteQueue.set(queueKey, runTask)
  return trackInFlightStatSave(runTask)
}

/**
 * Loads the authenticated user's compact per-game progress summaries from `public.user_game_stats`.
 */
export async function getMyGameStats(userId: string): Promise<UserGameStat[]> {
  await flushPendingGameStatSaves()

  const client = requireSupabase()
  const { data, error } = await client
    .from('user_game_stats')
    .select(
      'id, user_id, game_id, games_played, last_completion_time_seconds, last_played_at, updated_at',
    )
    .eq('user_id', userId)
    .order('last_played_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return data ?? []
}
