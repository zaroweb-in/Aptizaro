import {
  MOTION_GRID_SIZE,
  type MotionBlock,
  type MotionBoardState,
  type MotionCoordinate,
  type MotionMove,
  type MotionSlideRange,
} from '@/features/games/engines/motion-challenge/types'

export type MotionCellOccupancy = 'wall' | 'ball' | 'target' | string | null

export function isInBounds(row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < MOTION_GRID_SIZE &&
    col >= 0 &&
    col < MOTION_GRID_SIZE
  )
}

export function cloneMotionBoard(board: MotionBoardState): MotionBoardState {
  return {
    ball: { row: board.ball.row, col: board.ball.col },
    target: { row: board.target.row, col: board.target.col },
    walls: board.walls.map((w) => ({ row: w.row, col: w.col })),
    blocks: board.blocks.map((b) => ({ ...b })),
  }
}

export function isBoardSolved(board: MotionBoardState): boolean {
  return board.ball.row === board.target.row && board.ball.col === board.target.col
}

export function getBlockCells(
  block: Pick<MotionBlock, 'row' | 'col' | 'length' | 'orientation'>,
): MotionCoordinate[] {
  const cells: MotionCoordinate[] = []
  for (let offset = 0; offset < block.length; offset += 1) {
    cells.push({
      row: block.orientation === 'vertical' ? block.row + offset : block.row,
      col: block.orientation === 'horizontal' ? block.col + offset : block.col,
    })
  }
  return cells
}

export function buildOccupancyGrid(
  board: MotionBoardState,
  options: { ignoreBlockId?: string; includeBall?: boolean; includeTarget?: boolean } = {},
): MotionCellOccupancy[][] {
  const { ignoreBlockId, includeBall = true, includeTarget = false } = options
  const grid: MotionCellOccupancy[][] = Array.from({ length: MOTION_GRID_SIZE }, () =>
    Array.from({ length: MOTION_GRID_SIZE }, () => null),
  )

  for (const wall of board.walls) {
    if (isInBounds(wall.row, wall.col)) {
      grid[wall.row]![wall.col] = 'wall'
    }
  }

  if (includeTarget && isInBounds(board.target.row, board.target.col)) {
    grid[board.target.row]![board.target.col] = 'target'
  }

  for (const block of board.blocks) {
    if (block.id === ignoreBlockId) continue
    for (const cell of getBlockCells(block)) {
      if (isInBounds(cell.row, cell.col)) {
        grid[cell.row]![cell.col] = block.id
      }
    }
  }

  if (includeBall && isInBounds(board.ball.row, board.ball.col)) {
    grid[board.ball.row]![board.ball.col] = 'ball'
  }

  return grid
}

export function validateMotionBoard(board: MotionBoardState): { valid: boolean; reason?: string } {
  if (!isInBounds(board.ball.row, board.ball.col)) {
    return { valid: false, reason: 'Ball position is outside the 6x6 board.' }
  }
  if (!isInBounds(board.target.row, board.target.col)) {
    return { valid: false, reason: 'Target hole position is outside the 6x6 board.' }
  }

  const wallKeys = new Set<string>()
  for (const wall of board.walls) {
    if (!isInBounds(wall.row, wall.col)) {
      return { valid: false, reason: 'Wall position is outside the 6x6 board.' }
    }
    const key = `${wall.row},${wall.col}`
    if (wallKeys.has(key)) {
      return { valid: false, reason: `Duplicate wall at ${key}.` }
    }
    if (wall.row === board.ball.row && wall.col === board.ball.col) {
      return { valid: false, reason: 'Wall overlaps the ball.' }
    }
    if (wall.row === board.target.row && wall.col === board.target.col) {
      return { valid: false, reason: 'Wall overlaps the target hole.' }
    }
    wallKeys.add(key)
  }

  const blockIds = new Set<string>()
  const occupiedByBlocks = new Set<string>()

  for (const block of board.blocks) {
    if (blockIds.has(block.id)) {
      return { valid: false, reason: `Duplicate block id: ${block.id}.` }
    }
    blockIds.add(block.id)

    if (block.length !== 2 && block.length !== 3) {
      return { valid: false, reason: `Block ${block.id} has unsupported length.` }
    }

    for (const cell of getBlockCells(block)) {
      if (!isInBounds(cell.row, cell.col)) {
        return { valid: false, reason: `Block ${block.id} extends outside the 6x6 board.` }
      }
      const key = `${cell.row},${cell.col}`
      if (wallKeys.has(key)) {
        return { valid: false, reason: `Block ${block.id} overlaps wall at ${key}.` }
      }
      if (occupiedByBlocks.has(key)) {
        return { valid: false, reason: `Blocks overlap at ${key}.` }
      }
      if (cell.row === board.ball.row && cell.col === board.ball.col) {
        return { valid: false, reason: `Block ${block.id} overlaps the ball.` }
      }
      if (cell.row === board.target.row && cell.col === board.target.col) {
        return { valid: false, reason: `Block ${block.id} overlaps the target hole.` }
      }
      occupiedByBlocks.add(key)
    }
  }

  return { valid: true }
}

/**
 * Computes valid orthogonal slide limits for the ball.
 * The ball moves straight up, down, left, or right across empty cells and may enter the target cell.
 */
