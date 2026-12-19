import { describe, expect, it } from 'vitest'
import {
  getQueensChallengeLevelScaling,
  QUEENS_DIFFICULTY_ORDER,
} from '@/features/games/services/difficultyScalingEngine'
import { generateQueensPuzzle } from './generator'
import { generateQueensChallengeLevelPuzzle } from './levels'
import {
  analyzeQueensHint,
  countConflictsForCandidate,
  evaluateQueensBoard,
  findQueensConflicts,
  solveRegionQueens,
  solveRegionQueensWithFixedQueens,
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
    expect(getQueensChallengeLevelScaling('easy', 7).boardSize).toBe(6)
    expect(getQueensChallengeLevelScaling('medium', 1).boardSize).toBe(5)
    expect(getQueensChallengeLevelScaling('medium', 3).boardSize).toBe(6)
    expect(getQueensChallengeLevelScaling('medium', 6).boardSize).toBe(7)
    expect(getQueensChallengeLevelScaling('hard', 1).boardSize).toBe(7)
    expect(getQueensChallengeLevelScaling('hard', 4).boardSize).toBe(8)
    expect(getQueensChallengeLevelScaling('hard', 7).boardSize).toBe(9)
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

  it('analyzes hints accurately for valid partial boards, genuine conflicts, dead-ends, and completed boards', () => {
    const puzzle = generateQueensPuzzle({ difficulty: 'easy', levelNumber: 1, seed: 4242 })
    const [firstSol, secondSol] = puzzle.solution
    expect(firstSol).toBeDefined()
    expect(secondSol).toBeDefined()

    // 1. Valid partial board -> suggests a compatible next cell, never marks existing queen wrong
    const partialHint = analyzeQueensHint({
      boardSize: puzzle.boardSize,
      regions: puzzle.regions,
      playerQueens: [firstSol!],
      referenceSolution: puzzle.solution,
    })
    expect(partialHint.kind).toBe('suggestion')
    expect(partialHint.cell).not.toBeNull()
    expect(countConflictsForCandidate(partialHint.cell!, [firstSol!], puzzle.regions)).toBe(0)
    expect(
      solveRegionQueensWithFixedQueens(puzzle.boardSize, puzzle.regions, [
        firstSol!,
        partialHint.cell!,
      ]),
    ).not.toBeNull()
    expect(partialHint.message.toLowerCase()).not.toContain('conflict')

    // 2. Complete board -> no placement suggestion
    const completeHint = analyzeQueensHint({
      boardSize: puzzle.boardSize,
      regions: puzzle.regions,
      playerQueens: puzzle.solution,
      referenceSolution: puzzle.solution,
    })
    expect(completeHint.kind).toBe('complete')
    expect(completeHint.cell).toBeNull()

    // 3. Genuine pairwise conflict -> identifies only the conflicting queen & axis
    const conflictingQueen = {
      row: firstSol!.row,
      col: (firstSol!.col + 1) % puzzle.boardSize,
    }
    const conflictHint = analyzeQueensHint({
      boardSize: puzzle.boardSize,
      regions: puzzle.regions,
      playerQueens: [firstSol!, secondSol!, conflictingQueen],
      referenceSolution: puzzle.solution,
    })
    expect(conflictHint.kind).toBe('conflict')
    expect(conflictHint.cellKey).toBe(`${conflictingQueen.row},${conflictingQueen.col}`)
    expect(conflictHint.message.toLowerCase()).toContain('row')
    const evalState = evaluateQueensBoard(
      puzzle.boardSize,
      [firstSol!, secondSol!, conflictingQueen],
      puzzle.regions,
    )
    expect(evalState.conflictingKeys).not.toContain(`${secondSol!.row},${secondSol!.col}`)

    // 4. Conflict-free dead-end (off-solution queen that blocks full N-queen completion)
    const solutionKeys = new Set(puzzle.solution.map((c) => `${c.row},${c.col}`))
    let offSolutionQueen: { row: number; col: number } | null = null
    for (let r = 0; r < puzzle.boardSize; r += 1) {
      for (let c = 0; c < puzzle.boardSize; c += 1) {
        if (!solutionKeys.has(`${r},${c}`)) {
          offSolutionQueen = { row: r, col: c }
          break
        }
      }
      if (offSolutionQueen) break
    }
    expect(offSolutionQueen).not.toBeNull()
    const deadEndHint = analyzeQueensHint({
      boardSize: puzzle.boardSize,
      regions: puzzle.regions,
      playerQueens: [offSolutionQueen!],
      referenceSolution: puzzle.solution,
    })
    expect(deadEndHint.kind).toBe('dead-end')
    expect(deadEndHint.cellKey).toBe(`${offSolutionQueen!.row},${offSolutionQueen!.col}`)
    expect(deadEndHint.message.toLowerCase()).toContain('conflict-free')
  })
})
