import {
  applyMotionMove,
  getBlockCells,
  isBoardSolved,
  isInBounds,
  validateMotionBoard,
} from '@/features/games/engines/motion-challenge/engine'
import {
  solveMotionBoard,
  type MotionSolverResult,
} from '@/features/games/engines/motion-challenge/solver'
import {
  MOTION_GRID_SIZE,
  type MotionBlock,
  type MotionBlockColor,
  type MotionBlockOrientation,
  type MotionBoardState,
  type MotionChallengePuzzle,
  type MotionCoordinate,
  type MotionMove,
} from '@/features/games/engines/motion-challenge/types'
import type { MotionChallengeLevelScaling } from '@/features/games/services/difficultyScalingEngine'
import type { PuzzleValidationCheck } from '@/features/games/services/puzzleUniquenessValidator'

const BLOCK_COLORS: readonly MotionBlockColor[] = [
  'cyan',
  'amber',
  'violet',
  'emerald',
  'blue',
  'orange',
] as const

export interface MotionSolutionComplexity {
  readonly optimalMoves: number
  readonly ballMoves: number
  readonly ballTurns: number
  readonly blockMoves: number
  readonly distinctBlocksMoved: number
  readonly dependencyCount: number
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const current = copy[i]
    const swap = copy[j]
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap
      copy[j] = current
    }
  }
  return copy
}

function flipHorizontal(board: MotionBoardState): MotionBoardState {
  const n = MOTION_GRID_SIZE - 1
  return {
    ball: { row: board.ball.row, col: n - board.ball.col },
    target: { row: board.target.row, col: n - board.target.col },
    walls: board.walls.map((w) => ({ row: w.row, col: n - w.col })),
    blocks: board.blocks.map((b) => ({
      ...b,
      col: b.orientation === 'horizontal' ? n - (b.col + b.length - 1) : n - b.col,
    })),
  }
}

function rotate90CW(board: MotionBoardState): MotionBoardState {
  const n = MOTION_GRID_SIZE - 1
  return {
    ball: { row: board.ball.col, col: n - board.ball.row },
    target: { row: board.target.col, col: n - board.target.row },
    walls: board.walls.map((w) => ({ row: w.col, col: n - w.row })),
    blocks: board.blocks.map((b) =>
      b.orientation === 'horizontal'
        ? {
            ...b,
            row: b.col,
            col: n - b.row,
            orientation: 'vertical',
          }
        : {
            ...b,
            row: b.col,
            col: n - (b.row + b.length - 1),
            orientation: 'horizontal',
          },
    ),
  }
}

export function applyBoardSymmetry(
  board: MotionBoardState,
  symmetryIndex: number,
): MotionBoardState {
  let result = board
  const rotations = symmetryIndex % 4
  for (let i = 0; i < rotations; i += 1) {
    result = rotate90CW(result)
  }
  if (Math.floor(symmetryIndex / 4) % 2 === 1) {
    result = flipHorizontal(result)
  }
  return result
}

export function getMotionChallengeFingerprint(
  puzzle: Pick<MotionChallengePuzzle, 'initialBoard'>,
): string {
  const { ball, target, walls, blocks } = puzzle.initialBoard
  const sortedWalls = [...walls]
    .sort((a, b) => a.row - b.row || a.col - b.col)
    .map((w) => `${w.row},${w.col}`)
    .join(';')
  const sortedBlocks = [...blocks]
    .sort((a, b) => a.row - b.row || a.col - b.col || a.orientation.localeCompare(b.orientation))
    .map((b) => `${b.orientation[0]}${b.length}@${b.row},${b.col}`)
    .join(';')
  return `mc:${ball.row},${ball.col}->${target.row},${target.col}|w:${sortedWalls}|b:${sortedBlocks}`
}

/**
 * Computes structural complexity metrics directly from a BFS solution path:
 * - ballMoves & directional ballTurns
 * - blockMoves & distinctBlocksMoved
 * - dependencyCount (steps moving into cells previously occupied by another piece)
 */
