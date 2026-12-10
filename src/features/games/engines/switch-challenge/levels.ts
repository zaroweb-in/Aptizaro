import {
  generateSwitchChallengeCandidate,
  getSwitchChallengeFingerprint,
} from '@/features/games/engines/switch-challenge/generator'
import type { SwitchChallengePuzzle } from '@/features/games/engines/switch-challenge/types'
import { validateSwitchChallengePuzzle } from '@/features/games/engines/switch-challenge/validator'
import {
  getSwitchChallengeLevelScaling,
  type SwitchChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateSwitchChallengeLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
): {
  puzzle: SwitchChallengePuzzle
  scaling: SwitchChallengeLevelScaling
} {
  const generated = generateEndlessNextPuzzle({
    gameSlug: 'switch-challenge',
    levelNumber,
    runFingerprints,
    getScaling: getSwitchChallengeLevelScaling,
    generateCandidate: (seed, puzzleId, scaling) =>
      generateSwitchChallengeCandidate(seed, puzzleId, scaling),
    getFingerprint: getSwitchChallengeFingerprint,
    validatePuzzle: validateSwitchChallengePuzzle,
  })

  return {
    puzzle: generated.puzzle,
    scaling: generated.scaling,
  }
}
