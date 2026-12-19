import {
  GRID_MEMORIZE_DURATION_MS,
  GRID_RECALL_DURATION_MS,
  GRID_RESULT_DURATION_MS,
  GRID_SYMMETRY_DURATION_MS,
  type GridChallengePuzzle,
  type GridChallengePuzzleConfig,
  type GridCoordinate,
  type SymmetryPattern,
} from '@/features/games/engines/grid-challenge/types'
import {
  computeSequenceSpatialMetrics,
  createGridCoordinate,
  findVerticalAsymmetries,
  formatGridSequenceLabel,
  validateGridPuzzle,
  validateSymmetryPattern,
} from '@/features/games/engines/grid-challenge/validator'

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function serializeSymmetryBits(pattern: SymmetryPattern): string {
  return pattern.cells.map((row) => row.map((v) => (v ? '1' : '0')).join('')).join('')
}

export function getGridChallengeFingerprint(
  puzzle: Pick<GridChallengePuzzle, 'gridSize' | 'sequence' | 'symmetryPattern'>,
): string {
  const seqKey = puzzle.sequence.map((cell) => cell.cellId).join('>')
  const symKey = `${puzzle.symmetryPattern.isVerticallySymmetrical ? 'S' : 'A'}:${serializeSymmetryBits(puzzle.symmetryPattern)}`
  return `${puzzle.gridSize}:${seqKey}|${symKey}`
}

export function generateSymmetryPattern(options: {
  rows: number
  cols: number
  targetSymmetrical: boolean
  mismatchCount: number
  rng: () => number
}): SymmetryPattern {
  const { rows, cols, targetSymmetrical, mismatchCount, rng } = options
  const halfCols = Math.floor(cols / 2)

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const cells: boolean[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => false),
    )

    // Populate left half cleanly around connected cluster anchors + inner cells
    const targetHalfFilled = Math.max(
      4,
      Math.min(rows * halfCols - 2, Math.round(rows * halfCols * (0.34 + rng() * 0.2))),
    )
    const halfPositions: { row: number; col: number }[] = []
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < halfCols; c += 1) {
        halfPositions.push({ row: r, col: c })
      }
    }

    // Fisher-Yates shuffle on half positions
    for (let i = halfPositions.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = halfPositions[i]!
      halfPositions[i] = halfPositions[j]!
      halfPositions[j] = tmp
    }

    for (let i = 0; i < targetHalfFilled; i += 1) {
      const pos = halfPositions[i]!
      cells[pos.row]![pos.col] = true
      cells[pos.row]![cols - 1 - pos.col] = true
    }

    if (!targetSymmetrical) {
      // Pick distinct (row, leftCol) pairs to perturb one side while preserving >= 6 active cells
      for (let i = halfPositions.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1))
        const tmp = halfPositions[i]!
        halfPositions[i] = halfPositions[j]!
        halfPositions[j] = tmp
      }

      const desiredFlips = Math.max(1, Math.min(mismatchCount, halfPositions.length))
      for (let f = 0; f < desiredFlips; f += 1) {
        const pos = halfPositions[f]!
        const flipRight = rng() < 0.5
        const targetCol = flipRight ? cols - 1 - pos.col : pos.col
        cells[pos.row]![targetCol] = !cells[pos.row]![targetCol]
      }
    }

    const asymmetries = findVerticalAsymmetries(cells)
    const pattern: SymmetryPattern = {
      rows,
      cols,
      cells,
      isVerticallySymmetrical: asymmetries.length === 0,
      asymmetryCount: asymmetries.length,
    }

    if (
      pattern.isVerticallySymmetrical === targetSymmetrical &&
      validateSymmetryPattern(pattern).valid
    ) {
      return pattern
    }
  }

  // Deterministic fallback motif guaranteed to satisfy structural symmetry rules
  const fallback: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false),
  )
  const midRow = Math.floor(rows / 2)
  for (let r = 0; r < rows; r += 1) {
    const span = r === midRow ? 2 : 1
    for (let offset = 0; offset < span; offset += 1) {
      const leftCol = Math.max(0, halfCols - 1 - offset)
      fallback[r]![leftCol] = true
      fallback[r]![cols - 1 - leftCol] = true
    }
  }
  if (!targetSymmetrical) {
    fallback[0]![0] = !fallback[0]![0]
  }
  const asymmetries = findVerticalAsymmetries(fallback)
  return {
    rows,
    cols,
    cells: fallback,
    isVerticallySymmetrical: asymmetries.length === 0,
    asymmetryCount: asymmetries.length,
  }
}

