import type { GameSlug } from '@/features/games/registry'
import {
  getGeoSudokuLevelScaling,
  type GeoSudokuLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import {
  loadEndlessRunStats,
  recordEndlessRun,
  type EndlessRunStats,
  type RecordEndlessRunOutcome,
} from '@/features/games/services/gameProgressService'
import {
  createUniqueToken,
  generateUniqueValidatedPuzzle,
  type PuzzleValidationCheck,
} from '@/features/games/services/puzzleUniquenessValidator'

export function createRunAttemptId(): string {
  return createUniqueToken('run')
}

export function generateEndlessNextPuzzle<TPuzzle, TScaling = GeoSudokuLevelScaling>(options: {
  gameSlug: GameSlug
  levelNumber: number
  runFingerprints?: readonly string[]
  getScaling?: (levelNumber: number) => TScaling
  generateCandidate: (seed: number, puzzleId: string, scaling: TScaling) => TPuzzle
  getFingerprint: (puzzle: TPuzzle) => string
  validatePuzzle: (puzzle: TPuzzle) => PuzzleValidationCheck
}): {
  puzzle: TPuzzle
  puzzleId: string
  fingerprint: string
  scaling: TScaling
} {
  const {
    gameSlug,
    levelNumber,
    runFingerprints = [],
    getScaling,
    generateCandidate,
    getFingerprint,
    validatePuzzle,
  } = options

  const scaling = (
    getScaling ? getScaling(levelNumber) : getGeoSudokuLevelScaling(levelNumber)
  ) as TScaling
  const generated = generateUniqueValidatedPuzzle({
    gameSlug,
    extraExcludedFingerprints: runFingerprints,
    generateCandidate: (seed, puzzleId) => generateCandidate(seed, puzzleId, scaling),
    getFingerprint,
    validatePuzzle,
  })

  return {
    puzzle: generated.puzzle,
    puzzleId: generated.puzzleId,
    fingerprint: generated.fingerprint,
    scaling,
  }
}

export function finalizeEndlessRun(options: {
  gameSlug: GameSlug
  attemptId: string
  score: number
  accuracyPercent: number
  levelsCompleted: number
  highestLevelReached: number
  elapsedSeconds: number
}): RecordEndlessRunOutcome {
  return recordEndlessRun(options)
}

export function getSavedEndlessStats(gameSlug: GameSlug): EndlessRunStats {
  return loadEndlessRunStats(gameSlug)
}
