import { selectTimedBankPuzzle } from '@/features/games/engines/motion-challenge/bankSelector'
import {
  generateMotionChallengeCandidate,
  getMotionChallengeFingerprint,
  validateMotionChallengePuzzle,
} from '@/features/games/engines/motion-challenge/generator'
import type { MotionChallengePuzzle } from '@/features/games/engines/motion-challenge/types'
import {
  getMotionChallengeScalingForDifficulty,
  selectRandomDifficulty,
  type MotionChallengeLevelScaling,
  type RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateMotionChallengeLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
  difficulty: RoundDifficulty = selectRandomDifficulty(),
  userId?: string | null,
): {
  puzzle: MotionChallengePuzzle
  scaling: MotionChallengeLevelScaling
  difficulty: RoundDifficulty
} {
  const scaling = getMotionChallengeScalingForDifficulty(difficulty, levelNumber)
  const bankPuzzle = selectTimedBankPuzzle(levelNumber, runFingerprints, difficulty, {
    userId,
    scaling,
  })
  if (bankPuzzle) {
    return {
      puzzle: bankPuzzle,
      scaling,
      difficulty,
    }
  }

  const generated = generateEndlessNextPuzzle({
    gameSlug: 'motion-challenge',
    levelNumber,
    runFingerprints,
    getScaling: (lvl) => getMotionChallengeScalingForDifficulty(difficulty, lvl),
    generateCandidate: (seed, puzzleId, scaling) =>
      generateMotionChallengeCandidate(seed, puzzleId, scaling),
    getFingerprint: getMotionChallengeFingerprint,
    validatePuzzle: validateMotionChallengePuzzle,
  })

  return {
    puzzle: generated.puzzle,
    scaling: generated.scaling,
    difficulty,
  }
}
