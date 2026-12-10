import type { EndlessDifficultyBandId } from '@/features/games/types'

export interface EndlessDifficultyBand {
  id: EndlessDifficultyBandId
  label: string
  shortLabel: string
  minLevel: number
  maxLevel: number | null
  badgeClass: string
}

export const ENDLESS_DIFFICULTY_BANDS: readonly EndlessDifficultyBand[] = [
  {
    id: 'very-easy',
    label: 'Very Easy',
    shortLabel: 'Very Easy',
    minLevel: 1,
    maxLevel: 10,
    badgeClass: 'border-emerald-300/40 bg-emerald-400/15 text-emerald-200',
  },
  {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    minLevel: 11,
    maxLevel: 20,
    badgeClass: 'border-lime-300/40 bg-lime-400/15 text-lime-200',
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    minLevel: 21,
    maxLevel: 30,
    badgeClass: 'border-cyan-300/40 bg-cyan-400/15 text-cyan-200',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    minLevel: 31,
    maxLevel: 40,
    badgeClass: 'border-amber-300/40 bg-amber-400/15 text-amber-200',
  },
  {
    id: 'very-hard',
    label: 'Very Hard',
    shortLabel: 'Very Hard',
    minLevel: 41,
    maxLevel: 50,
    badgeClass: 'border-orange-300/40 bg-orange-500/20 text-orange-200',
  },
  {
    id: 'expert',
    label: 'Expert',
    shortLabel: 'Expert',
    minLevel: 51,
    maxLevel: 60,
    badgeClass: 'border-rose-300/40 bg-rose-500/20 text-rose-200',
  },
  {
    id: 'advanced-expert',
    label: 'Advanced Expert',
    shortLabel: 'Adv. Expert',
    minLevel: 61,
    maxLevel: 70,
    badgeClass: 'border-fuchsia-300/40 bg-fuchsia-500/20 text-fuchsia-200',
  },
  {
    id: 'master',
    label: 'Master / Endless',
    shortLabel: 'Master',
    minLevel: 71,
    maxLevel: null,
    badgeClass: 'border-violet-300/50 bg-violet-500/25 text-violet-100',
  },
] as const

export const SWITCH_CHALLENGE_DIFFICULTY_BANDS: readonly EndlessDifficultyBand[] = [
  {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    minLevel: 1,
    maxLevel: 10,
    badgeClass: 'border-emerald-300/40 bg-emerald-400/15 text-emerald-200',
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    minLevel: 11,
    maxLevel: 20,
    badgeClass: 'border-cyan-300/40 bg-cyan-400/15 text-cyan-200',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    minLevel: 21,
    maxLevel: 30,
    badgeClass: 'border-amber-300/40 bg-amber-400/15 text-amber-200',
  },
  {
    id: 'expert',
    label: 'Expert',
    shortLabel: 'Expert',
    minLevel: 31,
    maxLevel: null,
    badgeClass: 'border-rose-300/40 bg-rose-500/20 text-rose-200',
  },
] as const

export function getDifficultyBandForLevel(
  rawLevelNumber: number,
  bands: readonly EndlessDifficultyBand[] = ENDLESS_DIFFICULTY_BANDS,
): EndlessDifficultyBand {
  const level = Math.max(1, Math.floor(rawLevelNumber))
  for (const band of bands) {
    if (level >= band.minLevel && (band.maxLevel === null || level <= band.maxLevel)) {
      return band
    }
  }
  return bands[bands.length - 1] ?? ENDLESS_DIFFICULTY_BANDS[ENDLESS_DIFFICULTY_BANDS.length - 1]!
}

export interface GeoSudokuLevelScaling {
  levelNumber: number
  band: EndlessDifficultyBand
  gridSize: 4 | 5 | 6
  rowCluesCount: number
  extraMaskedCount: number
  choiceCount: 3 | 4
  hintAllowed: boolean
  pointsPerCorrect: number
}

/**
 * Gradual, endless scaling for Geo Sudoku across all level ranges (1..71+).
 * Increases grid symbols (4 -> 5 -> 6), missing-cell density, cross-axis clue splits,
 * choice plausibility, and hint scarcity without manual difficulty selection.
 */
