import type { GameSlug } from '@/features/games/registry'
import {
  STANDARD_RUN_DURATION_SECONDS,
  type GameLifecycleState,
  type GameRunMetrics,
  type ScoredRoundResult,
} from '@/features/games/types'
import type { Database, Json } from '@/lib/database.types'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

export type GameAttemptStatus = Database['public']['Tables']['game_attempts']['Row']['status']

export interface SaveGameAttemptOptions {
  userId?: string | null
  endedAt?: string
}

export interface SaveGameAttemptAuth {
  userId: string | null | undefined
  accessToken?: string | null
}

export interface SaveGameAttemptResult {
  saved: boolean
  reason?: 'not-authenticated' | 'not-configured' | 'invalid-lifecycle' | 'duplicate-skipped'
  status?: GameAttemptStatus
}

const attemptWriteQueue = new Map<string, Promise<unknown>>()
const inFlightAttemptSaves = new Set<Promise<unknown>>()
const savedAttemptIds = new Set<string>()

export function mapLifecycleToAttemptStatus(
  lifecycle: GameLifecycleState,
): GameAttemptStatus | null {
  switch (lifecycle) {
    case 'EXPIRED':
      return 'expired'
    case 'ABANDONED':
      return 'abandoned'
    case 'INTERRUPTED':
    case 'ACTIVE':
    case 'SUBMITTED':
    case 'SCORED':
    case 'READY':
      return null
  }
}

function normalizeTiming(metrics: GameRunMetrics): {
  durationSeconds: number
  elapsedSeconds: number
} {
  const durationSeconds = Math.max(
    1,
    Math.floor(metrics.durationSeconds ?? STANDARD_RUN_DURATION_SECONDS),
  )
  const elapsedSeconds = Math.max(
    0,
    Math.min(durationSeconds, Math.floor(metrics.totalElapsedSeconds)),
  )

  return { durationSeconds, elapsedSeconds }
}

function buildAttemptRow(
  userId: string,
  gameSlug: GameSlug,
  metrics: GameRunMetrics,
  status: GameAttemptStatus,
  endedAt: string,
): Database['public']['Tables']['game_attempts']['Insert'] {
  const { durationSeconds, elapsedSeconds } = normalizeTiming(metrics)
  const accuracyPercent = Math.max(0, Math.min(100, Number(metrics.accuracyPercent) || 0))

  return {
    id: metrics.attemptId,
    user_id: userId,
    game_slug: gameSlug,
    status,
    started_at: metrics.startedAt,
    ended_at: endedAt,
    duration_seconds: durationSeconds,
    elapsed_seconds: elapsedSeconds,
    total_score: Math.max(0, Math.floor(metrics.totalScore)),
    correct_count: Math.max(0, Math.floor(metrics.correctCount)),
    incorrect_count: Math.max(0, Math.floor(metrics.incorrectCount)),
    skipped_count: Math.max(0, Math.floor(metrics.skippedCount)),
    accuracy_percent: accuracyPercent,
    levels_completed: Math.max(0, Math.floor(metrics.levelsCompleted)),
    highest_level_reached: Math.max(1, Math.floor(metrics.highestLevelReached)),
    ranked_eligible_reported: metrics.rankedEligible,
    verification_status: 'unverified',
    leaderboard_eligible: false,
  }
}

function buildAnswerRows(
  attemptId: string,
  results: readonly ScoredRoundResult[],
): Database['public']['Tables']['attempt_answers']['Insert'][] {
  return results.map((result, index) => {
    const snapshotBase =
      typeof result.questionSnapshot === 'object' &&
      result.questionSnapshot !== null &&
      !Array.isArray(result.questionSnapshot)
        ? (result.questionSnapshot as Record<string, unknown>)
        : {}
    const questionSnapshotPayload = result.performance
      ? { ...snapshotBase, performance: result.performance }
      : snapshotBase

    return {
      attempt_id: attemptId,
      round_index: index + 1,
      level_number: result.levelNumber,
      puzzle_id: result.puzzleId,
      difficulty_band: result.difficultyBand,
      outcome: result.outcome,
      selected_answer: result.selectedOptionId,
      correct_answer: (result.correctAnswer ?? null) as Json | null,
      question_snapshot: questionSnapshotPayload as Json,
      explanation: typeof snapshotBase.explanation === 'string' ? snapshotBase.explanation : '',
      points_awarded: result.pointsAwarded,
      elapsed_seconds: result.elapsedSeconds,
      used_hint: result.usedHint,
    }
  })
}

