import type { GameSlug } from '@/features/games/registry'
import {
  getGeoSudokuLevelScaling,
  getGridChallengeLevelScaling,
  getMotionChallengeLevelScaling,
  getQueensChallengeLevelScaling,
  getSwitchChallengeLevelScaling,
  type QueensDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import type {
  PlayableGameSlug,
  RoundPerformanceTelemetry,
  ScoredRoundResult,
} from '@/features/games/types'
import type { AttemptAnswer, GameAttempt } from '@/lib/database.types'

export function roundPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  const clamped = Math.max(0, Math.min(100, value))
  return Math.round(clamped * 100) / 100
}

export function formatPercentDisplay(value: number): string {
  const rounded1 = Math.round(Math.max(0, Math.min(100, value)) * 10) / 10
  return Number.isInteger(rounded1) ? `${rounded1}%` : `${rounded1.toFixed(1)}%`
}

export function computeExpectedTimeSeconds(
  gameSlug: PlayableGameSlug,
  levelNumber: number,
  options: { optimalMoves?: number } = {},
): number {
  const level = Math.max(1, Math.floor(levelNumber))

  switch (gameSlug) {
    case 'motion-challenge': {
      const scaling = getMotionChallengeLevelScaling(level)
      const optimalMoves = Math.max(1, options.optimalMoves ?? scaling.minOptimalMoves)
      if (scaling.band.id === 'easy') return Math.round(optimalMoves * 2.8 + 4)
      if (scaling.band.id === 'medium') return Math.round(optimalMoves * 3.2 + 6)
      if (scaling.band.id === 'hard') return Math.round(optimalMoves * 3.6 + 8)
      return Math.round(optimalMoves * 4.0 + 10)
    }
    case 'geo-sudoku': {
      const scaling = getGeoSudokuLevelScaling(level)
      const base = scaling.gridSize === 4 ? 8 : scaling.gridSize === 5 ? 12 : 16
      return Math.round(base + scaling.extraMaskedCount * 0.6)
    }
    case 'switch-challenge': {
      const scaling = getSwitchChallengeLevelScaling(level)
      if (scaling.tier === 'easy') return 10
      if (scaling.tier === 'medium') return 14
      if (scaling.tier === 'hard') return 20
      return 26
    }
    case 'grid-challenge': {
      const scaling = getGridChallengeLevelScaling(level)
      return Math.round(4 + 2.3 + scaling.sequenceLength * 1.1)
    }
    case 'queens-challenge': {
      const scaling = getQueensChallengeLevelScaling('medium', level)
      return Math.round(scaling.boardSize * 4.5)
    }
  }
}

export function computeTimeEfficiencyPercent(
  expectedTimeSeconds: number | null,
  actualSeconds: number,
  completedSuccessfully: boolean,
): number | null {
  if (!completedSuccessfully || expectedTimeSeconds === null || expectedTimeSeconds <= 0) {
    return null
  }
  const safeActual = Math.max(1, actualSeconds)
  return roundPercent(Math.min(100, (expectedTimeSeconds / safeActual) * 100))
}

export function computeMotionRoundPerformance(params: {
  solved: boolean
  timedOut: boolean
  autoSolved: boolean
  optimalMoves: number
  actualMoves: number
  invalidAttempts: number
  levelNumber: number
  hintUsed: boolean
  elapsedSeconds?: number
}): RoundPerformanceTelemetry {
  const optimalMoves = Math.max(1, Math.floor(params.optimalMoves))
  const actualMoves = Math.max(0, Math.floor(params.actualMoves))
  const invalidAttempts = Math.max(0, Math.floor(params.invalidAttempts))
  const isValidSolve = params.solved && !params.timedOut && !params.autoSolved
  const denominator = Math.max(1, actualMoves + invalidAttempts)
  const roundAccuracyPercent = isValidSolve
    ? roundPercent(Math.min(100, (optimalMoves / denominator) * 100))
    : 0
  const extraMoves = isValidSolve ? Math.max(0, actualMoves - optimalMoves) : 0
  const expectedTimeSeconds = computeExpectedTimeSeconds('motion-challenge', params.levelNumber, {
    optimalMoves,
  })
  const timeEfficiencyPercent =
    params.elapsedSeconds !== undefined
      ? computeTimeEfficiencyPercent(expectedTimeSeconds, params.elapsedSeconds, isValidSolve)
      : null

  return {
    telemetryVersion: 2,
    gameSlug: 'motion-challenge',
    roundAccuracyPercent,
    expectedTimeSeconds,
    timeEfficiencyPercent,
    timedOut: params.timedOut,
    autoSolved: params.autoSolved,
    hintUsed: params.hintUsed,
    optimalMoves,
    actualMoves,
    invalidAttempts,
    extraMoves,
  }
}

