import type { QueensDifficulty } from '@/features/games/services/difficultyScalingEngine'

export type QueensBoardSize = 4 | 5 | 6 | 7 | 8 | 9 | 10

export interface QueensCoordinate {
  readonly row: number
  readonly col: number
}

export type QueensConflictAxis = 'row' | 'column' | 'region' | 'diagonal'

export interface QueensConflict {
  readonly first: QueensCoordinate
  readonly second: QueensCoordinate
  readonly axis: QueensConflictAxis
}

export interface QueensPuzzle {
  readonly id: string
  readonly fingerprint: string
  readonly difficulty: QueensDifficulty
  readonly difficultyLabel: string
  readonly levelNumber: number
  readonly boardSize: QueensBoardSize
  readonly regions: readonly (readonly number[])[]
  readonly solution: readonly QueensCoordinate[]
}

export interface QueensBoardEvaluation {
  readonly isComplete: boolean
  readonly isValid: boolean
  readonly placedCount: number
  readonly remainingQueens: number
  readonly conflicts: readonly QueensConflict[]
  readonly conflictingKeys: readonly string[]
  readonly threatenedKeys: readonly string[]
  readonly hasOutOfBounds: boolean
  readonly summary: string
}
