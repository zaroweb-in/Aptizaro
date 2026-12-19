import type { MotionBoardState, MotionMove } from '../types'

export interface MotionBankPiece {
  c: string
  n: number
  d: number
  first: number
}

export interface MotionBankRecord {
  id: string
  s: string
  m: number
  p: number
  pieces: MotionBankPiece[]
  piecesById: Record<string, number>
  goal: number
  start: number[]
  answer: string[]
}

export interface MotionBankMove {
  code: string
  j: number
  to: number
  tip: number
}

export interface FormattedMotionRecord {
  levelNumber?: number
  puzzleId: string
  difficulty?: 'Easy' | 'Medium' | 'Hard' | 'Expert'
  rows: string[]
  initialBoard: MotionBoardState
  optimalMoves: number
  solutionPath: MotionMove[]
  answer: string
  printedTarget?: number
  sourcePages?: number[]
}

export function readBank(text: string): MotionBankRecord[]
export function grid(q: MotionBankRecord, pos: number[]): string[]
export function moves(q: MotionBankRecord, pos: number[]): MotionBankMove[]
export function advance(pos: number[], move: MotionBankMove): number[]
export function replay(q: MotionBankRecord): {
  states: number[][]
  steps: MotionMove[]
}
export function solve(q: MotionBankRecord, start?: number[], limit?: number): string[] | null
export function score(used: number, target: number, shown?: boolean): number
export function tier(n: number): 'Easy' | 'Medium' | 'Hard' | 'Expert'
export function formatRecord(q: MotionBankRecord): FormattedMotionRecord
