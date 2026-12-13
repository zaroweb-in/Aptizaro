import {
  generateGridPuzzle,
  getGridChallengeFingerprint,
} from '@/features/games/engines/grid-challenge/generator'
import type { GridChallengePuzzle } from '@/features/games/engines/grid-challenge/types'
import { validateGridPuzzle } from '@/features/games/engines/grid-challenge/validator'
import {
  getGridChallengeLevelScaling,
  type GridChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateGridChallengeLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
): {
  puzzle: GridChallengePuzzle
  scaling: GridChallengeLevelScaling
} {
  const result = generateEndlessNextPuzzle<GridChallengePuzzle, GridChallengeLevelScaling>({
    gameSlug: 'grid-challenge',
    levelNumber,
    runFingerprints,
    getScaling: getGridChallengeLevelScaling,
    generateCandidate: (seed, puzzleId, scaling) =>
      generateGridPuzzle({
        puzzleId,
        levelNumber: scaling.levelNumber,
        difficultyBand: scaling.band.id,
        gridSize: scaling.gridSize,
        sequenceLength: scaling.sequenceLength,
        memorizeDurationMs: scaling.memorizeDurationMs,
        symmetryDurationMs: scaling.symmetryDurationMs,
        recallDurationMs: scaling.recallDurationMs,
        resultDurationMs: scaling.resultDurationMs,
        stepLitMs: scaling.stepLitMs,
        stepGapMs: scaling.stepGapMs,
        minTurns: scaling.minTurns,
        minBoundingSpan: scaling.minBoundingSpan,
        maxAdjacentRun: scaling.maxAdjacentRun,
        allowLongJumps: scaling.allowLongJumps,
        symmetryRows: scaling.symmetryRows,
        symmetryCols: scaling.symmetryCols,
        symmetryMismatchCount: scaling.symmetryMismatchCount,
        hintAllowed: scaling.hintAllowed,
        seed,
      }),
    getFingerprint: getGridChallengeFingerprint,
    validatePuzzle: validateGridPuzzle,
  })

  return {
    puzzle: result.puzzle,
    scaling: result.scaling,
  }
}
