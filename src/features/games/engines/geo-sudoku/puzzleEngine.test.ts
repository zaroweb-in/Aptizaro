import { beforeEach, describe, expect, it } from 'vitest'
import { generateGeoSudokuPuzzle } from '@/features/games/engines/geo-sudoku/generator'
import { generateGeoSudokuLevelPuzzle } from '@/features/games/engines/geo-sudoku/levels'
import type { GeoSudokuPuzzle } from '@/features/games/engines/geo-sudoku/types'
import {
  getIntersectingElimination,
  isValidLatinSquare,
  validateGeoSudokuPuzzle,
} from '@/features/games/engines/geo-sudoku/validator'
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

  it('generates valid, fresh puzzles across all automatic level bands (1 to 75+)', () => {
    const testLevels = [1, 12, 22, 35, 45, 55, 65, 75]
    const seenFingerprints = new Set<string>()

    for (const lvl of testLevels) {
      const { puzzle, scaling } = generateGeoSudokuLevelPuzzle(lvl, Array.from(seenFingerprints))
      expect(validateGeoSudokuPuzzle(puzzle)).toEqual({ valid: true })
      expect(isValidLatinSquare(puzzle.solutionGrid, puzzle.symbolPool)).toBe(true)
      expect(puzzle.choices).toContain(puzzle.correctAnswer)
      expect(new Set(puzzle.choices).size).toBe(scaling.choiceCount)

      const { remainingCandidates } = getIntersectingElimination(
        puzzle.puzzleGrid,
        puzzle.symbolPool,
        puzzle.targetRow,
        puzzle.targetCol,
      )
      expect(remainingCandidates).toEqual([puzzle.correctAnswer])
      seenFingerprints.add(puzzle.fingerprint)
    }

    expect(seenFingerprints.size).toBe(testLevels.length)

    // Fresh puzzle generation on Level 1 replay
    const runA = generateGeoSudokuLevelPuzzle(1)
    const runB = generateGeoSudokuLevelPuzzle(1, [runA.puzzle.fingerprint])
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

    const ambiguousGrid = basePuzzle.puzzleGrid.map((row) => [...row])
    for (let c = 0; c < basePuzzle.gridSize; c += 1) {
      if (c !== basePuzzle.targetCol && ambiguousGrid[basePuzzle.targetRow]?.[c] !== null) {
        ambiguousGrid[basePuzzle.targetRow]![c] = null
        break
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
