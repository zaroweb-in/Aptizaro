import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import type { SwitchTierId } from '@/features/games/services/difficultyScalingEngine'

export type SwitchPosition = 1 | 2 | 3 | 4

export type SwitchOperatorTuple = readonly [
  SwitchPosition,
  SwitchPosition,
  SwitchPosition,
  SwitchPosition,
]

export type SwitchOperatorCode = string

export type FourShapeSequence = readonly [GeoSymbolId, GeoSymbolId, GeoSymbolId, GeoSymbolId]

export interface FixedOperatorLayer {
  readonly id: string
  readonly layerIndex: number
  readonly kind: 'fixed'
  readonly operator: SwitchOperatorTuple
  readonly operatorCode: SwitchOperatorCode
}

export interface SelectableOperatorLayer {
  readonly id: string
  readonly layerIndex: number
  readonly kind: 'selectable'
  readonly choices: readonly [SwitchOperatorTuple, SwitchOperatorTuple, SwitchOperatorTuple]
  readonly choiceCodes: readonly [SwitchOperatorCode, SwitchOperatorCode, SwitchOperatorCode]
  readonly correctOperator: SwitchOperatorTuple
  readonly correctOperatorCode: SwitchOperatorCode
}

export type SwitchLayerNode = FixedOperatorLayer | SelectableOperatorLayer

export interface SwitchChallengePuzzle {
  readonly puzzleId: string
  readonly fingerprint: string
  readonly levelNumber: number
  readonly tier: SwitchTierId
  readonly inputSequence: FourShapeSequence
  readonly targetOutput: FourShapeSequence
  readonly layers: readonly SwitchLayerNode[]
  readonly intermediateSequences: readonly FourShapeSequence[]
  readonly correctCombinationCodes: readonly SwitchOperatorCode[]
  readonly topDownSteps: readonly string[]
  readonly bottomUpSteps: readonly string[]
  readonly explanation: string
}