export function analyzeMotionSolutionComplexity(
  initialBoard: MotionBoardState,
  steps: readonly MotionMove[],
): MotionSolutionComplexity {
  let ballMoves = 0
  let ballTurns = 0
  let prevBallAxis: 'H' | 'V' | null = null
  let blockMoves = 0
  const movedBlockIds = new Set<string>()
  let dependencyCount = 0

  const initiallyOccupied = new Map<string, string>()
  for (const block of initialBoard.blocks) {
    for (const cell of getBlockCells(block)) {
      initiallyOccupied.set(`${cell.row},${cell.col}`, block.id)
    }
  }

  let currentBoard = initialBoard
  for (const step of steps) {
    if (step.kind === 'ball') {
      const axis: 'H' | 'V' = step.toRow === currentBoard.ball.row ? 'H' : 'V'
      if (prevBallAxis !== null && prevBallAxis !== axis) {
        ballTurns += 1
      }
      prevBallAxis = axis
      ballMoves += 1

      const occupant = initiallyOccupied.get(`${step.toRow},${step.toCol}`)
      if (occupant) {
        dependencyCount += 1
      }
    } else {
      blockMoves += 1
      movedBlockIds.add(step.blockId)

      const block = currentBoard.blocks.find((b) => b.id === step.blockId)
      if (block) {
        const destCells = getBlockCells({
          row: step.toRow,
          col: step.toCol,
          length: block.length,
          orientation: block.orientation,
        })
        const enteredOther = destCells.some((cell) => {
          const occupant = initiallyOccupied.get(`${cell.row},${cell.col}`)
          return occupant !== undefined && occupant !== step.blockId
        })
        if (enteredOther) {
          dependencyCount += 1
        }
      }
    }

    const applied = applyMotionMove(currentBoard, step)
    if (applied.moved) {
      currentBoard = applied.board
    }
  }

  return {
    optimalMoves: steps.length,
    ballMoves,
    ballTurns,
    blockMoves,
    distinctBlocksMoved: movedBlockIds.size,
    dependencyCount,
  }
}

function doesSolutionMeetScaling(
  solved: MotionSolverResult,
  initialBoard: MotionBoardState,
  scaling: MotionChallengeLevelScaling,
): { qualifies: boolean; complexity: MotionSolutionComplexity | null } {
  if (!solved.solvable) {
    return { qualifies: false, complexity: null }
  }
  if (
    solved.optimalMoves < scaling.minOptimalMoves ||
    solved.optimalMoves > scaling.maxOptimalMoves
  ) {
    return { qualifies: false, complexity: null }
  }

  const complexity = analyzeMotionSolutionComplexity(initialBoard, solved.steps)
  const qualifies =
    complexity.ballMoves >= scaling.minBallMoves &&
    complexity.ballTurns >= scaling.minBallTurns &&
    complexity.blockMoves >= scaling.minBlockMoves &&
    complexity.distinctBlocksMoved >= scaling.minDistinctBlocksMoved

  return { qualifies, complexity }
}

export function validateMotionChallengePuzzle(
  puzzle: MotionChallengePuzzle,
): PuzzleValidationCheck {
  const boardCheck = validateMotionBoard(puzzle.initialBoard)
  if (!boardCheck.valid) {
    return boardCheck
  }

  if (puzzle.optimalMoves < 1 || puzzle.solutionPath.length !== puzzle.optimalMoves) {
    return {
      valid: false,
      reason: 'Motion puzzle must have a valid non-zero optimal solution path.',
    }
  }

  let replayBoard = puzzle.initialBoard
  for (const step of puzzle.solutionPath) {
    const applied = applyMotionMove(replayBoard, step)
    if (!applied.moved) {
      return { valid: false, reason: 'Solution path contains an invalid or blocked move.' }
    }
    replayBoard = applied.board
  }

  if (!isBoardSolved(replayBoard)) {
    return { valid: false, reason: 'Solution path does not reach the target hole.' }
  }

  const reVerified = solveMotionBoard(puzzle.initialBoard, { maxVisitedStates: 15_000 })
  if (!reVerified.solvable || reVerified.optimalMoves !== puzzle.optimalMoves) {
    return {
      valid: false,
      reason: 'Puzzle optimal move count does not match independent BFS solver.',
    }
  }

  return { valid: true }
}