export function getBallSlideRange(board: MotionBoardState): MotionSlideRange {
  const grid = buildOccupancyGrid(board, { includeBall: false, includeTarget: false })
  const { row, col } = board.ball

  let minRow = row
  while (minRow - 1 >= 0 && grid[minRow - 1]![col] === null) {
    minRow -= 1
  }

  let maxRow = row
  while (maxRow + 1 < MOTION_GRID_SIZE && grid[maxRow + 1]![col] === null) {
    maxRow += 1
  }

  let minCol = col
  while (minCol - 1 >= 0 && grid[row]![minCol - 1] === null) {
    minCol -= 1
  }

  let maxCol = col
  while (maxCol + 1 < MOTION_GRID_SIZE && grid[row]![maxCol + 1] === null) {
    maxCol += 1
  }

  return { minRow, maxRow, minCol, maxCol }
}

export function getBallReachableCells(board: MotionBoardState): MotionCoordinate[] {
  const range = getBallSlideRange(board)
  const { row, col } = board.ball
  const reachable: MotionCoordinate[] = []

  for (let r = range.minRow; r <= range.maxRow; r += 1) {
    if (r !== row) reachable.push({ row: r, col })
  }
  for (let c = range.minCol; c <= range.maxCol; c += 1) {
    if (c !== col) reachable.push({ row, col: c })
  }

  return reachable
}

/**
 * Computes contiguous slide bounds for a block strictly along its permitted orientation.
 * Blocks cannot cross walls, other blocks, the ball, or the target hole.
 */
export function getBlockSlideRange(
  board: MotionBoardState,
  blockId: string,
): MotionSlideRange | null {
  const block = board.blocks.find((b) => b.id === blockId)
  if (!block) return null

  const grid = buildOccupancyGrid(board, {
    ignoreBlockId: blockId,
    includeBall: true,
    includeTarget: true,
  })

  if (block.orientation === 'horizontal') {
    let minCol = block.col
    while (minCol - 1 >= 0 && grid[block.row]![minCol - 1] === null) {
      minCol -= 1
    }
    let maxCol = block.col
    while (
      maxCol + block.length < MOTION_GRID_SIZE &&
      grid[block.row]![maxCol + block.length] === null
    ) {
      maxCol += 1
    }
    return {
      minRow: block.row,
      maxRow: block.row,
      minCol,
      maxCol,
    }
  }

  let minRow = block.row
  while (minRow - 1 >= 0 && grid[minRow - 1]![block.col] === null) {
    minRow -= 1
  }
  let maxRow = block.row
  while (
    maxRow + block.length < MOTION_GRID_SIZE &&
    grid[maxRow + block.length]![block.col] === null
  ) {
    maxRow += 1
  }
  return {
    minRow,
    maxRow,
    minCol: block.col,
    maxCol: block.col,
  }
}

export function applyMotionMove(
  board: MotionBoardState,
  move: MotionMove,
): { board: MotionBoardState; moved: boolean; reason?: string } {
  if (!isInBounds(move.toRow, move.toCol)) {
    return { board, moved: false, reason: 'Destination is outside board bounds.' }
  }

  if (move.kind === 'ball') {
    const { row, col } = board.ball
    if (move.toRow === row && move.toCol === col) {
      return { board, moved: false }
    }
    if (move.toRow !== row && move.toCol !== col) {
      return { board, moved: false, reason: 'Ball cannot move diagonally.' }
    }

    const range = getBallSlideRange(board)
    const valid =
      move.toRow === row
        ? move.toCol >= range.minCol && move.toCol <= range.maxCol
        : move.toRow >= range.minRow && move.toRow <= range.maxRow

    if (!valid) {
      return { board, moved: false, reason: 'Path is blocked by a block or wall.' }
    }

    return {
      moved: true,
      board: {
        ...board,
        ball: { row: move.toRow, col: move.toCol },
      },
    }
  }

  const block = board.blocks.find((b) => b.id === move.blockId)
  if (!block) {
    return { board, moved: false, reason: `Unknown block: ${move.blockId}.` }
  }

  if (move.toRow === block.row && move.toCol === block.col) {
    return { board, moved: false }
  }

  if (block.orientation === 'horizontal' && move.toRow !== block.row) {
    return { board, moved: false, reason: 'Horizontal blocks cannot move vertically.' }
  }
  if (block.orientation === 'vertical' && move.toCol !== block.col) {
    return { board, moved: false, reason: 'Vertical blocks cannot move horizontally.' }
  }

  const range = getBlockSlideRange(board, block.id)
  if (!range) {
    return { board, moved: false, reason: 'Block slide range unavailable.' }
  }

  const valid =
    block.orientation === 'horizontal'
      ? move.toCol >= range.minCol && move.toCol <= range.maxCol
      : move.toRow >= range.minRow && move.toRow <= range.maxRow

  if (!valid) {
    return { board, moved: false, reason: 'Block movement is blocked.' }
  }

  return {
    moved: true,
    board: {
      ...board,
      blocks: board.blocks.map((b) =>
        b.id === block.id ? { ...b, row: move.toRow, col: move.toCol } : b,
      ),
    },
  }
}

export function encodeMotionState(board: MotionBoardState): string {
  const blocksPart = board.blocks.map((b) => `${b.row},${b.col}`).join(';')
  return `b:${board.ball.row},${board.ball.col}|${blocksPart}`
}

export function boardsEqual(a: MotionBoardState, b: MotionBoardState): boolean {
  return encodeMotionState(a) === encodeMotionState(b)
}

export function calculateMotionScore(
  movesUsed: number,
  optimalMoves: number,
  autoSolved: boolean,
): number {
  if (autoSolved) return 0
  if (movesUsed <= optimalMoves) return 15
  if (movesUsed <= optimalMoves + 3) return 12
  return Math.max(4, 10 - Math.floor((movesUsed - optimalMoves - 3) / 2))
}
