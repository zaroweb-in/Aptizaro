export type GameLifecycleState =
  'READY' | 'ACTIVE' | 'SUBMITTED' | 'SCORED' | 'EXPIRED' | 'ABANDONED' | 'INTERRUPTED'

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

export interface RoundSubmission {
  puzzleId: string
  levelNumber: number
  difficultyBand: EndlessDifficultyBandId
  selectedOptionId: string | null
  elapsedSeconds: number
  usedHint: boolean
  outcome: RoundOutcome
  pointsOverride?: number
  correctAnswer?: unknown
  questionSnapshot?: unknown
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
  durationSeconds?: number
  remainingSeconds?: number
  rankedEligible: boolean
  results: readonly ScoredRoundResult[]
}

export const STANDARD_RUN_DURATION_SECONDS = 360
export const AUTO_ADVANCE_DELAY_MS = 700
export const POINTS_PER_CORRECT_ANSWER = 10
export const POINTS_PER_INCORRECT_ANSWER = 0
export const POINTS_PER_SKIPPED_ANSWER = 0
