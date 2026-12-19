import {
  applyMotionMove,
  cloneMotionBoard,
  isBoardSolved,
} from '@/features/games/engines/motion-challenge/engine'
import {
  analyzeMotionSolutionComplexity,
  getMotionChallengeFingerprint,
  type MotionSolutionComplexity,
} from '@/features/games/engines/motion-challenge/generator'
import {
  MOTION_GRID_SIZE,
  type MotionBoardState,
  type MotionChallengePuzzle,
  type MotionMove,
} from '@/features/games/engines/motion-challenge/types'
import type {
  MotionChallengeLevelScaling,
  RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import rawBank from './practice/motion-bank.txt?raw'
import { formatRecord, readBank, replay, tier, type MotionBankRecord } from './practice/motion.mjs'

const ACTIVE_CAMPAIGN_COUNT = 180
const MAX_RECENT_HISTORY = 40
const RECENT_STORAGE_PREFIX = 'az.motion.timed.recent.v1'

interface IndexedTimedEntry {
  readonly record: MotionBankRecord
  readonly exactFingerprint: string
  readonly canonicalKey: string
  readonly optimalMoves: number
  readonly levelNumber: number
  readonly difficultyLabel: 'Easy' | 'Medium' | 'Hard' | 'Expert'
  readonly complexity: MotionSolutionComplexity
  puzzle: MotionChallengePuzzle | null
}

let cachedActiveEntries: readonly IndexedTimedEntry[] | null = null
let cachedExactToCanonical: ReadonlyMap<string, string> | null = null

/**
 * Computes a dihedral-invariant (4 rotations x 2 reflections) and
 * block-relabeling-invariant canonical string for a 6x6 Motion Challenge board.
 */
export function computeCanonicalBoardKey(board: MotionBoardState): string {
  const size = MOTION_GRID_SIZE
  const base: string[] = Array.from({ length: size * size }, () => '.')

  for (const wall of board.walls) {
    base[wall.row * size + wall.col] = '#'
  }
  base[board.target.row * size + board.target.col] = '*'
  for (const block of board.blocks) {
    for (let i = 0; i < block.length; i += 1) {
      const r = block.orientation === 'vertical' ? block.row + i : block.row
      const c = block.orientation === 'horizontal' ? block.col + i : block.col
      base[r * size + c] = `B:${block.id}`
    }
  }
  base[board.ball.row * size + board.ball.col] =
    board.ball.row === board.target.row && board.ball.col === board.target.col ? '@' : 'R'

  let best = ''
  for (let flip = 0; flip < 2; flip += 1) {
    for (let rot = 0; rot < 4; rot += 1) {
      const labelMap = new Map<string, string>()
      let nextLabelCode = 97 // 'a'
      const chars: string[] = []

      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          let sr = r
          let sc = flip === 1 ? size - 1 - c : c
          if (rot === 1) {
            const tr = size - 1 - sc
            const tc = sr
            sr = tr
            sc = tc
          } else if (rot === 2) {
            sr = size - 1 - sr
            sc = size - 1 - sc
          } else if (rot === 3) {
            const tr = sc
            const tc = size - 1 - sr
            sr = tr
            sc = tc
          }

          const token = base[sr * size + sc] ?? '.'
          if (token.startsWith('B:')) {
            let mapped = labelMap.get(token)
            if (!mapped) {
              mapped = String.fromCharCode(nextLabelCode)
              nextLabelCode += 1
              labelMap.set(token, mapped)
            }
            chars.push(mapped)
          } else {
            chars.push(token)
          }
        }
      }

      const candidate = chars.join('')
      if (best === '' || candidate < best) {
        best = candidate
      }
    }
  }

  return best
}

