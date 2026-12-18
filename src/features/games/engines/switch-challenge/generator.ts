import { GEO_SYMBOLS, GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import type {
  FixedOperatorLayer,
  FourShapeSequence,
  SelectableOperatorLayer,
  SwitchChallengePuzzle,
  SwitchLayerNode,
  SwitchOperatorTuple,
} from '@/features/games/engines/switch-challenge/types'
import {
  ALL_SWITCH_OPERATORS,
  applySwitchLayersBottomUp,
  applySwitchLayersTopDown,
  countFixedPoints,
  formatOperatorCode,
  formatOperatorHyphenated,
  formatOperatorSpaced,
  invertSwitchOperator,
  sequencesEqual,
  solveSwitchTopDown,
  validateSwitchChallengePuzzle,
} from '@/features/games/engines/switch-challenge/validator'
import type { SwitchChallengeLevelScaling } from '@/features/games/services/difficultyScalingEngine'

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const current = copy[i]
    const swap = copy[j]
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap
      copy[j] = current
    }
  }
  return copy
}

function swapOperatorPositions(
  operator: SwitchOperatorTuple,
  indexA: number,
  indexB: number,
): SwitchOperatorTuple {
  const next = [...operator]
  const valA = next[indexA]!
  const valB = next[indexB]!
  next[indexA] = valB
  next[indexB] = valA
  return [next[0]!, next[1]!, next[2]!, next[3]!]
}

function formatSymbolNames(sequence: readonly GeoSymbolId[]): string {
  return sequence.map((id) => GEO_SYMBOL_MAP[id].label).join(' → ')
}

export function getSwitchChallengeFingerprint(
  puzzle: Pick<SwitchChallengePuzzle, 'tier' | 'inputSequence' | 'targetOutput' | 'layers'>,
): string {
  const layerSignature = puzzle.layers
    .map((layer) =>
      layer.kind === 'fixed'
        ? `F:${layer.operatorCode}`
        : `S:${layer.correctOperatorCode}[${[...layer.choiceCodes].sort().join(',')}]`,
    )
    .join('>')
  return `sw3:${puzzle.tier}|${puzzle.inputSequence.join(',')}|${layerSignature}|${puzzle.targetOutput.join(',')}`
}

function selectOperatorFromPool(
  pool: readonly SwitchOperatorTuple[],
  rng: () => number,
  disallowedCodes: Set<string>,
): SwitchOperatorTuple {
  const shuffled = shuffleWithRng(pool, rng)
  for (const op of shuffled) {
    if (!disallowedCodes.has(formatOperatorCode(op))) {
      return op
    }
  }
  return shuffled[0] ?? [2, 3, 4, 1]
}

function buildLayerChoices(
  correctOp: SwitchOperatorTuple,
  includeInverse: boolean,
  rng: () => number,
  attemptOffset = 0,
): readonly [SwitchOperatorTuple, SwitchOperatorTuple, SwitchOperatorTuple] {
  const correctCode = formatOperatorCode(correctOp)
  const seen = new Set<string>([correctCode, '1234'])
  const distractors: SwitchOperatorTuple[] = []

  const tryAdd = (op: SwitchOperatorTuple) => {
    if (distractors.length >= 2) return
    const code = formatOperatorCode(op)
    if (!seen.has(code)) {
      seen.add(code)
      distractors.push(op)
    }
  }

  const inverseOp = invertSwitchOperator(correctOp)
  if (includeInverse) {
    tryAdd(inverseOp)
  }

  const swapPool = shuffleWithRng(
    [
      swapOperatorPositions(correctOp, 0, 1),
      swapOperatorPositions(correctOp, 1, 2),
      swapOperatorPositions(correctOp, 2, 3),
      swapOperatorPositions(correctOp, 0, 3),
      swapOperatorPositions(correctOp, 0, 2),
      swapOperatorPositions(correctOp, 1, 3),
    ],
    rng,
  )

  // Rotate starting offset on retries so distinct option sets are sampled if a multi-layer collision occurs
  const rotatedSwaps = [
    ...swapPool.slice(attemptOffset % swapPool.length),
    ...swapPool.slice(0, attemptOffset % swapPool.length),
  ]
  for (const candidate of rotatedSwaps) {
    tryAdd(candidate)
  }

  const allPool = shuffleWithRng(
    ALL_SWITCH_OPERATORS.filter((op) => formatOperatorCode(op) !== '1234'),
    rng,
  )
  for (const candidate of allPool) {
    if (distractors.length >= 2) break
    tryAdd(candidate)
  }

  const shuffled = shuffleWithRng([correctOp, distractors[0]!, distractors[1]!], rng)
  return [shuffled[0]!, shuffled[1]!, shuffled[2]!]
}

