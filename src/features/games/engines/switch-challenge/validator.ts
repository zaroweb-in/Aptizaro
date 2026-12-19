import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import type {
  SelectableOperatorLayer,
  SwitchChallengePuzzle,
  SwitchLayerNode,
  SwitchOperatorCode,
  SwitchOperatorTuple,
  SwitchPosition,
} from '@/features/games/engines/switch-challenge/types'
import {
  getSwitchChallengeLevelScaling,
  type SwitchChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import type { PuzzleValidationCheck } from '@/features/games/services/puzzleUniquenessValidator'

export const SWITCH_POSITIONS: readonly SwitchPosition[] = [1, 2, 3, 4] as const

function buildAllSwitchOperators(): readonly SwitchOperatorTuple[] {
  const results: SwitchOperatorTuple[] = []
  for (const a of SWITCH_POSITIONS) {
    for (const b of SWITCH_POSITIONS) {
      if (b === a) continue
      for (const c of SWITCH_POSITIONS) {
        if (c === a || c === b) continue
        for (const d of SWITCH_POSITIONS) {
          if (d === a || d === b || d === c) continue
          results.push([a, b, c, d])
        }
      }
    }
  }
  return results
}

export const ALL_SWITCH_OPERATORS: readonly SwitchOperatorTuple[] = buildAllSwitchOperators()

export function isValidSwitchOperator(
  operator: readonly number[],
): operator is SwitchOperatorTuple {
  if (operator.length !== 4) return false
  const seen = new Set<number>()
  for (const digit of operator) {
    if (digit !== 1 && digit !== 2 && digit !== 3 && digit !== 4) {
      return false
    }
    if (seen.has(digit)) {
      return false
    }
    seen.add(digit)
  }
  return seen.size === 4
}

export function formatOperatorCode(operator: SwitchOperatorTuple): SwitchOperatorCode {
  return `${operator[0]}${operator[1]}${operator[2]}${operator[3]}`
}

export function formatOperatorSpaced(operator: SwitchOperatorTuple): string {
  return `${operator[0]} ${operator[1]} ${operator[2]} ${operator[3]}`
}

export function formatOperatorHyphenated(operator: SwitchOperatorTuple): string {
  return `${operator[0]}-${operator[1]}-${operator[2]}-${operator[3]}`
}

export function countFixedPoints(operator: SwitchOperatorTuple): number {
  let fixed = 0
  for (let i = 0; i < 4; i += 1) {
    if (operator[i] === i + 1) {
      fixed += 1
    }
  }
  return fixed
}

/**
 * Computes the mathematical inverse of a 4-digit Switch permutation.
 * If forward `operator` maps Input -> Output via Output[k - 1] = Input[operator[k - 1] - 1],
 * applying `invertSwitchOperator(operator)` to Output recovers Input exactly.
 */
export function invertSwitchOperator(operator: SwitchOperatorTuple): SwitchOperatorTuple {
  const inverse: SwitchPosition[] = [1, 2, 3, 4]
  for (let i = 0; i < 4; i += 1) {
    const sourcePos = operator[i]
    if (sourcePos !== undefined) {
      inverse[sourcePos - 1] = (i + 1) as SwitchPosition
    }
  }
  return [inverse[0]!, inverse[1]!, inverse[2]!, inverse[3]!]
}

/**
 * Applies a 4-position Switch Challenge operator top-down:
 * Output position `k` (1-indexed) receives the symbol from Input position `operator[k - 1]`.
 * Example: Input [A, B, C, D] + 1423 -> [A, D, B, C].
 */
export function applySwitchOperator<T>(
  sequence: readonly [T, T, T, T],
  operator: SwitchOperatorTuple,
): [T, T, T, T] {
  return [
    sequence[operator[0] - 1]!,
    sequence[operator[1] - 1]!,
    sequence[operator[2] - 1]!,
    sequence[operator[3] - 1]!,
  ]
}

export function applySwitchLayersTopDown<T>(
  inputSequence: readonly [T, T, T, T],
  operators: readonly SwitchOperatorTuple[],
): {
  output: [T, T, T, T]
  intermediateSequences: readonly (readonly [T, T, T, T])[]
} {
  let current: [T, T, T, T] = [
    inputSequence[0],
    inputSequence[1],
    inputSequence[2],
    inputSequence[3],
  ]
  const intermediateSequences: [T, T, T, T][] = []

  for (let i = 0; i < operators.length; i += 1) {
    current = applySwitchOperator(current, operators[i]!)
    if (i < operators.length - 1) {
      intermediateSequences.push(current)
    }
  }

  return {
    output: current,
    intermediateSequences,
  }
}

export function applySwitchLayersBottomUp<T>(
  targetOutput: readonly [T, T, T, T],
  operators: readonly SwitchOperatorTuple[],
): {
  recoveredInput: [T, T, T, T]
  precedingSequencesBottomUp: readonly (readonly [T, T, T, T])[]
} {
  let current: [T, T, T, T] = [targetOutput[0], targetOutput[1], targetOutput[2], targetOutput[3]]
  const precedingSequencesBottomUp: [T, T, T, T][] = []

  for (let i = operators.length - 1; i >= 0; i -= 1) {
    const inverseOp = invertSwitchOperator(operators[i]!)
    current = applySwitchOperator(current, inverseOp)
    precedingSequencesBottomUp.push(current)
  }

  return {
    recoveredInput: current,
    precedingSequencesBottomUp,
  }
}

export function sequencesEqual<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

export interface EnumeratedLayerCombination {
  readonly fullOperators: readonly SwitchOperatorTuple[]
  readonly selectableOperators: readonly SwitchOperatorTuple[]
  readonly selectableCodes: readonly SwitchOperatorCode[]
}

export function enumerateSelectableCombinations(
  layers: readonly SwitchLayerNode[],
): readonly EnumeratedLayerCombination[] {
  const selectableLayers = layers.filter(
    (layer): layer is SelectableOperatorLayer => layer.kind === 'selectable',
  )

  if (selectableLayers.length === 0) {
    return []
  }

  let combinations: SwitchOperatorTuple[][] = [[]]
  for (const sLayer of selectableLayers) {
    const expanded: SwitchOperatorTuple[][] = []
    for (const prefix of combinations) {
      for (const option of sLayer.choices) {
        expanded.push([...prefix, option])
      }
    }
    combinations = expanded
  }

  return combinations.map((selectableOps) => {
    let selectableCursor = 0
    const fullOperators: SwitchOperatorTuple[] = layers.map((layer) => {
      if (layer.kind === 'fixed') {
        return layer.operator
      }
      const op = selectableOps[selectableCursor]!
      selectableCursor += 1
      return op
    })

    return {
      fullOperators,
      selectableOperators: selectableOps,
      selectableCodes: selectableOps.map(formatOperatorCode),
    }
  })
}

export interface CombinationSolverResult {
  readonly totalTested: number
  readonly validCombinations: readonly EnumeratedLayerCombination[]
}

export function solveSwitchTopDown(
  puzzle: Pick<SwitchChallengePuzzle, 'inputSequence' | 'targetOutput' | 'layers'>,
): CombinationSolverResult {
  const allCombos = enumerateSelectableCombinations(puzzle.layers)
  const validCombinations = allCombos.filter((combo) => {
    const { output } = applySwitchLayersTopDown(puzzle.inputSequence, combo.fullOperators)
    return sequencesEqual(output, puzzle.targetOutput)
  })

  return {
    totalTested: allCombos.length,
    validCombinations,
  }
}

export function solveSwitchBottomUp(
  puzzle: Pick<SwitchChallengePuzzle, 'inputSequence' | 'targetOutput' | 'layers'>,
): CombinationSolverResult {
  const allCombos = enumerateSelectableCombinations(puzzle.layers)
  const validCombinations = allCombos.filter((combo) => {
    const { recoveredInput } = applySwitchLayersBottomUp(puzzle.targetOutput, combo.fullOperators)
    return sequencesEqual(recoveredInput, puzzle.inputSequence)
  })

  return {
    totalTested: allCombos.length,
    validCombinations,
  }
}

function isKnownGeoSymbol(symbol: GeoSymbolId): boolean {
  return Object.prototype.hasOwnProperty.call(GEO_SYMBOL_MAP, symbol)
}

function isDistinctFourShapePermutation(
  seq: readonly GeoSymbolId[],
  referenceSet: Set<GeoSymbolId>,
): boolean {
  if (seq.length !== 4) return false
  const unique = new Set(seq)
  if (unique.size !== 4) return false
  for (const item of unique) {
    if (!referenceSet.has(item)) return false
  }
  return true
}

export function validateSwitchChallengePuzzle(
  puzzle: SwitchChallengePuzzle,
  expectedScalingOverride?: SwitchChallengeLevelScaling,
): PuzzleValidationCheck {
  if (puzzle.inputSequence.length !== 4 || puzzle.targetOutput.length !== 4) {
    return { valid: false, reason: 'Input and target sequences must each contain 4 symbols.' }
  }

  for (const symbol of puzzle.inputSequence) {
    if (!isKnownGeoSymbol(symbol)) {
      return { valid: false, reason: `Unknown input symbol: ${symbol}` }
    }
  }

  const inputUnique = new Set(puzzle.inputSequence)
  if (inputUnique.size !== 4) {
    return { valid: false, reason: 'Input sequence must contain 4 distinct symbols.' }
  }

  if (!isDistinctFourShapePermutation(puzzle.targetOutput, inputUnique)) {
    return { valid: false, reason: 'Target output must be a permutation of input symbols.' }
  }

  const expectedScaling =
    expectedScalingOverride ?? getSwitchChallengeLevelScaling(puzzle.levelNumber)
  if (puzzle.tier !== expectedScaling.tier) {
    return { valid: false, reason: `Puzzle tier mismatch for level ${puzzle.levelNumber}.` }
  }

  if (puzzle.layers.length !== expectedScaling.layerRoles.length) {
    return {
      valid: false,
      reason: `Expected ${expectedScaling.layerRoles.length} layers for level ${puzzle.levelNumber}.`,
    }
  }

  const trueOperators: SwitchOperatorTuple[] = []
  const expectedSelectableCodes: string[] = []

  for (let i = 0; i < puzzle.layers.length; i += 1) {
    const layer = puzzle.layers[i]!
    const expectedRole = expectedScaling.layerRoles[i]!
    if (layer.kind !== expectedRole || layer.layerIndex !== i) {
      return { valid: false, reason: `Layer ${i + 1} role/index mismatch.` }
    }

    if (layer.kind === 'fixed') {
      if (!isValidSwitchOperator(layer.operator)) {
        return { valid: false, reason: `Fixed layer ${i + 1} has invalid permutation.` }
      }
      if (formatOperatorCode(layer.operator) !== layer.operatorCode) {
        return { valid: false, reason: `Fixed layer ${i + 1} code mismatch.` }
      }
      trueOperators.push(layer.operator)
    } else {
      if (!isValidSwitchOperator(layer.correctOperator)) {
        return { valid: false, reason: `Selectable layer ${i + 1} correct operator invalid.` }
      }
      if (formatOperatorCode(layer.correctOperator) !== layer.correctOperatorCode) {
        return { valid: false, reason: `Selectable layer ${i + 1} correct code mismatch.` }
      }
      if (layer.choices.length !== 3 || layer.choiceCodes.length !== 3) {
        return { valid: false, reason: `Selectable layer ${i + 1} must have exactly 3 choices.` }
      }

      const seenChoices = new Set<string>()
      for (let cIdx = 0; cIdx < 3; cIdx += 1) {
        const op = layer.choices[cIdx]!
        if (!isValidSwitchOperator(op)) {
          return { valid: false, reason: `Invalid choice permutation in layer ${i + 1}.` }
        }
        const code = formatOperatorCode(op)
        if (layer.choiceCodes[cIdx] !== code) {
          return { valid: false, reason: `Choice code mismatch in layer ${i + 1}.` }
        }
        if (seenChoices.has(code)) {
          return { valid: false, reason: `Duplicate option ${code} in layer ${i + 1}.` }
        }
        seenChoices.add(code)
      }

      if (!seenChoices.has(layer.correctOperatorCode)) {
        return { valid: false, reason: `Correct operator missing from layer ${i + 1} choices.` }
      }

      trueOperators.push(layer.correctOperator)
      expectedSelectableCodes.push(layer.correctOperatorCode)
    }
  }

  if (
    expectedSelectableCodes.length !== puzzle.correctCombinationCodes.length ||
    expectedSelectableCodes.some((code, idx) => puzzle.correctCombinationCodes[idx] !== code)
  ) {
    return { valid: false, reason: 'Correct combination code array mismatch.' }
  }

  const forwardCheck = applySwitchLayersTopDown(puzzle.inputSequence, trueOperators)
  if (!sequencesEqual(forwardCheck.output, puzzle.targetOutput)) {
    return { valid: false, reason: 'Sequential application of layers does not reach target.' }
  }

  if (
    forwardCheck.intermediateSequences.length !== puzzle.intermediateSequences.length ||
    forwardCheck.intermediateSequences.some(
      (seq, idx) => !sequencesEqual(seq, puzzle.intermediateSequences[idx]!),
    )
  ) {
    return { valid: false, reason: 'Intermediate sequence mismatch.' }
  }

  // Test ALL 3^k combinations via both Top-Down and Bottom-Up independent solvers
  const expectedComboCount = 3 ** expectedSelectableCodes.length
  const topDown = solveSwitchTopDown(puzzle)
  const bottomUp = solveSwitchBottomUp(puzzle)

  if (topDown.totalTested !== expectedComboCount || bottomUp.totalTested !== expectedComboCount) {
    return { valid: false, reason: 'Failed to enumerate all 3^k combinations.' }
  }

  if (topDown.validCombinations.length !== 1 || bottomUp.validCombinations.length !== 1) {
    return {
      valid: false,
      reason: `Ambiguous or unsolvable puzzle: TopDown=${topDown.validCombinations.length}, BottomUp=${bottomUp.validCombinations.length} valid combinations among ${expectedComboCount}.`,
    }
  }

  const topDownCodes = topDown.validCombinations[0]!.selectableCodes
  const bottomUpCodes = bottomUp.validCombinations[0]!.selectableCodes

  const matchesExpected =
    topDownCodes.every((code, idx) => code === expectedSelectableCodes[idx]) &&
    bottomUpCodes.every((code, idx) => code === expectedSelectableCodes[idx])

  if (!matchesExpected) {
    return { valid: false, reason: 'Unique solver solution does not match puzzle key.' }
  }

  return { valid: true }
}
