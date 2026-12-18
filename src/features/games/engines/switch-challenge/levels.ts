import {
  generateSwitchChallengeCandidate,
  getSwitchChallengeFingerprint,
} from '@/features/games/engines/switch-challenge/generator'
import type { SwitchChallengePuzzle } from '@/features/games/engines/switch-challenge/types'
import { validateSwitchChallengePuzzle } from '@/features/games/engines/switch-challenge/validator'
import {
  getSwitchChallengeScalingForDifficulty,
  selectRandomDifficulty,
  type RoundDifficulty,
  type SwitchChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { generateEndlessNextPuzzle } from '@/features/games/services/endlessProgressionController'

export function generateSwitchChallengeLevelPuzzle(
  levelNumber: number,
  runFingerprints: readonly string[] = [],
  difficulty: RoundDifficulty = selectRandomDifficulty(),
): {
  puzzle: SwitchChallengePuzzle
  scaling: SwitchChallengeLevelScaling
  difficulty: RoundDifficulty
} {
  const scaling = getSwitchChallengeScalingForDifficulty(difficulty, levelNumber)
  const generated = generateEndlessNextPuzzle({
    gameSlug: 'switch-challenge',
    levelNumber,
    runFingerprints,
    getScaling: () => scaling,
    generateCandidate: (seed, puzzleId, resolvedScaling) =>
      generateSwitchChallengeCandidate(seed, puzzleId, resolvedScaling),
    getFingerprint: getSwitchChallengeFingerprint,
    validatePuzzle: (puzzle) => validateSwitchChallengePuzzle(puzzle, scaling),
  })

  return {
    puzzle: generated.puzzle,
    scaling: generated.scaling,
    difficulty,
  }
}
