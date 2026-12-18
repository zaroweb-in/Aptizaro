import { GEO_SYMBOLS, GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type {
  GeoGridCell,
  GeoSudokuLevelConfig,
  GeoSudokuPuzzle,
  GeoSymbolId,
} from '@/features/games/engines/geo-sudoku/types'
import {
  analyzeGeoSudokuComplexity,
  countGeoSudokuSolutions,
  getIntersectingElimination,
  validateGeoSudokuPuzzle,
} from '@/features/games/engines/geo-sudoku/validator'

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

function formatSymbolList(symbols: readonly GeoSymbolId[]): string {
  const labels = symbols.map((id) => GEO_SYMBOL_MAP[id].label)
  if (labels.length <= 1) return labels[0] ?? ''
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`
}

export function getGeoSudokuFingerprint(
  puzzle: Pick<GeoSudokuPuzzle, 'gridSize' | 'targetRow' | 'targetCol' | 'puzzleGrid'>,
): string {
  const serializedGrid = puzzle.puzzleGrid
    .map((row) => row.map((cell) => cell ?? '_').join(','))
    .join('|')
  return `${puzzle.gridSize}:${puzzle.targetRow},${puzzle.targetCol}:${serializedGrid}`
}

interface ClueDifficultySpec {
  minClues: number
  maxClues: number
  targetClues: number
  minInitialCandidates: number
  maxInitialCandidates: number
  minDeductionSteps: number
}

function getSixBySixDifficultySpec(difficultyBand: string): ClueDifficultySpec | null {
  switch (difficultyBand) {
    case 'easy':
      return {
        minClues: 20,
        maxClues: 24,
        targetClues: 22,
        minInitialCandidates: 1,
        maxInitialCandidates: 1,
        minDeductionSteps: 1,
      }
    case 'medium':
      return {
        minClues: 15,
        maxClues: 18,
        targetClues: 16,
        minInitialCandidates: 2,
        maxInitialCandidates: 6,
        minDeductionSteps: 2,
      }
    case 'hard':
      return {
        minClues: 11,
        maxClues: 14,
        targetClues: 12,
        minInitialCandidates: 2,
        maxInitialCandidates: 6,
        minDeductionSteps: 5,
      }
    case 'expert':
      return {
        minClues: 8,
        maxClues: 10,
        targetClues: 9,
        minInitialCandidates: 3,
        maxInitialCandidates: 6,
        minDeductionSteps: 7,
      }
    default:
      return null
  }
}

export interface ClueRefinementResult {
  clueCount: number
  withinBounds: boolean
}

function assertValidClueBounds(minClues: number, targetClues: number, maxClues: number): void {
  if (
    !Number.isInteger(minClues) ||
    !Number.isInteger(targetClues) ||
    !Number.isInteger(maxClues) ||
    minClues < 0 ||
    minClues > targetClues ||
    targetClues > maxClues
  ) {
    throw new Error(
      `Invalid Geo Sudoku clue bounds: minClues=${minClues}, targetClues=${targetClues}, maxClues=${maxClues}. Expected 0 <= minClues <= targetClues <= maxClues.`,
    )
  }
}

export function refineGridToMaxClues(
  grid: GeoGridCell[][],
  solutionGrid: readonly (readonly GeoSymbolId[])[],
  symbolPool: readonly GeoSymbolId[],
  targetRow: number,
  targetCol: number,
  minClues: number,
  maxClues: number,
  targetClues: number,
  rng: () => number,
  maxSteps = 24,
): ClueRefinementResult {
  assertValidClueBounds(minClues, targetClues, maxClues)
  if (!Number.isInteger(maxSteps) || maxSteps < 0) {
    throw new Error(`Invalid maxSteps=${maxSteps}. Expected a non-negative integer.`)
  }

  const gridSize = grid.length
  const originalSnapshot = grid.map((row) => [...row])
  let clueCount = 0
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      if (grid[r]![c] !== null) clueCount += 1
    }
  }
  const originalClueCount = clueCount

  for (let step = 0; step < maxSteps && clueCount > maxClues; step += 1) {
    const emptyCells: [number, number][] = []
    const filledCells: [number, number][] = []
    for (let r = 0; r < gridSize; r += 1) {
      for (let c = 0; c < gridSize; c += 1) {
        if (r === targetRow && c === targetCol) continue
        if (grid[r]![c] === null) emptyCells.push([r, c])
        else filledCells.push([r, c])
      }
    }
    if (emptyCells.length === 0) break

    const pickIndex = Math.min(
      emptyCells.length - 1,
      Math.max(0, Math.floor(rng() * emptyCells.length)),
    )
    const [addR, addC] = emptyCells[pickIndex]!
    const restoredSymbol = solutionGrid[addR]?.[addC] ?? null
    if (!restoredSymbol) continue

    const snapshot = grid.map((row) => [...row])
    grid[addR]![addC] = restoredSymbol
    let nextClues = clueCount + 1

    for (const [remR, remC] of shuffleWithRng(filledCells, rng)) {
      if (nextClues <= minClues || nextClues <= targetClues) break
      const saved = grid[remR]![remC]
      grid[remR]![remC] = null
      if (countGeoSudokuSolutions(grid, symbolPool, 2).solutionCount === 1) {
        nextClues -= 1
      } else {
        grid[remR]![remC] = saved ?? null
      }
    }

    if (nextClues < clueCount) {
      clueCount = nextClues
    } else {
      for (let r = 0; r < gridSize; r += 1) {
        grid[r] = snapshot[r]!
      }
    }
  }

  const withinBounds = clueCount >= minClues && clueCount <= maxClues
  if (!withinBounds) {
    for (let r = 0; r < gridSize; r += 1) {
      grid[r] = originalSnapshot[r]!
    }
    return {
      clueCount: originalClueCount,
      withinBounds: false,
    }
  }

  return {
    clueCount,
    withinBounds: true,
  }
}

function buildDifficultyAwareSixBySixGrid(
  solutionGrid: readonly (readonly GeoSymbolId[])[],
  symbolPool: readonly GeoSymbolId[],
  targetRow: number,
  targetCol: number,
  correctAnswer: GeoSymbolId,
  otherSymbols: readonly GeoSymbolId[],
  spec: ClueDifficultySpec,
  rng: () => number,
): GeoGridCell[][] {
  assertValidClueBounds(spec.minClues, spec.targetClues, spec.maxClues)
  const gridSize = 6
  const maxAttempts = 64

  let bestGrid: GeoGridCell[][] | null = null
  let bestScore = -1

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const grid: GeoGridCell[][] = solutionGrid.map((row) => [...row])
    grid[targetRow]![targetCol] = null
    let clueCount = gridSize * gridSize - 1

    if (spec.maxInitialCandidates === 1) {
      // Easy: keep intersecting row/col clues sufficient for immediate single-step deduction
      const rowKeepSet = new Set<GeoSymbolId>(otherSymbols.slice(0, 3))
      const colKeepSet = new Set<GeoSymbolId>(otherSymbols.slice(3))
      for (let c = 0; c < gridSize; c += 1) {
        if (c === targetCol) continue
        const sym = grid[targetRow]![c]
        if (sym && !rowKeepSet.has(sym)) {
          grid[targetRow]![c] = null
          clueCount -= 1
        }
      }
      for (let r = 0; r < gridSize; r += 1) {
        if (r === targetRow) continue
        const sym = grid[r]![targetCol]
        if (sym && !colKeepSet.has(sym)) {
          grid[r]![targetCol] = null
          clueCount -= 1
        }
      }

      const nonIntersecting: [number, number][] = []
      for (let r = 0; r < gridSize; r += 1) {
        if (r === targetRow) continue
        for (let c = 0; c < gridSize; c += 1) {
          if (c === targetCol) continue
          nonIntersecting.push([r, c])
        }
      }
      for (const [r, c] of shuffleWithRng(nonIntersecting, rng)) {
        if (clueCount <= spec.targetClues) break
        const saved = grid[r]![c]
        grid[r]![c] = null
        if (countGeoSudokuSolutions(grid, symbolPool, 2).solutionCount === 1) {
          clueCount -= 1
        } else {
          grid[r]![c] = saved ?? null
        }
      }
    } else {
      // Medium / Hard / Expert: dig intersecting clues first so target is not a trivial 1-step solve
      const intersectingCoords: [number, number][] = []
      for (let c = 0; c < gridSize; c += 1) {
        if (c !== targetCol) intersectingCoords.push([targetRow, c])
      }
      for (let r = 0; r < gridSize; r += 1) {
        if (r !== targetRow) intersectingCoords.push([r, targetCol])
      }

      const shuffledIntersecting = shuffleWithRng(intersectingCoords, rng)
      const targetIntersectingRemovals =
        spec.minInitialCandidates >= 3 ? (attempt < 32 ? 6 : attempt < 48 ? 5 : 4) : 4
      let removedIntersecting = 0
      for (const [r, c] of shuffledIntersecting) {
        if (removedIntersecting >= targetIntersectingRemovals) break
        const saved = grid[r]![c]
        grid[r]![c] = null
        if (countGeoSudokuSolutions(grid, symbolPool, 2).solutionCount === 1) {
          clueCount -= 1
          removedIntersecting += 1
        } else {
          grid[r]![c] = saved ?? null
        }
      }

      // Now dig across all remaining filled cells while preserving exact 1-solution uniqueness
      const remainingCoords: [number, number][] = []
      for (let r = 0; r < gridSize; r += 1) {
        for (let c = 0; c < gridSize; c += 1) {
          if (grid[r]![c] !== null) {
            remainingCoords.push([r, c])
          }
        }
      }

      for (const [r, c] of shuffleWithRng(remainingCoords, rng)) {
        if (clueCount <= spec.minClues) break
        if (
          clueCount <= spec.targetClues &&
          analyzeGeoSudokuComplexity(grid, symbolPool, targetRow, targetCol).deductionSteps >=
            spec.minDeductionSteps
        ) {
          break
        }
        const saved = grid[r]![c]
        grid[r]![c] = null
        if (countGeoSudokuSolutions(grid, symbolPool, 2).solutionCount === 1) {
          clueCount -= 1
        } else {
          grid[r]![c] = saved ?? null
        }
      }

      let withinClueBounds = clueCount >= spec.minClues && clueCount <= spec.maxClues
      if (clueCount > spec.maxClues) {
        const refined = refineGridToMaxClues(
          grid,
          solutionGrid,
          symbolPool,
          targetRow,
          targetCol,
          spec.minClues,
          spec.maxClues,
          spec.targetClues,
          rng,
        )
        withinClueBounds = refined.withinBounds
      }

      if (!withinClueBounds) {
        continue
      }
    }

    const metrics = analyzeGeoSudokuComplexity(grid, symbolPool, targetRow, targetCol)
    const meetsClues = metrics.clueCount >= spec.minClues && metrics.clueCount <= spec.maxClues
    if (!meetsClues) {
      continue
    }
    const meetsCandidates =
      metrics.initialTargetCandidates >= spec.minInitialCandidates &&
      metrics.initialTargetCandidates <= spec.maxInitialCandidates
    const meetsComplexity =
      metrics.deductionSteps >= spec.minDeductionSteps || !metrics.targetResolvedBySingles

    if (meetsCandidates && meetsComplexity) {
      return grid
    }

    // Track closest valid grid within clue bounds as fallback if secondary complexity bounds are tight
    const closeness =
      (meetsCandidates ? 200 : 0) +
      (meetsComplexity ? 50 : 0) -
      Math.abs(metrics.clueCount - spec.targetClues) * 5 +
      Math.min(metrics.deductionSteps, 12)
    if (closeness > bestScore && countGeoSudokuSolutions(grid, symbolPool, 2).solutionCount === 1) {
      bestScore = closeness
      bestGrid = grid
    }
  }

  if (bestGrid) {
    return bestGrid
  }

  void correctAnswer
  throw new Error(
    `Unable to generate a uniquely solvable 6x6 Geo Sudoku grid within [${spec.minClues}, ${spec.maxClues}] clues.`,
  )
}

export function generateGeoSudokuPuzzle(config: GeoSudokuLevelConfig): GeoSudokuPuzzle {
  const {
    levelNumber,
    difficultyBand,
    gridSize,
    rowCluesCount,
    extraMaskedCount,
    choiceCount,
    seed,
    puzzleId = `geo-${difficultyBand}-${levelNumber}-${seed}`,
  } = config

  const rng = createSeededRng(seed)
  const baseSymbols = GEO_SYMBOLS.slice(0, gridSize).map((item) => item.id)
  const symbolPool = shuffleWithRng(baseSymbols, rng)

  const rowOrder = shuffleWithRng(
    Array.from({ length: gridSize }, (_, index) => index),
    rng,
  )
  const colOrder = shuffleWithRng(
    Array.from({ length: gridSize }, (_, index) => index),
    rng,
  )

  const solutionGrid: GeoSymbolId[][] = rowOrder.map((rowIdx) =>
    colOrder.map((colIdx) => {
      const symbolIndex = (rowIdx + colIdx) % gridSize
      const symbol = symbolPool[symbolIndex]
      if (!symbol) {
        throw new Error('Failed to generate Latin square symbol.')
      }
      return symbol
    }),
  )

  const targetRow = Math.floor(rng() * gridSize)
  const targetCol = Math.floor(rng() * gridSize)
  const correctAnswer = solutionGrid[targetRow]?.[targetCol]
  if (!correctAnswer) {
    throw new Error('Target cell could not be resolved from solution grid.')
  }

  const otherSymbols = shuffleWithRng(
    symbolPool.filter((symbol) => symbol !== correctAnswer),
    rng,
  )

  const sixBySixSpec = gridSize === 6 ? getSixBySixDifficultySpec(difficultyBand) : null
  let puzzleGrid: GeoGridCell[][]

  if (sixBySixSpec) {
    puzzleGrid = buildDifficultyAwareSixBySixGrid(
      solutionGrid,
      symbolPool,
      targetRow,
      targetCol,
      correctAnswer,
      otherSymbols,
      sixBySixSpec,
      rng,
    )
  } else {
    const clampedRowCount = Math.max(1, Math.min(gridSize - 2, rowCluesCount))
    const rowKeepSet = new Set<GeoSymbolId>(otherSymbols.slice(0, clampedRowCount))
    const colKeepSet = new Set<GeoSymbolId>(otherSymbols.slice(clampedRowCount))

    puzzleGrid = solutionGrid.map((row, r) =>
      row.map((cell, c) => {
        if (r === targetRow && c === targetCol) {
          return null
        }
        if (r === targetRow) {
          return rowKeepSet.has(cell) ? cell : null
        }
        if (c === targetCol) {
          return colKeepSet.has(cell) ? cell : null
        }
        return cell
      }),
    )

    const nonIntersectingCoords: [number, number][] = []
    for (let r = 0; r < gridSize; r += 1) {
      if (r === targetRow) continue
      for (let c = 0; c < gridSize; c += 1) {
        if (c === targetCol) continue
        nonIntersectingCoords.push([r, c])
      }
    }

    const shuffledCoords = shuffleWithRng(nonIntersectingCoords, rng)
    const maskLimit = Math.min(extraMaskedCount, shuffledCoords.length)
    for (let i = 0; i < maskLimit; i += 1) {
      const coord = shuffledCoords[i]
      if (!coord) continue
      const [r, c] = coord
      const targetRowArr = puzzleGrid[r]
      if (targetRowArr) {
        targetRowArr[c] = null
      }
    }
  }

  const distractors = otherSymbols.slice(0, choiceCount - 1)
  const choices = shuffleWithRng([correctAnswer, ...distractors], rng)

  const { rowSymbols, colSymbols } = getIntersectingElimination(
    puzzleGrid,
    symbolPool,
    targetRow,
    targetCol,
  )

  const answerLabel = GEO_SYMBOL_MAP[correctAnswer].label
  const rowText =
    rowSymbols.length > 0
      ? `Row ${targetRow + 1} already contains ${formatSymbolList(rowSymbols)}.`
      : ''
  const colText =
    colSymbols.length > 0
      ? `Column ${targetCol + 1} eliminates ${formatSymbolList(colSymbols)}.`
      : ''
  const explanation =
    `${rowText} ${colText} Since each of the ${gridSize} symbols appears once per row and column, ${answerLabel} is the only valid symbol for (R${targetRow + 1}, C${targetCol + 1}).`.trim()

  const fingerprint = getGeoSudokuFingerprint({
    gridSize,
    targetRow,
    targetCol,
    puzzleGrid,
  })

  const puzzle: GeoSudokuPuzzle = {
    puzzleId,
    fingerprint,
    levelNumber,
    difficultyBand,
    gridSize,
    symbolPool,
    solutionGrid,
    puzzleGrid,
    targetRow,
    targetCol,
    correctAnswer,
    choices,
    rowEliminatedSymbols: rowSymbols,
    colEliminatedSymbols: colSymbols,
    explanation,
  }

  const validation = validateGeoSudokuPuzzle(puzzle)
  if (!validation.valid) {
    throw new Error(`Invalid Geo Sudoku puzzle for level ${levelNumber}: ${validation.reason}`)
  }

  return puzzle
}