type SequenceArchetype =
  | 'free-scatter'
  | 'quadrant-sweep'
  | 'diagonal-zigzag'
  | 'perimeter-hop'
  | 'balanced-cluster'

const EASY_SEQUENCE_ARCHETYPES: readonly SequenceArchetype[] = [
  'quadrant-sweep',
  'diagonal-zigzag',
  'perimeter-hop',
  'balanced-cluster',
  'free-scatter',
]

function buildCandidateSequence(
  gridSize: number,
  sequenceLength: number,
  allowLongJumps: boolean,
  rng: () => number,
  archetype: SequenceArchetype = 'free-scatter',
): GridCoordinate[] {
  const allCells: GridCoordinate[] = []
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      allCells.push(createGridCoordinate(r, c))
    }
  }

  const mid = gridSize / 2
  const getQuadrant = (cell: GridCoordinate) =>
    (cell.row < mid ? 0 : 2) + (cell.col < mid ? 0 : 1)
  const isPerimeter = (cell: GridCoordinate) =>
    cell.row === 0 || cell.col === 0 || cell.row === gridSize - 1 || cell.col === gridSize - 1

  let startPool = allCells
  if (archetype === 'perimeter-hop') {
    const outer = allCells.filter(isPerimeter)
    if (outer.length > 0) startPool = outer
  } else if (archetype === 'diagonal-zigzag') {
    const corners = allCells.filter(
      (cell) =>
        (cell.row <= 1 || cell.row >= gridSize - 2) &&
        (cell.col <= 1 || cell.col >= gridSize - 2),
    )
    if (corners.length > 0) startPool = corners
  }

  const start = startPool[Math.floor(rng() * startPool.length)]!
  const chosen: GridCoordinate[] = [start]
  const used = new Set<string>([`${start.row},${start.col}`])
  const usedQuadrants = new Set<number>([getQuadrant(start)])

  while (chosen.length < sequenceLength) {
    const prev = chosen[chosen.length - 1]!
    const remaining = allCells.filter((cell) => !used.has(`${cell.row},${cell.col}`))
    if (remaining.length === 0) break

    let pool = remaining
    if (!allowLongJumps || archetype === 'balanced-cluster') {
      const local = remaining.filter(
        (cell) => Math.max(Math.abs(cell.row - prev.row), Math.abs(cell.col - prev.col)) <= 2,
      )
      if (local.length > 0) {
        pool = local
      }
    }

    if (allowLongJumps && archetype === 'quadrant-sweep') {
      const unseenQuad = pool.filter((cell) => !usedQuadrants.has(getQuadrant(cell)))
      if (unseenQuad.length > 0) {
        pool = unseenQuad
      }
    } else if (allowLongJumps && archetype === 'perimeter-hop') {
      const wantPerimeter = chosen.length % 2 === 0
      const targeted = pool.filter((cell) =>
        wantPerimeter ? isPerimeter(cell) : !isPerimeter(cell),
      )
      if (targeted.length > 0) {
        pool = targeted
      }
    } else if (archetype === 'diagonal-zigzag') {
      const diag = pool.filter(
        (cell) => cell.row !== prev.row && cell.col !== prev.col,
      )
      if (diag.length > 0 && rng() < 0.85) {
        pool = diag
      }
    }

    if (chosen.length >= 2) {
      const prevPrev = chosen[chosen.length - 2]!
      const prevDr = Math.sign(prev.row - prevPrev.row)
      const prevDc = Math.sign(prev.col - prevPrev.col)
      const nonCollinear = pool.filter(
        (cell) =>
          Math.sign(cell.row - prev.row) !== prevDr || Math.sign(cell.col - prev.col) !== prevDc,
      )
      if (nonCollinear.length > 0 && rng() < 0.78) {
        pool = nonCollinear
      }
    }

    const picked = pool[Math.floor(rng() * pool.length)]!
    chosen.push(picked)
    used.add(`${picked.row},${picked.col}`)
    usedQuadrants.add(getQuadrant(picked))
  }

  return chosen
}

