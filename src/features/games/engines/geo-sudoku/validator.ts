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

export function countGeoSudokuSolutions(
  puzzleGrid: GeoGrid,
  symbolPool: readonly GeoSymbolId[],
  maxSolutions = 2,
): {
  solutionCount: number
  firstSolution: GeoSymbolId[][] | null
} {
  const size = symbolPool.length
  if (size < 4 || puzzleGrid.length !== size) {
    return { solutionCount: 0, firstSolution: null }
  }

  const symbolToIndex = new Map<GeoSymbolId, number>()
  symbolPool.forEach((sym, idx) => symbolToIndex.set(sym, idx))

  const fullMask = (1 << size) - 1
  const rowMask = new Int32Array(size)
  const colMask = new Int32Array(size)
  const board: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(-1))
  const emptyCells: [number, number][] = []

  for (let r = 0; r < size; r += 1) {
    const row = puzzleGrid[r]
    if (!row || row.length !== size) {
      return { solutionCount: 0, firstSolution: null }
    }
    for (let c = 0; c < size; c += 1) {
      const cell = row[c]
      if (cell === null || cell === undefined) {
        emptyCells.push([r, c])
      } else {
        const idx = symbolToIndex.get(cell)
        if (idx === undefined) {
          return { solutionCount: 0, firstSolution: null }
        }
        const bit = 1 << idx
        if ((rowMask[r]! & bit) !== 0 || (colMask[c]! & bit) !== 0) {
          return { solutionCount: 0, firstSolution: null }
        }
        rowMask[r]! |= bit
        colMask[c]! |= bit
        board[r]![c] = idx
      }
    }
  }

  let solutionCount = 0
  let firstSolution: GeoSymbolId[][] | null = null

  function search(remaining: number): void {
    if (solutionCount >= maxSolutions) return
    if (remaining === 0) {
      solutionCount += 1
      if (!firstSolution) {
        firstSolution = board.map((row) => row.map((idx) => symbolPool[idx]!))
      }
      return
    }

    // MRV: pick empty cell with fewest valid candidates
    let bestR = -1
    let bestC = -1
    let bestMask = 0
    let bestCount = size + 1

    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (board[r]![c] !== -1) continue
        const avail = fullMask & ~(rowMask[r]! | colMask[c]!)
        if (avail === 0) return
        let count = 0
        let tmp = avail
        while (tmp !== 0) {
          tmp &= tmp - 1
          count += 1
        }
        if (count < bestCount) {
          bestCount = count
          bestR = r
          bestC = c
          bestMask = avail
          if (count === 1) break
        }
      }
      if (bestCount === 1) break
    }

    if (bestR === -1) return

    let mask = bestMask
    while (mask !== 0 && solutionCount < maxSolutions) {
      const bit = mask & -mask
      mask &= mask - 1
      const idx = Math.clz32(bit) ^ 31
      board[bestR]![bestC] = idx
      rowMask[bestR]! |= bit
      colMask[bestC]! |= bit
      search(remaining - 1)
      board[bestR]![bestC] = -1
      rowMask[bestR]! &= ~bit
      colMask[bestC]! &= ~bit
    }
  }

  search(emptyCells.length)
  return { solutionCount, firstSolution }
}

export interface GeoSudokuComplexityMetrics {
  clueCount: number
  initialTargetCandidates: number
  deductionSteps: number
  targetResolvedBySingles: boolean
  usedHiddenSingle: boolean
}

