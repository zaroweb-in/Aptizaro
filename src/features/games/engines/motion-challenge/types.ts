export const MOTION_GRID_SIZE = 6

export type MotionBlockOrientation = 'horizontal' | 'vertical'

export type MotionBlockColor = 'cyan' | 'amber' | 'violet' | 'emerald' | 'blue' | 'orange'

export interface MotionCoordinate {
  readonly row: number
  readonly col: number
}

export interface MotionBlock {
  readonly id: string
  readonly row: number
  readonly col: number
  readonly length: 2 | 3
  readonly orientation: MotionBlockOrientation
  readonly color: MotionBlockColor
}

export interface MotionBoardState {
  readonly ball: MotionCoordinate
  readonly target: MotionCoordinate
  readonly walls: readonly MotionCoordinate[]
  readonly blocks: readonly MotionBlock[]
}

export type MotionMove =
  | {
      readonly kind: 'ball'
      readonly toRow: number
      readonly toCol: number
    }
  | {
      readonly kind: 'block'
      readonly blockId: string
      readonly toRow: number
      readonly toCol: number
    }

export interface MotionSlideRange {
  readonly minRow: number
  readonly maxRow: number
  readonly minCol: number
  readonly maxCol: number
}

export interface MotionChallengePuzzle {
  readonly puzzleId: string
  readonly fingerprint: string
  readonly levelNumber: number
  readonly initialBoard: MotionBoardState
  readonly optimalMoves: number
  readonly solutionPath: readonly MotionMove[]
  readonly solutionStates: readonly MotionBoardState[]
  readonly explanation: string
}