function buildReasoningExplanations(
  inputSequence: FourShapeSequence,
  targetOutput: FourShapeSequence,
  layers: readonly SwitchLayerNode[],
  trueOperators: readonly SwitchOperatorTuple[],
): {
  topDownSteps: readonly string[]
  bottomUpSteps: readonly string[]
  explanation: string
} {
  const forward = applySwitchLayersTopDown(inputSequence, trueOperators)
  const backward = applySwitchLayersBottomUp(targetOutput, trueOperators)

  const topDownSteps: string[] = [`Start Top Input: ${formatSymbolNames(inputSequence)}.`]
  let prevSeq: FourShapeSequence = inputSequence
  for (let i = 0; i < layers.length; i += 1) {
    const op = trueOperators[i]!
    const nextSeq =
      i < forward.intermediateSequences.length ? forward.intermediateSequences[i]! : forward.output
    const roleTag = layers[i]!.kind === 'fixed' ? 'Fixed' : 'Selected'
    topDownSteps.push(
      `Layer ${i + 1} (${roleTag} ${formatOperatorHyphenated(op)}): ${formatSymbolNames(prevSeq)} ⇒ ${formatSymbolNames(nextSeq)}.`,
    )
    prevSeq = nextSeq
  }

  const bottomUpSteps: string[] = [`Start Bottom Target: ${formatSymbolNames(targetOutput)}.`]
  let currBottom: FourShapeSequence = targetOutput
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const op = trueOperators[i]!
    const inv = invertSwitchOperator(op)
    const stepIdxFromBottom = layers.length - 1 - i
    const recovered = backward.precedingSequencesBottomUp[stepIdxFromBottom]!
    bottomUpSteps.push(
      `Undo Layer ${i + 1} (inverse ${formatOperatorHyphenated(inv)} of ${formatOperatorHyphenated(op)}): ${formatSymbolNames(currBottom)} ⇐ ${formatSymbolNames(recovered)}.`,
    )
    currBottom = recovered
  }

  const answerSummary = layers
    .map((layer, idx) =>
      layer.kind === 'selectable'
        ? `Layer ${idx + 1}: ${formatOperatorSpaced(layer.correctOperator)}`
        : null,
    )
    .filter((item): item is string => item !== null)
    .join(' · ')

  const explanation =
    layers.length === 1
      ? `Operator ${formatOperatorHyphenated(trueOperators[0]!)} maps Top (${formatSymbolNames(inputSequence)}) to Bottom (${formatSymbolNames(targetOutput)}).`
      : `Solution [${answerSummary}] satisfies both Top-Down and Bottom-Up checks across all ${layers.length} layers.`

  return {
    topDownSteps,
    bottomUpSteps,
    explanation,
  }
}

