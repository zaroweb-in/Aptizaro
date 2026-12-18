import {
  generateGridPuzzle,
  getGridChallengeFingerprint,
} from '@/features/games/engines/grid-challenge/generator'
import type { GridChallengePuzzle } from '@/features/games/engines/grid-challenge/types'
import { validateGridPuzzle } from '@/features/games/engines/grid-challenge/validator'
import {
  getGridChallengeScalingForDifficulty,
  selectRandomDifficulty,
  type GridChallengeLevelScaling,
  type RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateGridChallengeLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
  difficulty: RoundDifficulty = selectRandomDifficulty(),
): {
  puzzle: GridChallengePuzzle
  scaling: GridChallengeLevelScaling
  difficulty: RoundDifficulty
} {
  const scaling = getGridChallengeScalingForDifficulty(difficulty, levelNumber)
  const result = generateEndlessNextPuzzle<GridChallengePuzzle, GridChallengeLevelScaling>({
    gameSlug: 'grid-challenge',
    levelNumber,
    runFingerprints,
    getScaling: () => scaling,
    generateCandidate: (seed, puzzleId, resolvedScaling) =>
      generateGridPuzzle({
        puzzleId,
        levelNumber: resolvedScaling.levelNumber,
        difficultyBand: resolvedScaling.band.id,
        gridSize: resolvedScaling.gridSize,
        sequenceLength: resolvedScaling.sequenceLength,
        memorizeDurationMs: resolvedScaling.memorizeDurationMs,
        symmetryDurationMs: resolvedScaling.symmetryDurationMs,
        recallDurationMs: resolvedScaling.recallDurationMs,
        resultDurationMs: resolvedScaling.resultDurationMs,
        stepLitMs: resolvedScaling.stepLitMs,
        stepGapMs: resolvedScaling.stepGapMs,
        minTurns: resolvedScaling.minTurns,
        minBoundingSpan: resolvedScaling.minBoundingSpan,
        maxAdjacentRun: resolvedScaling.maxAdjacentRun,
        allowLongJumps: resolvedScaling.allowLongJumps,
        symmetryRows: resolvedScaling.symmetryRows,
        symmetryCols: resolvedScaling.symmetryCols,
        symmetryMismatchCount: resolvedScaling.symmetryMismatchCount,
        hintAllowed: resolvedScaling.hintAllowed,
        seed,
      }),
    getFingerprint: getGridChallengeFingerprint,
    validatePuzzle: (puzzle) => validateGridPuzzle(puzzle, scaling),
  })

  return {
    puzzle: result.puzzle,
    scaling: result.scaling,
    difficulty,
  }
}