export function computeGeoSudokuRoundPerformance(params: {
  correctPlacements: number
  wrongPlacements: number
  skipped: boolean
  timedOut: boolean
  levelNumber: number
  hintUsed: boolean
  elapsedSeconds?: number
}): RoundPerformanceTelemetry {
  const correctPlacements = Math.max(0, Math.floor(params.correctPlacements))
  const wrongPlacements = Math.max(0, Math.floor(params.wrongPlacements))
  const totalPlacements = correctPlacements + wrongPlacements
  const completedCleanly = !params.skipped && !params.timedOut && correctPlacements > 0
  const roundAccuracyPercent =
    !params.skipped && !params.timedOut && totalPlacements > 0
      ? roundPercent((correctPlacements / totalPlacements) * 100)
      : 0
  const expectedTimeSeconds = computeExpectedTimeSeconds('geo-sudoku', params.levelNumber)
  const timeEfficiencyPercent =
    params.elapsedSeconds !== undefined
      ? computeTimeEfficiencyPercent(expectedTimeSeconds, params.elapsedSeconds, completedCleanly)
      : null

  return {
    telemetryVersion: 2,
    gameSlug: 'geo-sudoku',
    roundAccuracyPercent,
    expectedTimeSeconds,
    timeEfficiencyPercent,
    timedOut: params.timedOut,
    hintUsed: params.hintUsed,
    correctPlacements,
    wrongPlacements,
  }
}

export function computeSwitchRoundPerformance(params: {
  outcome: 'correct' | 'incorrect' | 'skipped'
  timedOut: boolean
  levelNumber: number
  hintUsed: boolean
  elapsedSeconds?: number
}): RoundPerformanceTelemetry {
  const isCorrect = params.outcome === 'correct' && !params.timedOut
  const correctAnswers = isCorrect ? 1 : 0
  const scoredQuestions = 1
  const roundAccuracyPercent = roundPercent((correctAnswers / scoredQuestions) * 100)
  const expectedTimeSeconds = computeExpectedTimeSeconds('switch-challenge', params.levelNumber)
  const timeEfficiencyPercent =
    params.elapsedSeconds !== undefined
      ? computeTimeEfficiencyPercent(expectedTimeSeconds, params.elapsedSeconds, isCorrect)
      : null

  return {
    telemetryVersion: 2,
    gameSlug: 'switch-challenge',
    roundAccuracyPercent,
    expectedTimeSeconds,
    timeEfficiencyPercent,
    timedOut: params.timedOut,
    hintUsed: params.hintUsed,
    correctAnswers,
    scoredQuestions,
  }
}

