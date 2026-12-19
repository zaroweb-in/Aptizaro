import type {
  QueensBoardEvaluation,
  QueensBoardSize,
  QueensConflict,
  QueensConflictAxis,
  QueensCoordinate,
} from './types'

export function toQueenCellKey(coord: QueensCoordinate): string {
  return `${coord.row},${coord.col}`
}

export function isWithinQueensBoard(coord: QueensCoordinate, boardSize: number): boolean {
  return (
    Number.isInteger(coord.row) &&
    Number.isInteger(coord.col) &&
    coord.row >= 0 &&
    coord.row < boardSize &&
    coord.col >= 0 &&
    coord.col < boardSize
  )
}

export function getCellRegionId(
  coord: QueensCoordinate,
  regions?: readonly (readonly number[])[],
): number | null {
  if (!regions) return null
  const rowArr = regions[coord.row]
  if (!rowArr) return null
  const regionId = rowArr[coord.col]
  return typeof regionId === 'number' && Number.isInteger(regionId) ? regionId : null
}

export function queensConflictAxesBetween(
  first: QueensCoordinate,
  second: QueensCoordinate,
  regions?: readonly (readonly number[])[],
): readonly QueensConflictAxis[] {
  if (first.row === second.row && first.col === second.col) {
    return []
  }

  const axes: QueensConflictAxis[] = []
  if (first.row === second.row) {
    axes.push('row')
  }
  if (first.col === second.col) {
    axes.push('column')
  }

  const firstRegion = getCellRegionId(first, regions)
  const secondRegion = getCellRegionId(second, regions)
  if (firstRegion !== null && secondRegion !== null && firstRegion === secondRegion) {
    axes.push('region')
  }

  if (Math.abs(first.row - second.row) === Math.abs(first.col - second.col)) {
    axes.push('diagonal')
  }

  return axes
}

function collectConflictSquares(
  first: QueensCoordinate,
  second: QueensCoordinate,
  axis: QueensConflictAxis,
  boardSize: number,
  regions: readonly (readonly number[])[] | undefined,
  target: Set<string>,
): void {
  if (axis === 'row') {
    for (let col = 0; col < boardSize; col += 1) {
      target.add(toQueenCellKey({ row: first.row, col }))
    }
    return
  }

  if (axis === 'column') {
    for (let row = 0; row < boardSize; row += 1) {
      target.add(toQueenCellKey({ row, col: first.col }))
    }
    return
  }

  if (axis === 'region') {
    const regionId = getCellRegionId(first, regions)
    if (regionId !== null && regions) {
      for (let row = 0; row < boardSize; row += 1) {
        for (let col = 0; col < boardSize; col += 1) {
          if (regions[row]?.[col] === regionId) {
            target.add(toQueenCellKey({ row, col }))
          }
        }
      }
    }
    return
  }

  const rowStep = second.row > first.row ? 1 : -1
  const colStep = second.col > first.col ? 1 : -1

  let row = first.row
  let col = first.col
  while (
    row - rowStep >= 0 &&
    row - rowStep < boardSize &&
    col - colStep >= 0 &&
    col - colStep < boardSize
  ) {
    row -= rowStep
    col -= colStep
  }

  while (row >= 0 && row < boardSize && col >= 0 && col < boardSize) {
    target.add(toQueenCellKey({ row, col }))
    row += rowStep
    col += colStep
  }
}

export function findQueensConflicts(
  queens: readonly QueensCoordinate[],
  boardSize: number,
  regions?: readonly (readonly number[])[],
): {
  readonly conflicts: readonly QueensConflict[]
  readonly conflictingKeys: readonly string[]
  readonly threatenedKeys: readonly string[]
} {
  const conflicts: QueensConflict[] = []
  const conflictingKeySet = new Set<string>()
  const threatenedKeySet = new Set<string>()

  for (let i = 0; i < queens.length; i += 1) {
    const first = queens[i]
    if (!first) continue

    for (let j = i + 1; j < queens.length; j += 1) {
      const second = queens[j]
      if (!second) continue

      const axes = queensConflictAxesBetween(first, second, regions)
      if (axes.length === 0) continue

      conflictingKeySet.add(toQueenCellKey(first))
      conflictingKeySet.add(toQueenCellKey(second))

      for (const axis of axes) {
        conflicts.push({ first, second, axis })
        collectConflictSquares(first, second, axis, boardSize, regions, threatenedKeySet)
      }
    }
  }

  return {
    conflicts,
    conflictingKeys: [...conflictingKeySet],
    threatenedKeys: [...threatenedKeySet],
  }
}

