import { beforeEach, describe, expect, it } from 'vitest'
import { generateGridPuzzle } from '@/features/games/engines/grid-challenge/generator'
import { generateGridChallengeLevelPuzzle } from '@/features/games/engines/grid-challenge/levels'
import {
  GRID_MEMORIZE_DURATION_MS,
  GRID_RECALL_DURATION_MS,
  GRID_RESULT_DURATION_MS,
  GRID_SYMMETRY_DURATION_MS,
  type GridChallengePuzzle,
} from '@/features/games/engines/grid-challenge/types'
import {
  computeSequenceSpatialMetrics,
  createGridCoordinate,
  evaluateGridRoundResult,
  evaluateGridSequence,
  evaluateGridSymmetryAnswer,
  findVerticalAsymmetries,
  formatGridSequenceLabel,
  isPatternVerticallySymmetrical,
  validateGridPuzzle,
  validateSymmetryPattern,
} from '@/features/games/engines/grid-challenge/validator'
import { getGridChallengeLevelScaling } from '@/features/games/services/difficultyScalingEngine'
import { clearGameProgress } from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'

describe('Grid Challenge redesigned engine: 6x6/8x8/10x10 scaling, symmetry & validation', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  it('scales board dimensions (6x6 -> 8x8 -> 10x10) and progressive dot counts with fixed phase durations', () => {
    const samples = [
      { level: 1, band: 'very-easy', gridSize: 6, seq: 3 },
      { level: 5, band: 'very-easy', gridSize: 6, seq: 4 },
      { level: 8, band: 'very-easy', gridSize: 6, seq: 5 },
      { level: 10, band: 'very-easy', gridSize: 6, seq: 6 },
      { level: 11, band: 'easy', gridSize: 8, seq: 6 },
      { level: 16, band: 'easy', gridSize: 8, seq: 7 },
      { level: 20, band: 'easy', gridSize: 8, seq: 8 },
      { level: 21, band: 'medium', gridSize: 10, seq: 8 },
      { level: 30, band: 'medium', gridSize: 10, seq: 9 },
      { level: 45, band: 'very-hard', gridSize: 10, seq: 10 },
      { level: 65, band: 'advanced-expert', gridSize: 10, seq: 11 },
    ] as const

    for (const sample of samples) {
      const scaling = getGridChallengeLevelScaling(sample.level)
      expect(scaling.band.id).toBe(sample.band)
      expect(scaling.gridSize).toBe(sample.gridSize)
      expect(scaling.sequenceLength).toBe(sample.seq)
      expect(scaling.memorizeDurationMs).toBe(GRID_MEMORIZE_DURATION_MS)
      expect(scaling.symmetryDurationMs).toBe(GRID_SYMMETRY_DURATION_MS)
      expect(scaling.recallDurationMs).toBe(GRID_RECALL_DURATION_MS)
      expect(scaling.resultDurationMs).toBe(GRID_RESULT_DURATION_MS)
      expect(scaling.hintAllowed).toBe(true)
      expect(scaling.pointsPerCorrect).toBe(10)

      const cadenceMs =
        60 + scaling.sequenceLength * (scaling.stepLitMs + scaling.stepGapMs) - scaling.stepGapMs
      expect(cadenceMs).toBeLessThanOrEqual(GRID_MEMORIZE_DURATION_MS)
    }
  })

  it('generates unique valid puzzles across 6x6, 8x8, and 10x10 with deterministic seeds', () => {
    const testLevels = [1, 4, 10, 11, 18, 21, 35, 55]
    const seenFingerprints = new Set<string>()

    for (const lvl of testLevels) {
      const { puzzle, scaling } = generateGridChallengeLevelPuzzle(
        lvl,
        Array.from(seenFingerprints),
      )

      expect(validateGridPuzzle(puzzle)).toEqual({ valid: true })
      expect(puzzle.gridSize).toBe(scaling.gridSize)
      expect(puzzle.sequence).toHaveLength(scaling.sequenceLength)

      const uniqueIds = new Set(puzzle.sequence.map((cell) => cell.cellId))
      expect(uniqueIds.size).toBe(puzzle.sequence.length)

      for (const cell of puzzle.sequence) {
        expect(cell.row).toBeGreaterThanOrEqual(0)
        expect(cell.row).toBeLessThan(scaling.gridSize)
        expect(cell.col).toBeGreaterThanOrEqual(0)
        expect(cell.col).toBeLessThan(scaling.gridSize)
      }

      const metrics = computeSequenceSpatialMetrics(puzzle.sequence)
      expect(metrics.turns).toBeGreaterThanOrEqual(scaling.minTurns)
      expect(metrics.boundingSpan).toBeGreaterThanOrEqual(scaling.minBoundingSpan)
      expect(metrics.longestLinearRun).toBeLessThanOrEqual(scaling.maxAdjacentRun)

      expect(validateSymmetryPattern(puzzle.symmetryPattern)).toEqual({ valid: true })
      seenFingerprints.add(puzzle.fingerprint)
    }

    expect(seenFingerprints.size).toBe(testLevels.length)

    // Identical seed & config produces identical deterministic puzzle
    const scalingL1 = getGridChallengeLevelScaling(1)
    const detA = generateGridPuzzle({
      ...scalingL1,
      difficultyBand: scalingL1.band.id,
      seed: 98765,
      targetSymmetrical: true,
    })
    const detB = generateGridPuzzle({
      ...scalingL1,
      difficultyBand: scalingL1.band.id,
      seed: 98765,
      targetSymmetrical: true,
    })
    expect(detA.fingerprint).toBe(detB.fingerprint)
  })

  it('generates and independently validates both symmetrical and asymmetrical geometric patterns', () => {
    const scaling = getGridChallengeLevelScaling(12)

    const symmetrical = generateGridPuzzle({
      ...scaling,
      difficultyBand: scaling.band.id,
      seed: 101,
      targetSymmetrical: true,
    })
    expect(symmetrical.symmetryPattern.isVerticallySymmetrical).toBe(true)
    expect(symmetrical.symmetryPattern.asymmetryCount).toBe(0)
    expect(isPatternVerticallySymmetrical(symmetrical.symmetryPattern.cells)).toBe(true)
    expect(findVerticalAsymmetries(symmetrical.symmetryPattern.cells)).toHaveLength(0)

    const asymmetrical = generateGridPuzzle({
      ...scaling,
      difficultyBand: scaling.band.id,
      seed: 102,
      targetSymmetrical: false,
    })
    expect(asymmetrical.symmetryPattern.isVerticallySymmetrical).toBe(false)
    expect(asymmetrical.symmetryPattern.asymmetryCount).toBeGreaterThanOrEqual(1)
    expect(isPatternVerticallySymmetrical(asymmetrical.symmetryPattern.cells)).toBe(false)
    expect(
      findVerticalAsymmetries(asymmetrical.symmetryPattern.cells).length,
    ).toBeGreaterThanOrEqual(1)

    // Tampered symmetry flag must fail validation
    const tampered: GridChallengePuzzle = {
      ...symmetrical,
      symmetryPattern: {
        ...symmetrical.symmetryPattern,
        isVerticallySymmetrical: false,
      },
    }
    expect(validateGridPuzzle(tampered).valid).toBe(false)
  })

  it('rejects duplicate-cell, out-of-bounds, tampered-duration, and unsupported grid dimensions', () => {
    const scaling = getGridChallengeLevelScaling(21) // 10x10, 8 dots
    const valid = generateGridPuzzle({
      ...scaling,
      difficultyBand: scaling.band.id,
      seed: 22222,
      targetSymmetrical: true,
    })

    expect(validateGridPuzzle(valid)).toEqual({ valid: true })

    const withDuplicate: GridChallengePuzzle = {
      ...valid,
      sequence: [...valid.sequence.slice(0, 7), valid.sequence[0]!],
    }
    expect(validateGridPuzzle(withDuplicate).valid).toBe(false)

    const outOfBounds: GridChallengePuzzle = {
      ...valid,
      sequence: [...valid.sequence.slice(0, 7), createGridCoordinate(10, 0)],
    }
    expect(validateGridPuzzle(outOfBounds).valid).toBe(false)

    const wrongDuration: GridChallengePuzzle = {
      ...valid,
      symmetryDurationMs: 5000,
    }
    expect(validateGridPuzzle(wrongDuration).valid).toBe(false)

    const legacyDimension = {
      ...valid,
      gridSize: 4 as unknown as 6,
    }
    expect(validateGridPuzzle(legacyDimension).valid).toBe(false)
  })

  it('awards 10 points only when BOTH symmetry answer and ordered recall sequence pass', () => {
    const scaling = getGridChallengeLevelScaling(1)
    const symPuzzle = generateGridPuzzle({
      ...scaling,
      difficultyBand: scaling.band.id,
      seed: 555,
      targetSymmetrical: true,
    })

    expect(formatGridSequenceLabel(symPuzzle.sequence)).toContain('→')

    const rightSym = evaluateGridSymmetryAnswer(symPuzzle.symmetryPattern, 'YES')
    const wrongSym = evaluateGridSymmetryAnswer(symPuzzle.symmetryPattern, 'NO')
    const timedOutSym = evaluateGridSymmetryAnswer(symPuzzle.symmetryPattern, null)

    expect(rightSym.isCorrect).toBe(true)
    expect(wrongSym.isCorrect).toBe(false)
    expect(timedOutSym.outcome).toBe('timeout')
    expect(timedOutSym.isCorrect).toBe(false)

    // Both correct -> 10 pts
    const passRound = evaluateGridRoundResult({
      puzzle: symPuzzle,
      symmetryEvaluation: rightSym,
      enteredSequence: symPuzzle.sequence,
      recallTimedOut: false,
    })
    expect(passRound.isCorrect).toBe(true)
    expect(passRound.pointsAwarded).toBe(10)

    // Wrong symmetry + exact sequence -> 0 pts
    const failSymRound = evaluateGridRoundResult({
      puzzle: symPuzzle,
      symmetryEvaluation: wrongSym,
      enteredSequence: symPuzzle.sequence,
      recallTimedOut: false,
    })
    expect(failSymRound.isCorrect).toBe(false)
    expect(failSymRound.symmetryCorrect).toBe(false)
    expect(failSymRound.sequenceCorrect).toBe(true)
    expect(failSymRound.pointsAwarded).toBe(0)

    // Timed-out symmetry + exact sequence -> 0 pts
    const failSymTimeoutRound = evaluateGridRoundResult({
      puzzle: symPuzzle,
      symmetryEvaluation: timedOutSym,
      enteredSequence: symPuzzle.sequence,
      recallTimedOut: false,
    })
    expect(failSymTimeoutRound.isCorrect).toBe(false)
    expect(failSymTimeoutRound.pointsAwarded).toBe(0)

    // Right symmetry + wrong order -> 0 pts
    const swappedSeq = [
      symPuzzle.sequence[1]!,
      symPuzzle.sequence[0]!,
      ...symPuzzle.sequence.slice(2),
    ]
    const failOrderRound = evaluateGridRoundResult({
      puzzle: symPuzzle,
      symmetryEvaluation: rightSym,
      enteredSequence: swappedSeq,
      recallTimedOut: false,
    })
    expect(failOrderRound.isCorrect).toBe(false)
    expect(failOrderRound.symmetryCorrect).toBe(true)
    expect(failOrderRound.sequenceCorrect).toBe(false)
    expect(failOrderRound.pointsAwarded).toBe(0)

    // Right symmetry + recall timeout -> 0 pts
    const failRecallTimeoutRound = evaluateGridRoundResult({
      puzzle: symPuzzle,
      symmetryEvaluation: rightSym,
      enteredSequence: symPuzzle.sequence.slice(0, 2),
      recallTimedOut: true,
    })
    expect(failRecallTimeoutRound.isCorrect).toBe(false)
    expect(failRecallTimeoutRound.recallTimedOut).toBe(true)
    expect(failRecallTimeoutRound.pointsAwarded).toBe(0)

    // Sequence evaluator catches wrong count
    const partialSeq = evaluateGridSequence(symPuzzle.sequence, symPuzzle.sequence.slice(0, 2), 6)
    expect(partialSeq.valid).toBe(false)
    expect(partialSeq.isCorrect).toBe(false)
  })
})
