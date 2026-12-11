import {
  applyMotionMove,
  isBoardSolved,
  validateMotionBoard,
} from '@/features/games/engines/motion-challenge/engine'
import {
  MOTION_GRID_SIZE,
  type MotionBoardState,
  type MotionMove,
} from '@/features/games/engines/motion-challenge/types'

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

interface CompactBfsNode {
  readonly ballRow: number
  readonly ballCol: number
  readonly blockPositions: readonly number[]
  readonly parentIndex: number
  readonly move: MotionMove | null
}

function encodeCompactState(
  ballRow: number,
  ballCol: number,
  positions: readonly number[],
): string {
  let key = String.fromCharCode(48 + ballRow * MOTION_GRID_SIZE + ballCol)
  for (let i = 0; i < positions.length; i += 1) {
    key += String.fromCharCode(48 + positions[i]!)
  }
  return key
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

  const blockCount = initialBoard.blocks.length
  const blockIds = initialBoard.blocks.map((b) => b.id)
  const blockLengths = initialBoard.blocks.map((b) => b.length)
  const blockIsHoriz = initialBoard.blocks.map((b) => b.orientation === 'horizontal')
  const blockFixedCoord = initialBoard.blocks.map((b) =>
    b.orientation === 'horizontal' ? b.row : b.col,
  )
  const initialPositions = initialBoard.blocks.map((b) =>
    b.orientation === 'horizontal' ? b.col : b.row,
  )

  const staticGrid = new Uint8Array(MOTION_GRID_SIZE * MOTION_GRID_SIZE)
  for (const wall of initialBoard.walls) {
    staticGrid[wall.row * MOTION_GRID_SIZE + wall.col] = 1
  }
  const targetRow = initialBoard.target.row
  const targetCol = initialBoard.target.col
  staticGrid[targetRow * MOTION_GRID_SIZE + targetCol] = 2

  const occ = new Uint8Array(MOTION_GRID_SIZE * MOTION_GRID_SIZE)
  const visited = new Set<string>([
    encodeCompactState(initialBoard.ball.row, initialBoard.ball.col, initialPositions),
  ])
  const queue: CompactBfsNode[] = [
    {
      ballRow: initialBoard.ball.row,
      ballCol: initialBoard.ball.col,
      blockPositions: initialPositions,
      parentIndex: -1,
      move: null,
    },
  ]

  const buildSolvedResult = (
    lastIndex: number,
    finalMove: MotionMove,
  ): Extract<MotionSolverResult, { solvable: true }> => {
    const stepsReversed: MotionMove[] = [finalMove]
    let traceIdx = lastIndex
    while (traceIdx >= 0) {
      const traceNode = queue[traceIdx]!
      if (traceNode.move) {
        stepsReversed.push(traceNode.move)
      }
      traceIdx = traceNode.parentIndex
    }
    const steps = stepsReversed.reverse()
    const states: MotionBoardState[] = []
    let replayBoard = initialBoard
    for (const step of steps) {
      const applied = applyMotionMove(replayBoard, step)
      if (applied.moved) {
        replayBoard = applied.board
        states.push(replayBoard)
      }
    }
    return {
      solvable: true,
      optimalMoves: steps.length,
      steps,
      states,
      visitedCount: visited.size,
    }
  }

  let head = 0

  while (head < queue.length) {
    const currentIndex = head
    const node = queue[head]!
    head += 1

    occ.set(staticGrid)
    occ[node.ballRow * MOTION_GRID_SIZE + node.ballCol] = 3
    for (let i = 0; i < blockCount; i += 1) {
      const pos = node.blockPositions[i]!
      const fixed = blockFixedCoord[i]!
      const len = blockLengths[i]!
      if (blockIsHoriz[i]) {
        const base = fixed * MOTION_GRID_SIZE + pos
        for (let off = 0; off < len; off += 1) {
          occ[base + off] = 4
        }
      } else {
        for (let off = 0; off < len; off += 1) {
          occ[(pos + off) * MOTION_GRID_SIZE + fixed] = 4
        }
      }
    }

    const pushBallState = (toRow: number, toCol: number): MotionSolverResult | null => {
      const move: MotionMove = { kind: 'ball', toRow, toCol }
      if (toRow === targetRow && toCol === targetCol) {
        return buildSolvedResult(currentIndex, move)
      }
      const key = encodeCompactState(toRow, toCol, node.blockPositions)
      if (!visited.has(key)) {
        visited.add(key)
        queue.push({
          ballRow: toRow,
          ballCol: toCol,
          blockPositions: node.blockPositions,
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
      return null
    }

    // 1. Expand ball vertical & horizontal slides (0 = empty, 2 = target are passable)
    for (let r = node.ballRow - 1; r >= 0; r -= 1) {
      const cell = occ[r * MOTION_GRID_SIZE + node.ballCol]!
      if (cell !== 0 && cell !== 2) break
      const res = pushBallState(r, node.ballCol)
      if (res) return res
    }
    for (let r = node.ballRow + 1; r < MOTION_GRID_SIZE; r += 1) {
      const cell = occ[r * MOTION_GRID_SIZE + node.ballCol]!
      if (cell !== 0 && cell !== 2) break
      const res = pushBallState(r, node.ballCol)
      if (res) return res
    }
    for (let c = node.ballCol - 1; c >= 0; c -= 1) {
      const cell = occ[node.ballRow * MOTION_GRID_SIZE + c]!
      if (cell !== 0 && cell !== 2) break
      const res = pushBallState(node.ballRow, c)
      if (res) return res
    }
    for (let c = node.ballCol + 1; c < MOTION_GRID_SIZE; c += 1) {
      const cell = occ[node.ballRow * MOTION_GRID_SIZE + c]!
      if (cell !== 0 && cell !== 2) break
      const res = pushBallState(node.ballRow, c)
      if (res) return res
    }

    // 2. Expand block slides along permitted orientation (only 0 = empty is passable)
    for (let i = 0; i < blockCount; i += 1) {
      const pos = node.blockPositions[i]!
      const fixed = blockFixedCoord[i]!
      const len = blockLengths[i]!
      const id = blockIds[i]!

      const pushBlockPos = (nextPos: number): MotionSolverResult | null => {
        const nextPositions = node.blockPositions.slice()
        nextPositions[i] = nextPos
        const key = encodeCompactState(node.ballRow, node.ballCol, nextPositions)
        if (!visited.has(key)) {
          visited.add(key)
          queue.push({
            ballRow: node.ballRow,
            ballCol: node.ballCol,
            blockPositions: nextPositions,
            parentIndex: currentIndex,
            move: blockIsHoriz[i]
              ? { kind: 'block', blockId: id, toRow: fixed, toCol: nextPos }
              : { kind: 'block', blockId: id, toRow: nextPos, toCol: fixed },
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
        return null
      }

      if (blockIsHoriz[i]) {
        const rowBase = fixed * MOTION_GRID_SIZE
        for (let c = pos - 1; c >= 0; c -= 1) {
          if (occ[rowBase + c] !== 0) break
          const res = pushBlockPos(c)
          if (res) return res
        }
        for (let c = pos + 1; c <= MOTION_GRID_SIZE - len; c += 1) {
          if (occ[rowBase + c + len - 1] !== 0) break
          const res = pushBlockPos(c)
          if (res) return res
        }
      } else {
        for (let r = pos - 1; r >= 0; r -= 1) {
          if (occ[r * MOTION_GRID_SIZE + fixed] !== 0) break
          const res = pushBlockPos(r)
          if (res) return res
        }
        for (let r = pos + 1; r <= MOTION_GRID_SIZE - len; r += 1) {
          if (occ[(r + len - 1) * MOTION_GRID_SIZE + fixed] !== 0) break
          const res = pushBlockPos(r)
          if (res) return res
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