function trackInFlightSave<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    () => undefined,
    () => undefined,
  )
  inFlightAttemptSaves.add(settled)
  void settled.finally(() => {
    inFlightAttemptSaves.delete(settled)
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

/**
 * Inserts a client-reported finalized attempt ('expired' or 'abandoned') for the signed-in user.
 * Uses insert-only duplicate protection (ignoreDuplicates: true) compatible with SELECT/INSERT RLS.
 */
export async function saveGameAttemptHistory(
  gameSlug: GameSlug,
  metrics: GameRunMetrics,
  lifecycle: GameLifecycleState,
  options: SaveGameAttemptOptions = {},
): Promise<SaveGameAttemptResult> {
  const status = mapLifecycleToAttemptStatus(lifecycle)
  if (!status) {
    return { saved: false, reason: 'invalid-lifecycle' }
  }

  if (options.userId === null) {
    return { saved: false, reason: 'not-authenticated' }
  }

  if (!isSupabaseConfigured || !supabase) {
    return { saved: false, reason: 'not-configured' }
  }

  const client = supabase
  const userId = await resolveAuthenticatedUserId(options.userId)
  if (!userId) {
    return { saved: false, reason: 'not-authenticated' }
  }

  const endedAt = options.endedAt ?? new Date().toISOString()
  const previousQueued = attemptWriteQueue.get(metrics.attemptId) ?? Promise.resolve()

  const runTask = previousQueued
    .catch(() => undefined)
    .then(async (): Promise<SaveGameAttemptResult> => {
      if (savedAttemptIds.has(metrics.attemptId)) {
        return { saved: false, reason: 'duplicate-skipped', status }
      }

      const attemptRow = buildAttemptRow(userId, gameSlug, metrics, status, endedAt)
      const { error: attemptError } = await client
        .from('game_attempts')
        .upsert(attemptRow, { onConflict: 'id', ignoreDuplicates: true })

      if (attemptError) {
        throw attemptError
      }

      if (metrics.results.length > 0) {
        const answerRows = buildAnswerRows(metrics.attemptId, metrics.results)
        const { error: answersError } = await client.from('attempt_answers').upsert(answerRows, {
          onConflict: 'attempt_id,round_index',
          ignoreDuplicates: true,
        })
        if (answersError) {
          throw answersError
        }
      }

      savedAttemptIds.add(metrics.attemptId)
      return { saved: true, status }
    })

  attemptWriteQueue.set(metrics.attemptId, runTask)
  return trackInFlightSave(runTask)
}

/**
 * Deferred during showcase compatibility mode: interrupted unload persistence requires schema 000002.
 */
export function saveGameAttemptHistoryKeepalive(
  gameSlug: GameSlug,
  metrics: GameRunMetrics,
  lifecycle: GameLifecycleState,
  auth: SaveGameAttemptAuth,
): boolean {
  void gameSlug
  void metrics
  void lifecycle
  void auth
  return false
}

/**
 * Awaits any in-flight finalized attempt saves. Leaves any existing localStorage data untouched.
 */
export async function flushPendingAttemptSaves(userId?: string | null): Promise<void> {
  void userId
  if (inFlightAttemptSaves.size > 0) {
    await Promise.allSettled([...inFlightAttemptSaves])
  }
}

export function resetAttemptHistoryPersistenceForTests(): void {
  attemptWriteQueue.clear()
  inFlightAttemptSaves.clear()
  savedAttemptIds.clear()
}