export function generateSwitchChallengeCandidate(
  seed: number,
  puzzleId: string,
  scaling: SwitchChallengeLevelScaling,
): SwitchChallengePuzzle {
  const rng = createSeededRng(seed)

  const shuffledShapes = shuffleWithRng(GEO_SYMBOLS, rng)
  const inputSequence: FourShapeSequence = [
    shuffledShapes[0]!.id,
    shuffledShapes[1]!.id,
    shuffledShapes[2]!.id,
    shuffledShapes[3]!.id,
  ]

  const nonIdentity = ALL_SWITCH_OPERATORS.filter((op) => formatOperatorCode(op) !== '1234')
  const derangements = nonIdentity.filter((op) => countFixedPoints(op) === 0)
  const easyFiltered = nonIdentity.filter((op) => {
    const fixed = countFixedPoints(op)
    return fixed >= scaling.minFixedPointsAllowed && fixed <= scaling.maxFixedPointsAllowed
  })
  const selectablePool =
    scaling.tier === 'easy' && easyFiltered.length > 0 ? easyFiltered : derangements

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const usedTrueCodes = new Set<string>(['1234'])
    const trueOperators: SwitchOperatorTuple[] = []

    for (let i = 0; i < scaling.layerRoles.length; i += 1) {
      const role = scaling.layerRoles[i]!
      const pool = role === 'fixed' ? derangements : selectablePool
      const op = selectOperatorFromPool(pool, rng, usedTrueCodes)
      usedTrueCodes.add(formatOperatorCode(op))
      trueOperators.push(op)
    }

    const forward = applySwitchLayersTopDown(inputSequence, trueOperators)
    const targetOutput: FourShapeSequence = forward.output

    // Reject identity net transformations unless multi-layer? Even better: always require visible change!
    if (sequencesEqual(inputSequence, targetOutput)) {
      continue
    }

    const layers: SwitchLayerNode[] = scaling.layerRoles.map((role, idx) => {
      const op = trueOperators[idx]!
      const code = formatOperatorCode(op)
      if (role === 'fixed') {
        const fixedNode: FixedOperatorLayer = {
          id: `layer-${idx + 1}`,
          layerIndex: idx,
          kind: 'fixed',
          operator: op,
          operatorCode: code,
        }
        return fixedNode
      }

      const choices = buildLayerChoices(op, scaling.includeInverseDistractor, rng, attempt + idx)
      const selectableNode: SelectableOperatorLayer = {
        id: `layer-${idx + 1}`,
        layerIndex: idx,
        kind: 'selectable',
        choices,
        choiceCodes: [
          formatOperatorCode(choices[0]),
          formatOperatorCode(choices[1]),
          formatOperatorCode(choices[2]),
        ],
        correctOperator: op,
        correctOperatorCode: code,
      }
      return selectableNode
    })

    // Critical 3^k uniqueness gate BEFORE constructing final object
    const solverCheck = solveSwitchTopDown({
      inputSequence,
      targetOutput,
      layers,
    })

    if (solverCheck.validCombinations.length !== 1) {
      continue
    }

    const correctCombinationCodes = layers
      .filter((layer): layer is SelectableOperatorLayer => layer.kind === 'selectable')
      .map((layer) => layer.correctOperatorCode)

    const { topDownSteps, bottomUpSteps, explanation } = buildReasoningExplanations(
      inputSequence,
      targetOutput,
      layers,
      trueOperators,
    )

    const basePuzzle: SwitchChallengePuzzle = {
      puzzleId,
      fingerprint: '',
      levelNumber: scaling.levelNumber,
      tier: scaling.tier,
      inputSequence,
      targetOutput,
      layers,
      intermediateSequences: forward.intermediateSequences,
      correctCombinationCodes,
      topDownSteps,
      bottomUpSteps,
      explanation,
    }

    const puzzle: SwitchChallengePuzzle = {
      ...basePuzzle,
      fingerprint: getSwitchChallengeFingerprint(basePuzzle),
    }

    const validation = validateSwitchChallengePuzzle(puzzle, scaling)
    if (validation.valid) {
      return puzzle
    }
  }

  throw new Error(
    `Unable to generate valid unique Switch Challenge puzzle at level ${scaling.levelNumber}`,
  )
}
