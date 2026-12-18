import {
  generateGeoSudokuPuzzle,
  getGeoSudokuFingerprint,
} from '@/features/games/engines/geo-sudoku/generator'
import type { GeoSudokuPuzzle } from '@/features/games/engines/geo-sudoku/types'
import { validateGeoSudokuPuzzle } from '@/features/games/engines/geo-sudoku/validator'
import {
  getGeoSudokuScalingForDifficulty,
  selectRandomGeoSudokuDifficulty,
  type GeoSudokuDifficulty,
  type GeoSudokuLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateGeoSudokuLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
  difficulty: GeoSudokuDifficulty = selectRandomGeoSudokuDifficulty(),
): {
  puzzle: GeoSudokuPuzzle
  scaling: GeoSudokuLevelScaling
  difficulty: GeoSudokuDifficulty
} {
  const result = generateEndlessNextPuzzle({
    gameSlug: 'geo-sudoku',
    levelNumber,
    runFingerprints,
    getScaling: (lvl) => getGeoSudokuScalingForDifficulty(difficulty, lvl),
    generateCandidate: (seed, puzzleId, scaling) =>
      generateGeoSudokuPuzzle({
        puzzleId,
        levelNumber: scaling.levelNumber,
        difficultyBand: scaling.band.id,
        gridSize: scaling.gridSize,
        rowCluesCount: scaling.rowCluesCount,
        extraMaskedCount: scaling.extraMaskedCount,
        choiceCount: scaling.choiceCount,
        seed,
      }),
    getFingerprint: getGeoSudokuFingerprint,
    validatePuzzle: validateGeoSudokuPuzzle,
  })

  return {
    puzzle: result.puzzle,
    scaling: result.scaling,
    difficulty,
  }
}
