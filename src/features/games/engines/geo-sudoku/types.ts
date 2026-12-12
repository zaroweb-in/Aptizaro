import type { EndlessDifficultyBandId } from '@/features/games/types'

export type GeoSymbolId = 'circle' | 'triangle' | 'square' | 'diamond' | 'star' | 'hexagon'

export interface GeoSymbolMeta {
  id: GeoSymbolId
  label: string
  colorClass: string
  bgClass: string
}

export type GeoGridCell = GeoSymbolId | null
export type GeoGrid = readonly (readonly GeoGridCell[])[]
export type GeoSolutionGrid = readonly (readonly GeoSymbolId[])[]

export interface GeoSudokuLevelConfig {
  levelNumber: number
  difficultyBand: EndlessDifficultyBandId
  gridSize: 4 | 5 | 6
  rowCluesCount: number
  extraMaskedCount: number
  choiceCount: 3 | 4
  seed: number
  puzzleId?: string
}

export interface GeoSudokuPuzzle {
  puzzleId: string
  fingerprint: string
  levelNumber: number
  difficultyBand: EndlessDifficultyBandId
  gridSize: 4 | 5 | 6
  symbolPool: readonly GeoSymbolId[]
  solutionGrid: GeoSolutionGrid
  puzzleGrid: GeoGrid
  targetRow: number
  targetCol: number
  correctAnswer: GeoSymbolId
  choices: readonly GeoSymbolId[]
  rowEliminatedSymbols: readonly GeoSymbolId[]
  colEliminatedSymbols: readonly GeoSymbolId[]
  explanation: string
}
