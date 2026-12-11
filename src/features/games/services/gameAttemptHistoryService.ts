import type { GameSlug } from '@/features/games/registry'
import type { GameRunMetrics, GameLifecycleState } from '@/features/games/types'
import type { Json } from '@/lib/database.types'
import { requireSupabase } from '@/lib/supabase'

export interface SaveGameAttemptResult {
  saved: boolean
  reason?: 'not-authenticated'
}

/**
 * Saves a client-reported attempt for the signed-in user.
 * These records remain unverified and are never leaderboard-eligible on client insert.
 */
export async function saveGameAttemptHistory(
  gameSlug: GameSlug,
  metrics: GameRunMetrics,
  lifecycle: GameLifecycleState,
): Promise<SaveGameAttemptResult> {
  if (lifecycle !== 'EXPIRED' && lifecycle !== 'ABANDONED') {
    return { saved: false }
  }

  const client = requireSupabase()
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser()

  if (userError?.name === 'AuthSessionMissingError' || !user) {
    return { saved: false, reason: 'not-authenticated' }
  }
  if (userError) throw userError

  const status = lifecycle === 'EXPIRED' ? 'expired' : 'abandoned'

  const { error: attemptError } = await client.from('game_attempts').upsert(
    {
      id: metrics.attemptId,
      user_id: user.id,
      game_slug: gameSlug,
      status,
      started_at: metrics.startedAt,
      duration_seconds: 360,
      elapsed_seconds: metrics.totalElapsedSeconds,
      total_score: metrics.totalScore,
      correct_count: metrics.correctCount,
      incorrect_count: metrics.incorrectCount,
      skipped_count: metrics.skippedCount,
      accuracy_percent: metrics.accuracyPercent,
      levels_completed: metrics.levelsCompleted,
      highest_level_reached: metrics.highestLevelReached,
      ranked_eligible_reported: metrics.rankedEligible,
      verification_status: 'unverified',
      leaderboard_eligible: false,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  )

  if (attemptError) throw attemptError

  if (metrics.results.length > 0) {
    const answerRows = metrics.results.map((result, index) => ({
      attempt_id: metrics.attemptId,
      round_index: index + 1,
      level_number: result.levelNumber,
      puzzle_id: result.puzzleId,
      difficulty_band: result.difficultyBand,
      outcome: result.outcome,
      selected_answer: result.selectedOptionId,
      correct_answer: (result.correctAnswer ?? null) as Json | null,
      question_snapshot: (result.questionSnapshot ?? {}) as Json,
      explanation:
        typeof result.questionSnapshot === 'object' &&
        result.questionSnapshot !== null &&
        !Array.isArray(result.questionSnapshot) &&
        'explanation' in result.questionSnapshot &&
        typeof result.questionSnapshot.explanation === 'string'
          ? result.questionSnapshot.explanation
          : '',
      points_awarded: result.pointsAwarded,
      elapsed_seconds: result.elapsedSeconds,
      used_hint: result.usedHint,
    }))

    const { error: answersError } = await client.from('attempt_answers').upsert(answerRows, {
      onConflict: 'attempt_id,round_index',
      ignoreDuplicates: true,
    })
    if (answersError) throw answersError
  }

  return { saved: true }
}
