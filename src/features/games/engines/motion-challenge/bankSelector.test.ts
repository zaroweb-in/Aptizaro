import { afterEach, describe, expect, it } from 'vitest'
import {
  MOTION_TIMED_MAX_RECENT_HISTORY,
  computeCanonicalBoardKey,
  getActiveTimedBank,
  getActiveTimedBankPuzzles,
  readTimedRecentKeys,
  recordTimedRecentKey,
  selectTimedBankPuzzle,
} from '@/features/games/engines/motion-challenge/bankSelector'
import { isBoardSolved } from '@/features/games/engines/motion-challenge/engine'
import { generateMotionChallengeLevelPuzzle } from '@/features/games/engines/motion-challenge/levels'
import {
  MOTION_GRID_SIZE,
  type MotionBoardState,
} from '@/features/games/engines/motion-challenge/types'

function rotate90Clockwise(board: MotionBoardState): MotionBoardState {
  const n = MOTION_GRID_SIZE
  return {
    ball: { row: board.ball.col, col: n - 1 - board.ball.row },
    target: { row: board.target.col, col: n - 1 - board.target.row },
    walls: board.walls.map((w) => ({ row: w.col, col: n - 1 - w.row })),
    blocks: board.blocks.map((b) => {
      if (b.orientation === 'horizontal') {
        return {
          ...b,
          id: `rot_${b.id}`,
          row: b.col,
          col: n - 1 - b.row,
          orientation: 'vertical',
        }
      }
      return {
        ...b,
        id: `rot_${b.id}`,
        row: b.col,
        col: n - 1 - (b.row + b.length - 1),
        orientation: 'horizontal',
      }
    }),
  }
}

function mirrorHorizontal(board: MotionBoardState): MotionBoardState {
  const n = MOTION_GRID_SIZE
  return {
    ball: { row: board.ball.row, col: n - 1 - board.ball.col },
    target: { row: board.target.row, col: n - 1 - board.target.col },
    walls: board.walls.map((w) => ({ row: w.row, col: n - 1 - w.col })),
    blocks: board.blocks.map((b) => ({
      ...b,
      id: `mir_${b.id}`,
      col: b.orientation === 'horizontal' ? n - 1 - (b.col + b.length - 1) : n - 1 - b.col,
    })),
  }
}

describe('Motion Challenge timed bank selector', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('loads exactly 180 active campaign boards and excludes archived V originals and S screenshots', () => {
    const active = getActiveTimedBank()
    expect(active).toHaveLength(180)
    expect(active.every((r) => /^L\d{3}$/.test(r.id))).toBe(true)
    expect(active.some((r) => r.id.startsWith('V'))).toBe(false)
    expect(active.some((r) => r.id.startsWith('S'))).toBe(false)
  })

  it('converts every active board into a verified solvable MotionChallengePuzzle', () => {
    const puzzles = getActiveTimedBankPuzzles()
    expect(puzzles).toHaveLength(180)

    const uniqueCanonical = new Set<string>()
    for (const puzzle of puzzles) {
      expect(puzzle.optimalMoves).toBeGreaterThanOrEqual(2)
      expect(puzzle.solutionPath).toHaveLength(puzzle.optimalMoves)
      expect(puzzle.solutionStates).toHaveLength(puzzle.optimalMoves + 1)
      expect(isBoardSolved(puzzle.solutionStates[puzzle.solutionStates.length - 1]!)).toBe(true)
      uniqueCanonical.add(computeCanonicalBoardKey(puzzle.initialBoard))
    }

    expect(uniqueCanonical.size).toBeGreaterThanOrEqual(170)
  })

  it('computes identical canonical keys under rotation, reflection, and block relabeling', () => {
    const sample = getActiveTimedBankPuzzles()[0]!.initialBoard
    const baseKey = computeCanonicalBoardKey(sample)
    expect(computeCanonicalBoardKey(rotate90Clockwise(sample))).toBe(baseKey)
    expect(computeCanonicalBoardKey(mirrorHorizontal(sample))).toBe(baseKey)
    expect(computeCanonicalBoardKey(rotate90Clockwise(mirrorHorizontal(sample)))).toBe(baseKey)
  })

  it('selects 24 sequential rounds with zero canonical duplicates inside one session', () => {
    const seenFingerprints = new Set<string>()
    const seenCanonical = new Set<string>()
    const difficulties = ['easy', 'medium', 'hard'] as const

    for (let round = 1; round <= 24; round += 1) {
      const difficulty = difficulties[(round - 1) % difficulties.length]!
      const selected = selectTimedBankPuzzle(round, [...seenFingerprints], difficulty)
      expect(selected).not.toBeNull()
      const canonical = computeCanonicalBoardKey(selected!.initialBoard)
      expect(seenCanonical.has(canonical)).toBe(false)
      seenFingerprints.add(selected!.fingerprint)
      seenCanonical.add(canonical)
    }

    expect(seenCanonical.size).toBe(24)
  })

  it('maps difficulty bands to verified optimal-move ranges', () => {
    const easy = selectTimedBankPuzzle(1, [], 'easy', { recentKeys: [] })
    const medium = selectTimedBankPuzzle(3, [], 'medium', { recentKeys: [] })
    const hard = selectTimedBankPuzzle(6, [], 'hard', { recentKeys: [] })

    expect(easy!.optimalMoves).toBeGreaterThanOrEqual(4)
    expect(easy!.optimalMoves).toBeLessThanOrEqual(7)
    expect(medium!.optimalMoves).toBeGreaterThanOrEqual(8)
    expect(medium!.optimalMoves).toBeLessThanOrEqual(10)
    expect(hard!.optimalMoves).toBeGreaterThanOrEqual(11)
    expect(hard!.optimalMoves).toBeLessThanOrEqual(20)
  })

  it('keeps cross-session recent history bounded per user', () => {
    for (let i = 0; i < MOTION_TIMED_MAX_RECENT_HISTORY + 15; i += 1) {
      recordTimedRecentKey(`key-${i}`, 'user-abc')
    }

    const stored = readTimedRecentKeys('user-abc')
    expect(stored).toHaveLength(MOTION_TIMED_MAX_RECENT_HISTORY)
    expect(stored[0]).toBe('key-15')
    expect(stored[stored.length - 1]).toBe(`key-${MOTION_TIMED_MAX_RECENT_HISTORY + 14}`)
    expect(readTimedRecentKeys('other-user')).toEqual([])
  })

  it('wires generateMotionChallengeLevelPuzzle directly to the verified 180-level bank', () => {
    const bundle = generateMotionChallengeLevelPuzzle(1, [], 'easy', 'user-xyz')
    expect(bundle.puzzle.puzzleId).toMatch(/^MC-/)
    expect(bundle.puzzle.optimalMoves).toBeGreaterThanOrEqual(bundle.scaling.minOptimalMoves)
    expect(bundle.puzzle.optimalMoves).toBeLessThanOrEqual(bundle.scaling.maxOptimalMoves)
    expect(
      isBoardSolved(bundle.puzzle.solutionStates[bundle.puzzle.solutionStates.length - 1]!),
    ).toBe(true)
  })
})