export function countConflictsForCandidate(
  candidate: QueensCoordinate,
  existingQueens: readonly QueensCoordinate[],
  regions?: readonly (readonly number[])[],
): number {
  let count = 0
  for (const queen of existingQueens) {
    if (queensConflictAxesBetween(candidate, queen, regions).length > 0) {
      count += 1
    }
  }
  return count
}

export function evaluateQueensBoard(
  boardSize: QueensBoardSize | number,
  queens: readonly QueensCoordinate[],
  regions?: readonly (readonly number[])[],
): QueensBoardEvaluation {
  const seenQueens = new Set<string>()
  const deduplicatedQueens: QueensCoordinate[] = []
  let hasOutOfBounds = false

  for (const queen of queens) {
    if (!isWithinQueensBoard(queen, boardSize)) {
      hasOutOfBounds = true
      continue
    }
    const key = toQueenCellKey(queen)
    if (!seenQueens.has(key)) {
      seenQueens.add(key)
      deduplicatedQueens.push(queen)
    }
  }

  const { conflicts, conflictingKeys, threatenedKeys } = findQueensConflicts(
    deduplicatedQueens,
    boardSize,
    regions,
  )

  const coveredRegionSet = new Set<number>()
  if (regions) {
    for (const queen of deduplicatedQueens) {
      const reg = getCellRegionId(queen, regions)
      if (reg !== null) {
        coveredRegionSet.add(reg)
      }
    }
  }

  const placedCount = deduplicatedQueens.length
  const remainingQueens = Math.max(0, boardSize - placedCount)
  const allRegionsCovered = !regions || coveredRegionSet.size === boardSize
  const isValid = !hasOutOfBounds && conflicts.length === 0
  const isComplete = isValid && placedCount === boardSize && allRegionsCovered

  let summary = `${placedCount}/${boardSize} queens placed cleanly.`
  if (hasOutOfBounds) {
    summary = 'One or more queens occupy an out-of-bounds square.'
  } else if (conflicts.length > 0) {
    const firstConflict = conflicts[0]
    summary = firstConflict
      ? `Conflict detected on ${firstConflict.axis}. Remove or move a conflicting queen.`
      : 'Conflict detected between queens.'
  } else if (isComplete) {
    summary = `Solved! All ${boardSize} queens satisfy row, column, region, and diagonal rules.`
  }

  return {
    isComplete,
    isValid,
    placedCount,
    remainingQueens,
    conflicts,
    conflictingKeys,
    threatenedKeys,
    hasOutOfBounds,
    summary,
  }
}

export interface SolveRegionQueensOptions {
  readonly maxSolutions?: number
  readonly columnOrderForRow?: (row: number, candidateCols: number[]) => number[]
}

export interface SolveRegionQueensResult {
  readonly solvable: boolean
  readonly solutionCount: number
  readonly solutions: readonly (readonly QueensCoordinate[])[]
}

export function solveRegionQueens(
  boardSize: number,
  regions?: readonly (readonly number[])[],
  options: SolveRegionQueensOptions = {},
): SolveRegionQueensResult {
  const maxSolutions = Math.max(1, options.maxSolutions ?? 1)
  if (!Number.isInteger(boardSize) || boardSize < 4) {
    return { solvable: false, solutionCount: 0, solutions: [] }
  }

  if (regions) {
    if (regions.length !== boardSize) {
      return { solvable: false, solutionCount: 0, solutions: [] }
    }
    for (let r = 0; r < boardSize; r += 1) {
      const rowRegions = regions[r]
      if (!rowRegions || rowRegions.length !== boardSize) {
        return { solvable: false, solutionCount: 0, solutions: [] }
      }
      for (let c = 0; c < boardSize; c += 1) {
        const regId = rowRegions[c]
        if (
          typeof regId !== 'number' ||
          !Number.isInteger(regId) ||
          regId < 0 ||
          regId >= boardSize
        ) {
          return { solvable: false, solutionCount: 0, solutions: [] }
        }
      }
    }
  }

  const usedCols = new Array<boolean>(boardSize).fill(false)
  const usedRegions = new Array<boolean>(boardSize).fill(false)
  const usedDiag1 = new Array<boolean>(boardSize * 2 - 1).fill(false)
  const usedDiag2 = new Array<boolean>(boardSize * 2 - 1).fill(false)

  const solutions: QueensCoordinate[][] = []
  const placedColByRow = new Array<number>(boardSize).fill(-1)

  function backtrack(row: number): void {
    if (solutions.length >= maxSolutions) {
      return
    }

    if (row === boardSize) {
      const coords: QueensCoordinate[] = []
      for (let r = 0; r < boardSize; r += 1) {
        const c = placedColByRow[r]
        if (c !== undefined && c >= 0) {
          coords.push({ row: r, col: c })
        }
      }
      solutions.push(coords)
      return
    }

    const candidates: number[] = []
    for (let col = 0; col < boardSize; col += 1) {
      const diag1 = row - col + (boardSize - 1)
      const diag2 = row + col
      const regId = regions ? regions[row]?.[col] : undefined
      if (
        !usedCols[col] &&
        !usedDiag1[diag1] &&
        !usedDiag2[diag2] &&
        (regId === undefined || !usedRegions[regId])
      ) {
        candidates.push(col)
      }
    }

    const orderedCandidates = options.columnOrderForRow
      ? options.columnOrderForRow(row, candidates)
      : candidates

    for (const col of orderedCandidates) {
      const diag1 = row - col + (boardSize - 1)
      const diag2 = row + col
      const regId = regions ? regions[row]?.[col] : undefined

      placedColByRow[row] = col
      usedCols[col] = true
      usedDiag1[diag1] = true
      usedDiag2[diag2] = true
      if (regId !== undefined) {
        usedRegions[regId] = true
      }

      backtrack(row + 1)

      if (regId !== undefined) {
        usedRegions[regId] = false
      }
      usedCols[col] = false
      usedDiag1[diag1] = false
      usedDiag2[diag2] = false
      placedColByRow[row] = -1

      if (solutions.length >= maxSolutions) {
        return
      }
    }
  }

  backtrack(0)

  return {
    solvable: solutions.length > 0,
    solutionCount: solutions.length,
    solutions,
  }
}