interface CuratedArchetype {
  readonly id: string
  readonly minOptimalMoves: number
  readonly maxOptimalMoves: number
  readonly board: MotionBoardState
}

/**
 * Strategic curated 6x6 archetypes spanning Easy intro (4-6), Easy (5-8), Medium (7-11),
 * Hard (9-15), and Expert (11-22+) with narrow wall corridors, turn-heavy routes, and causal block cascades.
 */
export const CURATED_MOTION_ARCHETYPES: readonly CuratedArchetype[] = [
  // Easy Intro A (L1-2): Twin orthogonal lock around corner target (6 moves)
  {
    id: 'easy-corner-lock',
    minOptimalMoves: 4,
    maxOptimalMoves: 8,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 3 },
      walls: [
        { row: 1, col: 0 },
        { row: 0, col: 4 },
        { row: 1, col: 2 },
        { row: 2, col: 4 },
        { row: 4, col: 2 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 1, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 0, length: 2, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 3, col: 3, length: 2, orientation: 'horizontal', color: 'violet' },
        { id: 'b4', row: 4, col: 4, length: 2, orientation: 'vertical', color: 'emerald' },
      ],
    },
  },
  // Easy Intro B (L1-5): Zigzag canyon (5 moves, 2 turns, 2 block clearances)
  {
    id: 'easy-zigzag-canyon',
    minOptimalMoves: 4,
    maxOptimalMoves: 8,
    board: {
      ball: { row: 1, col: 0 },
      target: { row: 4, col: 5 },
      walls: [
        { row: 1, col: 3 },
        { row: 4, col: 2 },
        { row: 5, col: 0 },
        { row: 0, col: 5 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 1, length: 3, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 0, col: 4, length: 3, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 3, col: 3, length: 2, orientation: 'vertical', color: 'emerald' },
        { id: 'b5', row: 5, col: 3, length: 2, orientation: 'horizontal', color: 'blue' },
      ],
    },
  },
  // Easy C (L3-5): Double gate corridor forcing sequential clearance
  {
    id: 'easy-double-gate',
    minOptimalMoves: 5,
    maxOptimalMoves: 9,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 4 },
      walls: [
        { row: 1, col: 0 },
        { row: 1, col: 1 },
        { row: 3, col: 2 },
        { row: 5, col: 2 },
        { row: 0, col: 5 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 1, length: 2, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 2, col: 4, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'emerald' },
        { id: 'b5', row: 4, col: 5, length: 2, orientation: 'vertical', color: 'blue' },
      ],
    },
  },
  // Medium A: Double-gate with extra interlocking horizontal & vertical bar (7-9 moves, 4+ block clearances)
  {
    id: 'medium-double-gate-plus',
    minOptimalMoves: 7,
    maxOptimalMoves: 12,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 4 },
      walls: [
        { row: 1, col: 0 },
        { row: 1, col: 1 },
        { row: 3, col: 2 },
        { row: 5, col: 2 },
        { row: 0, col: 5 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 1, length: 2, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 2, col: 4, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'emerald' },
        { id: 'b5', row: 4, col: 5, length: 2, orientation: 'vertical', color: 'blue' },
        { id: 'b6', row: 2, col: 0, length: 2, orientation: 'vertical', color: 'orange' },
      ],
    },
  },
  // Medium B: Locked double-gate forcing extra horizontal bar detour (8-11 moves, 4+ block clearances)
  {
    id: 'medium-double-gate-locked',
    minOptimalMoves: 8,
    maxOptimalMoves: 12,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 4 },
      walls: [
        { row: 1, col: 0 },
        { row: 1, col: 1 },
        { row: 3, col: 2 },
        { row: 5, col: 2 },
        { row: 0, col: 5 },
        { row: 4, col: 1 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 1, length: 2, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 2, col: 4, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'emerald' },
        { id: 'b5', row: 4, col: 5, length: 2, orientation: 'vertical', color: 'blue' },
        { id: 'b6', row: 2, col: 0, length: 2, orientation: 'vertical', color: 'orange' },
      ],
    },
  },
  // Medium B: Switchback canyon eased at bottom exit (~9-10 moves, 4+ block clearances)
  {
    id: 'medium-switchback-eased',
    minOptimalMoves: 8,
    maxOptimalMoves: 12,
    board: {
      ball: { row: 0, col: 1 },
      target: { row: 5, col: 4 },
      walls: [
        { row: 1, col: 4 },
        { row: 4, col: 1 },
        { row: 2, col: 0 },
        { row: 5, col: 2 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 1, length: 2, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 1, col: 5, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 3, col: 2, length: 2, orientation: 'vertical', color: 'emerald' },
        { id: 'b5', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'blue' },
      ],
    },
  },
  // Medium C: Bridge lock with 3+ turns and 3+ block clearances
  {
    id: 'medium-bridge-lock',
    minOptimalMoves: 7,
    maxOptimalMoves: 12,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 5 },
      walls: [
        { row: 0, col: 3 },
        { row: 1, col: 1 },
        { row: 3, col: 0 },
        { row: 3, col: 4 },
        { row: 5, col: 2 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 1, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 1, col: 2, length: 2, orientation: 'vertical', color: 'amber' },
        { id: 'b3', row: 2, col: 3, length: 2, orientation: 'horizontal', color: 'violet' },
        { id: 'b4', row: 0, col: 4, length: 2, orientation: 'vertical', color: 'emerald' },
        { id: 'b5', row: 3, col: 3, length: 2, orientation: 'vertical', color: 'blue' },
        { id: 'b6', row: 4, col: 1, length: 2, orientation: 'horizontal', color: 'orange' },
        { id: 'b7', row: 3, col: 5, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b8', row: 5, col: 3, length: 2, orientation: 'horizontal', color: 'amber' },
      ],
    },
  },
  // Hard A: Verified 12-move 4-turn switchback canyon
  {
    id: 'hard-switchback-canyon',
    minOptimalMoves: 9,
    maxOptimalMoves: 16,
    board: {
      ball: { row: 0, col: 1 },
      target: { row: 5, col: 4 },
      walls: [
        { row: 1, col: 4 },
        { row: 4, col: 1 },
        { row: 2, col: 0 },
        { row: 5, col: 2 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 2, col: 1, length: 3, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 1, col: 5, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 3, col: 2, length: 2, orientation: 'vertical', color: 'emerald' },
        { id: 'b5', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'blue' },
      ],
    },
  },
  // Hard B: Verified 13-move 5-turn vault detour
  {
    id: 'hard-vault-detour',
    minOptimalMoves: 10,
    maxOptimalMoves: 18,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 4, col: 5 },
      walls: [
        { row: 1, col: 0 },
        { row: 1, col: 3 },
        { row: 2, col: 2 },
        { row: 4, col: 2 },
        { row: 5, col: 4 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 1, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 0, col: 4, length: 2, orientation: 'vertical', color: 'amber' },
        { id: 'b3', row: 2, col: 3, length: 2, orientation: 'horizontal', color: 'violet' },
        { id: 'b4', row: 1, col: 5, length: 2, orientation: 'vertical', color: 'emerald' },
        { id: 'b5', row: 2, col: 1, length: 2, orientation: 'vertical', color: 'blue' },
        { id: 'b6', row: 3, col: 3, length: 2, orientation: 'horizontal', color: 'orange' },
        { id: 'b7', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b8', row: 4, col: 0, length: 2, orientation: 'vertical', color: 'amber' },
      ],
    },
  },
  // Hard / Expert C: Cross-gate variant with open lower left lane
  {
    id: 'hard-cross-detour',
    minOptimalMoves: 10,
    maxOptimalMoves: 20,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 5 },
      walls: [
        { row: 0, col: 3 },
        { row: 3, col: 1 },
        { row: 3, col: 4 },
      ],
      blocks: [
        { id: 'b1', row: 1, col: 0, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 0, col: 2, length: 3, orientation: 'vertical', color: 'amber' },
        { id: 'b3', row: 1, col: 3, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 2, col: 4, length: 2, orientation: 'horizontal', color: 'emerald' },
        { id: 'b5', row: 4, col: 2, length: 3, orientation: 'horizontal', color: 'blue' },
        { id: 'b6', row: 3, col: 5, length: 2, orientation: 'vertical', color: 'orange' },
        { id: 'b7', row: 4, col: 0, length: 2, orientation: 'vertical', color: 'cyan' },
      ],
    },
  },
  // Expert A: Verified 21-move 6-turn cross-gate labyrinth (13 block clearances!)
  {
    id: 'expert-cross-labyrinth',
    minOptimalMoves: 12,
    maxOptimalMoves: 24,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 5 },
      walls: [
        { row: 0, col: 3 },
        { row: 3, col: 1 },
        { row: 3, col: 4 },
        { row: 5, col: 2 },
      ],
      blocks: [
        { id: 'b1', row: 1, col: 0, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 0, col: 2, length: 3, orientation: 'vertical', color: 'amber' },
        { id: 'b3', row: 1, col: 3, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 2, col: 4, length: 2, orientation: 'horizontal', color: 'emerald' },
        { id: 'b5', row: 4, col: 2, length: 3, orientation: 'horizontal', color: 'blue' },
        { id: 'b6', row: 3, col: 5, length: 2, orientation: 'vertical', color: 'orange' },
        { id: 'b7', row: 4, col: 0, length: 2, orientation: 'vertical', color: 'cyan' },
      ],
    },
  },
  // Expert B: Tighter vault detour with extra lower spine barrier
  {
    id: 'expert-vault-spine',
    minOptimalMoves: 12,
    maxOptimalMoves: 24,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 4, col: 5 },
      walls: [
        { row: 1, col: 0 },
        { row: 1, col: 3 },
        { row: 2, col: 2 },
        { row: 4, col: 2 },
        { row: 5, col: 4 },
        { row: 3, col: 0 },
      ],
      blocks: [
        { id: 'b1', row: 0, col: 1, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 0, col: 4, length: 2, orientation: 'vertical', color: 'amber' },
        { id: 'b3', row: 2, col: 3, length: 2, orientation: 'horizontal', color: 'violet' },
        { id: 'b4', row: 1, col: 5, length: 2, orientation: 'vertical', color: 'emerald' },
        { id: 'b5', row: 2, col: 1, length: 2, orientation: 'vertical', color: 'blue' },
        { id: 'b6', row: 3, col: 3, length: 2, orientation: 'horizontal', color: 'orange' },
        { id: 'b7', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b8', row: 4, col: 0, length: 2, orientation: 'vertical', color: 'amber' },
      ],
    },
  },
  // Expert C: Cross-gate labyrinth with offset target (5,4) and wall at (5,5)
  {
    id: 'expert-cross-gate-offset',
    minOptimalMoves: 12,
    maxOptimalMoves: 24,
    board: {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 3 },
      walls: [
        { row: 0, col: 3 },
        { row: 3, col: 1 },
        { row: 3, col: 4 },
        { row: 5, col: 2 },
        { row: 5, col: 5 },
      ],
      blocks: [
        { id: 'b1', row: 1, col: 0, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 0, col: 2, length: 3, orientation: 'vertical', color: 'amber' },
        { id: 'b3', row: 1, col: 3, length: 2, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 2, col: 4, length: 2, orientation: 'horizontal', color: 'emerald' },
        { id: 'b5', row: 4, col: 2, length: 3, orientation: 'horizontal', color: 'blue' },
        { id: 'b6', row: 3, col: 5, length: 2, orientation: 'vertical', color: 'orange' },
        { id: 'b7', row: 4, col: 0, length: 2, orientation: 'vertical', color: 'cyan' },
      ],
    },
  },
] as const

