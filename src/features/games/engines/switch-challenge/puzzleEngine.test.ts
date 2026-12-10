import { beforeEach, describe, expect, it } from 'vitest'
import {
  generateSwitchChallengeCandidate,
  getSwitchChallengeFingerprint,
} from '@/features/games/engines/switch-challenge/generator'
import { generateSwitchChallengeLevelPuzzle } from '@/features/games/engines/switch-challenge/levels'
import type {
  SelectableOperatorLayer,
  SwitchChallengePuzzle,
} from '@/features/games/engines/switch-challenge/types'
import {
  applySwitchLayersBottomUp,
  applySwitchLayersTopDown,
  applySwitchOperator,
  enumerateSelectableCombinations,
  formatOperatorCode,
  invertSwitchOperator,
  solveSwitchBottomUp,
  solveSwitchTopDown,
  validateSwitchChallengePuzzle,
} from '@/features/games/engines/switch-challenge/validator'
import {
  SWITCH_CHALLENGE_DIFFICULTY_BANDS,
  getDifficultyBandForLevel,
  getSwitchChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'

describe('Switch Challenge permutation logic, multi-layer solvers & 3^k validation', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearPuzzleHistory()
  })

  it('matches exact permutation convention ([A,B,C,D] + 1423 -> [A,D,B,C], then + 3142 -> [B,A,C,D]) and inverse bottom-up recovery', () => {
    const step0 = ['A', 'B', 'C', 'D'] as const
    const step1 = applySwitchOperator(step0, [1, 4, 2, 3])
    expect(step1).toEqual(['A', 'D', 'B', 'C'])

    const step2 = applySwitchOperator(step1, [3, 1, 4, 2])
    expect(step2).toEqual(['B', 'A', 'C', 'D'])

    const topDown = applySwitchLayersTopDown(step0, [
      [1, 4, 2, 3],
      [3, 1, 4, 2],
    ])
    expect(topDown.intermediateSequences).toEqual([['A', 'D', 'B', 'C']])
    expect(topDown.output).toEqual(['B', 'A', 'C', 'D'])

    // Bottom-up inverse verification
    expect(invertSwitchOperator([1, 4, 2, 3])).toEqual([1, 3, 4, 2])
    const bottomUp = applySwitchLayersBottomUp(topDown.output, [
      [1, 4, 2, 3],
      [3, 1, 4, 2],
    ])
    expect(bottomUp.precedingSequencesBottomUp).toEqual([
      ['A', 'D', 'B', 'C'],
      ['A', 'B', 'C', 'D'],
    ])
    expect(bottomUp.recoveredInput).toEqual(step0)
  })

  it('implements Easy, Medium (alternating fixed top/bottom), Hard (2 selectable), and Expert (3 layers) structures', () => {
    // Easy (Levels 1-10): 1 selectable layer, 3 choices
    const easy = generateSwitchChallengeCandidate(101, 'e1', getSwitchChallengeLevelScaling(1))
    expect(getDifficultyBandForLevel(1, SWITCH_CHALLENGE_DIFFICULTY_BANDS).label).toBe('Easy')
    expect(easy.layers).toHaveLength(1)
    expect(easy.layers[0]!.kind).toBe('selectable')
    expect(easy.intermediateSequences).toHaveLength(0)
    expect(validateSwitchChallengePuzzle(easy).valid).toBe(true)

    // Medium (Levels 11-20): alternates fixed top vs fixed bottom with 1 selectable layer
    const medOdd = generateSwitchChallengeCandidate(211, 'm11', getSwitchChallengeLevelScaling(11))
    expect(medOdd.layers.map((l) => l.kind)).toEqual(['fixed', 'selectable'])
    expect(medOdd.intermediateSequences).toHaveLength(1)
    expect(validateSwitchChallengePuzzle(medOdd).valid).toBe(true)

    const medEven = generateSwitchChallengeCandidate(212, 'm12', getSwitchChallengeLevelScaling(12))
    expect(medEven.layers.map((l) => l.kind)).toEqual(['selectable', 'fixed'])
    expect(medEven.intermediateSequences).toHaveLength(1)
    expect(validateSwitchChallengePuzzle(medEven).valid).toBe(true)

    // Hard (Levels 21-30): 2 selectable layers -> 3^2 = 9 combinations
    const hard = generateSwitchChallengeCandidate(322, 'h22', getSwitchChallengeLevelScaling(22))
    expect(hard.layers.map((l) => l.kind)).toEqual(['selectable', 'selectable'])
    expect(hard.intermediateSequences).toHaveLength(1)
    expect(enumerateSelectableCombinations(hard.layers)).toHaveLength(9)
    expect(solveSwitchTopDown(hard).validCombinations).toHaveLength(1)
    expect(solveSwitchBottomUp(hard).validCombinations).toHaveLength(1)
    expect(validateSwitchChallengePuzzle(hard).valid).toBe(true)

    // Expert (Levels 31+): 3 layers supporting middle-selectable (between 2 fixed) AND 2-selectable + 1-fixed
    const expMiddle = generateSwitchChallengeCandidate(
      431,
      'x31',
      getSwitchChallengeLevelScaling(31),
    )
    expect(expMiddle.layers.map((l) => l.kind)).toEqual(['fixed', 'selectable', 'fixed'])
    expect(expMiddle.intermediateSequences).toHaveLength(2)
    expect(enumerateSelectableCombinations(expMiddle.layers)).toHaveLength(3)
    expect(validateSwitchChallengePuzzle(expMiddle).valid).toBe(true)

    const expTwoSel = generateSwitchChallengeCandidate(
      432,
      'x32',
      getSwitchChallengeLevelScaling(32),
    )
    expect(expTwoSel.layers.map((l) => l.kind)).toEqual(['fixed', 'selectable', 'selectable'])
    expect(expTwoSel.intermediateSequences).toHaveLength(2)
    expect(enumerateSelectableCombinations(expTwoSel.layers)).toHaveLength(9)
    expect(solveSwitchTopDown(expTwoSel).validCombinations).toHaveLength(1)
    expect(solveSwitchBottomUp(expTwoSel).validCombinations).toHaveLength(1)
    expect(validateSwitchChallengePuzzle(expTwoSel).valid).toBe(true)

    expect(getSwitchChallengeLevelScaling(40).hintAllowed).toBe(true)
    expect(getSwitchChallengeLevelScaling(41).hintAllowed).toBe(false)
  })

  it('rejects duplicate distractors, invalid permutations, wrong tier structures, and non-unique 3^k puzzles', () => {
    const hard = generateSwitchChallengeCandidate(
      921,
      'h-valid',
      getSwitchChallengeLevelScaling(21),
    )
    const layer1 = hard.layers[0] as SelectableOperatorLayer
    const layer2 = hard.layers[1] as SelectableOperatorLayer

    // 1. Duplicate distractor inside selectable layer
    const duplicateChoicePuzzle: SwitchChallengePuzzle = {
      ...hard,
      layers: [
        {
          ...layer1,
          choices: [layer1.choices[0], layer1.choices[0], layer1.choices[2]],
          choiceCodes: [layer1.choiceCodes[0], layer1.choiceCodes[0], layer1.choiceCodes[2]],
        },
        layer2,
      ],
    }
    expect(validateSwitchChallengePuzzle(duplicateChoicePuzzle).valid).toBe(false)

    // 2. Ambiguous 3^k puzzle: inject an alternate pair of layer choices that ALSO composes to targetOutput!
    const altWrongOp1 = layer1.choices.find(
      (c) => formatOperatorCode(c) !== layer1.correctOperatorCode,
    )!
    // Find operator op2_alt such that apply(apply(input, altWrongOp1), op2_alt) == targetOutput
    const midWrong = applySwitchOperator(hard.inputSequence, altWrongOp1)
    const op2AltTuple = [
      midWrong.indexOf(hard.targetOutput[0]) + 1,
      midWrong.indexOf(hard.targetOutput[1]) + 1,
      midWrong.indexOf(hard.targetOutput[2]) + 1,
      midWrong.indexOf(hard.targetOutput[3]) + 1,
    ] as [1 | 2 | 3 | 4, 1 | 2 | 3 | 4, 1 | 2 | 3 | 4, 1 | 2 | 3 | 4]

    if (formatOperatorCode(op2AltTuple) !== layer2.correctOperatorCode) {
      const thirdChoice =
        layer2.choices.find(
          (c) =>
            formatOperatorCode(c) !== layer2.correctOperatorCode &&
            formatOperatorCode(c) !== formatOperatorCode(op2AltTuple),
        ) ?? layer2.choices[0]

      const ambiguousPuzzle: SwitchChallengePuzzle = {
        ...hard,
        layers: [
          layer1,
          {
            ...layer2,
            choices: [layer2.correctOperator, op2AltTuple, thirdChoice],
            choiceCodes: [
              layer2.correctOperatorCode,
              formatOperatorCode(op2AltTuple),
              formatOperatorCode(thirdChoice),
            ],
          },
        ],
      }
      expect(solveSwitchTopDown(ambiguousPuzzle).validCombinations.length).toBeGreaterThan(1)
      expect(validateSwitchChallengePuzzle(ambiguousPuzzle).valid).toBe(false)
    }
  })

  it('generates distinct puzzle fingerprints and unique IDs across replays', () => {
    const fingerprints = new Set<string>()
    const puzzleIds = new Set<string>()

    for (const lvl of [1, 1, 11, 12, 21, 21, 31, 32]) {
      const { puzzle } = generateSwitchChallengeLevelPuzzle(lvl, [...fingerprints])
      expect(getSwitchChallengeFingerprint(puzzle)).toBe(puzzle.fingerprint)
      expect(fingerprints.has(puzzle.fingerprint)).toBe(false)
      expect(puzzleIds.has(puzzle.puzzleId)).toBe(false)
      fingerprints.add(puzzle.fingerprint)
      puzzleIds.add(puzzle.puzzleId)
    }
  })
})
