import {
  getGridMemorizeDurationMs,
  GRID_RECALL_DURATION_MS,
  GRID_RESULT_DURATION_MS,
  GRID_SYMMETRY_DURATION_MS,
  type GridChallengePuzzle,
  type GridCoordinate,
  type GridRoundEvaluation,
  type GridSequenceEvaluation,
  type GridSpatialMetrics,
  type SymmetryChoice,
  type SymmetryEvaluation,
  type SymmetryPattern,
} from '@/features/games/engines/grid-challenge/types'
import {
  getGridChallengeLevelScaling,
  getGridChallengeScalingForDifficulty,
  type GridChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import type { PuzzleValidationCheck } from '@/features/games/services/puzzleUniquenessValidator'
import { POINTS_PER_CORRECT_ANSWER, POINTS_PER_INCORRECT_ANSWER } from '@/features/games/types'

export function toGridCellId(row: number, col: number): string {
  return `R${row + 1}C${col + 1}`
}

export function createGridCoordinate(row: number, col: number): GridCoordinate {
  return {
    row,
    col,
    cellId: toGridCellId(row, col),
  }
}

export function areGridCoordinatesEqual(a: GridCoordinate, b: GridCoordinate): boolean {
  return a.row === b.row && a.col === b.col
}

export function formatGridSequenceLabel(sequence: readonly GridCoordinate[]): string {
  return sequence.map((cell) => cell.cellId).join(' → ')
}

function getNormalizedDirection(
  from: GridCoordinate,
  to: GridCoordinate,
): { dr: number; dc: number } {
  const dr = Math.sign(to.row - from.row)
  const dc = Math.sign(to.col - from.col)
  return { dr, dc }
}

export function computeSequenceSpatialMetrics(
  sequence: readonly GridCoordinate[],
): GridSpatialMetrics {
  if (sequence.length === 0) {
    return { turns: 0, boundingSpan: 0, longestLinearRun: 0 }
  }

  let minRow = sequence[0]!.row
  let maxRow = sequence[0]!.row
  let minCol = sequence[0]!.col
  let maxCol = sequence[0]!.col

  for (const cell of sequence) {
    if (cell.row < minRow) minRow = cell.row
    if (cell.row > maxRow) maxRow = cell.row
    if (cell.col < minCol) minCol = cell.col
    if (cell.col > maxCol) maxCol = cell.col
  }

  const boundingSpan = maxRow - minRow + (maxCol - minCol)

  let turns = 0
  let longestLinearRun = 1
  let currentLinearRun = 1
  let prevDir: { dr: number; dc: number } | null = null

  for (let i = 1; i < sequence.length; i += 1) {
    const prev = sequence[i - 1]!
    const curr = sequence[i]!
    const dir = getNormalizedDirection(prev, curr)

    if (prevDir !== null) {
      if (dir.dr !== prevDir.dr || dir.dc !== prevDir.dc) {
        turns += 1
        currentLinearRun = 1
      } else {
        currentLinearRun += 1
        if (currentLinearRun > longestLinearRun) {
          longestLinearRun = currentLinearRun
        }
      }
    }

    prevDir = dir
  }

  return {
    turns,
    boundingSpan,
    longestLinearRun,
  }
}

export function isValidCoordinateInGrid(cell: GridCoordinate, gridSize: number): boolean {
  return (
    Number.isInteger(cell.row) &&
    Number.isInteger(cell.col) &&
    cell.row >= 0 &&
    cell.row < gridSize &&
    cell.col >= 0 &&
    cell.col < gridSize &&
    cell.cellId === toGridCellId(cell.row, cell.col)
  )
}

export function findVerticalAsymmetries(
  cells: readonly (readonly boolean[])[],
): { row: number; col: number }[] {
  const asymmetries: { row: number; col: number }[] = []
  for (let r = 0; r < cells.length; r += 1) {
    const row = cells[r]!
    const halfCols = Math.floor(row.length / 2)
    for (let c = 0; c < halfCols; c += 1) {
      const mirrorCol = row.length - 1 - c
      if (Boolean(row[c]) !== Boolean(row[mirrorCol])) {
        asymmetries.push({ row: r, col: c })
      }
    }
  }
  return asymmetries
}

export function isPatternVerticallySymmetrical(cells: readonly (readonly boolean[])[]): boolean {
  return findVerticalAsymmetries(cells).length === 0
}

export function validateSymmetryPattern(pattern: SymmetryPattern): PuzzleValidationCheck {
  if (pattern.rows < 4 || pattern.cols < 4 || pattern.cols % 2 !== 0) {
    return { valid: false, reason: 'Symmetry pattern dimensions must have even columns >= 4.' }
  }

  if (pattern.cells.length !== pattern.rows) {
    return { valid: false, reason: 'Symmetry pattern row count does not match cells.' }
  }

  let filledCount = 0
  for (const row of pattern.cells) {
    if (row.length !== pattern.cols) {
      return { valid: false, reason: 'Symmetry pattern column count is inconsistent.' }
    }
    for (const active of row) {
      if (active) filledCount += 1
    }
  }

  if (filledCount < 6 || filledCount >= pattern.rows * pattern.cols) {
    return { valid: false, reason: 'Symmetry pattern must contain a non-trivial shape.' }
  }

  const asymmetries = findVerticalAsymmetries(pattern.cells)
  const actualSymmetrical = asymmetries.length === 0
  if (actualSymmetrical !== pattern.isVerticallySymmetrical) {
    return { valid: false, reason: 'Symmetry flag contradicts pattern mirror check.' }
  }

  if (asymmetries.length !== pattern.asymmetryCount) {
    return { valid: false, reason: 'Symmetry asymmetryCount contradicts mirror check.' }
  }

  return { valid: true }
}

export type GridPuzzleValidationScaling = Pick<
  GridChallengeLevelScaling,
  | 'gridSize'
  | 'sequenceLength'
  | 'minTurns'
  | 'minBoundingSpan'
  | 'maxAdjacentRun'
  | 'allowLongJumps'
>

export function validateGridPuzzle(
  puzzle: GridChallengePuzzle,
  expectedScalingOverride?: GridPuzzleValidationScaling,
): PuzzleValidationCheck {
  if (puzzle.gridSize !== 6 && puzzle.gridSize !== 8 && puzzle.gridSize !== 10) {
    return { valid: false, reason: 'Unsupported grid dimension. Expected 6, 8, or 10.' }
  }

  const byDifficulty =
    puzzle.difficultyBand === 'easy' ||
    puzzle.difficultyBand === 'medium' ||
    puzzle.difficultyBand === 'hard'
      ? getGridChallengeScalingForDifficulty(puzzle.difficultyBand, puzzle.levelNumber)
      : null
  const scaling =
    expectedScalingOverride ??
    (byDifficulty &&
    puzzle.gridSize === byDifficulty.gridSize &&
    puzzle.sequence.length === byDifficulty.sequenceLength
      ? byDifficulty
      : getGridChallengeLevelScaling(puzzle.levelNumber))
  if (puzzle.gridSize !== scaling.gridSize) {
    return { valid: false, reason: 'Grid size does not match level difficulty scaling.' }
  }

  const expectedMemorizeDurationMs = getGridMemorizeDurationMs(
    puzzle.gridSize,
    puzzle.sequence.length,
  )
  if (
    puzzle.memorizeDurationMs !== expectedMemorizeDurationMs ||
    puzzle.symmetryDurationMs !== GRID_SYMMETRY_DURATION_MS ||
    puzzle.recallDurationMs !== GRID_RECALL_DURATION_MS ||
    puzzle.resultDurationMs !== GRID_RESULT_DURATION_MS
  ) {
    return {
      valid: false,
      reason: `Phase durations must match ${Math.round(expectedMemorizeDurationMs / 1000)}s / 3s / 10s / 3s.`,
    }
  }

  if (puzzle.sequence.length !== scaling.sequenceLength) {
    return { valid: false, reason: 'Sequence length does not match level difficulty scaling.' }
  }

  if (puzzle.sequence.length < 3 || puzzle.sequence.length > puzzle.gridSize * puzzle.gridSize) {
    return { valid: false, reason: 'Sequence length is outside valid grid cell count.' }
  }

  if (puzzle.stepLitMs <= 0 || puzzle.stepGapMs < 0) {
    return { valid: false, reason: 'Playback timing values must be positive.' }
  }

  const symmetryCheck = validateSymmetryPattern(puzzle.symmetryPattern)
  if (!symmetryCheck.valid) {
    return symmetryCheck
  }

  const seenCells = new Set<string>()
  for (const cell of puzzle.sequence) {
    if (!isValidCoordinateInGrid(cell, puzzle.gridSize)) {
      return { valid: false, reason: `Cell ${cell.cellId} is invalid or out of bounds.` }
    }
    const key = `${cell.row},${cell.col}`
    if (seenCells.has(key)) {
      return { valid: false, reason: `Duplicate cell ${cell.cellId} found in sequence.` }
    }
    seenCells.add(key)
  }

  const metrics = computeSequenceSpatialMetrics(puzzle.sequence)
  if (metrics.turns < scaling.minTurns) {
    return {
      valid: false,
      reason: `Sequence turns (${metrics.turns}) below minimum (${scaling.minTurns}).`,
    }
  }

  if (metrics.boundingSpan < scaling.minBoundingSpan) {
    return {
      valid: false,
      reason: `Spatial span (${metrics.boundingSpan}) below minimum (${scaling.minBoundingSpan}).`,
    }
  }

  if (metrics.longestLinearRun > scaling.maxAdjacentRun) {
    return {
      valid: false,
      reason: `Linear run (${metrics.longestLinearRun}) exceeds threshold (${scaling.maxAdjacentRun}).`,
    }
  }

  if (!scaling.allowLongJumps) {
    for (let i = 1; i < puzzle.sequence.length; i += 1) {
      const prev = puzzle.sequence[i - 1]!
      const curr = puzzle.sequence[i]!
      const chebyshev = Math.max(Math.abs(curr.row - prev.row), Math.abs(curr.col - prev.col))
      if (chebyshev > 2) {
        return {
          valid: false,
          reason: 'Introductory sequence contains an unsupported long jump.',
        }
      }
    }
  }

  return { valid: true }
}

export function evaluateGridSymmetryAnswer(
  pattern: SymmetryPattern,
  answer: SymmetryChoice | null,
): SymmetryEvaluation {
  const expectedSymmetrical = pattern.isVerticallySymmetrical

  if (answer === null) {
    return {
      answered: null,
      outcome: 'timeout',
      isCorrect: false,
      expectedSymmetrical,
      explanation: expectedSymmetrical
        ? 'Time expired (3s). The shape was vertically symmetrical (YES).'
        : 'Time expired (3s). The shape was vertically asymmetrical (NO).',
    }
  }

  const userSaidSymmetrical = answer === 'YES'
  const isCorrect = userSaidSymmetrical === expectedSymmetrical
  return {
    answered: answer,
    outcome: isCorrect ? 'correct' : 'incorrect',
    isCorrect,
    expectedSymmetrical,
    explanation: isCorrect
      ? expectedSymmetrical
        ? 'Correct — left and right halves mirror each other.'
        : 'Correct — left and right halves differ across the mirror axis.'
      : expectedSymmetrical
        ? 'Incorrect — the shape was vertically symmetrical (YES).'
        : 'Incorrect — the shape was asymmetrical across the vertical mirror line (NO).',
  }
}

export function evaluateGridSequence(
  targetSequence: readonly GridCoordinate[],
  enteredSequence: readonly GridCoordinate[],
  gridSize?: number,
): GridSequenceEvaluation {
  const expectedLength = targetSequence.length
  if (expectedLength === 0) {
    return {
      valid: false,
      isCorrect: false,
      matchedSteps: 0,
      expectedLength: 0,
      reason: 'Target sequence cannot be empty.',
    }
  }

  const seen = new Set<string>()
  for (const cell of enteredSequence) {
    if (gridSize !== undefined && !isValidCoordinateInGrid(cell, gridSize)) {
      return {
        valid: false,
        isCorrect: false,
        matchedSteps: 0,
        expectedLength,
        reason: 'Entered sequence contains an invalid grid coordinate.',
      }
    }
    const key = `${cell.row},${cell.col}`
    if (seen.has(key)) {
      return {
        valid: false,
        isCorrect: false,
        matchedSteps: 0,
        expectedLength,
        reason: 'Entered sequence contains duplicate cells.',
      }
    }
    seen.add(key)
  }

  let matchedSteps = 0
  let firstMismatchIndex = -1
  for (let i = 0; i < Math.min(expectedLength, enteredSequence.length); i += 1) {
    if (areGridCoordinatesEqual(targetSequence[i]!, enteredSequence[i]!)) {
      matchedSteps += 1
    } else if (firstMismatchIndex === -1) {
      firstMismatchIndex = i
    }
  }

  if (enteredSequence.length !== expectedLength) {
    return {
      valid: false,
      isCorrect: false,
      matchedSteps,
      expectedLength,
      reason: `Expected ${expectedLength} steps, received ${enteredSequence.length}.`,
    }
  }

  if (firstMismatchIndex !== -1) {
    return {
      valid: true,
      isCorrect: false,
      matchedSteps,
      expectedLength,
      reason: `Step ${firstMismatchIndex + 1} expected ${targetSequence[firstMismatchIndex]!.cellId}, selected ${enteredSequence[firstMismatchIndex]!.cellId}.`,
    }
  }

  return {
    valid: true,
    isCorrect: true,
    matchedSteps: expectedLength,
    expectedLength,
  }
}

export function evaluateGridRoundResult(params: {
  puzzle: GridChallengePuzzle
  symmetryEvaluation: SymmetryEvaluation
  enteredSequence: readonly GridCoordinate[]
  recallTimedOut: boolean
}): GridRoundEvaluation {
  const { puzzle, symmetryEvaluation, enteredSequence, recallTimedOut } = params
  const sequenceEvaluation = evaluateGridSequence(puzzle.sequence, enteredSequence, puzzle.gridSize)
  const sequenceCorrect = !recallTimedOut && sequenceEvaluation.isCorrect
  const isCorrect = symmetryEvaluation.isCorrect && sequenceCorrect
  const pointsAwarded = isCorrect ? POINTS_PER_CORRECT_ANSWER : POINTS_PER_INCORRECT_ANSWER

  if (isCorrect) {
    return {
      isCorrect: true,
      symmetryCorrect: true,
      sequenceCorrect: true,
      recallTimedOut: false,
      matchedSteps: sequenceEvaluation.matchedSteps,
      expectedLength: puzzle.sequence.length,
      pointsAwarded,
      reason: 'Both mirror-symmetry verification and ordered grid recall passed.',
    }
  }

  const parts: string[] = []
  if (!symmetryEvaluation.isCorrect) {
    parts.push(symmetryEvaluation.explanation)
  }
  if (recallTimedOut) {
    parts.push(
      `Ordered recall timed out after 10s (${enteredSequence.length}/${puzzle.sequence.length} selected).`,
    )
  } else if (!sequenceEvaluation.isCorrect) {
    parts.push(
      sequenceEvaluation.reason ?? 'Ordered grid recall did not match the memorized sequence.',
    )
  }

  return {
    isCorrect: false,
    symmetryCorrect: symmetryEvaluation.isCorrect,
    sequenceCorrect,
    recallTimedOut,
    matchedSteps: sequenceEvaluation.matchedSteps,
    expectedLength: puzzle.sequence.length,
    pointsAwarded,
    reason: parts.join(' '),
  }
}