function tryGenerateCorridorBoard(
  rng: () => number,
  scaling: MotionChallengeLevelScaling,
): MotionBoardState | null {
  const occupied = new Set<string>()
  const key = (r: number, c: number) => `${r},${c}`

  const startZones: readonly MotionCoordinate[] = [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 1, col: 0 },
    { row: 2, col: 0 },
    { row: 0, col: 2 },
  ]
  const goalZones: readonly MotionCoordinate[] = [
    { row: 5, col: 5 },
    { row: 5, col: 4 },
    { row: 4, col: 5 },
    { row: 3, col: 5 },
    { row: 5, col: 3 },
    { row: 5, col: 1 },
  ]

  const ball = startZones[Math.floor(rng() * startZones.length)]!
  let target = goalZones[Math.floor(rng() * goalZones.length)]!
  if (Math.abs(ball.row - target.row) + Math.abs(ball.col - target.col) < 5) {
    target = { row: 5, col: 5 }
  }
  occupied.add(key(ball.row, ball.col))
  occupied.add(key(target.row, target.col))

  const walls: MotionCoordinate[] = []
  const corridorWallSeeds: MotionCoordinate[] = [
    { row: ball.row, col: Math.min(4, ball.col + 3) },
    { row: Math.max(1, target.row - 2), col: target.col },
    { row: 2, col: 2 },
    { row: 3, col: 3 },
    { row: 1, col: 3 },
    { row: 4, col: 1 },
  ]

  for (const candidateWall of shuffleWithRng(corridorWallSeeds, rng)) {
    if (walls.length >= scaling.wallCount) break
    const k = key(candidateWall.row, candidateWall.col)
    if (occupied.has(k)) continue
    const adjToBall =
      Math.abs(candidateWall.row - ball.row) + Math.abs(candidateWall.col - ball.col) <= 1
    const adjToTarget =
      Math.abs(candidateWall.row - target.row) + Math.abs(candidateWall.col - target.col) <= 1
    if (adjToBall || adjToTarget) continue
    occupied.add(k)
    walls.push(candidateWall)
  }

  let wallGuard = 0
  while (walls.length < scaling.wallCount && wallGuard < 24) {
    wallGuard += 1
    const r = Math.floor(rng() * MOTION_GRID_SIZE)
    const c = Math.floor(rng() * MOTION_GRID_SIZE)
    const k = key(r, c)
    if (occupied.has(k)) continue
    const adjToBall = Math.abs(r - ball.row) + Math.abs(c - ball.col) <= 1
    const adjToTarget = Math.abs(r - target.row) + Math.abs(c - target.col) <= 1
    if (adjToBall || adjToTarget) continue
    occupied.add(k)
    walls.push({ row: r, col: c })
  }

  const blocks: MotionBlock[] = []
  let blockGuard = 0
  while (blocks.length < scaling.targetBlockCount && blockGuard < 90) {
    blockGuard += 1
    const orientation: MotionBlockOrientation = rng() < 0.5 ? 'horizontal' : 'vertical'
    const length: 2 | 3 = rng() < scaling.lengthThreeProbability ? 3 : 2
    const maxStartRow =
      orientation === 'vertical' ? MOTION_GRID_SIZE - length : MOTION_GRID_SIZE - 1
    const maxStartCol =
      orientation === 'horizontal' ? MOTION_GRID_SIZE - length : MOTION_GRID_SIZE - 1

    const row = Math.floor(rng() * (maxStartRow + 1))
    const col = Math.floor(rng() * (maxStartCol + 1))

    const candidate: MotionBlock = {
      id: `b${blocks.length + 1}`,
      row,
      col,
      length,
      orientation,
      color: BLOCK_COLORS[blocks.length % BLOCK_COLORS.length]!,
    }

    const cells = getBlockCells(candidate)
    if (
      cells.some((cell) => !isInBounds(cell.row, cell.col) || occupied.has(key(cell.row, cell.col)))
    ) {
      continue
    }

    for (const cell of cells) {
      occupied.add(key(cell.row, cell.col))
    }
    blocks.push(candidate)
  }

  if (blocks.length < Math.max(4, scaling.minDistinctBlocksMoved)) {
    return null
  }

  const board: MotionBoardState = { ball, target, walls, blocks }
  const transformed = applyBoardSymmetry(board, Math.floor(rng() * 8))
  return validateMotionBoard(transformed).valid ? transformed : null
}