function buildPuzzleFromEntry(entry: IndexedTimedEntry): MotionChallengePuzzle {
  if (entry.puzzle) return entry.puzzle

  const formatted = formatRecord(entry.record)
  const replayed = replay(entry.record)
  const initialBoard = cloneMotionBoard(formatted.initialBoard)
  const solutionPath: MotionMove[] = []
  const solutionStates: MotionBoardState[] = [cloneMotionBoard(initialBoard)]

  let cursor = cloneMotionBoard(initialBoard)
  for (const step of replayed.steps) {
    const applied = applyMotionMove(cursor, step)
    if (!applied.moved) {
      throw new Error(`Invalid replay move in bank record ${entry.record.id}`)
    }
    solutionPath.push(step)
    solutionStates.push(cloneMotionBoard(applied.board))
    cursor = applied.board
  }

  if (!isBoardSolved(cursor)) {
    throw new Error(`Bank record ${entry.record.id} replay did not reach goal`)
  }

  const puzzle: MotionChallengePuzzle = {
    puzzleId: formatted.puzzleId,
    fingerprint: entry.exactFingerprint,
    levelNumber: entry.levelNumber,
    initialBoard,
    optimalMoves: solutionPath.length,
    solutionPath,
    solutionStates,
    explanation: `Verified ${entry.difficultyLabel.toLowerCase()} puzzle (${entry.record.id}) — optimal solution in ${solutionPath.length} moves.`,
  }

  entry.puzzle = puzzle
  return puzzle
}

function getActiveEntries(): readonly IndexedTimedEntry[] {
  if (cachedActiveEntries) return cachedActiveEntries

  const allRecords = readBank(rawBank)
  // Strictly use the 180 active campaign boards (L001-L180).
  // Excludes the 12 saved originals (V009-V078) and 71 screenshot references (S01-S71).
  const activeRecords = allRecords
    .slice(0, ACTIVE_CAMPAIGN_COUNT)
    .filter((record) => record.id.startsWith('L'))

  const exactMap = new Map<string, string>()
  const entries: IndexedTimedEntry[] = activeRecords.map((record) => {
    const formatted = formatRecord(record)
    const replayed = replay(record)
    const levelNumber = Number(record.id.slice(1))
    const exactFingerprint = getMotionChallengeFingerprint({
      initialBoard: formatted.initialBoard,
    })
    const canonicalKey = computeCanonicalBoardKey(formatted.initialBoard)
    exactMap.set(exactFingerprint, canonicalKey)
    const complexity = analyzeMotionSolutionComplexity(formatted.initialBoard, replayed.steps)

    return {
      record,
      exactFingerprint,
      canonicalKey,
      optimalMoves: complexity.optimalMoves,
      levelNumber,
      difficultyLabel: tier(levelNumber),
      complexity,
      puzzle: null,
    }
  })

  cachedActiveEntries = entries
  cachedExactToCanonical = exactMap
  return cachedActiveEntries
}

function resolveToCanonicalKey(key: string): string {
  if (!cachedExactToCanonical) {
    getActiveEntries()
  }
  return cachedExactToCanonical?.get(key) ?? key
}

export function getActiveTimedBank(): readonly MotionBankRecord[] {
  return getActiveEntries().map((entry) => entry.record)
}

export function getActiveTimedBankPuzzles(): readonly MotionChallengePuzzle[] {
  return getActiveEntries().map((entry) => buildPuzzleFromEntry(entry))
}

function getRecentStorageKey(userId?: string | null): string {
  const normalized = userId?.trim()
  return normalized ? `${RECENT_STORAGE_PREFIX}.${normalized}` : RECENT_STORAGE_PREFIX
}

export function readTimedRecentKeys(userId?: string | null): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(getRecentStorageKey(userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.length > 0)
      .slice(-MAX_RECENT_HISTORY)
  } catch {
    return []
  }
}

export function recordTimedRecentKey(keyOrFingerprint: string, userId?: string | null): void {
  if (typeof window === 'undefined' || !keyOrFingerprint) return
  try {
    const canonicalKey = resolveToCanonicalKey(keyOrFingerprint)
    const existing = readTimedRecentKeys(userId).filter((key) => key !== canonicalKey)
    existing.push(canonicalKey)
    const bounded = existing.slice(-MAX_RECENT_HISTORY)
    window.localStorage.setItem(getRecentStorageKey(userId), JSON.stringify(bounded))
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}

function shuffleInPlace<T>(items: T[], randomFn: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1))
    const temp = items[i]!
    items[i] = items[j]!
    items[j] = temp
  }
  return items
}

function matchesScalingConstraints(
  entry: IndexedTimedEntry,
  scaling: MotionChallengeLevelScaling,
): boolean {
  const c = entry.complexity
  return (
    c.optimalMoves >= scaling.minOptimalMoves &&
    c.optimalMoves <= scaling.maxOptimalMoves &&
    c.ballMoves >= scaling.minBallMoves &&
    c.ballTurns >= scaling.minBallTurns &&
    c.blockMoves >= scaling.minBlockMoves &&
    c.distinctBlocksMoved >= scaling.minDistinctBlocksMoved
  )
}

