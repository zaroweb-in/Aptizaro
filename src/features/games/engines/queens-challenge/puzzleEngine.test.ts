import { describe, expect, it } from 'vitest'
import {
  getQueensChallengeLevelScaling,
  QUEENS_DIFFICULTY_ORDER,
} from '@/features/games/services/difficultyScalingEngine'
import { generateQueensPuzzle } from './generator'
import { generateQueensChallengeLevelPuzzle } from './levels'
import {
  countConflictsForCandidate,
  evaluateQueensBoard,
  findQueensConflicts,
  solveRegionQueens,
} from './solver'
import type { QueensPuzzle } from './types'
import { areRegionsConnectedAndComplete, validateQueensPuzzle } from './validator'

const TEST_REGIONS_4X4: readonly (readonly number[])[] = [
  [0, 0, 1, 1],
  [0, 2, 1, 1],
  [2, 2, 3, 1],
  [2, 3, 3, 3],
]

describe('Region Queens puzzle engine (empty board, no blocked cells)', () => {
  it('scales board sizes cleanly across Easy, Medium, Hard, and Expert without locked queens or blocked cells', () => {
    expect(getQueensChallengeLevelScaling('easy', 1).boardSize).toBe(4)
    expect(getQueensChallengeLevelScaling('easy', 4).boardSize).toBe(5)
    expect(getQueensChallengeLevelScaling('medium', 1).boardSize).toBe(5)
    expect(getQueensChallengeLevelScaling('medium', 3).boardSize).toBe(6)
    expect(getQueensChallengeLevelScaling('hard', 1).boardSize).toBe(7)
    expect(getQueensChallengeLevelScaling('hard', 4).boardSize).toBe(8)
    expect(getQueensChallengeLevelScaling('expert', 1).boardSize).toBe(8)
    expect(getQueensChallengeLevelScaling('expert', 6).boardSize).toBe(10)
  })

  it('detects row, column, region, and diagonal conflicts independently and highlights attacked cells', () => {
    const rowConflict = findQueensConflicts(
      [
        { row: 0, col: 0 },
        { row: 0, col: 3 },
      ],
      4,
      TEST_REGIONS_4X4,
    )
    expect(rowConflict.conflicts.map((c) => c.axis)).toContain('row')
    expect(rowConflict.conflictingKeys).toEqual(['0,0', '0,3'])

    const colConflict = findQueensConflicts(
      [
        { row: 0, col: 1 },
        { row: 3, col: 1 },
      ],
      4,
      TEST_REGIONS_4X4,
    )
    expect(colConflict.conflicts.map((c) => c.axis)).toContain('column')

    const regionOnlyConflict = findQueensConflicts(
      [
        { row: 0, col: 2 },
        { row: 2, col: 3 },
      ],
      4,
      TEST_REGIONS_4X4,
    )
    expect(regionOnlyConflict.conflicts).toHaveLength(1)
    expect(regionOnlyConflict.conflicts[0]?.axis).toBe('region')
    expect(regionOnlyConflict.conflictingKeys).toEqual(['0,2', '2,3'])
    expect(regionOnlyConflict.threatenedKeys).toEqual(
      expect.arrayContaining(['0,2', '0,3', '1,2', '1,3', '2,3']),
    )

    const diagConflict = findQueensConflicts(
      [
        { row: 0, col: 0 },
        { row: 2, col: 2 },
      ],
      4,
      TEST_REGIONS_4X4,
    )
    expect(diagConflict.conflicts.map((c) => c.axis)).toContain('diagonal')
    expect(diagConflict.threatenedKeys).toEqual(
      expect.arrayContaining(['0,0', '1,1', '2,2', '3,3']),
    )
  })

  it('counts candidate conflicts against existing queens using all four rules', () => {
    const existing = [{ row: 0, col: 2 }]
    expect(countConflictsForCandidate({ row: 2, col: 3 }, existing, TEST_REGIONS_4X4)).toBe(1)
    expect(countConflictsForCandidate({ row: 2, col: 0 }, existing, TEST_REGIONS_4X4)).toBe(1)
    expect(countConflictsForCandidate({ row: 1, col: 0 }, existing, TEST_REGIONS_4X4)).toBe(0)
  })

  it('rejects disconnected regions and out-of-bounds queens cleanly', () => {
    const disconnected: readonly (readonly number[])[] = [
      [0, 1, 1, 1],
      [2, 2, 3, 0],
      [2, 2, 3, 3],
      [2, 3, 3, 3],
    ]
    expect(areRegionsConnectedAndComplete(4, disconnected).valid).toBe(false)

    const evalOutOfBounds = evaluateQueensBoard(4, [{ row: 4, col: 0 }], TEST_REGIONS_4X4)
    expect(evalOutOfBounds.isValid).toBe(false)
    expect(evalOutOfBounds.hasOutOfBounds).toBe(true)

    const mockPuzzle = generateQueensPuzzle({ difficulty: 'easy', levelNumber: 1, seed: 9191 })
    const corrupted: QueensPuzzle = {
      ...mockPuzzle,
      regions: disconnected,
    }
    expect(validateQueensPuzzle(corrupted).valid).toBe(false)
  })

  it('generates deterministic, connected, unique-solution puzzles with zero locked queens and zero blocked cells across Easy..Expert', () => {
    for (const difficulty of QUEENS_DIFFICULTY_ORDER) {
      for (const levelNumber of [1, 3, 6]) {
        const puzzleA = generateQueensPuzzle({
          difficulty,
          levelNumber,
          seed: 777000 + levelNumber,
        })
        const puzzleB = generateQueensPuzzle({
          difficulty,
          levelNumber,
          seed: 777000 + levelNumber,
        })

        expect(puzzleA.fingerprint).toBe(puzzleB.fingerprint)
        expect('lockedQueens' in puzzleA).toBe(false)
        expect('blockedCells' in puzzleA).toBe(false)
        expect(areRegionsConnectedAndComplete(puzzleA.boardSize, puzzleA.regions).valid).toBe(true)
        expect(validateQueensPuzzle(puzzleA).valid).toBe(true)

        const solved = solveRegionQueens(puzzleA.boardSize, puzzleA.regions, { maxSolutions: 2 })
        expect(solved.solvable).toBe(true)
        expect(solved.solutionCount).toBe(1)
      }
    }
  })

  it('avoids repeating recent puzzle fingerprints across sequential rounds', () => {
    const seen = new Set<string>()
    for (let level = 1; level <= 6; level += 1) {
      const puzzle = generateQueensChallengeLevelPuzzle('medium', level, seen)
      expect(seen.has(puzzle.fingerprint)).toBe(false)
      seen.add(puzzle.fingerprint)
      expect(validateQueensPuzzle(puzzle).valid).toBe(true)
    }
  })
})
