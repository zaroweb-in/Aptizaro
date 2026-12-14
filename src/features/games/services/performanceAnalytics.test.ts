import { describe, expect, it } from 'vitest'
import {
  computeExpectedTimeSeconds,
  computeGeoSudokuRoundPerformance,
  computeGridRoundPerformance,
  computeMotionRoundPerformance,
  computeProgressAnalytics,
  computeQueensChallengeRoundPerformance,
  computeSessionSummaryFromResults,
  computeSwitchRoundPerformance,
  computeTimeEfficiencyPercent,
  evaluateStoredAttemptMetrics,
  extractRoundMistakesCount,
} from '@/features/games/services/performanceAnalytics'
import type { RoundPerformanceTelemetry, ScoredRoundResult } from '@/features/games/types'
import type { AttemptAnswer, GameAttempt, Json } from '@/lib/database.types'

function makeAttempt(overrides: Partial<GameAttempt> = {}): GameAttempt {
  return {
    id: 'att-1',
    user_id: 'user-1',
    game_slug: 'motion-challenge',
    status: 'expired',
    started_at: '2026-12-14T10:00:00.000Z',
    ended_at: '2026-12-14T10:06:00.000Z',
    duration_seconds: 360,
    elapsed_seconds: 360,
    total_score: 0,
    correct_count: 0,
    incorrect_count: 0,
    skipped_count: 0,
    accuracy_percent: 0,
    levels_completed: 0,
    highest_level_reached: 1,
    ranked_eligible_reported: true,
    verification_status: 'unverified',
    leaderboard_eligible: false,
    created_at: '2026-12-14T10:06:00.000Z',
    ...overrides,
  }
}

function makeAnswer(overrides: Partial<AttemptAnswer> = {}): AttemptAnswer {
  return {
    id: 1,
    attempt_id: 'att-1',
    round_index: 1,
    level_number: 1,
    puzzle_id: 'p-1',
    difficulty_band: 'easy',
    outcome: 'correct',
    selected_answer: 'ok',
    correct_answer: 'ok',
    question_snapshot: {},
    explanation: '',
    points_awarded: 10,
    elapsed_seconds: 10,
    used_hint: false,
    created_at: '2026-12-14T10:01:00.000Z',
    ...overrides,
  }
}

function makePerfAnswer(
  attemptId: string,
  roundIndex: number,
  performance: RoundPerformanceTelemetry,
  overrides: Partial<AttemptAnswer> = {},
): AttemptAnswer {
  return makeAnswer({
    attempt_id: attemptId,
    round_index: roundIndex,
    question_snapshot: { performance } as unknown as Json,
    ...overrides,
  })
}