export function computeGridRoundPerformance(params: {
  symmetryCorrectCount: number
  symmetryTotalCount: number
  recallMatchedPositions: number
  recallRequiredPositions: number
  skipped: boolean
  recallTimedOut: boolean
  symmetryTimedOut: boolean
  levelNumber: number
  hintUsed: boolean
  elapsedSeconds?: number
}): RoundPerformanceTelemetry {
  const symTotal = Math.max(1, Math.floor(params.symmetryTotalCount))
  const symCorrect = params.skipped
    ? 0
    : Math.max(0, Math.min(symTotal, Math.floor(params.symmetryCorrectCount)))
  const recallRequired = Math.max(1, Math.floor(params.recallRequiredPositions))
  const recallMatched = params.skipped
    ? 0
    : Math.max(0, Math.min(recallRequired, Math.floor(params.recallMatchedPositions)))

  const symmetryAccuracyPercent = roundPercent((symCorrect / symTotal) * 100)
  const recallAccuracyPercent = roundPercent((recallMatched / recallRequired) * 100)
  const roundAccuracyPercent = params.skipped
    ? 0
    : roundPercent(symmetryAccuracyPercent * 0.5 + recallAccuracyPercent * 0.5)

  const strictSuccess =
    !params.skipped &&
    !params.recallTimedOut &&
    !params.symmetryTimedOut &&
    symCorrect === symTotal &&
    recallMatched === recallRequired
  const expectedTimeSeconds = computeExpectedTimeSeconds('grid-challenge', params.levelNumber)
  const timeEfficiencyPercent =
    params.elapsedSeconds !== undefined
      ? computeTimeEfficiencyPercent(expectedTimeSeconds, params.elapsedSeconds, strictSuccess)
      : null

  return {
    telemetryVersion: 2,
    gameSlug: 'grid-challenge',
    roundAccuracyPercent,
    expectedTimeSeconds,
    timeEfficiencyPercent,
    timedOut: params.recallTimedOut || params.symmetryTimedOut,
    hintUsed: params.hintUsed,
    symmetryCorrectCount: symCorrect,
    symmetryTotalCount: symTotal,
    symmetryAccuracyPercent,
    recallMatchedPositions: recallMatched,
    recallRequiredPositions: recallRequired,
    recallAccuracyPercent,
  }
}

export function computeQueensChallengeRoundPerformance(params: {
  difficulty: QueensDifficulty
  boardSize: number
  levelNumber: number
  correctPlacements: number
  wrongPlacements: number
  elapsedSeconds?: number
  hintUsed?: boolean
  skipped?: boolean
}): RoundPerformanceTelemetry {
  const scaling = getQueensChallengeLevelScaling(params.difficulty, params.levelNumber)
  const expectedTimeSeconds = Math.round(scaling.boardSize * 4.5)
  const correctPlacements = Math.max(0, Math.floor(params.correctPlacements))
  const wrongPlacements = Math.max(0, Math.floor(params.wrongPlacements))
  const totalAttempts = correctPlacements + wrongPlacements

  const roundAccuracyPercent = params.skipped
    ? 0
    : totalAttempts > 0
      ? roundPercent((correctPlacements / totalAttempts) * 100)
      : 100

  const strictSuccess = !params.skipped && wrongPlacements === 0 && correctPlacements > 0
  const timeEfficiencyPercent =
    params.elapsedSeconds !== undefined
      ? computeTimeEfficiencyPercent(expectedTimeSeconds, params.elapsedSeconds, strictSuccess)
      : null

  return {
    telemetryVersion: 2,
    gameSlug: 'queens-challenge',
    roundAccuracyPercent,
    expectedTimeSeconds,
    timeEfficiencyPercent,
    hintUsed: params.hintUsed,
    correctPlacements,
    wrongPlacements,
    queensDifficulty: params.difficulty,
    boardSize: params.boardSize,
  }
}

export function finalizeRoundPerformanceWithTiming(
  performance: RoundPerformanceTelemetry,
  outcome: ScoredRoundResult['outcome'],
  elapsedSeconds: number,
): RoundPerformanceTelemetry {
  const completedSuccessfully =
    outcome === 'correct' && !performance.autoSolved && !performance.timedOut
  const timeEfficiencyPercent = computeTimeEfficiencyPercent(
    performance.expectedTimeSeconds,
    elapsedSeconds,
    completedSuccessfully,
  )
  return {
    ...performance,
    timeEfficiencyPercent,
  }
}

export function extractRoundMistakesCount(
  performance: RoundPerformanceTelemetry | null | undefined,
  fallbackOutcome?: ScoredRoundResult['outcome'],
): number {
  if (!performance) {
    return fallbackOutcome === 'incorrect' ? 1 : 0
  }
  switch (performance.gameSlug) {
    case 'motion-challenge':
      return (performance.extraMoves ?? 0) + (performance.invalidAttempts ?? 0)
    case 'geo-sudoku':
      return performance.wrongPlacements ?? 0
    case 'switch-challenge':
      return (performance.scoredQuestions ?? 1) - (performance.correctAnswers ?? 0)
    case 'grid-challenge': {
      const symErrors =
        (performance.symmetryTotalCount ?? 1) - (performance.symmetryCorrectCount ?? 0)
      const recallErrors =
        (performance.recallRequiredPositions ?? 0) - (performance.recallMatchedPositions ?? 0)
      return symErrors + recallErrors
    }
    case 'queens-challenge':
      return performance.wrongPlacements ?? 0
  }
}

