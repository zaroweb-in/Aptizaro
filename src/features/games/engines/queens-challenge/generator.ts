import {
  getQueensChallengeLevelScaling,
  type QueensDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { solveRegionQueens, toQueenCellKey } from './solver'
import type { QueensBoardSize, QueensCoordinate, QueensPuzzle } from './types'
import { areRegionsConnectedAndComplete, validateQueensPuzzle } from './validator'

const ORTHOGONAL_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const

function createMulberry32(seed: number): () => number {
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
    const target = copy[j]
    if (current !== undefined && target !== undefined) {
      copy[i] = target
      copy[j] = current
    }
  }
  return copy
}

/**
 * Partitions an N×N board into N orthogonally connected, irregular regions using
 * each queen in `solution` as its region seed so exactly one solution queen belongs
 * to each region.
 */
function buildIrregularRegions(
  boardSize: QueensBoardSize,
  solution: readonly QueensCoordinate[],
  rng: () => number,
): number[][] {
  const grid = Array.from({ length: boardSize }, () => new Array<number>(boardSize).fill(-1))
  const regionIds = shuffleWithRng(
    Array.from({ length: boardSize }, (_, index) => index),
    rng,
  )
  const regionSizes = new Array<number>(boardSize).fill(0)
  const frontiers = Array.from({ length: boardSize }, () => [] as QueensCoordinate[])

  solution.forEach((coord, idx) => {
    const regionId = regionIds[idx] ?? idx
    const rowArr = grid[coord.row]
    if (rowArr) {
      rowArr[coord.col] = regionId
    }
    regionSizes[regionId] = 1
    for (const [dr, dc] of ORTHOGONAL_DIRS) {
      const nr = coord.row + dr
      const nc = coord.col + dc
      if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize) {
        frontiers[regionId]?.push({ row: nr, col: nc })
      }
    }
  })

  const maxRegionTarget = Math.ceil(boardSize * 1.65)
  let assignedCount = boardSize
  const totalCells = boardSize * boardSize

  while (assignedCount < totalCells) {
    const activeRegions: number[] = []
    for (let r = 0; r < boardSize; r += 1) {
      const filtered = (frontiers[r] ?? []).filter((cell) => grid[cell.row]?.[cell.col] === -1)
      frontiers[r] = filtered
      if (filtered.length > 0) {
        activeRegions.push(r)
      }
    }

    if (activeRegions.length === 0) {
      break
    }

    activeRegions.sort((a, b) => {
      const sizeA = regionSizes[a] ?? 0
      const sizeB = regionSizes[b] ?? 0
      const overflowPenaltyA = sizeA >= maxRegionTarget ? 10 : 0
      const overflowPenaltyB = sizeB >= maxRegionTarget ? 10 : 0
      const scoreA = sizeA + overflowPenaltyA + rng() * 1.8
      const scoreB = sizeB + overflowPenaltyB + rng() * 1.8
      return scoreA - scoreB
    })

    const chosenRegion = activeRegions[0]!
    const pool = frontiers[chosenRegion]!
    const pickIdx = Math.floor(rng() * pool.length)
    const picked = pool[pickIdx]!
    pool.splice(pickIdx, 1)

    if (grid[picked.row]?.[picked.col] !== -1) {
      continue
    }

    grid[picked.row]![picked.col] = chosenRegion
    regionSizes[chosenRegion] = (regionSizes[chosenRegion] ?? 0) + 1
    assignedCount += 1

    for (const [dr, dc] of ORTHOGONAL_DIRS) {
      const nr = picked.row + dr
      const nc = picked.col + dc
      if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize && grid[nr]?.[nc] === -1) {
        frontiers[chosenRegion]?.push({ row: nr, col: nc })
      }
    }
  }

  return grid
}

/**
 * Eliminates an alternate solution `altSolution` by moving one square `q in altSolution \ solution`
 * into an adjacent region while leaving `solution` untouched and keeping all regions connected.
 */
