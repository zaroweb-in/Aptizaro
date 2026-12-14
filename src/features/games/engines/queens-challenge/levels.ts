import type { QueensDifficulty } from '@/features/games/services/difficultyScalingEngine'
import {
  createHighEntropySeed,
  generateUniqueValidatedPuzzle,
  type PuzzleValidationCheck,
} from '@/features/games/services/puzzleUniquenessValidator'
import { generateQueensPuzzle } from './generator'
import type { QueensPuzzle } from './types'
import { validateQueensPuzzle } from './validator'

export function generateQueensChallengeLevelPuzzle(
  difficulty: QueensDifficulty,
  levelNumber: number,
  runFingerprints: ReadonlySet<string>,
): QueensPuzzle {
  const result = generateUniqueValidatedPuzzle<QueensPuzzle>({
    gameSlug: 'queens-challenge',
    maxAttempts: 24,
    extraExcludedFingerprints: [...runFingerprints],
    seedFactory: (attemptIndex) =>
      createHighEntropySeed(levelNumber + difficulty.length * 97 + attemptIndex * 13),
    generateCandidate: (seed) =>
      generateQueensPuzzle({
        difficulty,
        levelNumber,
        seed,
      }),
    validatePuzzle: (puzzle): PuzzleValidationCheck => validateQueensPuzzle(puzzle),
    getFingerprint: (puzzle) => puzzle.fingerprint,
  })

  return result.puzzle
}