export function computeSessionSummaryFromResults(results: readonly ScoredRoundResult[]): {
  accuracyPercent: number
  hasFairAccuracy: boolean
  timeEfficiencyPercent: number | null
  extraMovesOrMistakesCount: number
} {
  if (results.length === 0) {
    return {
      accuracyPercent: 0,
      hasFairAccuracy: false,
      timeEfficiencyPercent: null,
      extraMovesOrMistakesCount: 0,
    }
  }

  let accuracySum = 0
  let efficiencySum = 0
  let efficiencyCount = 0
  let mistakesSum = 0

  for (const result of results) {
    const perf = result.performance
    const roundAccuracy = perf ? perf.roundAccuracyPercent : result.outcome === 'correct' ? 100 : 0
    accuracySum += roundAccuracy

    if (perf?.timeEfficiencyPercent !== null && perf?.timeEfficiencyPercent !== undefined) {
      efficiencySum += perf.timeEfficiencyPercent
      efficiencyCount += 1
    }

    mistakesSum += extractRoundMistakesCount(perf, result.outcome)
  }

  return {
    accuracyPercent: roundPercent(accuracySum / results.length),
    hasFairAccuracy: true,
    timeEfficiencyPercent:
      efficiencyCount > 0 ? roundPercent(efficiencySum / efficiencyCount) : null,
    extraMovesOrMistakesCount: mistakesSum,
  }
}

export function extractAnswerPerformance(answer: AttemptAnswer): RoundPerformanceTelemetry | null {
  const snap = answer.question_snapshot
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return null
  const perf = (snap as Record<string, unknown>).performance
  if (!perf || typeof perf !== 'object' || Array.isArray(perf)) return null
  const rec = perf as Record<string, unknown>
  if (
    rec.telemetryVersion !== 2 ||
    typeof rec.roundAccuracyPercent !== 'number' ||
    typeof rec.gameSlug !== 'string'
  ) {
    return null
  }
  return rec as unknown as RoundPerformanceTelemetry
}

export interface EvaluatedRoundMetrics {
  accuracyPercent: number | null
  timeEfficiencyPercent: number | null
  mistakesOrExtraMoves: number | null
  isLegacyUnavailable: boolean
}

export function evaluateStoredAnswerMetrics(
  gameSlug: GameSlug,
  answer: AttemptAnswer,
): EvaluatedRoundMetrics {
  const perf = extractAnswerPerformance(answer)
  if (perf) {
    return {
      accuracyPercent: roundPercent(perf.roundAccuracyPercent),
      timeEfficiencyPercent: perf.timeEfficiencyPercent,
      mistakesOrExtraMoves: extractRoundMistakesCount(perf, answer.outcome),
      isLegacyUnavailable: false,
    }
  }

  // Legacy historical rows without v2 telemetry:
  // Switch Challenge and Geo Sudoku round outcomes accurately reflect 100% / 0% per question/placement.
  if (gameSlug === 'switch-challenge' || gameSlug === 'geo-sudoku') {
    return {
      accuracyPercent: answer.outcome === 'correct' ? 100 : 0,
      timeEfficiencyPercent: null,
      mistakesOrExtraMoves: answer.outcome === 'incorrect' ? 1 : 0,
      isLegacyUnavailable: false,
    }
  }

  // Motion Challenge and Grid Challenge legacy rounds lacked invalid attempts / partial recall data.
  return {
    accuracyPercent: null,
    timeEfficiencyPercent: null,
    mistakesOrExtraMoves: null,
    isLegacyUnavailable: true,
  }
}

export interface EvaluatedAttemptMetrics {
  accuracyPercent: number | null
  accuracySource: 'telemetry-v2' | 'legacy-outcome' | 'unavailable'
  roundAccuracyValues: number[]
  timeEfficiencyPercent: number | null
  roundEfficiencyValues: number[]
  mistakesOrExtraMoves: number | null
}