function disambiguateViaRegionBoundary(
  boardSize: number,
  regions: number[][],
  solutionKeys: ReadonlySet<string>,
  altSolution: readonly QueensCoordinate[],
  rng: () => number,
): boolean {
  const candidates = shuffleWithRng(
    altSolution.filter((cell) => !solutionKeys.has(toQueenCellKey(cell))),
    rng,
  )

  for (const cell of candidates) {
    const oldRegion = regions[cell.row]?.[cell.col]
    if (oldRegion === undefined) continue

    const neighborRegions = new Set<number>()
    for (const [dr, dc] of ORTHOGONAL_DIRS) {
      const nr = cell.row + dr
      const nc = cell.col + dc
      if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) continue
      const neighborRegion = regions[nr]?.[nc]
      if (neighborRegion !== undefined && neighborRegion !== oldRegion) {
        neighborRegions.add(neighborRegion)
      }
    }

    for (const newRegion of shuffleWithRng([...neighborRegions], rng)) {
      regions[cell.row]![cell.col] = newRegion
      if (areRegionsConnectedAndComplete(boardSize, regions).valid) {
        return true
      }
      regions[cell.row]![cell.col] = oldRegion
    }
  }

  return false
}

export function getQueensChallengeFingerprint(params: {
  readonly difficulty: QueensDifficulty
  readonly boardSize: QueensBoardSize
  readonly regions: readonly (readonly number[])[]
  readonly solution: readonly QueensCoordinate[]
}): string {
  const regionsFlat = params.regions.map((row) => row.join(',')).join('/')
  const solution = [...params.solution]
    .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col))
    .map(toQueenCellKey)
    .join(';')
  return `rq|${params.difficulty}|${params.boardSize}|R:${regionsFlat}|S:${solution}`
}

export function generateQueensPuzzle(params: {
  readonly difficulty: QueensDifficulty
  readonly levelNumber: number
  readonly seed: number
}): QueensPuzzle {
  const scaling = getQueensChallengeLevelScaling(params.difficulty, params.levelNumber)
  const baseRng = createMulberry32(params.seed)

  const maxPartitionTries = 64
  for (let attempt = 0; attempt < maxPartitionTries; attempt += 1) {
    const attemptSeed = ((params.seed ^ Math.imul(attempt + 1, 0x9e3779b1)) >>> 0) + attempt
    const rng = createMulberry32(attempt === 0 ? Math.floor(baseRng() * 0xffffffff) : attemptSeed)

    const solvedBase = solveRegionQueens(scaling.boardSize, undefined, {
      maxSolutions: 1,
      columnOrderForRow: (_row, cols) => shuffleWithRng(cols, rng),
    })

    const solution = solvedBase.solutions[0]
    if (!solution || solution.length !== scaling.boardSize) {
      continue
    }

    const regions = buildIrregularRegions(scaling.boardSize, solution, rng)

    if (scaling.boardSize >= 5) {
      const counts = new Array<number>(scaling.boardSize).fill(0)
      for (const row of regions) {
        for (const id of row) {
          counts[id] = (counts[id] ?? 0) + 1
        }
      }
      if (counts.some((c) => c < 2)) {
        continue
      }
    }

    const solutionKeys = new Set(solution.map(toQueenCellKey))

    const maxRefinements = scaling.boardSize >= 9 ? 20 : 12
    for (let fix = 0; fix < maxRefinements; fix += 1) {
      const recheck = solveRegionQueens(scaling.boardSize, regions, { maxSolutions: 2 })
      if (recheck.solutionCount === 1) {
        break
      }
      const alt = recheck.solutions.find((sol) =>
        sol.some((cell) => !solutionKeys.has(toQueenCellKey(cell))),
      )
      if (
        !alt ||
        !disambiguateViaRegionBoundary(scaling.boardSize, regions, solutionKeys, alt, rng)
      ) {
        break
      }
    }

    const fingerprint = getQueensChallengeFingerprint({
      difficulty: scaling.difficulty,
      boardSize: scaling.boardSize,
      regions,
      solution,
    })

    const puzzle: QueensPuzzle = {
      id: `queens-${scaling.difficulty}-l${scaling.levelNumber}-${(params.seed >>> 0).toString(36)}`,
      fingerprint,
      difficulty: scaling.difficulty,
      difficultyLabel: scaling.difficultyLabel,
      levelNumber: scaling.levelNumber,
      boardSize: scaling.boardSize,
      regions,
      solution,
    }

    const validation = validateQueensPuzzle(puzzle)
    if (validation.valid) {
      return puzzle
    }
  }

  throw new Error(
    `Failed to generate unique-solution Region Queens puzzle for ${scaling.difficulty} level ${scaling.levelNumber}.`,
  )
}
