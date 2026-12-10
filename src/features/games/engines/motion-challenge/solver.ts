import {
  applyMotionMove,
  encodeMotionState,
  getBallReachableCells,
  getBlockSlideRange,
  isBoardSolved,
  validateMotionBoard,
} from '@/features/games/engines/motion-challenge/engine'
import type { MotionBoardState, MotionMove } from '@/features/games/engines/motion-challenge/types'

export interface MotionSolverOptions {
  maxVisitedStates?: number
}

export type MotionSolverResult =
  | {
      readonly solvable: true
      readonly optimalMoves: number
      readonly steps: readonly MotionMove[]
      readonly states: readonly MotionBoardState[]
      readonly visitedCount: number
    }
  | {
      readonly solvable: false
      readonly reason: 'invalid-board' | 'unsolvable' | 'search-limit-reached'
      readonly optimalMoves: 0
      readonly steps: readonly []
      readonly states: readonly []
      readonly visitedCount: number
    }

interface BfsNode {
  readonly board: MotionBoardState
  readonly parentIndex: number
  readonly move: MotionMove | null
}

/**
 * Bounded Breadth-First Search solver over valid Motion Challenge board states.
 * Guarantees shortest move count (where each orthogonal slide counts as 1 move)
 * and terminates safely if a puzzle is unsolvable or exceeds maxVisitedStates.
 */
export function solveMotionBoard(
  initialBoard: MotionBoardState,
  options: MotionSolverOptions = {},
): MotionSolverResult {
  const { maxVisitedStates = 25_000 } = options

  const boardCheck = validateMotionBoard(initialBoard)
  if (!boardCheck.valid) {
    return {
      solvable: false,
      reason: 'invalid-board',
      optimalMoves: 0,
      steps: [],
      states: [],
      visitedCount: 0,
    }
  }

  if (isBoardSolved(initialBoard)) {
    return {
      solvable: true,
      optimalMoves: 0,
      steps: [],
      states: [initialBoard],
      visitedCount: 1,
    }
  }

  const visited = new Set<string>([encodeMotionState(initialBoard)])
  const queue: BfsNode[] = [{ board: initialBoard, parentIndex: -1, move: null }]
  let head = 0

  while (head < queue.length) {
    const currentIndex = head
    const node = queue[head]!
    head += 1

    const candidateMoves: MotionMove[] = []

    // 1. Expand ball orthogonal slides (prioritize landing on target immediately if reachable)
    for (const cell of getBallReachableCells(node.board)) {
      const move: MotionMove = { kind: 'ball', toRow: cell.row, toCol: cell.col }
      if (cell.row === node.board.target.row && cell.col === node.board.target.col) {
        const applied = applyMotionMove(node.board, move)
        if (applied.moved) {
          const stepsReversed: MotionMove[] = [move]
          const statesReversed: MotionBoardState[] = [applied.board]
          let traceIdx = currentIndex
          while (traceIdx >= 0) {
            const traceNode = queue[traceIdx]!
            if (traceNode.move) {
              stepsReversed.push(traceNode.move)
              statesReversed.push(traceNode.board)
            }
            traceIdx = traceNode.parentIndex
          }
          const steps = stepsReversed.reverse()
          const states = statesReversed.reverse()
          return {
            solvable: true,
            optimalMoves: steps.length,
            steps,
            states,
            visitedCount: visited.size,
          }
        }
      }
      candidateMoves.push(move)
    }

    // 2. Expand movable blocks along their single valid orientation
    for (const block of node.board.blocks) {
      const range = getBlockSlideRange(node.board, block.id)
      if (!range) continue

      if (block.orientation === 'horizontal') {
        for (let col = range.minCol; col <= range.maxCol; col += 1) {
          if (col !== block.col) {
            candidateMoves.push({
              kind: 'block',
              blockId: block.id,
              toRow: block.row,
              toCol: col,
            })
          }
        }
      } else {
        for (let row = range.minRow; row <= range.maxRow; row += 1) {
          if (row !== block.row) {
            candidateMoves.push({
              kind: 'block',
              blockId: block.id,
              toRow: row,
              toCol: block.col,
            })
          }
        }
      }
    }

    for (const move of candidateMoves) {
      const next = applyMotionMove(node.board, move)
      if (!next.moved) continue

      const key = encodeMotionState(next.board)
      if (visited.has(key)) continue

      visited.add(key)
      queue.push({
        board: next.board,
        parentIndex: currentIndex,
        move,
      })

      if (visited.size >= maxVisitedStates) {
        return {
          solvable: false,
          reason: 'search-limit-reached',
          optimalMoves: 0,
          steps: [],
          states: [],
          visitedCount: visited.size,
        }
      }
    }
  }

  return {
    solvable: false,
    reason: 'unsolvable',
    optimalMoves: 0,
    steps: [],
    states: [],
    visitedCount: visited.size,
  }
}