export function evaluateStoredAttemptMetrics(
  attempt: GameAttempt,
  attemptAnswers: readonly AttemptAnswer[],
): EvaluatedAttemptMetrics {
  const totalRounds = attempt.correct_count + attempt.incorrect_count + attempt.skipped_count

  if (attemptAnswers.length > 0) {
    const roundAccuracies: number[] = []
    const roundEfficiencies: number[] = []
    let hasV2 = false
    let hasLegacyUnavailable = false
    let mistakesSum = 0
    let hasMistakeData = false

    for (const answer of attemptAnswers) {
      const perf = extractAnswerPerformance(answer)
      if (perf) hasV2 = true
      const evaluated = evaluateStoredAnswerMetrics(attempt.game_slug as GameSlug, answer)
      if (evaluated.accuracyPercent !== null) {
        roundAccuracies.push(evaluated.accuracyPercent)
      } else if (evaluated.isLegacyUnavailable) {
        hasLegacyUnavailable = true
      }
      if (evaluated.timeEfficiencyPercent !== null) {
        roundEfficiencies.push(evaluated.timeEfficiencyPercent)
      }
      if (evaluated.mistakesOrExtraMoves !== null) {
        mistakesSum += evaluated.mistakesOrExtraMoves
        hasMistakeData = true
      }
    }

    if (hasLegacyUnavailable && !hasV2) {
      return {
        accuracyPercent: null,
        accuracySource: 'unavailable',
        roundAccuracyValues: [],
        timeEfficiencyPercent: null,
        roundEfficiencyValues: [],
        mistakesOrExtraMoves: null,
      }
    }

    return {
      accuracyPercent:
        roundAccuracies.length > 0
          ? roundPercent(
              roundAccuracies.reduce((sum, val) => sum + val, 0) / roundAccuracies.length,
            )
          : null,
      accuracySource: hasV2
        ? 'telemetry-v2'
        : roundAccuracies.length > 0
          ? 'legacy-outcome'
          : 'unavailable',
      roundAccuracyValues: roundAccuracies,
      timeEfficiencyPercent:
        roundEfficiencies.length > 0
          ? roundPercent(
              roundEfficiencies.reduce((sum, val) => sum + val, 0) / roundEfficiencies.length,
            )
          : null,
      roundEfficiencyValues: roundEfficiencies,
      mistakesOrExtraMoves: hasMistakeData ? mistakesSum : null,
    }
  }

  // Attempt has no saved answer rows (summary-only row)
  if (totalRounds === 0) {
    return {
      accuracyPercent: null,
      accuracySource: 'unavailable',
      roundAccuracyValues: [],
      timeEfficiencyPercent: null,
      roundEfficiencyValues: [],
      mistakesOrExtraMoves: null,
    }
  }

  if (attempt.game_slug === 'switch-challenge' || attempt.game_slug === 'geo-sudoku') {
    const roundAccuracies = [
      ...Array.from({ length: attempt.correct_count }, () => 100),
      ...Array.from({ length: attempt.incorrect_count + attempt.skipped_count }, () => 0),
    ]
    const accuracy = roundPercent((attempt.correct_count / totalRounds) * 100)
    return {
      accuracyPercent: accuracy,
      accuracySource: 'legacy-outcome',
      roundAccuracyValues: roundAccuracies,
      timeEfficiencyPercent: null,
      roundEfficiencyValues: [],
      mistakesOrExtraMoves: attempt.incorrect_count,
    }
  }

  // Legacy Motion/Grid attempts without v2 answer telemetry cannot reliably establish fair accuracy
  return {
    accuracyPercent: null,
    accuracySource: 'unavailable',
    roundAccuracyValues: [],
    timeEfficiencyPercent: null,
    roundEfficiencyValues: [],
    mistakesOrExtraMoves: null,
  }
}

export interface GameProgressAggregate {
  gameSlug: GameSlug
  sessions: number
  endedEarlyCount: number
  solvedRounds: number
  totalScore: number
  averageAccuracy: number | null
  recordedAccuracyRounds: number
  averageTimeEfficiency: number | null
  totalMistakesOrExtraMoves: number | null
}

