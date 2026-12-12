import { GEO_SYMBOLS, GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type {
  GeoGridCell,
  GeoSudokuLevelConfig,
  GeoSudokuPuzzle,
  GeoSymbolId,
} from '@/features/games/engines/geo-sudoku/types'
import {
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
  const clampedRowCount = Math.max(1, Math.min(gridSize - 2, rowCluesCount))
  const rowKeepSet = new Set<GeoSymbolId>(otherSymbols.slice(0, clampedRowCount))
  const colKeepSet = new Set<GeoSymbolId>(otherSymbols.slice(clampedRowCount))

  const puzzleGrid: GeoGridCell[][] = solutionGrid.map((row, r) =>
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
