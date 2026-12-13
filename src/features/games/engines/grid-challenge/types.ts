import type { EndlessDifficultyBandId } from '@/features/games/types'

export type GridSize = 6 | 8 | 10

export type GridRoundPhase = 'MEMORIZE' | 'SYMMETRY' | 'RECALL' | 'RESULT'

export const GRID_MEMORIZE_DURATION_MS = 4000
export const GRID_SYMMETRY_DURATION_MS = 3000
export const GRID_SYMMETRY_FEEDBACK_MS = 500
export const GRID_RECALL_DURATION_MS = 10000
export const GRID_RESULT_DURATION_MS = 3000

export type SymmetryChoice = 'YES' | 'NO'

export type SymmetryOutcome = 'correct' | 'incorrect' | 'timeout'

export interface GridCoordinate {
  row: number
  col: number
  cellId: string
}

export interface GridSpatialMetrics {
  turns: number
  boundingSpan: number
  longestLinearRun: number
}

export interface SymmetryPattern {
  rows: number
  cols: number
  cells: readonly (readonly boolean[])[]
  isVerticallySymmetrical: boolean
  asymmetryCount: number
}

export interface SymmetryEvaluation {
  answered: SymmetryChoice | null
  outcome: SymmetryOutcome
  isCorrect: boolean
  expectedSymmetrical: boolean
  explanation: string
}

export interface GridChallengePuzzleConfig {
  puzzleId?: string
  levelNumber: number
  difficultyBand: EndlessDifficultyBandId
  gridSize: GridSize
  sequenceLength: number
  memorizeDurationMs?: number
  symmetryDurationMs?: number
  recallDurationMs?: number
  resultDurationMs?: number
  stepLitMs: number
  stepGapMs: number
  minTurns: number
  minBoundingSpan: number
  maxAdjacentRun: number
  allowLongJumps: boolean
  symmetryRows: number
  symmetryCols: number
  symmetryMismatchCount: number
  targetSymmetrical?: boolean
  hintAllowed: boolean
  seed: number
}

export interface GridChallengePuzzle {
  puzzleId: string
  levelNumber: number
  difficultyBand: EndlessDifficultyBandId
  gridSize: GridSize
  sequence: readonly GridCoordinate[]
  symmetryPattern: SymmetryPattern
  memorizeDurationMs: number
  symmetryDurationMs: number
  recallDurationMs: number
  resultDurationMs: number
  stepLitMs: number
  stepGapMs: number
  hintAllowed: boolean
  spatialMetrics: GridSpatialMetrics
  explanation: string
  fingerprint: string
}

export interface GridSequenceEvaluation {
  valid: boolean
  isCorrect: boolean
  matchedSteps: number
  expectedLength: number
  reason?: string
}

export interface GridRoundEvaluation {
  isCorrect: boolean
  symmetryCorrect: boolean
  sequenceCorrect: boolean
  recallTimedOut: boolean
  matchedSteps: number
  expectedLength: number
  pointsAwarded: number
  reason: string
}
