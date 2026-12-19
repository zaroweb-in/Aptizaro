import {
  getGridMemorizeDurationMs,
  GRID_MEMORIZE_DURATION_MS,
} from '@/features/games/engines/grid-challenge/types'
import type { EndlessDifficultyBandId } from '@/features/games/types'

export type RoundDifficulty = 'easy' | 'medium' | 'hard'

export const ROUND_DIFFICULTIES: readonly RoundDifficulty[] = ['easy', 'medium', 'hard'] as const

export const ROUND_DIFFICULTY_LABELS: Record<RoundDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

/**
 * Selects a difficulty uniformly at random from EASY, MEDIUM, and HARD.
 * Consecutive repeats are intentionally allowed with no forced progression.
 */
export function selectRandomDifficulty(rng: () => number = Math.random): RoundDifficulty {
  const idx = Math.floor(rng() * ROUND_DIFFICULTIES.length)
  return ROUND_DIFFICULTIES[Math.max(0, Math.min(idx, ROUND_DIFFICULTIES.length - 1))] ?? 'easy'
}

export function formatRoundLabel(roundNumber: number): string {
  const safe = Math.max(1, Math.floor(roundNumber))
  return `ROUND ${String(safe).padStart(2, '0')}`
}

export function getRoundDifficultyBand(difficulty: RoundDifficulty): EndlessDifficultyBand {
  switch (difficulty) {
    case 'easy':
      return {
        id: 'easy',
        label: 'Easy',
        shortLabel: 'Easy',
        minLevel: 1,
        maxLevel: null,
        badgeClass:
          'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]',
      }
    case 'medium':
      return {
        id: 'medium',
        label: 'Medium',
        shortLabel: 'Medium',
        minLevel: 1,
        maxLevel: null,
        badgeClass:
          'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]',
      }
    case 'hard':
      return {
        id: 'hard',
        label: 'Hard',
        shortLabel: 'Hard',
        minLevel: 1,
        maxLevel: null,
        badgeClass:
          'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]',
      }
  }
}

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
    badgeClass:
      'border-[var(--az-success-border)] bg-[var(--az-success-bg)] text-[var(--az-success-ink)]',
  },
  {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    minLevel: 11,
    maxLevel: 20,
    badgeClass:
      'border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]',
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    minLevel: 21,
    maxLevel: 30,
    badgeClass:
      'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    minLevel: 31,
    maxLevel: 40,
    badgeClass:
      'border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] text-[var(--az-warning-ink)]',
  },
  {
    id: 'very-hard',
    label: 'Very Hard',
    shortLabel: 'Very Hard',
    minLevel: 41,
    maxLevel: 50,
    badgeClass:
      'border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] text-[var(--az-warning-ink)]',
  },
  {
    id: 'expert',
    label: 'Expert',
    shortLabel: 'Expert',
    minLevel: 51,
    maxLevel: 60,
    badgeClass:
      'border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)]',
  },
  {
    id: 'advanced-expert',
    label: 'Advanced Expert',
    shortLabel: 'Adv. Expert',
    minLevel: 61,
    maxLevel: 70,
    badgeClass:
      'border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)]',
  },
  {
    id: 'master',
    label: 'Master / Endless',
    shortLabel: 'Master',
    minLevel: 71,
    maxLevel: null,
    badgeClass: 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]',
  },
] as const

