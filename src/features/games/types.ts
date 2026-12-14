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

export type PlayableGameSlug =
  'motion-challenge' | 'geo-sudoku' | 'switch-challenge' | 'grid-challenge' | 'queens-challenge'

export interface RoundPerformanceTelemetry {
  readonly telemetryVersion: 2
  readonly gameSlug: PlayableGameSlug
  readonly roundAccuracyPercent: number
  readonly expectedTimeSeconds: number | null
  readonly timeEfficiencyPercent: number | null
  readonly timedOut?: boolean
  readonly autoSolved?: boolean
  readonly hintUsed?: boolean
  readonly optimalMoves?: number
  readonly actualMoves?: number
  readonly invalidAttempts?: number
  readonly extraMoves?: number
  readonly correctPlacements?: number
  readonly wrongPlacements?: number
  readonly queensDifficulty?: 'easy' | 'medium' | 'hard' | 'expert'
  readonly boardSize?: number
  readonly correctAnswers?: number
  readonly scoredQuestions?: number
  readonly symmetryCorrectCount?: number
  readonly symmetryTotalCount?: number
  readonly symmetryAccuracyPercent?: number
  readonly recallMatchedPositions?: number
  readonly recallRequiredPositions?: number
  readonly recallAccuracyPercent?: number
}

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
  performance?: RoundPerformanceTelemetry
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
  hasFairAccuracy?: boolean
  timeEfficiencyPercent?: number | null
  extraMovesOrMistakesCount?: number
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
