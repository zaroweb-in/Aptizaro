import type { AttemptAnswer, GameAttempt } from '@/lib/database.types'
import { requireSupabase } from '@/lib/supabase'

export interface GameAttemptHistory {
  attempts: GameAttempt[]
  answers: AttemptAnswer[]
}

export async function getMyGameAttemptHistory(userId: string): Promise<GameAttemptHistory> {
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

  const { data: answers, error: answersError } = await client
    .from('attempt_answers')
    .select('*')
    .in('attempt_id', attemptRows.map((attempt) => attempt.id))
    .order('round_index', { ascending: true })

  if (answersError) throw answersError

  return { attempts: attemptRows, answers: answers ?? [] }
}