describe('performanceAnalytics: per-game formulas, time efficiency, legacy safety & averaging', () => {
  it('computes Motion Challenge accuracy from Optimal / (Actual + Invalid), capped at 100%, and 0% when unsolved/timed out', () => {
    const perfect = computeMotionRoundPerformance({
      solved: true,
      timedOut: false,
      autoSolved: false,
      optimalMoves: 4,
      actualMoves: 4,
      invalidAttempts: 0,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 12,
    })
    expect(perfect.roundAccuracyPercent).toBe(100)
    expect(perfect.extraMoves).toBe(0)

    // Extra valid moves reduce accuracy
    const extraMoves = computeMotionRoundPerformance({
      solved: true,
      timedOut: false,
      autoSolved: false,
      optimalMoves: 4,
      actualMoves: 6,
      invalidAttempts: 0,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 15,
    })
    expect(extraMoves.roundAccuracyPercent).toBe(66.67)
    expect(extraMoves.extraMoves).toBe(2)

    // Invalid attempts reduce accuracy even when solved in optimal valid moves
    const withInvalid = computeMotionRoundPerformance({
      solved: true,
      timedOut: false,
      autoSolved: false,
      optimalMoves: 4,
      actualMoves: 4,
      invalidAttempts: 2,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 15,
    })
    expect(withInvalid.roundAccuracyPercent).toBe(66.67)

    // Capped at 100% if multi-turn drag solves in fewer drags than optimal BFS moves
    const capped = computeMotionRoundPerformance({
      solved: true,
      timedOut: false,
      autoSolved: false,
      optimalMoves: 4,
      actualMoves: 3,
      invalidAttempts: 0,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 10,
    })
    expect(capped.roundAccuracyPercent).toBe(100)

    // Timed out, skipped, and auto-solved rounds score 0%
    const timedOut = computeMotionRoundPerformance({
      solved: false,
      timedOut: true,
      autoSolved: false,
      optimalMoves: 4,
      actualMoves: 7,
      invalidAttempts: 3,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 45,
    })
    expect(timedOut.roundAccuracyPercent).toBe(0)
    expect(timedOut.timeEfficiencyPercent).toBeNull()

    const autoSolved = computeMotionRoundPerformance({
      solved: false,
      timedOut: false,
      autoSolved: true,
      optimalMoves: 4,
      actualMoves: 4,
      invalidAttempts: 0,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 10,
    })
    expect(autoSolved.roundAccuracyPercent).toBe(0)
  })

  it('computes Geo Sudoku and Switch Challenge accuracy accurately across correct, wrong, skipped, and timed-out rounds', () => {
    const geoCorrect = computeGeoSudokuRoundPerformance({
      correctPlacements: 1,
      wrongPlacements: 0,
      skipped: false,
      timedOut: false,
      levelNumber: 1,
      hintUsed: true,
      elapsedSeconds: 8,
    })
    expect(geoCorrect.roundAccuracyPercent).toBe(100)
    expect(geoCorrect.hintUsed).toBe(true)

    const geoWrong = computeGeoSudokuRoundPerformance({
      correctPlacements: 0,
      wrongPlacements: 1,
      skipped: false,
      timedOut: false,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 8,
    })
    expect(geoWrong.roundAccuracyPercent).toBe(0)

    const geoMultiPlacement = computeGeoSudokuRoundPerformance({
      correctPlacements: 3,
      wrongPlacements: 2,
      skipped: false,
      timedOut: false,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 15,
    })
    expect(geoMultiPlacement.roundAccuracyPercent).toBe(60)

    const geoSkipped = computeGeoSudokuRoundPerformance({
      correctPlacements: 0,
      wrongPlacements: 0,
      skipped: true,
      timedOut: false,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: 5,
    })
    expect(geoSkipped.roundAccuracyPercent).toBe(0)

    const switchResults: ScoredRoundResult[] = [
      {
        puzzleId: 's1',
        levelNumber: 1,
        difficultyBand: 'easy',
        selectedOptionId: '1234',
        elapsedSeconds: 8,
        usedHint: false,
        outcome: 'correct',
        pointsAwarded: 10,
        performance: computeSwitchRoundPerformance({
          outcome: 'correct',
          timedOut: false,
          levelNumber: 1,
          hintUsed: false,
          elapsedSeconds: 8,
        }),
      },
      {
        puzzleId: 's2',
        levelNumber: 2,
        difficultyBand: 'easy',
        selectedOptionId: '4321',
        elapsedSeconds: 10,
        usedHint: false,
        outcome: 'incorrect',
        pointsAwarded: 0,
        performance: computeSwitchRoundPerformance({
          outcome: 'incorrect',
          timedOut: false,
          levelNumber: 2,
          hintUsed: false,
          elapsedSeconds: 10,
        }),
      },
      {
        puzzleId: 's3',
        levelNumber: 2,
        difficultyBand: 'easy',
        selectedOptionId: null,
        elapsedSeconds: 5,
        usedHint: false,
        outcome: 'skipped',
        pointsAwarded: 0,
        performance: computeSwitchRoundPerformance({
          outcome: 'skipped',
          timedOut: false,
          levelNumber: 2,
          hintUsed: false,
          elapsedSeconds: 5,
        }),
      },
      {
        puzzleId: 's4',
        levelNumber: 2,
        difficultyBand: 'easy',
        selectedOptionId: null,
        elapsedSeconds: 15,
        usedHint: false,
        outcome: 'incorrect',
        pointsAwarded: 0,
        performance: computeSwitchRoundPerformance({
          outcome: 'incorrect',
          timedOut: true,
          levelNumber: 2,
          hintUsed: false,
          elapsedSeconds: 15,
        }),
      },
    ]

    const switchSummary = computeSessionSummaryFromResults(switchResults)
    expect(switchSummary.accuracyPercent).toBe(25) // 1 correct out of 4 (correct + wrong + skip + timeout)
    expect(switchSummary.extraMovesOrMistakesCount).toBe(3)
  })

  it('computes Grid Challenge accuracy from 50% symmetry + 50% ordered positional recall', () => {
    // Perfect round: 100% symmetry + 100% recall = 100%
    const perfect = computeGridRoundPerformance({
      symmetryCorrectCount: 1,
      symmetryTotalCount: 1,
      recallMatchedPositions: 4,
      recallRequiredPositions: 4,
      skipped: false,
      recallTimedOut: false,
      symmetryTimedOut: false,
      levelNumber: 3,
      hintUsed: false,
      elapsedSeconds: 10,
    })
    expect(perfect.symmetryAccuracyPercent).toBe(100)
    expect(perfect.recallAccuracyPercent).toBe(100)
    expect(perfect.roundAccuracyPercent).toBe(100)

    // Partial recall with correct symmetry: (100 * 0.5) + (50 * 0.5) = 75%
    const partialRecall = computeGridRoundPerformance({
      symmetryCorrectCount: 1,
      symmetryTotalCount: 1,
      recallMatchedPositions: 2,
      recallRequiredPositions: 4,
      skipped: false,
      recallTimedOut: true,
      symmetryTimedOut: false,
      levelNumber: 3,
      hintUsed: false,
      elapsedSeconds: 17,
    })
    expect(partialRecall.symmetryAccuracyPercent).toBe(100)
    expect(partialRecall.recallAccuracyPercent).toBe(50)
    expect(partialRecall.roundAccuracyPercent).toBe(75)

    // Wrong symmetry + 3/4 recall: (0 * 0.5) + (75 * 0.5) = 37.5%
    const wrongSym = computeGridRoundPerformance({
      symmetryCorrectCount: 0,
      symmetryTotalCount: 1,
      recallMatchedPositions: 3,
      recallRequiredPositions: 4,
      skipped: false,
      recallTimedOut: false,
      symmetryTimedOut: false,
      levelNumber: 3,
      hintUsed: false,
      elapsedSeconds: 12,
    })
    expect(wrongSym.roundAccuracyPercent).toBe(37.5)

    // Skipped Grid round = 0%
    const skipped = computeGridRoundPerformance({
      symmetryCorrectCount: 1,
      symmetryTotalCount: 1,
      recallMatchedPositions: 0,
      recallRequiredPositions: 4,
      skipped: true,
      recallTimedOut: false,
      symmetryTimedOut: false,
      levelNumber: 3,
      hintUsed: false,
      elapsedSeconds: 4,
    })
    expect(skipped.roundAccuracyPercent).toBe(0)
  })

  it('calibrates expected times separately per game & difficulty and keeps time efficiency independent from accuracy', () => {
    const motionEasy = computeExpectedTimeSeconds('motion-challenge', 1, { optimalMoves: 4 })
    const motionExpert = computeExpectedTimeSeconds('motion-challenge', 18, { optimalMoves: 12 })
    const geoEasy = computeExpectedTimeSeconds('geo-sudoku', 1)
    const geoHard = computeExpectedTimeSeconds('geo-sudoku', 36)
    const switchEasy = computeExpectedTimeSeconds('switch-challenge', 1)
    const switchExpert = computeExpectedTimeSeconds('switch-challenge', 31)
    const gridEasy = computeExpectedTimeSeconds('grid-challenge', 1)
    const gridHard = computeExpectedTimeSeconds('grid-challenge', 22)

    expect(motionExpert).toBeGreaterThan(motionEasy)
    expect(geoHard).toBeGreaterThan(geoEasy)
    expect(switchExpert).toBeGreaterThan(switchEasy)
    expect(gridHard).toBeGreaterThan(gridEasy)
    expect(new Set([motionEasy, geoEasy, switchEasy, gridEasy]).size).toBeGreaterThan(1)

    // Slow perfect solve still gets 100% accuracy and lower time efficiency
    const slowSolve = computeMotionRoundPerformance({
      solved: true,
      timedOut: false,
      autoSolved: false,
      optimalMoves: 4,
      actualMoves: 4,
      invalidAttempts: 0,
      levelNumber: 1,
      hintUsed: false,
      elapsedSeconds: motionEasy * 2,
    })
    expect(slowSolve.roundAccuracyPercent).toBe(100)
    expect(slowSolve.timeEfficiencyPercent).toBe(50)

    // Very fast solve caps time efficiency at 100%
    expect(computeTimeEfficiencyPercent(15, 5, true)).toBe(100)
    expect(computeTimeEfficiencyPercent(15, 5, false)).toBeNull()
  })

  it('computes game averages from round-level values, excludes unplayed/legacy-unavailable games from overall average, and refuses to trust legacy 100% accuracy', () => {
    // Legacy Motion session claiming 100% without v2 telemetry must be marked unavailable
    const legacyMotion = makeAttempt({
      id: 'legacy-motion',
      game_slug: 'motion-challenge',
      correct_count: 3,
      accuracy_percent: 100,
    })
    const legacyMotionEval = evaluateStoredAttemptMetrics(legacyMotion, [
      makeAnswer({ attempt_id: 'legacy-motion', round_index: 1, outcome: 'correct' }),
    ])
    expect(legacyMotionEval.accuracyPercent).toBeNull()
    expect(legacyMotionEval.accuracySource).toBe('unavailable')

    // Two Motion sessions with v2 telemetry:
    // Session A has 1 round at 100%, Session B has 3 rounds at 50%, 50%, 0%
    // Round-level average for Motion = (100 + 50 + 50 + 0) / 4 = 50% (NOT (100 + 33.33)/2 = 66.67%!)
    const motionA = makeAttempt({
      id: 'motion-a',
      game_slug: 'motion-challenge',
      correct_count: 1,
      total_score: 15,
      accuracy_percent: 100,
    })
    const motionB = makeAttempt({
      id: 'motion-b',
      game_slug: 'motion-challenge',
      correct_count: 2,
      incorrect_count: 1,
      total_score: 24,
      accuracy_percent: 33.33,
    })

    // Geo Sudoku session with 2 rounds: 100%, 100% -> Geo average = 100%
    const geoA = makeAttempt({
      id: 'geo-a',
      game_slug: 'geo-sudoku',
      correct_count: 2,
      total_score: 20,
      accuracy_percent: 100,
    })

    // Legacy Grid Challenge session without v2 telemetry -> excluded from overall average
    const legacyGrid = makeAttempt({
      id: 'legacy-grid',
      game_slug: 'grid-challenge',
      correct_count: 1,
      accuracy_percent: 100,
    })

    const answersByAttempt = new Map<string, AttemptAnswer[]>([
      ['legacy-motion', [makeAnswer({ attempt_id: 'legacy-motion', round_index: 1 })]],
      [
        'motion-a',
        [
          makePerfAnswer(
            'motion-a',
            1,
            computeMotionRoundPerformance({
              solved: true,
              timedOut: false,
              autoSolved: false,
              optimalMoves: 4,
              actualMoves: 4,
              invalidAttempts: 0,
              levelNumber: 1,
              hintUsed: false,
              elapsedSeconds: 10,
            }),
          ),
        ],
      ],
      [
        'motion-b',
        [
          makePerfAnswer(
            'motion-b',
            1,
            computeMotionRoundPerformance({
              solved: true,
              timedOut: false,
              autoSolved: false,
              optimalMoves: 4,
              actualMoves: 8,
              invalidAttempts: 0,
              levelNumber: 1,
              hintUsed: false,
              elapsedSeconds: 20,
            }),
          ),
          makePerfAnswer(
            'motion-b',
            2,
            computeMotionRoundPerformance({
              solved: true,
              timedOut: false,
              autoSolved: false,
              optimalMoves: 4,
              actualMoves: 6,
              invalidAttempts: 2,
              levelNumber: 2,
              hintUsed: false,
              elapsedSeconds: 20,
            }),
          ),
          makePerfAnswer(
            'motion-b',
            3,
            computeMotionRoundPerformance({
              solved: false,
              timedOut: true,
              autoSolved: false,
              optimalMoves: 4,
              actualMoves: 5,
              invalidAttempts: 1,
              levelNumber: 2,
              hintUsed: false,
              elapsedSeconds: 30,
            }),
            { outcome: 'incorrect' },
          ),
        ],
      ],
      [
        'geo-a',
        [
          makePerfAnswer(
            'geo-a',
            1,
            computeGeoSudokuRoundPerformance({
              correctPlacements: 1,
              wrongPlacements: 0,
              skipped: false,
              timedOut: false,
              levelNumber: 1,
              hintUsed: false,
              elapsedSeconds: 8,
            }),
          ),
          makePerfAnswer(
            'geo-a',
            2,
            computeGeoSudokuRoundPerformance({
              correctPlacements: 1,
              wrongPlacements: 0,
              skipped: false,
              timedOut: false,
              levelNumber: 2,
              hintUsed: false,
              elapsedSeconds: 8,
            }),
          ),
        ],
      ],
      ['legacy-grid', [makeAnswer({ attempt_id: 'legacy-grid', round_index: 1 })]],
    ])

    const analytics = computeProgressAnalytics(
      [legacyMotion, motionA, motionB, geoA, legacyGrid],
      answersByAttempt,
    )

    expect(analytics.byGame.get('motion-challenge')?.averageAccuracy).toBe(50)
    expect(analytics.byGame.get('motion-challenge')?.recordedAccuracyRounds).toBe(4)
    expect(analytics.byGame.get('geo-sudoku')?.averageAccuracy).toBe(100)
    expect(analytics.byGame.get('grid-challenge')?.averageAccuracy).toBeNull()
    expect(analytics.byGame.get('switch-challenge')).toBeUndefined()

    // Overall average = arithmetic mean of available game averages: (50 + 100) / 2 = 75%
    expect(analytics.overallAverageAccuracy).toBe(75)
  })

  it('computes Queens Challenge placement accuracy and preserves mismatch count across analytics', () => {
    const cleanRound = computeQueensChallengeRoundPerformance({
      difficulty: 'medium',
      boardSize: 6,
      levelNumber: 3,
      correctPlacements: 5,
      wrongPlacements: 0,
      elapsedSeconds: 20,
      hintUsed: false,
      skipped: false,
    })
    expect(cleanRound.roundAccuracyPercent).toBe(100)
    expect(extractRoundMistakesCount(cleanRound)).toBe(0)

    const partialRound = computeQueensChallengeRoundPerformance({
      difficulty: 'hard',
      boardSize: 7,
      levelNumber: 2,
      correctPlacements: 6,
      wrongPlacements: 2,
      elapsedSeconds: 32,
      hintUsed: false,
      skipped: false,
    })
    expect(partialRound.roundAccuracyPercent).toBe(75)
    expect(extractRoundMistakesCount(partialRound)).toBe(2)

    const skippedRound = computeQueensChallengeRoundPerformance({
      difficulty: 'expert',
      boardSize: 9,
      levelNumber: 4,
      correctPlacements: 2,
      wrongPlacements: 1,
      elapsedSeconds: 18,
      hintUsed: false,
      skipped: true,
    })
    expect(skippedRound.roundAccuracyPercent).toBe(0)
    expect(extractRoundMistakesCount(skippedRound)).toBe(1)
  })
})
