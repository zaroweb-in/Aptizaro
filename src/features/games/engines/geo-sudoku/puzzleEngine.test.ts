import { beforeEach, describe, expect, it } from 'vitest'
import { generateGeoSudokuPuzzle } from '@/features/games/engines/geo-sudoku/generator'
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
})
