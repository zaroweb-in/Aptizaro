import type { EndlessDifficultyBandId } from '@/features/games/types'

export type GridSize = 6 | 8 | 10

export type GridRoundPhase = 'MEMORIZE' | 'SYMMETRY' | 'RECALL' | 'RESULT'

export const GRID_MEMORIZE_DURATION_MS = 4000
export const GRID_MEMORIZE_MS_PER_TARGET_LARGE = 1000
export const GRID_SYMMETRY_DURATION_MS = 3000
export const GRID_SYMMETRY_FEEDBACK_MS = 500
export const GRID_RECALL_DURATION_MS = 10000
export const GRID_RESULT_DURATION_MS = 3000

/**
 * Returns the memorization duration for a Grid Challenge board:
 * - 6×6 (smaller grids): unchanged fixed 4000ms.
 * - 8×8 and 10×10 (larger grids): dynamic 1 full second per target dot (minimum 4000ms).
 */
export function getGridMemorizeDurationMs(gridSize: GridSize, sequenceLength: number): number {
  if (gridSize === 8 || gridSize === 10) {
    return Math.max(
      GRID_MEMORIZE_DURATION_MS,
      Math.max(1, Math.floor(sequenceLength)) * GRID_MEMORIZE_MS_PER_TARGET_LARGE,
    )
  }
  return GRID_MEMORIZE_DURATION_MS
}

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