function tryPerturbBoard(
  board: MotionBoardState,
  rng: () => number,
  addBlockFirst: boolean,
): MotionBoardState | null {
  const occupied = new Set<string>([
    `${board.ball.row},${board.ball.col}`,
    `${board.target.row},${board.target.col}`,
    ...board.walls.map((w) => `${w.row},${w.col}`),
  ])
  for (const block of board.blocks) {
    for (const cell of getBlockCells(block)) {
      occupied.add(`${cell.row},${cell.col}`)
    }
  }

  if (addBlockFirst) {
    for (let tries = 0; tries < 12; tries += 1) {
      const orientation: MotionBlockOrientation = rng() < 0.5 ? 'horizontal' : 'vertical'
      const maxRow = orientation === 'vertical' ? MOTION_GRID_SIZE - 2 : MOTION_GRID_SIZE - 1
      const maxCol = orientation === 'horizontal' ? MOTION_GRID_SIZE - 2 : MOTION_GRID_SIZE - 1
      const row = Math.floor(rng() * (maxRow + 1))
      const col = Math.floor(rng() * (maxCol + 1))
      const newBlock: MotionBlock = {
        id: `b${board.blocks.length + 1}`,
        row,
        col,
        length: 2,
        orientation,
        color: BLOCK_COLORS[board.blocks.length % BLOCK_COLORS.length]!,
      }
      const cells = getBlockCells(newBlock)
      if (cells.some((c) => occupied.has(`${c.row},${c.col}`))) continue
      return {
        ...board,
        blocks: [...board.blocks, newBlock],
      }
    }
  }

  for (let tries = 0; tries < 10; tries += 1) {
    const row = Math.floor(rng() * MOTION_GRID_SIZE)
    const col = Math.floor(rng() * MOTION_GRID_SIZE)
    if (occupied.has(`${row},${col}`)) continue
    const adjBall = Math.abs(row - board.ball.row) + Math.abs(col - board.ball.col) <= 1
    const adjTarget = Math.abs(row - board.target.row) + Math.abs(col - board.target.col) <= 1
    if (adjBall || adjTarget) continue
    return {
      ...board,
      walls: [...board.walls, { row, col }],
    }
  }

  return null
}

