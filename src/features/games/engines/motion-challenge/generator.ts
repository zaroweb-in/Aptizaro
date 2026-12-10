import {
  applyMotionMove,
  getBlockCells,
  isBoardSolved,
  isInBounds,
  validateMotionBoard,
} from '@/features/games/engines/motion-challenge/engine'
import { solveMotionBoard } from '@/features/games/engines/motion-challenge/solver'
import {
  MOTION_GRID_SIZE,
  type MotionBlock,
  type MotionBlockColor,
  type MotionBlockOrientation,
  type MotionBoardState,
  type MotionChallengePuzzle,
  type MotionCoordinate,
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

  return { valid: true }
}

const CURATED_BASE_BOARDS: readonly {
  minTierMoves: number
  board: MotionBoardState
}[] = [
  // Multi-step 4-move interlock (Very Easy / Easy)
  {
    minTierMoves: 3,
    board: {
      ball: { row: 2, col: 0 },
      target: { row: 2, col: 5 },
      walls: [
        { row: 0, col: 3 },
        { row: 5, col: 0 },
      ],
      blocks: [
        { id: 'b1', row: 1, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 3, col: 1, length: 3, orientation: 'horizontal', color: 'amber' },
        { id: 'b3', row: 1, col: 4, length: 3, orientation: 'vertical', color: 'violet' },
        { id: 'b4', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'emerald' },
      ],
    },
  },
  // Boxed entrance 4-move gate (Very Easy / Easy)
  {
    minTierMoves: 3,
    board: {
      ball: { row: 2, col: 0 },
      target: { row: 2, col: 5 },
      walls: [
        { row: 1, col: 0 },
        { row: 3, col: 0 },
        { row: 0, col: 3 },
      ],
      blocks: [
        { id: 'b1', row: 1, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
        { id: 'b2', row: 0, col: 4, length: 3, orientation: 'vertical', color: 'violet' },
        { id: 'b3', row: 3, col: 3, length: 2, orientation: 'horizontal', color: 'amber' },
        { id: 'b4', row: 4, col: 1, length: 2, orientation: 'horizontal', color: 'emerald' },
      ],
    },
  },
  // Coupled vertical + horizontal corridor unlock (Medium / Hard)
  {
    minTierMoves: 5,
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
        { id: 'b6', row: 3, col: 0, length: 2, orientation: 'vertical', color: 'orange' },
      ],
    },
  },
  // Coupled 6-move switchback (Medium / Hard)
  {
    minTierMoves: 5,
    board: {
      ball: { row: 0, col: 1 },
      target: { row: 5, col: 4 },
      walls: [
        { row: 1, col: 4 },
        { row: 4, col: 1 },
        { row: 2, col: 0 },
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
  // High-dependency multi-stage labyrinth (Hard / Very Hard / Expert)
  {
    minTierMoves: 6,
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
] as const

function tryPlaceRandomizedBoard(
  rng: () => number,
  scaling: MotionChallengeLevelScaling,
): MotionBoardState | null {
  const occupied = new Set<string>()
  const key = (r: number, c: number) => `${r},${c}`

  const cornerZones: readonly MotionCoordinate[] = [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 1, col: 0 },
    { row: 2, col: 0 },
    { row: 0, col: 2 },
  ]
  const targetZones: readonly MotionCoordinate[] = [
    { row: 5, col: 5 },
    { row: 5, col: 4 },
    { row: 4, col: 5 },
    { row: 3, col: 5 },
    { row: 5, col: 3 },
  ]

  const ball = cornerZones[Math.floor(rng() * cornerZones.length)]!
  const target = targetZones[Math.floor(rng() * targetZones.length)]!
  occupied.add(key(ball.row, ball.col))
  occupied.add(key(target.row, target.col))

  const walls: MotionCoordinate[] = []
  let wallGuard = 0
  while (walls.length < scaling.wallCount && wallGuard < 40) {
    wallGuard += 1
    const r = Math.floor(rng() * MOTION_GRID_SIZE)
    const c = Math.floor(rng() * MOTION_GRID_SIZE)
    const k = key(r, c)
    if (occupied.has(k)) continue
    // Never wall off both orthogonal neighbors of ball or target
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

  if (blocks.length < Math.min(3, scaling.targetBlockCount)) {
    return null
  }

  const board: MotionBoardState = { ball, target, walls, blocks }
  const symmetry = Math.floor(rng() * 8)
  const transformed = applyBoardSymmetry(board, symmetry)
  return validateMotionBoard(transformed).valid ? transformed : null
}

export function generateMotionChallengeCandidate(
  seed: number,
  puzzleId: string,
  scaling: MotionChallengeLevelScaling,
): MotionChallengePuzzle {
  const rng = createSeededRng(seed)

  // Try quick randomized constructive boards only on early low-move tiers
  if (scaling.minOptimalMoves <= 4) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const candidate = tryPlaceRandomizedBoard(rng, scaling)
      if (!candidate) continue

      const solved = solveMotionBoard(candidate, { maxVisitedStates: 600 })
      if (!solved.solvable) continue

      if (
        solved.optimalMoves >= scaling.minOptimalMoves &&
        solved.optimalMoves <= scaling.maxOptimalMoves
      ) {
        const basePuzzle: MotionChallengePuzzle = {
          puzzleId,
          fingerprint: '',
          levelNumber: scaling.levelNumber,
          initialBoard: candidate,
          optimalMoves: solved.optimalMoves,
          solutionPath: solved.steps,
          solutionStates: solved.states,
          explanation: `Optimal path clears blocking bars in ${solved.optimalMoves} ${solved.optimalMoves === 1 ? 'move' : 'moves'} to reach the target hole.`,
        }
        return {
          ...basePuzzle,
          fingerprint: getMotionChallengeFingerprint(basePuzzle),
        }
      }
    }
  }

  // Next use symmetry-transformed & extra-obstacle-varied interlocked templates (fast, diverse, guaranteed solvable)
  const tierMatched = shuffleWithRng(
    CURATED_BASE_BOARDS.filter(
      (entry) => entry.minTierMoves >= Math.min(5, Math.max(3, scaling.minOptimalMoves - 2)),
    ),
    rng,
  )
  const orderedTemplates = tierMatched.length > 0 ? tierMatched : [...CURATED_BASE_BOARDS]

  for (const template of orderedTemplates) {
    const symOffset = Math.floor(rng() * 8)
    const transformed = applyBoardSymmetry(template.board, symOffset)

    const extraCandidate = tryPlaceExtraObstacle(transformed, rng)
    if (extraCandidate) {
      const checkExtra = solveMotionBoard(extraCandidate, { maxVisitedStates: 2_500 })
      if (checkExtra.solvable && checkExtra.optimalMoves >= scaling.minOptimalMoves) {
        const basePuzzle: MotionChallengePuzzle = {
          puzzleId,
          fingerprint: '',
          levelNumber: scaling.levelNumber,
          initialBoard: extraCandidate,
          optimalMoves: checkExtra.optimalMoves,
          solutionPath: checkExtra.steps,
          solutionStates: checkExtra.states,
          explanation: `Optimal path clears blocking bars in ${checkExtra.optimalMoves} ${checkExtra.optimalMoves === 1 ? 'move' : 'moves'} to reach the target hole.`,
        }
        return {
          ...basePuzzle,
          fingerprint: getMotionChallengeFingerprint(basePuzzle),
        }
      }
    }

    const solved = solveMotionBoard(transformed, { maxVisitedStates: 3_500 })
    if (solved.solvable) {
      const basePuzzle: MotionChallengePuzzle = {
        puzzleId,
        fingerprint: '',
        levelNumber: scaling.levelNumber,
        initialBoard: transformed,
        optimalMoves: solved.optimalMoves,
        solutionPath: solved.steps,
        solutionStates: solved.states,
        explanation: `Optimal path clears blocking bars in ${solved.optimalMoves} ${solved.optimalMoves === 1 ? 'move' : 'moves'} to reach the target hole.`,
      }
      return {
        ...basePuzzle,
        fingerprint: getMotionChallengeFingerprint(basePuzzle),
      }
    }
  }

  throw new Error('Failed to generate valid Motion Challenge board.')
}

function tryPlaceExtraObstacle(
  board: MotionBoardState,
  rng: () => number,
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
