import {
  generateMotionChallengeCandidate,
  getMotionChallengeFingerprint,
  validateMotionChallengePuzzle,
} from '@/features/games/engines/motion-challenge/generator'
import type { MotionChallengePuzzle } from '@/features/games/engines/motion-challenge/types'
import {
  getMotionChallengeLevelScaling,
  type MotionChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateMotionChallengeLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
): {
  puzzle: MotionChallengePuzzle
  scaling: MotionChallengeLevelScaling
} {
  const generated = generateEndlessNextPuzzle({
    gameSlug: 'motion-challenge',
    levelNumber,
    runFingerprints,
    getScaling: getMotionChallengeLevelScaling,
    generateCandidate: (seed, puzzleId, scaling) =>
      generateMotionChallengeCandidate(seed, puzzleId, scaling),
    getFingerprint: getMotionChallengeFingerprint,
    validatePuzzle: validateMotionChallengePuzzle,
  })

  return {
    puzzle: generated.puzzle,
    scaling: generated.scaling,
  }
}