export function getGeoSudokuLevelScaling(rawLevelNumber: number): GeoSudokuLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getDifficultyBandForLevel(levelNumber)

  // Gradual symbol count progression:
  // Levels 1–14: 4 symbols | Levels 15–34: 5 symbols | Levels 35+: 6 symbols
  const gridSize: 4 | 5 | 6 = levelNumber <= 14 ? 4 : levelNumber <= 34 ? 5 : 6
  const maxNonIntersecting = (gridSize - 1) * (gridSize - 1)

  // Gradually increase masked non-intersecting cells inside the board
  const baseMasked =
    levelNumber <= 10
      ? Math.floor((levelNumber - 1) / 3) + 1
      : levelNumber <= 20
        ? Math.floor((levelNumber - 11) / 2) + 3
        : levelNumber <= 30
          ? Math.floor((levelNumber - 21) / 2) + 5
          : levelNumber <= 40
            ? Math.floor((levelNumber - 31) / 2) + 8
            : Math.min(maxNonIntersecting, 11 + Math.floor((levelNumber - 41) / 3))

  const extraMaskedCount = Math.max(0, Math.min(maxNonIntersecting, baseMasked))

  // Balanced row/col clue split forces scanning both intersecting lines as levels rise
  const rowCluesCount =
    gridSize === 4
      ? levelNumber <= 4
        ? 2
        : levelNumber % 2 === 0
          ? 1
          : 2
      : Math.floor((gridSize - 1) / 2) + (levelNumber <= 25 && levelNumber % 2 === 1 ? 1 : 0)

  // Choices: 3 choices on early introductory levels (1–3), 4 choices from Level 4 onward
  const choiceCount: 3 | 4 = levelNumber <= 3 ? 3 : 4

  // Hints available up through Hard (Level 40), disabled from Very Hard (Level 41+) onward
  const hintAllowed = levelNumber <= 40

  return {
    levelNumber,
    band,
    gridSize,
    rowCluesCount,
    extraMaskedCount,
    choiceCount,
    hintAllowed,
    pointsPerCorrect: 10,
  }
}

export type SwitchLayerRole = 'fixed' | 'selectable'

export type SwitchTierId = 'easy' | 'medium' | 'hard' | 'expert'

export interface SwitchChallengeLevelScaling {
  levelNumber: number
  tier: SwitchTierId
  band: EndlessDifficultyBand
  layerRoles: readonly SwitchLayerRole[]
  choicesPerSelectableLayer: 3
  minFixedPointsAllowed: number
  maxFixedPointsAllowed: number
  includeInverseDistractor: boolean
  hintAllowed: boolean
  pointsPerCorrect: number
}

/**
 * Automatic multi-layer endless scaling for Switch Challenge:
 * - Levels 1–10 (Easy): 1 selectable layer (3 choices).
 * - Levels 11–20 (Medium): 2 layers (1 fixed + 1 selectable, alternating fixed top vs bottom).
 * - Levels 21–30 (Hard): 2 selectable layers (3 choices per layer -> 3^2 combinations).
 * - Levels 31+ (Expert): 3 layers combining fixed + selectable operators (middle selectable or 2 selectable + 1 fixed), progressing further at 41+.
 */
