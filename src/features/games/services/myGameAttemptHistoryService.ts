import { flushPendingAttemptSaves } from '@/features/games/services/gameAttemptHistoryService'
import type { AttemptAnswer, GameAttempt } from '@/lib/database.types'
import { requireSupabase } from '@/lib/supabase'

export interface GameAttemptHistory {
  attempts: GameAttempt[]
  answers: AttemptAnswer[]
}

const ANSWERS_PAGE_SIZE = 1000

export async function getMyGameAttemptHistory(userId: string): Promise<GameAttemptHistory> {
  await flushPendingAttemptSaves(userId)

  const client = requireSupabase()
  const { data: attempts, error: attemptsError } = await client
    .from('game_attempts')
    .select('*')
    .eq('user_id', userId)
    .order('ended_at', { ascending: false })
    .limit(100)

  if (attemptsError) throw attemptsError
  const attemptRows = attempts ?? []

  if (attemptRows.length === 0) {
    return { attempts: [], answers: [] }
  }

  const attemptIds = attemptRows.map((attempt) => attempt.id)
  const allAnswers: AttemptAnswer[] = []
  let offset = 0

  while (true) {
    const { data: answerPage, error: answersError } = await client
      .from('attempt_answers')
      .select('*')
      .in('attempt_id', attemptIds)
      .order('attempt_id', { ascending: true })
      .order('round_index', { ascending: true })
      .range(offset, offset + ANSWERS_PAGE_SIZE - 1)

    if (answersError) throw answersError
    const rows = answerPage ?? []
    allAnswers.push(...rows)

    if (rows.length < ANSWERS_PAGE_SIZE) {
      break
    }
    offset += ANSWERS_PAGE_SIZE
  }

  return { attempts: attemptRows, answers: allAnswers }
}
