export type GameLifecycleState =
  'READY' | 'ACTIVE' | 'SUBMITTED' | 'SCORED' | 'EXPIRED' | 'ABANDONED'

export type EndlessDifficultyBandId =
  | 'very-easy'
  | 'easy'
  | 'medium'
  | 'hard'
  | 'very-hard'
  | 'advanced'
  | 'expert'
  | 'advanced-expert'
  | 'master'

export type RoundOutcome = 'correct' | 'incorrect' | 'skipped'

import type { Json } from '@/lib/database.types'

export interface RoundSubmission {
  puzzleId: string
  levelNumber: number
  difficultyBand: EndlessDifficultyBandId
  selectedOptionId: string | null
  elapsedSeconds: number
  usedHint: boolean
  outcome: RoundOutcome
  pointsOverride?: number
  correctAnswer?: Json | null
  questionSnapshot?: Json
}

export interface ScoredRoundResult extends RoundSubmission {
  pointsAwarded: number
}

export interface GameRunMetrics {
  attemptId: string
  startedAt: string
  totalScore: number
  correctCount: number
  incorrectCount: number
  skippedCount: number
  levelsCompleted: number
  highestLevelReached: number
  accuracyPercent: number
  totalElapsedSeconds: number
  rankedEligible: boolean
  results: readonly ScoredRoundResult[]
}

export const STANDARD_RUN_DURATION_SECONDS = 360
export const AUTO_ADVANCE_DELAY_MS = 700
export const POINTS_PER_CORRECT_ANSWER = 10
export const POINTS_PER_INCORRECT_ANSWER = 0
export const POINTS_PER_SKIPPED_ANSWER = 0