function buildPuzzlePayload(
  puzzleId: string,
  levelNumber: number,
  initialBoard: MotionBoardState,
  solved: Extract<MotionSolverResult, { solvable: true }>,
  complexity: MotionSolutionComplexity,
): MotionChallengePuzzle {
  const basePuzzle: MotionChallengePuzzle = {
    puzzleId,
    fingerprint: '',
    levelNumber,
    initialBoard,
    optimalMoves: solved.optimalMoves,
    solutionPath: solved.steps,
    solutionStates: solved.states,
    explanation: `Optimal route solves the board in ${solved.optimalMoves} moves (${complexity.ballTurns} ${complexity.ballTurns === 1 ? 'turn' : 'turns'}, ${complexity.blockMoves} block shifts).`,
  }

  return {
    ...basePuzzle,
    fingerprint: getMotionChallengeFingerprint(basePuzzle),
  }
}

export function generateMotionChallengeCandidate(
  seed: number,
  puzzleId: string,
  scaling: MotionChallengeLevelScaling,
): MotionChallengePuzzle {
  const rng = createSeededRng(seed)

  // Bounded procedural corridor synthesis on Easy tiers (fast 900-state BFS probe)
  const corridorAttempts = scaling.levelNumber <= 5 ? 1 : 0
  for (let attempt = 0; attempt < corridorAttempts; attempt += 1) {
    const candidate = tryGenerateCorridorBoard(rng, scaling)
    if (!candidate) continue

    const solved = solveMotionBoard(candidate, { maxVisitedStates: 900 })
    const evaluated = doesSolutionMeetScaling(solved, candidate, scaling)
    if (solved.solvable && evaluated.qualifies && evaluated.complexity) {
      return buildPuzzlePayload(
        puzzleId,
        scaling.levelNumber,
        candidate,
        solved,
        evaluated.complexity,
      )
    }
  }

  // Strategic curated archetypes matched tightly to target tier + 8-way dihedral symmetry + solver-verified perturbations
  const templateSearchLimit =
    scaling.levelNumber >= 16 ? 8_000 : scaling.levelNumber >= 11 ? 6_000 : 5_000
  const perturbSearchLimit = 1_500
  const tryPerturbFirst = seed % 4 === 2
  const matchingTier = CURATED_MOTION_ARCHETYPES.filter(
    (entry) =>
      entry.maxOptimalMoves >= scaling.minOptimalMoves &&
      entry.minOptimalMoves <= scaling.maxOptimalMoves,
  )
  const eligibleTemplates = shuffleWithRng(
    matchingTier.length > 0
      ? matchingTier
      : CURATED_MOTION_ARCHETYPES.filter(
          (entry) => entry.maxOptimalMoves >= scaling.minOptimalMoves,
        ),
    rng,
  )

  for (const archetype of eligibleTemplates) {
    const symOffset = Math.floor(rng() * 8)
    const transformed = applyBoardSymmetry(archetype.board, symOffset)

    if (tryPerturbFirst) {
      const perturbed = tryPerturbBoard(transformed, rng, scaling.levelNumber >= 6)
      if (perturbed) {
        const solvedPerturbed = solveMotionBoard(perturbed, {
          maxVisitedStates: perturbSearchLimit,
        })
        const evaluatedPerturbed = doesSolutionMeetScaling(solvedPerturbed, perturbed, scaling)
        if (
          solvedPerturbed.solvable &&
          evaluatedPerturbed.qualifies &&
          evaluatedPerturbed.complexity
        ) {
          return buildPuzzlePayload(
            puzzleId,
            scaling.levelNumber,
            perturbed,
            solvedPerturbed,
            evaluatedPerturbed.complexity,
          )
        }
      }
    }

    const solvedBase = solveMotionBoard(transformed, { maxVisitedStates: templateSearchLimit })
    const evaluatedBase = doesSolutionMeetScaling(solvedBase, transformed, scaling)
    if (solvedBase.solvable && evaluatedBase.qualifies && evaluatedBase.complexity) {
      return buildPuzzlePayload(
        puzzleId,
        scaling.levelNumber,
        transformed,
        solvedBase,
        evaluatedBase.complexity,
      )
    }
  }

  throw new Error(
    `Unable to generate a qualifying Motion Challenge puzzle for Level ${scaling.levelNumber} (${scaling.band.label}, min ${scaling.minOptimalMoves} moves).`,
  )
}