export function getSwitchChallengeLevelScaling(
  rawLevelNumber: number,
): SwitchChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getDifficultyBandForLevel(levelNumber, SWITCH_CHALLENGE_DIFFICULTY_BANDS)

  if (levelNumber <= 10) {
    return {
      levelNumber,
      tier: 'easy',
      band,
      layerRoles: ['selectable'],
      choicesPerSelectableLayer: 3,
      minFixedPointsAllowed: levelNumber <= 4 ? 2 : levelNumber <= 7 ? 1 : 0,
      maxFixedPointsAllowed: levelNumber <= 4 ? 2 : levelNumber <= 7 ? 1 : 0,
      includeInverseDistractor: levelNumber >= 5,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (levelNumber <= 20) {
    const fixedOnTop = levelNumber % 2 === 1
    return {
      levelNumber,
      tier: 'medium',
      band,
      layerRoles: fixedOnTop ? ['fixed', 'selectable'] : ['selectable', 'fixed'],
      choicesPerSelectableLayer: 3,
      minFixedPointsAllowed: 0,
      maxFixedPointsAllowed: 0,
      includeInverseDistractor: true,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (levelNumber <= 30) {
    return {
      levelNumber,
      tier: 'hard',
      band,
      layerRoles: ['selectable', 'selectable'],
      choicesPerSelectableLayer: 3,
      minFixedPointsAllowed: 0,
      maxFixedPointsAllowed: 0,
      includeInverseDistractor: true,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  // Expert (31+): cycles between fixed-top+fixed-bottom (1 selectable middle) and 2 selectable + 1 fixed;
  // from 41+, predominantly 2 selectable + 1 fixed across all positions with hints disabled.
  const expertPatternIndex = (levelNumber - 31) % 4
  let layerRoles: readonly SwitchLayerRole[]
  if (levelNumber <= 40 && expertPatternIndex === 0) {
    layerRoles = ['fixed', 'selectable', 'fixed']
  } else if (expertPatternIndex === 1) {
    layerRoles = ['fixed', 'selectable', 'selectable']
  } else if (expertPatternIndex === 2) {
    layerRoles = ['selectable', 'selectable', 'fixed']
  } else {
    layerRoles = ['selectable', 'fixed', 'selectable']
  }

  return {
    levelNumber,
    tier: 'expert',
    band,
    layerRoles,
    choicesPerSelectableLayer: 3,
    minFixedPointsAllowed: 0,
    maxFixedPointsAllowed: 0,
    includeInverseDistractor: true,
    hintAllowed: levelNumber <= 40,
    pointsPerCorrect: 10,
  }
}

export interface MotionChallengeLevelScaling {
  levelNumber: number
  band: EndlessDifficultyBand
  targetBlockCount: number
  wallCount: number
  lengthThreeProbability: number
  minOptimalMoves: number
  maxOptimalMoves: number
  hintAllowed: boolean
}

/**
 * Automatic endless scaling for Motion Challenge across 1..71+:
 * Scales block count, 3-cell block frequency, obstacle wall count, and
 * minimum solver-verified optimal solution length across all 8 AptiZaro bands.
 */
export function getMotionChallengeLevelScaling(
  rawLevelNumber: number,
): MotionChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getDifficultyBandForLevel(levelNumber, ENDLESS_DIFFICULTY_BANDS)

  if (levelNumber <= 10) {
    return {
      levelNumber,
      band,
      targetBlockCount: levelNumber <= 4 ? 3 : levelNumber <= 7 ? 4 : 5,
      wallCount: levelNumber <= 5 ? 0 : 1,
      lengthThreeProbability: 0.25,
      minOptimalMoves: levelNumber <= 4 ? 2 : 3,
      maxOptimalMoves: 6,
      hintAllowed: true,
    }
  }

  if (levelNumber <= 20) {
    return {
      levelNumber,
      band,
      targetBlockCount: levelNumber <= 15 ? 5 : 6,
      wallCount: levelNumber <= 15 ? 1 : 2,
      lengthThreeProbability: 0.35,
      minOptimalMoves: 4,
      maxOptimalMoves: 8,
      hintAllowed: true,
    }
  }

  if (levelNumber <= 30) {
    return {
      levelNumber,
      band,
      targetBlockCount: levelNumber <= 25 ? 7 : 8,
      wallCount: 2,
      lengthThreeProbability: 0.45,
      minOptimalMoves: 5,
      maxOptimalMoves: 10,
      hintAllowed: true,
    }
  }

  if (levelNumber <= 40) {
    return {
      levelNumber,
      band,
      targetBlockCount: levelNumber <= 35 ? 8 : 9,
      wallCount: levelNumber <= 35 ? 2 : 3,
      lengthThreeProbability: 0.5,
      minOptimalMoves: 6,
      maxOptimalMoves: 12,
      hintAllowed: true,
    }
  }

  return {
    levelNumber,
    band,
    targetBlockCount: Math.min(11, 9 + Math.floor((levelNumber - 41) / 10)),
    wallCount: levelNumber <= 55 ? 3 : 4,
    lengthThreeProbability: 0.55,
    minOptimalMoves: Math.min(10, 7 + Math.floor((levelNumber - 41) / 15)),
    maxOptimalMoves: 16,
    hintAllowed: false,
  }
}