export function computeProgressAnalytics(
  attempts: readonly GameAttempt[],
  answersByAttempt: ReadonlyMap<string, readonly AttemptAnswer[]>,
): {
  overallAverageAccuracy: number | null
  overallTimeEfficiency: number | null
  totalSolvedRounds: number
  totalMistakesOrExtraMoves: number | null
  byGame: Map<GameSlug, GameProgressAggregate>
} {
  const byGame = new Map<GameSlug, GameProgressAggregate>()
  const gameRoundAccuracies = new Map<GameSlug, number[]>()
  const gameRoundEfficiencies = new Map<GameSlug, number[]>()
  let totalSolvedRounds = 0
  let totalMistakesSum = 0
  let hasAnyMistakeData = false

  for (const attempt of attempts) {
    const slug = attempt.game_slug as GameSlug
    const attemptAnswers = answersByAttempt.get(attempt.id) ?? []
    const evaluated = evaluateStoredAttemptMetrics(attempt, attemptAnswers)

    const existing = byGame.get(slug) ?? {
      gameSlug: slug,
      sessions: 0,
      endedEarlyCount: 0,
      solvedRounds: 0,
      totalScore: 0,
      averageAccuracy: null,
      recordedAccuracyRounds: 0,
      averageTimeEfficiency: null,
      totalMistakesOrExtraMoves: null,
    }

    existing.sessions += 1
    if (attempt.status === 'abandoned') {
      existing.endedEarlyCount += 1
    }
    existing.solvedRounds += attempt.correct_count
    existing.totalScore += attempt.total_score
    totalSolvedRounds += attempt.correct_count

    if (evaluated.mistakesOrExtraMoves !== null) {
      existing.totalMistakesOrExtraMoves =
        (existing.totalMistakesOrExtraMoves ?? 0) + evaluated.mistakesOrExtraMoves
      totalMistakesSum += evaluated.mistakesOrExtraMoves
      hasAnyMistakeData = true
    }

    if (evaluated.roundAccuracyValues.length > 0) {
      const list = gameRoundAccuracies.get(slug) ?? []
      list.push(...evaluated.roundAccuracyValues)
      gameRoundAccuracies.set(slug, list)
    }

    if (evaluated.roundEfficiencyValues.length > 0) {
      const list = gameRoundEfficiencies.get(slug) ?? []
      list.push(...evaluated.roundEfficiencyValues)
      gameRoundEfficiencies.set(slug, list)
    }

    byGame.set(slug, existing)
  }

  const availableGameAccuracies: number[] = []
  const availableGameEfficiencies: number[] = []

  for (const [slug, agg] of byGame.entries()) {
    const accValues = gameRoundAccuracies.get(slug) ?? []
    if (accValues.length > 0) {
      agg.averageAccuracy = roundPercent(
        accValues.reduce((sum, v) => sum + v, 0) / accValues.length,
      )
      agg.recordedAccuracyRounds = accValues.length
      availableGameAccuracies.push(agg.averageAccuracy)
    }

    const effValues = gameRoundEfficiencies.get(slug) ?? []
    if (effValues.length > 0) {
      agg.averageTimeEfficiency = roundPercent(
        effValues.reduce((sum, v) => sum + v, 0) / effValues.length,
      )
      availableGameEfficiencies.push(agg.averageTimeEfficiency)
    }
  }

  const overallAverageAccuracy =
    availableGameAccuracies.length > 0
      ? roundPercent(
          availableGameAccuracies.reduce((sum, v) => sum + v, 0) / availableGameAccuracies.length,
        )
      : null

  const overallTimeEfficiency =
    availableGameEfficiencies.length > 0
      ? roundPercent(
          availableGameEfficiencies.reduce((sum, v) => sum + v, 0) /
            availableGameEfficiencies.length,
        )
      : null

  return {
    overallAverageAccuracy,
    overallTimeEfficiency,
    totalSolvedRounds,
    totalMistakesOrExtraMoves: hasAnyMistakeData ? totalMistakesSum : null,
    byGame,
  }
}