export type QueensHintKind = 'complete' | 'conflict' | 'suggestion' | 'dead-end'

export interface QueensHintResult {
  readonly kind: QueensHintKind
  readonly cell: QueensCoordinate | null
  readonly cellKey: string | null
  readonly message: string
}

/**
 * Attempts to complete a partial, conflict-free Region Queens board into a full N-queen solution
 * while keeping all currently placed queens fixed.
 */
export function solveRegionQueensWithFixedQueens(
  boardSize: number,
  regions: readonly (readonly number[])[],
  fixedQueens: readonly QueensCoordinate[],
): readonly QueensCoordinate[] | null {
  const usedRows = new Array<boolean>(boardSize).fill(false)
  const usedCols = new Array<boolean>(boardSize).fill(false)
  const usedRegions = new Array<boolean>(boardSize).fill(false)
  const usedDiag1 = new Array<boolean>(boardSize * 2 - 1).fill(false)
  const usedDiag2 = new Array<boolean>(boardSize * 2 - 1).fill(false)
  const placedColByRow = new Array<number>(boardSize).fill(-1)

  for (const queen of fixedQueens) {
    if (!isWithinQueensBoard(queen, boardSize)) return null
    const regId = regions[queen.row]?.[queen.col]
    const diag1 = queen.row - queen.col + (boardSize - 1)
    const diag2 = queen.row + queen.col
    if (
      usedRows[queen.row] ||
      usedCols[queen.col] ||
      usedDiag1[diag1] ||
      usedDiag2[diag2] ||
      regId === undefined ||
      usedRegions[regId]
    ) {
      return null
    }
    placedColByRow[queen.row] = queen.col
    usedRows[queen.row] = true
    usedCols[queen.col] = true
    usedDiag1[diag1] = true
    usedDiag2[diag2] = true
    usedRegions[regId] = true
  }

  function backtrack(row: number): boolean {
    if (row === boardSize) return true
    if (usedRows[row]) return backtrack(row + 1)

    for (let col = 0; col < boardSize; col += 1) {
      const regId = regions[row]?.[col]
      const diag1 = row - col + (boardSize - 1)
      const diag2 = row + col
      if (
        !usedCols[col] &&
        !usedDiag1[diag1] &&
        !usedDiag2[diag2] &&
        regId !== undefined &&
        !usedRegions[regId]
      ) {
        placedColByRow[row] = col
        usedRows[row] = true
        usedCols[col] = true
        usedDiag1[diag1] = true
        usedDiag2[diag2] = true
        usedRegions[regId] = true

        if (backtrack(row + 1)) return true

        usedRegions[regId] = false
        usedDiag2[diag2] = false
        usedDiag1[diag1] = false
        usedCols[col] = false
        usedRows[row] = false
        placedColByRow[row] = -1
      }
    }

    return false
  }

  if (!backtrack(0)) return null
  return placedColByRow.map((col, row) => ({ row, col }))
}

/**
 * Evaluates the current Queens Challenge board state and returns an accurate, non-misleading hint:
 * - Complete board -> no placement suggested.
 * - Genuine pairwise conflict -> points only to the actual conflicting queen & violated rule(s).
 * - Valid partial board with a solvable completion -> suggests a valid empty cell guaranteed to
 *   stay conflict-free and lead to a complete solution.
 * - Valid partial board at a dead-end (no conflict yet, but cannot place all N queens) ->
 *   identifies a specific blocking queen without falsely calling it a pairwise conflict.
 */