function matchesDifficultyBand(
  entry: IndexedTimedEntry,
  difficulty: RoundDifficulty,
  levelNumber: number,
): boolean {
  if (difficulty === 'easy') {
    // Keep timed round starts engaging (>= 4 moves) while staying approachable.
    if (levelNumber <= 2) return entry.optimalMoves >= 4 && entry.optimalMoves <= 6
    return entry.optimalMoves >= 4 && entry.optimalMoves <= 7
  }
  if (difficulty === 'medium') {
    return entry.optimalMoves >= 8 && entry.optimalMoves <= 10
  }
  // 'hard': include Hard (11-13) first, expanding to Expert (14-20) as levels rise.
  if (levelNumber >= 5) {
    return entry.optimalMoves >= 11 && entry.optimalMoves <= 20
  }
  return entry.optimalMoves >= 11 && entry.optimalMoves <= 14
}

export function selectTimedBankPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
  difficulty: RoundDifficulty = 'easy',
  options?: {
    recentKeys?: readonly string[]
    userId?: string | null
    randomFn?: () => number
    scaling?: MotionChallengeLevelScaling
  },
): MotionChallengePuzzle | null {
  const entries = getActiveEntries()
  if (entries.length === 0) return null

  const randomFn = options?.randomFn ?? Math.random
  const excludedCanonicalInRun = new Set(runFingerprints.map(resolveToCanonicalKey))
  const recentSet = new Set(
    (options?.recentKeys ?? readTimedRecentKeys(options?.userId)).map(resolveToCanonicalKey),
  )

  const scalingEntries = options?.scaling
    ? entries.filter((entry) => matchesScalingConstraints(entry, options.scaling!))
    : []

  const bandEntries = entries.filter((entry) =>
    matchesDifficultyBand(entry, difficulty, levelNumber),
  )
  const broadenedBand =
    difficulty === 'easy'
      ? entries.filter((entry) => entry.optimalMoves >= 4 && entry.optimalMoves <= 7)
      : difficulty === 'medium'
        ? entries.filter((entry) => entry.optimalMoves >= 8 && entry.optimalMoves <= 10)
        : entries.filter((entry) => entry.optimalMoves >= 11)

  const candidatePools: IndexedTimedEntry[][] = [
    ...(scalingEntries.length > 0
      ? [
          scalingEntries.filter(
            (entry) =>
              !excludedCanonicalInRun.has(entry.canonicalKey) && !recentSet.has(entry.canonicalKey),
          ),
          scalingEntries.filter((entry) => !excludedCanonicalInRun.has(entry.canonicalKey)),
        ]
      : []),
    bandEntries.filter(
      (entry) =>
        !excludedCanonicalInRun.has(entry.canonicalKey) && !recentSet.has(entry.canonicalKey),
    ),
    broadenedBand.filter(
      (entry) =>
        !excludedCanonicalInRun.has(entry.canonicalKey) && !recentSet.has(entry.canonicalKey),
    ),
    bandEntries.filter((entry) => !excludedCanonicalInRun.has(entry.canonicalKey)),
    broadenedBand.filter((entry) => !excludedCanonicalInRun.has(entry.canonicalKey)),
    entries.filter(
      (entry) =>
        !excludedCanonicalInRun.has(entry.canonicalKey) && !recentSet.has(entry.canonicalKey),
    ),
    entries.filter((entry) => !excludedCanonicalInRun.has(entry.canonicalKey)),
    // Refill gracefully only after every unique canonical board is exhausted in one session.
    broadenedBand.length > 0 ? broadenedBand : [...entries],
  ]

  for (const pool of candidatePools) {
    if (pool.length === 0) continue
    const shuffled = shuffleInPlace([...pool], randomFn)
    for (const candidate of shuffled) {
      try {
        return buildPuzzleFromEntry(candidate)
      } catch {
        // Skip any unexpectedly invalid record and try the next candidate.
      }
    }
  }

  return null
}

export const MOTION_TIMED_MAX_RECENT_HISTORY = MAX_RECENT_HISTORY
