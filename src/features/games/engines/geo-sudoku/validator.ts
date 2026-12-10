import type {
  GeoGrid,
  GeoSolutionGrid,
  GeoSudokuPuzzle,
  GeoSymbolId,
} from '@/features/games/engines/geo-sudoku/types'

export interface ValidationResult {
  valid: boolean
  reason?: string
}

export function isValidLatinSquare(
  grid: GeoSolutionGrid,
  symbolPool: readonly GeoSymbolId[],
): boolean {
  const size = symbolPool.length
  if (size < 4 || grid.length !== size) {
    return false
  }

  const allowedSet = new Set<GeoSymbolId>(symbolPool)
  if (allowedSet.size !== size) {
    return false
  }

  // Row uniqueness
  for (let r = 0; r < size; r += 1) {
    const row = grid[r]
    if (!row || row.length !== size) {
      return false
    }
    const seen = new Set<GeoSymbolId>()
    for (let c = 0; c < size; c += 1) {
      const cell = row[c]
      if (!cell || !allowedSet.has(cell) || seen.has(cell)) {
        return false
      }
      seen.add(cell)
    }
  }

  // Column uniqueness
  for (let c = 0; c < size; c += 1) {
    const seen = new Set<GeoSymbolId>()
    for (let r = 0; r < size; r += 1) {
      const cell = grid[r]?.[c]
      if (!cell || !allowedSet.has(cell) || seen.has(cell)) {
        return false
      }
      seen.add(cell)
    }
  }

  return true
}

export function getIntersectingElimination(
  puzzleGrid: GeoGrid,
  symbolPool: readonly GeoSymbolId[],
  targetRow: number,
  targetCol: number,
): {
  rowSymbols: GeoSymbolId[]
  colSymbols: GeoSymbolId[]
  eliminated: Set<GeoSymbolId>
  remainingCandidates: GeoSymbolId[]
} {
  const size = puzzleGrid.length
  const rowSymbols: GeoSymbolId[] = []
  const colSymbols: GeoSymbolId[] = []
  const eliminated = new Set<GeoSymbolId>()

  const targetRowCells = puzzleGrid[targetRow]
  if (targetRowCells) {
    for (let c = 0; c < size; c += 1) {
      if (c === targetCol) continue
      const cell = targetRowCells[c]
      if (cell) {
        if (!rowSymbols.includes(cell)) rowSymbols.push(cell)
        eliminated.add(cell)
      }
    }
  }

  for (let r = 0; r < size; r += 1) {
    if (r === targetRow) continue
    const cell = puzzleGrid[r]?.[targetCol]
    if (cell) {
      if (!colSymbols.includes(cell)) colSymbols.push(cell)
      eliminated.add(cell)
    }
  }

  const remainingCandidates = symbolPool.filter((symbol) => !eliminated.has(symbol))

  return {
    rowSymbols,
    colSymbols,
    eliminated,
    remainingCandidates,
  }
}

export function validateGeoSudokuPuzzle(puzzle: GeoSudokuPuzzle): ValidationResult {
  const {
    gridSize,
    symbolPool,
    solutionGrid,
    puzzleGrid,
    targetRow,
    targetCol,
    correctAnswer,
    choices,
  } = puzzle

  if (symbolPool.length !== gridSize) {
    return { valid: false, reason: 'Symbol pool length does not match grid size.' }
  }

  if (!isValidLatinSquare(solutionGrid, symbolPool)) {
    return { valid: false, reason: 'Solution grid is not a valid Latin square.' }
  }

  if (puzzleGrid.length !== gridSize) {
    return { valid: false, reason: 'Puzzle grid row count does not match grid size.' }
  }

  if (targetRow < 0 || targetRow >= gridSize || targetCol < 0 || targetCol >= gridSize) {
    return { valid: false, reason: 'Target coordinates are out of bounds.' }
  }

  for (let r = 0; r < gridSize; r += 1) {
    const puzzleRow = puzzleGrid[r]
    const solutionRow = solutionGrid[r]
    if (!puzzleRow || !solutionRow || puzzleRow.length !== gridSize) {
      return { valid: false, reason: 'Puzzle row dimensions are invalid.' }
    }

    for (let c = 0; c < gridSize; c += 1) {
      const clue = puzzleRow[c]
      if (clue !== null && clue !== undefined && clue !== solutionRow[c]) {
        return { valid: false, reason: `Clue at (${r}, ${c}) conflicts with solution.` }
      }
    }
  }

  const targetCellValue = puzzleGrid[targetRow]?.[targetCol]
  if (targetCellValue !== null) {
    return { valid: false, reason: 'Target cell must be masked (null).' }
  }

  const solutionTarget = solutionGrid[targetRow]?.[targetCol]
  if (solutionTarget !== correctAnswer) {
    return { valid: false, reason: 'Correct answer does not match solution target cell.' }
  }

  const { remainingCandidates } = getIntersectingElimination(
    puzzleGrid,
    symbolPool,
    targetRow,
    targetCol,
  )

  if (remainingCandidates.length !== 1) {
    return {
      valid: false,
      reason: `Ambiguous target cell: expected 1 candidate after elimination, got ${remainingCandidates.length}.`,
    }
  }

  if (remainingCandidates[0] !== correctAnswer) {
    return {
      valid: false,
      reason: 'Elimination candidate does not match expected correct answer.',
    }
  }

  if (choices.length < 3 || choices.length > 4) {
    return { valid: false, reason: 'Choices must contain 3 or 4 options.' }
  }

  const uniqueChoices = new Set<GeoSymbolId>(choices)
  if (uniqueChoices.size !== choices.length) {
    return { valid: false, reason: 'Choices contain duplicate symbols.' }
  }

  const symbolSet = new Set<GeoSymbolId>(symbolPool)
  for (const choice of choices) {
    if (!symbolSet.has(choice)) {
      return { valid: false, reason: 'Choice contains symbol outside level symbol pool.' }
    }
  }

  if (!uniqueChoices.has(correctAnswer)) {
    return { valid: false, reason: 'Choices do not contain the correct answer.' }
  }

  return { valid: true }
}