export function analyzeQueensHint(params: {
  readonly boardSize: number
  readonly regions: readonly (readonly number[])[]
  readonly playerQueens: readonly QueensCoordinate[]
  readonly referenceSolution: readonly QueensCoordinate[]
}): QueensHintResult {
  const { boardSize, regions, playerQueens, referenceSolution } = params
  const evaluation = evaluateQueensBoard(boardSize, playerQueens, regions)

  if (evaluation.isComplete) {
    return {
      kind: 'complete',
      cell: null,
      cellKey: null,
      message: 'Board complete! All queens satisfy row, column, region, and diagonal rules.',
    }
  }

  if (evaluation.conflicts.length > 0) {
    const conflictingKeySet = new Set(evaluation.conflictingKeys)
    // Prefer highlighting the most recently placed conflicting queen when possible.
    let targetQueen: QueensCoordinate = evaluation.conflicts[0]!.second
    for (let i = playerQueens.length - 1; i >= 0; i -= 1) {
      const candidate = playerQueens[i]!
      if (conflictingKeySet.has(toQueenCellKey(candidate))) {
        targetQueen = candidate
        break
      }
    }

    const targetKey = toQueenCellKey(targetQueen)
    const relevantAxes = new Set<QueensConflictAxis>()
    let partnerQueen: QueensCoordinate | null = null
    for (const conflict of evaluation.conflicts) {
      const firstKey = toQueenCellKey(conflict.first)
      const secondKey = toQueenCellKey(conflict.second)
      if (firstKey === targetKey || secondKey === targetKey) {
        relevantAxes.add(conflict.axis)
        if (!partnerQueen) {
          partnerQueen = firstKey === targetKey ? conflict.second : conflict.first
        }
      }
    }

    const axesLabel = [...relevantAxes].join(' & ')
    const partnerNote = partnerQueen
      ? ` with Row ${partnerQueen.row + 1}, Column ${partnerQueen.col + 1}`
      : ''

    return {
      kind: 'conflict',
      cell: targetQueen,
      cellKey: targetKey,
      message: `Conflict at Row ${targetQueen.row + 1}, Column ${targetQueen.col + 1} (${axesLabel}${partnerNote}). Remove or move it to resolve the conflict.`,
    }
  }

  const placedKeys = new Set(playerQueens.map(toQueenCellKey))
  const refKeys = new Set(referenceSolution.map(toQueenCellKey))
  const allMatchReference = playerQueens.every((q) => refKeys.has(toQueenCellKey(q)))

  const completion = allMatchReference
    ? referenceSolution
    : solveRegionQueensWithFixedQueens(boardSize, regions, playerQueens)

  if (completion) {
    const sorted = [...completion].sort((a, b) => a.row - b.row || a.col - b.col)
    const nextCell = sorted.find(
      (coord) =>
        !placedKeys.has(toQueenCellKey(coord)) &&
        countConflictsForCandidate(coord, playerQueens, regions) === 0,
    )

    if (nextCell) {
      const nextKey = toQueenCellKey(nextCell)
      return {
        kind: 'suggestion',
        cell: nextCell,
        cellKey: nextKey,
        message: `Valid placement suggested at Row ${nextCell.row + 1}, Column ${nextCell.col + 1} — compatible with all current queens.`,
      }
    }
  }

  // Zero pairwise conflicts right now, but the partial configuration cannot reach N queens.
  let blockingQueen: QueensCoordinate = playerQueens[playerQueens.length - 1]!
  for (let i = playerQueens.length - 1; i >= 0; i -= 1) {
    const q = playerQueens[i]!
    if (!refKeys.has(toQueenCellKey(q))) {
      blockingQueen = q
      break
    }
  }

  return {
    kind: 'dead-end',
    cell: blockingQueen,
    cellKey: toQueenCellKey(blockingQueen),
    message: `All placed queens are currently conflict-free, but Row ${blockingQueen.row + 1}, Column ${blockingQueen.col + 1} blocks placing all ${boardSize} queens. Try moving it.`,
  }
}

export function computeQueensStarRating(params: {
  readonly accuracyPercent: number
  readonly mismatchCount: number
  readonly hintUsed: boolean
}): 1 | 2 | 3 {
  if (params.mismatchCount === 0 && params.accuracyPercent === 100 && !params.hintUsed) {
    return 3
  }
  if (params.accuracyPercent >= 70 && params.mismatchCount <= 2) {
    return 2
  }
  return 1
}