export function analyzeGeoSudokuComplexity(
  puzzleGrid: GeoGrid,
  symbolPool: readonly GeoSymbolId[],
  targetRow: number,
  targetCol: number,
): GeoSudokuComplexityMetrics {
  const size = symbolPool.length
  const fullMask = (1 << size) - 1
  const symbolToIndex = new Map<GeoSymbolId, number>()
  symbolPool.forEach((sym, idx) => symbolToIndex.set(sym, idx))

  const rowMask = new Int32Array(size)
  const colMask = new Int32Array(size)
  const board: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(-1))
  let clueCount = 0

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const cell = puzzleGrid[r]?.[c]
      if (cell) {
        const idx = symbolToIndex.get(cell)
        if (idx !== undefined) {
          const bit = 1 << idx
          rowMask[r]! |= bit
          colMask[c]! |= bit
          board[r]![c] = idx
          clueCount += 1
        }
      }
    }
  }

  const countBits = (m: number): number => {
    let count = 0
    let tmp = m
    while (tmp !== 0) {
      tmp &= tmp - 1
      count += 1
    }
    return count
  }

  const initialTargetMask = fullMask & ~(rowMask[targetRow]! | colMask[targetCol]!)
  const initialTargetCandidates = countBits(initialTargetMask)

  let deductionSteps = 0
  let usedHiddenSingle = false
  let targetResolvedBySingles = false

  while (board[targetRow]?.[targetCol] === -1) {
    let progressed = false

    // 1. Naked single: cell with exactly 1 candidate
    for (let r = 0; r < size && !progressed; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (board[r]![c] !== -1) continue
        const avail = fullMask & ~(rowMask[r]! | colMask[c]!)
        if (countBits(avail) === 1) {
          const idx = Math.clz32(avail) ^ 31
          board[r]![c] = idx
          rowMask[r]! |= avail
          colMask[c]! |= avail
          deductionSteps += 1
          progressed = true
          if (r === targetRow && c === targetCol) {
            targetResolvedBySingles = true
          }
          break
        }
      }
    }

    if (progressed) continue

    // 2. Hidden single in rows
    for (let r = 0; r < size && !progressed; r += 1) {
      for (let s = 0; s < size; s += 1) {
        const bit = 1 << s
        if ((rowMask[r]! & bit) !== 0) continue
        let candidateCol = -1
        let candidateCount = 0
        for (let c = 0; c < size; c += 1) {
          if (board[r]![c] !== -1) continue
          if ((colMask[c]! & bit) === 0) {
            candidateCol = c
            candidateCount += 1
          }
        }
        if (candidateCount === 1 && candidateCol !== -1) {
          board[r]![candidateCol] = s
          rowMask[r]! |= bit
          colMask[candidateCol]! |= bit
          deductionSteps += 1
          usedHiddenSingle = true
          progressed = true
          if (r === targetRow && candidateCol === targetCol) {
            targetResolvedBySingles = true
          }
          break
        }
      }
    }

    if (progressed) continue

    // 3. Hidden single in columns
    for (let c = 0; c < size && !progressed; c += 1) {
      for (let s = 0; s < size; s += 1) {
        const bit = 1 << s
        if ((colMask[c]! & bit) !== 0) continue
        let candidateRow = -1
        let candidateCount = 0
        for (let r = 0; r < size; r += 1) {
          if (board[r]![c] !== -1) continue
          if ((rowMask[r]! & bit) === 0) {
            candidateRow = r
            candidateCount += 1
          }
        }
        if (candidateCount === 1 && candidateRow !== -1) {
          board[candidateRow]![c] = s
          rowMask[candidateRow]! |= bit
          colMask[c]! |= bit
          deductionSteps += 1
          usedHiddenSingle = true
          progressed = true
          if (candidateRow === targetRow && c === targetCol) {
            targetResolvedBySingles = true
          }
          break
        }
      }
    }

    if (!progressed) {
      break
    }
  }

  return {
    clueCount,
    initialTargetCandidates,
    deductionSteps,
    targetResolvedBySingles,
    usedHiddenSingle,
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

  const { solutionCount, firstSolution } = countGeoSudokuSolutions(puzzleGrid, symbolPool, 2)

  if (solutionCount !== 1 || !firstSolution) {
    return {
      valid: false,
      reason:
        solutionCount === 0
          ? 'Puzzle has no valid Latin square solution.'
          : 'Ambiguous puzzle: expected exactly 1 unique Latin square solution.',
    }
  }

  if (firstSolution[targetRow]?.[targetCol] !== correctAnswer) {
    return {
      valid: false,
      reason: 'Unique solution does not match expected correct answer.',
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
