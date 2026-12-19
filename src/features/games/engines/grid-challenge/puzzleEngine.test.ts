import { beforeEach, describe, expect, it } from 'vitest'
import { generateGridPuzzle } from '@/features/games/engines/grid-challenge/generator'
import { generateGridChallengeLevelPuzzle } from '@/features/games/engines/grid-challenge/levels'
import {
  getGridMemorizeDurationMs,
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
import {
  getGridChallengeLevelScaling,
  getGridChallengeScalingForDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { clearGameProgress } from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'

describe('Grid Challenge redesigned engine: 6x6/8x8/10x10 scaling, symmetry & validation', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  it('scales board dimensions (6x6 -> 8x8 -> 10x10) and dynamic memorize duration (~1s/dot for 8x8 & 10x10)', () => {
    const samples = [
      { level: 1, band: 'very-easy', gridSize: 6, seq: 3, memorizeMs: 4000 },
      { level: 5, band: 'very-easy', gridSize: 6, seq: 4, memorizeMs: 4000 },
      { level: 8, band: 'very-easy', gridSize: 6, seq: 5, memorizeMs: 4000 },
      { level: 10, band: 'very-easy', gridSize: 6, seq: 6, memorizeMs: 4000 },
      { level: 11, band: 'easy', gridSize: 8, seq: 6, memorizeMs: 6000 },
      { level: 16, band: 'easy', gridSize: 8, seq: 7, memorizeMs: 7000 },
      { level: 20, band: 'easy', gridSize: 8, seq: 8, memorizeMs: 8000 },
      { level: 21, band: 'medium', gridSize: 10, seq: 8, memorizeMs: 8000 },
      { level: 30, band: 'medium', gridSize: 10, seq: 9, memorizeMs: 9000 },
      { level: 45, band: 'very-hard', gridSize: 10, seq: 10, memorizeMs: 10000 },
      { level: 65, band: 'advanced-expert', gridSize: 10, seq: 11, memorizeMs: 11000 },
    ] as const

    for (const sample of samples) {
      const scaling = getGridChallengeLevelScaling(sample.level)
      expect(scaling.band.id).toBe(sample.band)
      expect(scaling.gridSize).toBe(sample.gridSize)
      expect(scaling.sequenceLength).toBe(sample.seq)
      expect(scaling.memorizeDurationMs).toBe(sample.memorizeMs)
      expect(scaling.memorizeDurationMs).toBe(
        getGridMemorizeDurationMs(sample.gridSize, sample.seq),
      )
      expect(scaling.symmetryDurationMs).toBe(GRID_SYMMETRY_DURATION_MS)
      expect(scaling.recallDurationMs).toBe(GRID_RECALL_DURATION_MS)
      expect(scaling.resultDurationMs).toBe(GRID_RESULT_DURATION_MS)
      expect(scaling.hintAllowed).toBe(true)
      expect(scaling.pointsPerCorrect).toBe(10)

      const cadenceMs =
        60 + scaling.sequenceLength * (scaling.stepLitMs + scaling.stepGapMs) - scaling.stepGapMs
      expect(cadenceMs).toBeLessThanOrEqual(scaling.memorizeDurationMs)

      if (sample.gridSize === 8 || sample.gridSize === 10) {
        expect(scaling.stepLitMs).toBeGreaterThanOrEqual(900)
      }
    }

    // Three-mode progressive difficulty curves:
    // Easy (6x6): 3 -> 4 -> 5 -> 6 dots, stays 4s memorize
    const easyR1 = getGridChallengeScalingForDifficulty('easy', 1)
    const easyR4 = getGridChallengeScalingForDifficulty('easy', 4)
    const easyR7 = getGridChallengeScalingForDifficulty('easy', 7)
    const easyR10 = getGridChallengeScalingForDifficulty('easy', 10)
    expect([easyR1.gridSize, easyR4.gridSize, easyR7.gridSize, easyR10.gridSize]).toEqual([
      6, 6, 6, 6,
    ])
    expect([
      easyR1.sequenceLength,
      easyR4.sequenceLength,
      easyR7.sequenceLength,
      easyR10.sequenceLength,
    ]).toEqual([3, 4, 5, 6])
    expect([
      easyR1.memorizeDurationMs,
      easyR4.memorizeDurationMs,
      easyR7.memorizeDurationMs,
      easyR10.memorizeDurationMs,
    ]).toEqual([4000, 4000, 4000, 4000])
    expect(easyR1.allowLongJumps).toBe(false)
    expect(easyR10.minTurns).toBeGreaterThan(easyR1.minTurns)
    expect(easyR10.minBoundingSpan).toBeGreaterThan(easyR1.minBoundingSpan)

    // Medium (8x8): 6 -> 7 -> 8 -> 9 dots, ~1s/dot memorize
    const medR1 = getGridChallengeScalingForDifficulty('medium', 1)
    const medR4 = getGridChallengeScalingForDifficulty('medium', 4)
    const medR7 = getGridChallengeScalingForDifficulty('medium', 7)
    const medR10 = getGridChallengeScalingForDifficulty('medium', 10)
    expect([medR1.gridSize, medR4.gridSize, medR7.gridSize, medR10.gridSize]).toEqual([8, 8, 8, 8])
    expect([
      medR1.sequenceLength,
      medR4.sequenceLength,
      medR7.sequenceLength,
      medR10.sequenceLength,
    ]).toEqual([6, 7, 8, 9])
    expect([
      medR1.memorizeDurationMs,
      medR4.memorizeDurationMs,
      medR7.memorizeDurationMs,
      medR10.memorizeDurationMs,
    ]).toEqual([6000, 7000, 8000, 9000])
    expect(medR10.stepLitMs).toBeGreaterThanOrEqual(900)
    expect(medR10.minTurns).toBeGreaterThan(medR1.minTurns)

    // Hard (10x10): 8 -> 9 -> 10 -> 11 dots, ~1s/dot memorize
    const hardR1 = getGridChallengeScalingForDifficulty('hard', 1)
    const hardR4 = getGridChallengeScalingForDifficulty('hard', 4)
    const hardR7 = getGridChallengeScalingForDifficulty('hard', 7)
    const hardR10 = getGridChallengeScalingForDifficulty('hard', 10)
    expect([hardR1.gridSize, hardR4.gridSize, hardR7.gridSize, hardR10.gridSize]).toEqual([
      10, 10, 10, 10,
    ])
    expect([
      hardR1.sequenceLength,
      hardR4.sequenceLength,
      hardR7.sequenceLength,
      hardR10.sequenceLength,
    ]).toEqual([8, 9, 10, 11])
    expect([
      hardR1.memorizeDurationMs,
      hardR4.memorizeDurationMs,
      hardR7.memorizeDurationMs,
      hardR10.memorizeDurationMs,
    ]).toEqual([8000, 9000, 10000, 11000])
    expect(hardR10.stepLitMs).toBeGreaterThanOrEqual(900)
    expect(hardR10.minTurns).toBeGreaterThan(hardR1.minTurns)
  })

  it('generates expanded, varied, unique Easy-mode puzzles across rounds 1 to 24', () => {
    const fingerprints: string[] = []
    const uniqueShapes = new Set<string>()
    for (let round = 1; round <= 24; round += 1) {
      const { puzzle, scaling, difficulty } = generateGridChallengeLevelPuzzle(
        round,
        fingerprints,
        'easy',
      )
      expect(difficulty).toBe('easy')
      expect(scaling.gridSize).toBe(6)
      expect(puzzle.gridSize).toBe(6)
      expect(validateGridPuzzle(puzzle, scaling)).toEqual({ valid: true })
      expect(fingerprints).not.toContain(puzzle.fingerprint)
      fingerprints.push(puzzle.fingerprint)
      uniqueShapes.add(puzzle.sequence.map((cell) => cell.cellId).join('>'))
    }

    expect(fingerprints).toHaveLength(24)
    expect(uniqueShapes.size).toBe(24)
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
