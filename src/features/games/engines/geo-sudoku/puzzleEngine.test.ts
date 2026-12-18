import { beforeEach, describe, expect, it } from 'vitest'
import {
  generateGeoSudokuPuzzle,
  refineGridToMaxClues,
} from '@/features/games/engines/geo-sudoku/generator'
import { generateGeoSudokuLevelPuzzle } from '@/features/games/engines/geo-sudoku/levels'
import type { GeoSudokuPuzzle } from '@/features/games/engines/geo-sudoku/types'
import {
  analyzeGeoSudokuComplexity,
  countGeoSudokuSolutions,
  isValidLatinSquare,
  validateGeoSudokuPuzzle,
} from '@/features/games/engines/geo-sudoku/validator'
import { GEO_SUDOKU_DIFFICULTIES } from '@/features/games/services/difficultyScalingEngine'
import { clearGameProgress } from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'
import { generateUniqueValidatedPuzzle } from '@/features/games/services/puzzleUniquenessValidator'

describe('Geo Sudoku Latin square generator, endless levels & validator', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  it('validates row and column uniqueness on Latin squares and rejects invalid grids', () => {
    const symbols = ['circle', 'triangle', 'square', 'diamond'] as const

    const validSquare = [
      ['circle', 'triangle', 'square', 'diamond'],
      ['triangle', 'square', 'diamond', 'circle'],
      ['square', 'diamond', 'circle', 'triangle'],
      ['diamond', 'circle', 'triangle', 'square'],
    ] as const
    expect(isValidLatinSquare(validSquare, symbols)).toBe(true)

    const duplicateInRow = [
      ['circle', 'circle', 'square', 'diamond'],
      ['triangle', 'square', 'diamond', 'circle'],
      ['square', 'diamond', 'circle', 'triangle'],
      ['diamond', 'triangle', 'triangle', 'square'],
    ] as const
    expect(isValidLatinSquare(duplicateInRow, symbols)).toBe(false)

    const duplicateInColumn = [
      ['circle', 'triangle', 'square', 'diamond'],
      ['circle', 'square', 'diamond', 'triangle'],
      ['square', 'diamond', 'circle', 'triangle'],
      ['diamond', 'circle', 'triangle', 'square'],
    ] as const
    expect(isValidLatinSquare(duplicateInColumn, symbols)).toBe(false)
  })

  it('generates valid, uniquely solvable 6x6 puzzles across Easy, Medium, Hard, and Expert with distinct clue density and logical complexity', () => {
    const seenFingerprints = new Set<string>()
    const clueCountsByDifficulty: Record<string, number> = {}

    for (const difficulty of GEO_SUDOKU_DIFFICULTIES) {
      const { puzzle, scaling } = generateGeoSudokuLevelPuzzle(
        1,
        Array.from(seenFingerprints),
        difficulty,
      )
      expect(puzzle.gridSize).toBe(6)
      expect(validateGeoSudokuPuzzle(puzzle)).toEqual({ valid: true })
      expect(isValidLatinSquare(puzzle.solutionGrid, puzzle.symbolPool)).toBe(true)
      expect(puzzle.choices).toContain(puzzle.correctAnswer)
      expect(new Set(puzzle.choices).size).toBe(scaling.choiceCount)

      const { solutionCount, firstSolution } = countGeoSudokuSolutions(
        puzzle.puzzleGrid,
        puzzle.symbolPool,
        2,
      )
      expect(solutionCount).toBe(1)
      expect(firstSolution?.[puzzle.targetRow]?.[puzzle.targetCol]).toBe(puzzle.correctAnswer)

      const complexity = analyzeGeoSudokuComplexity(
        puzzle.puzzleGrid,
        puzzle.symbolPool,
        puzzle.targetRow,
        puzzle.targetCol,
      )
      clueCountsByDifficulty[difficulty] = complexity.clueCount

      if (difficulty === 'easy') {
        expect(complexity.clueCount).toBeGreaterThanOrEqual(20)
        expect(complexity.clueCount).toBeLessThanOrEqual(24)
        expect(complexity.initialTargetCandidates).toBe(1)
      } else if (difficulty === 'medium') {
        expect(complexity.clueCount).toBeGreaterThanOrEqual(15)
        expect(complexity.clueCount).toBeLessThanOrEqual(18)
        expect(complexity.initialTargetCandidates).toBeGreaterThanOrEqual(2)
        expect(complexity.deductionSteps).toBeGreaterThanOrEqual(2)
      } else if (difficulty === 'hard') {
        expect(complexity.clueCount).toBeGreaterThanOrEqual(11)
        expect(complexity.clueCount).toBeLessThanOrEqual(14)
        expect(complexity.initialTargetCandidates).toBeGreaterThanOrEqual(2)
        expect(complexity.deductionSteps).toBeGreaterThanOrEqual(5)
      } else {
        expect(complexity.clueCount).toBeGreaterThanOrEqual(8)
        expect(complexity.clueCount).toBeLessThanOrEqual(10)
        expect(complexity.initialTargetCandidates).toBeGreaterThanOrEqual(3)
      }

      seenFingerprints.add(puzzle.fingerprint)
    }

    expect(seenFingerprints.size).toBe(GEO_SUDOKU_DIFFICULTIES.length)
    expect(clueCountsByDifficulty.easy!).toBeGreaterThan(clueCountsByDifficulty.medium!)
    expect(clueCountsByDifficulty.medium!).toBeGreaterThan(clueCountsByDifficulty.hard!)
    expect(clueCountsByDifficulty.hard!).toBeGreaterThan(clueCountsByDifficulty.expert!)

    // Fresh puzzle generation on replay
    const runA = generateGeoSudokuLevelPuzzle(1, [], 'medium')
    const runB = generateGeoSudokuLevelPuzzle(1, [runA.puzzle.fingerprint], 'medium')
    expect(runB.puzzle.puzzleId).not.toBe(runA.puzzle.puzzleId)
    expect(runB.puzzle.fingerprint).not.toBe(runA.puzzle.fingerprint)
  })

  it('rejects invalid, ambiguous, or tampered puzzles', () => {
    const basePuzzle = generateGeoSudokuPuzzle({
      levelNumber: 1,
      difficultyBand: 'very-easy',
      gridSize: 4,
      rowCluesCount: 2,
      extraMaskedCount: 1,
      choiceCount: 4,
      seed: 999,
    })

    // Build a genuinely ambiguous 4x4 grid where swapping two symbols yields 2 valid Latin squares
    const ambiguousGrid = basePuzzle.solutionGrid.map((row) => [...row]) as (
      | typeof basePuzzle.correctAnswer
      | null
    )[][]
    const s0 = ambiguousGrid[0]![0]!
    const s1 = ambiguousGrid[0]![1]!
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        if (ambiguousGrid[r]![c] === s0 || ambiguousGrid[r]![c] === s1) {
          ambiguousGrid[r]![c] = null
        }
      }
    }
    const ambiguousPuzzle: GeoSudokuPuzzle = { ...basePuzzle, puzzleGrid: ambiguousGrid }
    expect(validateGeoSudokuPuzzle(ambiguousPuzzle).valid).toBe(false)

    const wrongChoices = basePuzzle.symbolPool.filter((sym) => sym !== basePuzzle.correctAnswer)
    const missingAnswerPuzzle: GeoSudokuPuzzle = { ...basePuzzle, choices: wrongChoices }
    expect(validateGeoSudokuPuzzle(missingAnswerPuzzle).valid).toBe(false)

    const unmaskedGrid = basePuzzle.puzzleGrid.map((row) => [...row])
    unmaskedGrid[basePuzzle.targetRow]![basePuzzle.targetCol] = basePuzzle.correctAnswer
    const unmaskedPuzzle: GeoSudokuPuzzle = { ...basePuzzle, puzzleGrid: unmaskedGrid }
    expect(validateGeoSudokuPuzzle(unmaskedPuzzle).valid).toBe(false)
  })

  it('reports whether refineGridToMaxClues satisfies clue-count bounds while preserving uniqueness and target cell', () => {
    const expertPuzzle = generateGeoSudokuPuzzle({
      levelNumber: 1,
      difficultyBand: 'expert',
      gridSize: 6,
      rowCluesCount: 2,
      extraMaskedCount: 10,
      choiceCount: 4,
      seed: 42,
    })
    const overMaxGrid = expertPuzzle.solutionGrid.map((row) => [...row]) as (
      | typeof expertPuzzle.correctAnswer
      | null
    )[][]
    overMaxGrid[expertPuzzle.targetRow]![expertPuzzle.targetCol] = null

    // With 0 refinement steps on a 35-clue grid, refinement must report withinBounds: false and preserve original grid
    const unrefinedGrid = overMaxGrid.map((row) => [...row])
    const unrefined = refineGridToMaxClues(
      unrefinedGrid,
      expertPuzzle.solutionGrid,
      expertPuzzle.symbolPool,
      expertPuzzle.targetRow,
      expertPuzzle.targetCol,
      8,
      10,
      9,
      () => 0.5,
      0,
    )
    expect(unrefined.withinBounds).toBe(false)
    expect(unrefined.clueCount).toBe(35)
    expect(unrefinedGrid).toEqual(overMaxGrid)

    // With 1 refinement step on a 35-clue grid (cannot reach <= 10 clues), failed refinement restores original grid
    const oneStepGrid = overMaxGrid.map((row) => [...row])
    const oneStepResult = refineGridToMaxClues(
      oneStepGrid,
      expertPuzzle.solutionGrid,
      expertPuzzle.symbolPool,
      expertPuzzle.targetRow,
      expertPuzzle.targetCol,
      8,
      10,
      9,
      () => 0.5,
      1,
    )
    expect(oneStepResult.withinBounds).toBe(false)
    expect(oneStepResult.clueCount).toBe(35)
    expect(oneStepGrid).toEqual(overMaxGrid)

    // Invalid clue specifications throw explicitly
    expect(() =>
      refineGridToMaxClues(
        overMaxGrid.map((row) => [...row]),
        expertPuzzle.solutionGrid,
        expertPuzzle.symbolPool,
        expertPuzzle.targetRow,
        expertPuzzle.targetCol,
        11,
        10,
        10,
        () => 0.5,
      ),
    ).toThrow(/invalid geo sudoku clue bounds/i)
    expect(() =>
      refineGridToMaxClues(
        overMaxGrid.map((row) => [...row]),
        expertPuzzle.solutionGrid,
        expertPuzzle.symbolPool,
        expertPuzzle.targetRow,
        expertPuzzle.targetCol,
        8,
        10,
        11,
        () => 0.5,
      ),
    ).toThrow(/invalid geo sudoku clue bounds/i)

    // Pad a deterministic expert grid (<= 10 clues) up to 11+ clues and verify refinement brings it back within [8, 10]
    const paddedGrid = expertPuzzle.puzzleGrid.map((row) => [...row])
    let clueCount = paddedGrid.flat().filter(Boolean).length
    for (let r = 0; r < 6 && clueCount <= 10; r += 1) {
      for (let c = 0; c < 6 && clueCount <= 10; c += 1) {
        if (r === expertPuzzle.targetRow && c === expertPuzzle.targetCol) continue
        if (paddedGrid[r]![c] === null) {
          paddedGrid[r]![c] = expertPuzzle.solutionGrid[r]![c] ?? null
          clueCount += 1
        }
      }
    }

    let step = 12345
    const rng = () => {
      step = (step * 1664525 + 1013904223) >>> 0
      return step / 4294967296
    }
    const refined = refineGridToMaxClues(
      paddedGrid,
      expertPuzzle.solutionGrid,
      expertPuzzle.symbolPool,
      expertPuzzle.targetRow,
      expertPuzzle.targetCol,
      8,
      10,
      9,
      rng,
      24,
    )
    expect(refined.withinBounds).toBe(true)
    expect(refined.clueCount).toBeGreaterThanOrEqual(8)
    expect(refined.clueCount).toBeLessThanOrEqual(10)
    expect(paddedGrid[expertPuzzle.targetRow]![expertPuzzle.targetCol]).toBeNull()
    expect(
      countGeoSudokuSolutions(paddedGrid, expertPuzzle.symbolPool, 2).solutionCount,
    ).toBe(1)

    // Endless retry mechanism recovers cleanly when an initial candidate throws
    let candidateCalls = 0
    const retried = generateUniqueValidatedPuzzle({
      gameSlug: 'geo-sudoku',
      maxAttempts: 5,
      seedFactory: (attempt) => 100 + attempt,
      generateCandidate: (seed, puzzleId) => {
        candidateCalls += 1
        if (candidateCalls === 1) {
          throw new Error('Simulated clue-bound miss on first seed')
        }
        return generateGeoSudokuPuzzle({
          puzzleId,
          levelNumber: 1,
          difficultyBand: 'expert',
          gridSize: 6,
          rowCluesCount: 2,
          extraMaskedCount: 10,
          choiceCount: 4,
          seed,
        })
      },
      getFingerprint: (p) => p.fingerprint,
      validatePuzzle: validateGeoSudokuPuzzle,
    })
    expect(candidateCalls).toBe(2)
    expect(retried.attemptsTaken).toBe(2)
    expect(validateGeoSudokuPuzzle(retried.puzzle)).toEqual({ valid: true })
  })
})