export const SWITCH_CHALLENGE_DIFFICULTY_BANDS: readonly EndlessDifficultyBand[] = [
  {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    minLevel: 1,
    maxLevel: 10,
    badgeClass:
      'border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]',
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    minLevel: 11,
    maxLevel: 20,
    badgeClass:
      'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    minLevel: 21,
    maxLevel: 30,
    badgeClass:
      'border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] text-[var(--az-warning-ink)]',
  },
  {
    id: 'expert',
    label: 'Expert',
    shortLabel: 'Expert',
    minLevel: 31,
    maxLevel: null,
    badgeClass:
      'border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)]',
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

export const MOTION_CHALLENGE_DIFFICULTY_BANDS: readonly EndlessDifficultyBand[] = [
  {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    minLevel: 1,
    maxLevel: 5,
    badgeClass:
      'border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]',
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    minLevel: 6,
    maxLevel: 10,
    badgeClass:
      'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    minLevel: 11,
    maxLevel: 15,
    badgeClass:
      'border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] text-[var(--az-warning-ink)]',
  },
  {
    id: 'expert',
    label: 'Expert',
    shortLabel: 'Expert',
    minLevel: 16,
    maxLevel: null,
    badgeClass:
      'border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)]',
  },
] as const

export interface MotionChallengeLevelScaling {
  levelNumber: number
  band: EndlessDifficultyBand
  tierStage: 'easy-intro' | 'easy' | 'medium' | 'hard' | 'expert-initial' | 'expert-endless'
  targetBlockCount: number
  wallCount: number
  lengthThreeProbability: number
  minOptimalMoves: number
  maxOptimalMoves: number
  minBallMoves: number
  minBallTurns: number
  minBlockMoves: number
  minDistinctBlocksMoved: number
  hintAllowed: boolean
}

/**
 * Automatic endless scaling for Motion Challenge:
 * - Levels 1–5 (Easy): Challenging beginner puzzles (approaching L1–2 intro, multi-step L3–5).
 * - Levels 6–10 (Medium): Multi-corridor coupled gates and turn sequences.
 * - Levels 11–15 (Hard): Constrained labyrinth routes with coupled block clearances.
 * - Levels 16–20 (Expert): Advanced strategic multi-stage puzzles.
 * - Levels 21+ (Expert): Increasingly deep optimal paths and strategic dependencies.
 * Hints remain enabled at every level for accessibility.
 */
export function getMotionChallengeLevelScaling(
  rawLevelNumber: number,
): MotionChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getDifficultyBandForLevel(levelNumber, MOTION_CHALLENGE_DIFFICULTY_BANDS)

  // Easy: Levels 1–5 (L1–2 approachable intro, still requiring turns + multiple clearances; L3–5 fuller Easy)
  if (levelNumber <= 2) {
    return {
      levelNumber,
      band,
      tierStage: 'easy-intro',
      targetBlockCount: 4,
      wallCount: 3,
      lengthThreeProbability: 0.25,
      minOptimalMoves: 4,
      maxOptimalMoves: 7,
      minBallMoves: 2,
      minBallTurns: 1,
      minBlockMoves: 2,
      minDistinctBlocksMoved: 2,
      hintAllowed: true,
    }
  }

  if (levelNumber <= 5) {
    return {
      levelNumber,
      band,
      tierStage: 'easy',
      targetBlockCount: 5,
      wallCount: 4,
      lengthThreeProbability: 0.35,
      minOptimalMoves: 5,
      maxOptimalMoves: 8,
      minBallMoves: 2,
      minBallTurns: 1,
      minBlockMoves: 3,
      minDistinctBlocksMoved: 2,
      hintAllowed: true,
    }
  }

  // Medium: Levels 6–10
  if (levelNumber <= 10) {
    const upperHalf = levelNumber >= 9
    return {
      levelNumber,
      band,
      tierStage: 'medium',
      targetBlockCount: upperHalf ? 7 : 6,
      wallCount: upperHalf ? 5 : 4,
      lengthThreeProbability: 0.4,
      minOptimalMoves: upperHalf ? 8 : 7,
      maxOptimalMoves: 12,
      minBallMoves: 3,
      minBallTurns: 2,
      minBlockMoves: upperHalf ? 4 : 3,
      minDistinctBlocksMoved: 3,
      hintAllowed: true,
    }
  }

  // Hard: Levels 11–15
  if (levelNumber <= 15) {
    const upperHalf = levelNumber >= 14
    return {
      levelNumber,
      band,
      tierStage: 'hard',
      targetBlockCount: upperHalf ? 8 : 7,
      wallCount: upperHalf ? 6 : 5,
      lengthThreeProbability: 0.45,
      minOptimalMoves: upperHalf ? 10 : 9,
      maxOptimalMoves: 15,
      minBallMoves: 3,
      minBallTurns: 2,
      minBlockMoves: upperHalf ? 5 : 4,
      minDistinctBlocksMoved: 3,
      hintAllowed: true,
    }
  }

  // Expert: Levels 16–20
  if (levelNumber <= 20) {
    const upperHalf = levelNumber >= 19
    return {
      levelNumber,
      band,
      tierStage: 'expert-initial',
      targetBlockCount: upperHalf ? 9 : 8,
      wallCount: upperHalf ? 6 : 5,
      lengthThreeProbability: 0.5,
      minOptimalMoves: upperHalf ? 12 : 11,
      maxOptimalMoves: 18,
      minBallMoves: 3,
      minBallTurns: 2,
      minBlockMoves: 5,
      minDistinctBlocksMoved: 4,
      hintAllowed: true,
    }
  }

  // Expert: Levels 21+ (increasingly challenging strategic puzzles)
  const extraTier = Math.floor((levelNumber - 21) / 5)
  return {
    levelNumber,
    band,
    tierStage: 'expert-endless',
    targetBlockCount: Math.min(10, 9 + Math.floor((levelNumber - 21) / 10)),
    wallCount: Math.min(7, 6 + Math.floor((levelNumber - 21) / 10)),
    lengthThreeProbability: 0.55,
    minOptimalMoves: Math.min(16, 12 + extraTier),
    maxOptimalMoves: 24,
    minBallMoves: 4,
    minBallTurns: 3,
    minBlockMoves: Math.min(8, 6 + Math.floor(extraTier / 2)),
    minDistinctBlocksMoved: 4,
    hintAllowed: true,
  }
}

export interface GridChallengeLevelScaling {
  levelNumber: number
  band: EndlessDifficultyBand
  gridSize: 6 | 8 | 10
  sequenceLength: number
  memorizeDurationMs: number
  symmetryDurationMs: 3000
  recallDurationMs: 10000
  resultDurationMs: 3000
  stepLitMs: number
  stepGapMs: number
  minTurns: number
  minBoundingSpan: number
  maxAdjacentRun: number
  allowLongJumps: boolean
  symmetryRows: 5 | 6
  symmetryCols: 6 | 8
  symmetryMismatchCount: 1 | 2 | 3
  hintAllowed: boolean
  pointsPerCorrect: number
}

function buildGridMemorizeCadence(
  sequenceLength: number,
  memorizeDurationMs: number = GRID_MEMORIZE_DURATION_MS,
): {
  stepLitMs: number
  stepGapMs: number
} {
  const leadInMs = 60
  const totalBudgetMs = memorizeDurationMs - leadInMs
  const stepGapMs = sequenceLength <= 5 ? 80 : sequenceLength <= 8 ? 65 : 55
  const stepLitMs = Math.max(
    180,
    Math.floor((totalBudgetMs - sequenceLength * stepGapMs) / sequenceLength),
  )
  return { stepLitMs, stepGapMs }
}

/**
 * Endless scaling for the four-phase Grid Challenge (Levels 1..71+):
 * - Levels 1-10:  6x6 grid (3 to 6 target dots, 4s Memorize)
 * - Levels 11-20: 8x8 grid (6 to 8 target dots, 1s per dot Memorize)
 * - Levels 21+:   10x10 grid (8 to 11 target dots, 1s per dot Memorize)
 * Symmetry (3s), Recall (10s), and Result (3s) durations stay fixed.
 */
export function getGridChallengeLevelScaling(rawLevelNumber: number): GridChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getDifficultyBandForLevel(levelNumber)

  if (levelNumber <= 10) {
    const sequenceLength = levelNumber <= 2 ? 3 : levelNumber <= 5 ? 4 : levelNumber <= 8 ? 5 : 6
    const memorizeDurationMs = getGridMemorizeDurationMs(6, sequenceLength)
    const { stepLitMs, stepGapMs } = buildGridMemorizeCadence(sequenceLength, memorizeDurationMs)
    return {
      levelNumber,
      band,
      gridSize: 6,
      sequenceLength,
      memorizeDurationMs,
      symmetryDurationMs: 3000,
      recallDurationMs: 10000,
      resultDurationMs: 3000,
      stepLitMs,
      stepGapMs,
      minTurns: levelNumber <= 2 ? 1 : 2,
      minBoundingSpan: levelNumber <= 4 ? 3 : 4,
      maxAdjacentRun: 3,
      allowLongJumps: levelNumber >= 3,
      symmetryRows: 5,
      symmetryCols: 6,
      symmetryMismatchCount: levelNumber <= 5 ? 3 : 2,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (levelNumber <= 20) {
    const sequenceLength = levelNumber <= 14 ? 6 : levelNumber <= 18 ? 7 : 8
    const memorizeDurationMs = getGridMemorizeDurationMs(8, sequenceLength)
    const { stepLitMs, stepGapMs } = buildGridMemorizeCadence(sequenceLength, memorizeDurationMs)
    return {
      levelNumber,
      band,
      gridSize: 8,
      sequenceLength,
      memorizeDurationMs,
      symmetryDurationMs: 3000,
      recallDurationMs: 10000,
      resultDurationMs: 3000,
      stepLitMs,
      stepGapMs,
      minTurns: 3,
      minBoundingSpan: 6,
      maxAdjacentRun: 3,
      allowLongJumps: true,
      symmetryRows: 6,
      symmetryCols: 6,
      symmetryMismatchCount: 2,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  const sequenceLength = levelNumber <= 28 ? 8 : levelNumber <= 40 ? 9 : levelNumber <= 60 ? 10 : 11
  const memorizeDurationMs = getGridMemorizeDurationMs(10, sequenceLength)
  const { stepLitMs, stepGapMs } = buildGridMemorizeCadence(sequenceLength, memorizeDurationMs)

  return {
    levelNumber,
    band,
    gridSize: 10,
    sequenceLength,
    memorizeDurationMs,
    symmetryDurationMs: 3000,
    recallDurationMs: 10000,
    resultDurationMs: 3000,
    stepLitMs,
    stepGapMs,
    minTurns: levelNumber <= 35 ? 4 : 5,
    minBoundingSpan: levelNumber <= 35 ? 8 : 10,
    maxAdjacentRun: 2,
    allowLongJumps: true,
    symmetryRows: 6,
    symmetryCols: 8,
    symmetryMismatchCount: levelNumber <= 30 ? 2 : 1,
    hintAllowed: true,
    pointsPerCorrect: 10,
  }
}

export type QueensDifficulty = 'easy' | 'medium' | 'hard' | 'expert'

export const QUEENS_DIFFICULTY_ORDER: readonly QueensDifficulty[] = [
  'easy',
  'medium',
  'hard',
  'expert',
]

export const QUEENS_DIFFICULTY_LABELS: Record<QueensDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
}

export interface QueensChallengeLevelScaling {
  readonly difficulty: QueensDifficulty
  readonly difficultyLabel: string
  readonly levelNumber: number
  readonly boardSize: 4 | 5 | 6 | 7 | 8 | 9 | 10
  readonly hintAllowed: boolean
  readonly pointsPerCorrect: number
}

export function getQueensChallengeLevelScaling(
  difficulty: QueensDifficulty,
  levelNumber: number,
): QueensChallengeLevelScaling {
  const safeLevel = Math.max(1, Math.floor(levelNumber))
  const difficultyLabel = QUEENS_DIFFICULTY_LABELS[difficulty]

  if (difficulty === 'easy') {
    return {
      difficulty,
      difficultyLabel,
      levelNumber: safeLevel,
      boardSize: safeLevel <= 3 ? 4 : safeLevel <= 6 ? 5 : 6,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (difficulty === 'medium') {
    return {
      difficulty,
      difficultyLabel,
      levelNumber: safeLevel,
      boardSize: safeLevel <= 2 ? 5 : safeLevel <= 5 ? 6 : 7,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (difficulty === 'hard') {
    return {
      difficulty,
      difficultyLabel,
      levelNumber: safeLevel,
      boardSize: safeLevel <= 3 ? 7 : safeLevel <= 6 ? 8 : 9,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  return {
    difficulty,
    difficultyLabel,
    levelNumber: safeLevel,
    boardSize: safeLevel <= 2 ? 8 : safeLevel <= 5 ? 9 : 10,
    hintAllowed: true,
    pointsPerCorrect: 10,
  }
}

export type GeoSudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert'

export const GEO_SUDOKU_DIFFICULTIES: readonly GeoSudokuDifficulty[] = [
  'easy',
  'medium',
  'hard',
  'expert',
] as const

export function selectRandomGeoSudokuDifficulty(
  rng: () => number = Math.random,
): GeoSudokuDifficulty {
  const idx = Math.floor(rng() * GEO_SUDOKU_DIFFICULTIES.length)
  return (
    GEO_SUDOKU_DIFFICULTIES[
      Math.max(0, Math.min(idx, GEO_SUDOKU_DIFFICULTIES.length - 1))
    ] ?? 'easy'
  )
}

export function getGeoSudokuDifficultyBand(difficulty: GeoSudokuDifficulty): EndlessDifficultyBand {
  if (difficulty === 'expert') {
    return {
      id: 'expert',
      label: 'Expert',
      shortLabel: 'Expert',
      minLevel: 1,
      maxLevel: null,
      badgeClass:
        'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]',
    }
  }
  return getRoundDifficultyBand(difficulty)
}

export function getGeoSudokuScalingForDifficulty(
  difficulty: GeoSudokuDifficulty,
  rawLevelNumber = 1,
): GeoSudokuLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getGeoSudokuDifficultyBand(difficulty)

  if (difficulty === 'easy') {
    return {
      levelNumber,
      band,
      gridSize: 6,
      rowCluesCount: 3,
      extraMaskedCount: 14,
      choiceCount: 4,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (difficulty === 'medium') {
    return {
      levelNumber,
      band,
      gridSize: 6,
      rowCluesCount: 2,
      extraMaskedCount: 19,
      choiceCount: 4,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (difficulty === 'hard') {
    return {
      levelNumber,
      band,
      gridSize: 6,
      rowCluesCount: 1,
      extraMaskedCount: 23,
      choiceCount: 4,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  return {
    levelNumber,
    band,
    gridSize: 6,
    rowCluesCount: 1,
    extraMaskedCount: 26,
    choiceCount: 4,
    hintAllowed: true,
    pointsPerCorrect: 10,
  }
}

export function getSwitchChallengeScalingForDifficulty(
  difficulty: RoundDifficulty,
  rawLevelNumber = 1,
): SwitchChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getRoundDifficultyBand(difficulty)

  if (difficulty === 'easy') {
    return {
      levelNumber,
      tier: 'easy',
      band,
      layerRoles: ['selectable'],
      choicesPerSelectableLayer: 3,
      minFixedPointsAllowed: 0,
      maxFixedPointsAllowed: 1,
      includeInverseDistractor: true,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (difficulty === 'medium') {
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

export function getMotionChallengeScalingForDifficulty(
  difficulty: RoundDifficulty,
  rawLevelNumber = 1,
): MotionChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getRoundDifficultyBand(difficulty)

  if (difficulty === 'easy') {
    return {
      levelNumber,
      band,
      tierStage: 'easy',
      targetBlockCount: 5,
      wallCount: 4,
      lengthThreeProbability: 0.35,
      minOptimalMoves: 5,
      maxOptimalMoves: 8,
      minBallMoves: 2,
      minBallTurns: 1,
      minBlockMoves: 3,
      minDistinctBlocksMoved: 2,
      hintAllowed: true,
    }
  }

  if (difficulty === 'medium') {
    return {
      levelNumber,
      band,
      tierStage: 'medium',
      targetBlockCount: 6,
      wallCount: 4,
      lengthThreeProbability: 0.4,
      minOptimalMoves: 7,
      maxOptimalMoves: 12,
      minBallMoves: 3,
      minBallTurns: 2,
      minBlockMoves: 3,
      minDistinctBlocksMoved: 3,
      hintAllowed: true,
    }
  }

  return {
    levelNumber,
    band,
    tierStage: 'hard',
    targetBlockCount: 8,
    wallCount: 5,
    lengthThreeProbability: 0.45,
    minOptimalMoves: 9,
    maxOptimalMoves: 15,
    minBallMoves: 3,
    minBallTurns: 2,
    minBlockMoves: 4,
    minDistinctBlocksMoved: 3,
    hintAllowed: true,
  }
}

export function getGridChallengeScalingForDifficulty(
  difficulty: RoundDifficulty,
  rawLevelNumber = 1,
): GridChallengeLevelScaling {
  const levelNumber = Math.max(1, Math.floor(rawLevelNumber))
  const band = getRoundDifficultyBand(difficulty)

  if (difficulty === 'easy') {
    // Easy (6×6): beginner-friendly start, progressive round-by-round complexity
    const sequenceLength = levelNumber <= 2 ? 3 : levelNumber <= 5 ? 4 : levelNumber <= 8 ? 5 : 6
    const memorizeDurationMs = getGridMemorizeDurationMs(6, sequenceLength)
    const { stepLitMs, stepGapMs } = buildGridMemorizeCadence(sequenceLength, memorizeDurationMs)
    return {
      levelNumber,
      band,
      gridSize: 6,
      sequenceLength,
      memorizeDurationMs,
      symmetryDurationMs: 3000,
      recallDurationMs: 10000,
      resultDurationMs: 3000,
      stepLitMs,
      stepGapMs,
      minTurns: levelNumber <= 2 ? 1 : levelNumber <= 8 ? 2 : 3,
      minBoundingSpan: levelNumber <= 5 ? 3 : levelNumber <= 8 ? 4 : 5,
      maxAdjacentRun: levelNumber <= 8 ? 3 : 2,
      allowLongJumps: levelNumber >= 3,
      symmetryRows: levelNumber <= 8 ? 5 : 6,
      symmetryCols: 6,
      symmetryMismatchCount: levelNumber <= 5 ? 3 : 2,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  if (difficulty === 'medium') {
    // Medium (8×8): moderate start, progressive round-by-round complexity (~1s/dot memorize)
    const sequenceLength = levelNumber <= 3 ? 6 : levelNumber <= 6 ? 7 : levelNumber <= 9 ? 8 : 9
    const memorizeDurationMs = getGridMemorizeDurationMs(8, sequenceLength)
    const { stepLitMs, stepGapMs } = buildGridMemorizeCadence(sequenceLength, memorizeDurationMs)
    return {
      levelNumber,
      band,
      gridSize: 8,
      sequenceLength,
      memorizeDurationMs,
      symmetryDurationMs: 3000,
      recallDurationMs: 10000,
      resultDurationMs: 3000,
      stepLitMs,
      stepGapMs,
      minTurns: levelNumber <= 6 ? 3 : levelNumber <= 9 ? 4 : 5,
      minBoundingSpan: levelNumber <= 3 ? 5 : levelNumber <= 6 ? 6 : levelNumber <= 9 ? 7 : 8,
      maxAdjacentRun: levelNumber <= 6 ? 3 : 2,
      allowLongJumps: true,
      symmetryRows: 6,
      symmetryCols: levelNumber <= 9 ? 6 : 8,
      symmetryMismatchCount: levelNumber <= 3 ? 3 : levelNumber <= 9 ? 2 : 1,
      hintAllowed: true,
      pointsPerCorrect: 10,
    }
  }

  // Hard (10×10): challenging start, progressive round-by-round complexity (~1s/dot memorize)
  const sequenceLength = levelNumber <= 3 ? 8 : levelNumber <= 6 ? 9 : levelNumber <= 9 ? 10 : 11
  const memorizeDurationMs = getGridMemorizeDurationMs(10, sequenceLength)
  const { stepLitMs, stepGapMs } = buildGridMemorizeCadence(sequenceLength, memorizeDurationMs)
  return {
    levelNumber,
    band,
    gridSize: 10,
    sequenceLength,
    memorizeDurationMs,
    symmetryDurationMs: 3000,
    recallDurationMs: 10000,
    resultDurationMs: 3000,
    stepLitMs,
    stepGapMs,
    minTurns: levelNumber <= 6 ? 4 : levelNumber <= 9 ? 5 : 6,
    minBoundingSpan: levelNumber <= 3 ? 7 : levelNumber <= 6 ? 8 : levelNumber <= 9 ? 9 : 10,
    maxAdjacentRun: 2,
    allowLongJumps: true,
    symmetryRows: 6,
    symmetryCols: 8,
    symmetryMismatchCount: levelNumber <= 6 ? 2 : 1,
    hintAllowed: true,
    pointsPerCorrect: 10,
  }
}