const MAX_INTERNAL_CANDIDATE_ATTEMPTS = 80

export function generateGridPuzzle(config: GridChallengePuzzleConfig): GridChallengePuzzle {
  const {
    levelNumber,
    difficultyBand,
    gridSize,
    sequenceLength,
    memorizeDurationMs = GRID_MEMORIZE_DURATION_MS,
    symmetryDurationMs = GRID_SYMMETRY_DURATION_MS,
    recallDurationMs = GRID_RECALL_DURATION_MS,
    resultDurationMs = GRID_RESULT_DURATION_MS,
    stepLitMs,
    stepGapMs,
    allowLongJumps,
    symmetryRows,
    symmetryCols,
    symmetryMismatchCount,
    targetSymmetrical,
    hintAllowed,
    seed,
    puzzleId = `grid-${difficultyBand}-${levelNumber}-${seed}`,
  } = config

  const rng = createSeededRng(seed)

  for (let attempt = 0; attempt < MAX_INTERNAL_CANDIDATE_ATTEMPTS; attempt += 1) {
    const archetype: SequenceArchetype =
      gridSize === 6
        ? EASY_SEQUENCE_ARCHETYPES[(seed + attempt + levelNumber) % EASY_SEQUENCE_ARCHETYPES.length]!
        : 'free-scatter'
    const sequence = buildCandidateSequence(
      gridSize,
      sequenceLength,
      allowLongJumps,
      rng,
      archetype,
    )
    const shouldBeSymmetrical = targetSymmetrical !== undefined ? targetSymmetrical : rng() < 0.5
    const symmetryPattern = generateSymmetryPattern({
      rows: symmetryRows,
      cols: symmetryCols,
      targetSymmetrical: shouldBeSymmetrical,
      mismatchCount: symmetryMismatchCount,
      rng,
    })

    const spatialMetrics = computeSequenceSpatialMetrics(sequence)
    const fingerprint = getGridChallengeFingerprint({
      gridSize,
      sequence,
      symmetryPattern,
    })
    const symAnswerLabel = symmetryPattern.isVerticallySymmetrical
      ? 'Symmetrical (YES)'
      : 'Asymmetrical (NO)'
    const explanation = `Symmetry: ${symAnswerLabel}. Ordered sequence (${gridSize}×${gridSize}): ${formatGridSequenceLabel(sequence)}.`

    const candidate: GridChallengePuzzle = {
      puzzleId,
      levelNumber,
      difficultyBand,
      gridSize,
      sequence,
      symmetryPattern,
      memorizeDurationMs,
      symmetryDurationMs,
      recallDurationMs,
      resultDurationMs,
      stepLitMs,
      stepGapMs,
      hintAllowed,
      spatialMetrics,
      explanation,
      fingerprint,
    }

    if (
      validateGridPuzzle(candidate, {
        gridSize,
        sequenceLength,
        minTurns: config.minTurns,
        minBoundingSpan: config.minBoundingSpan,
        maxAdjacentRun: config.maxAdjacentRun,
        allowLongJumps,
      }).valid
    ) {
      return candidate
    }
  }

  throw new Error(
    `Unable to generate a qualifying Grid Challenge round for Level ${levelNumber} (${gridSize}x${gridSize}, length ${sequenceLength}).`,
  )
}
