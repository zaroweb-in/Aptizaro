import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ENDLESS_DIFFICULTY_BANDS,
  getDifficultyBandForLevel,
  type EndlessDifficultyBand,
} from '@/features/games/services/difficultyScalingEngine'
import { createRunAttemptId } from '@/features/games/services/endlessProgressionController'
import {
  computeSessionSummaryFromResults,
  finalizeRoundPerformanceWithTiming,
} from '@/features/games/services/performanceAnalytics'
import {
  AUTO_ADVANCE_DELAY_MS,
  POINTS_PER_CORRECT_ANSWER,
  POINTS_PER_INCORRECT_ANSWER,
  POINTS_PER_SKIPPED_ANSWER,
  STANDARD_RUN_DURATION_SECONDS,
  type EndlessDifficultyBandId,
  type GameLifecycleState,
  type GameRunMetrics,
  type RoundOutcome,
  type RoundPerformanceTelemetry,
  type RoundSubmission,
  type ScoredRoundResult,
} from '@/features/games/types'

export function calculateScoreForOutcome(outcome: RoundOutcome): number {
  switch (outcome) {
    case 'correct':
      return POINTS_PER_CORRECT_ANSWER
    case 'incorrect':
      return POINTS_PER_INCORRECT_ANSWER
    case 'skipped':
      return POINTS_PER_SKIPPED_ANSWER
  }
}

export function computeRunMetrics(
  attemptId: string,
  results: readonly ScoredRoundResult[],
  highestLevelReached: number,
  totalElapsedSeconds: number,
  pendingHintUsed: boolean,
  startedAt: string,
  durationSeconds = STANDARD_RUN_DURATION_SECONDS,
): GameRunMetrics {
  let totalScore = 0
  let correctCount = 0
  let incorrectCount = 0
  let skippedCount = 0
  let rankedEligible = !pendingHintUsed

  for (const result of results) {
    totalScore += result.pointsAwarded
    if (result.usedHint) {
      rankedEligible = false
    }
    if (result.outcome === 'correct') {
      correctCount += 1
    } else if (result.outcome === 'incorrect') {
      incorrectCount += 1
    } else {
      skippedCount += 1
    }
  }

  const summary = computeSessionSummaryFromResults(results)
  const safeDuration = Math.max(1, Math.floor(durationSeconds))
  const safeElapsed = Math.max(0, Math.min(safeDuration, Math.floor(totalElapsedSeconds)))
  const remainingSeconds = Math.max(0, safeDuration - safeElapsed)

  return {
    attemptId,
    startedAt,
    totalScore,
    correctCount,
    incorrectCount,
    skippedCount,
    levelsCompleted: correctCount,
    highestLevelReached,
    accuracyPercent: summary.accuracyPercent,
    hasFairAccuracy: summary.hasFairAccuracy,
    timeEfficiencyPercent: summary.timeEfficiencyPercent,
    extraMovesOrMistakesCount: summary.extraMovesOrMistakesCount,
    totalElapsedSeconds: safeElapsed,
    durationSeconds: safeDuration,
    remainingSeconds,
    rankedEligible,
    results,
  }
}

export interface UseGameSessionOptions {
  runDurationSeconds?: number
  autoAdvanceDelayMs?: number
  difficultyBands?: readonly EndlessDifficultyBand[]
  onAdvanceLevel: (nextLevelNumber: number, outcome: RoundOutcome) => void
  onRunFinished?: (summary: { metrics: GameRunMetrics; lifecycle: GameLifecycleState }) => void
}

export function useGameSession({
  runDurationSeconds = STANDARD_RUN_DURATION_SECONDS,
  autoAdvanceDelayMs = AUTO_ADVANCE_DELAY_MS,
  difficultyBands = ENDLESS_DIFFICULTY_BANDS,
  onAdvanceLevel,
  onRunFinished,
}: UseGameSessionOptions) {
  const [attemptId, setAttemptId] = useState<string>(() => createRunAttemptId())
  const [currentLevelNumber, setCurrentLevelNumber] = useState(1)
  const [highestLevelReached, setHighestLevelReached] = useState(1)
  const [lifecycle, setLifecycle] = useState<GameLifecycleState>('READY')
  const [usedHintInRound, setUsedHintInRound] = useState(false)
  const [pendingSubmission, setPendingSubmission] = useState<RoundSubmission | null>(null)
  const [results, setResults] = useState<ScoredRoundResult[]>([])
  const [isRunComplete, setIsRunComplete] = useState(false)
  const [finalElapsedSeconds, setFinalElapsedSeconds] = useState(0)
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())

  const submissionLockRef = useRef(false)
  const autoAdvanceTimerRef = useRef<number | null>(null)
  const lastLevelElapsedAnchorRef = useRef(0)
  const onAdvanceLevelRef = useRef(onAdvanceLevel)
  const onRunFinishedRef = useRef(onRunFinished)

  // Live synchronous refs guarantee exact state during unload/unmount or mid-turn interruptions.
  const liveAttemptIdRef = useRef(attemptId)
  const liveStartedAtRef = useRef(startedAt)
  const liveLifecycleRef = useRef<GameLifecycleState>(lifecycle)
  const liveIsRunCompleteRef = useRef(isRunComplete)
  const liveResultsRef = useRef<ScoredRoundResult[]>(results)
  const liveHighestLevelRef = useRef(highestLevelReached)
  const liveUsedHintRef = useRef(usedHintInRound)
  const liveCurrentLevelRef = useRef(currentLevelNumber)

  useEffect(() => {
    onAdvanceLevelRef.current = onAdvanceLevel
  }, [onAdvanceLevel])

  useEffect(() => {
    onRunFinishedRef.current = onRunFinished
  }, [onRunFinished])

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearAutoAdvanceTimer()
    }
  }, [clearAutoAdvanceTimer])

  const lastResult = results.length > 0 ? results[results.length - 1] : undefined
  const metrics = computeRunMetrics(
    attemptId,
    results,
    highestLevelReached,
    finalElapsedSeconds,
    usedHintInRound,
    startedAt,
    runDurationSeconds,
  )

  const getLiveMetrics = useCallback(
    (totalRunElapsedSeconds: number): GameRunMetrics =>
      computeRunMetrics(
        liveAttemptIdRef.current,
        liveResultsRef.current,
        liveHighestLevelRef.current,
        totalRunElapsedSeconds,
        liveUsedHintRef.current,
        liveStartedAtRef.current,
        runDurationSeconds,
      ),
    [runDurationSeconds],
  )

  const startRun = useCallback(() => {
    clearAutoAdvanceTimer()
    const nextStartedAt = new Date().toISOString()
    submissionLockRef.current = false
    lastLevelElapsedAnchorRef.current = 0
    liveStartedAtRef.current = nextStartedAt
    liveIsRunCompleteRef.current = false
    liveLifecycleRef.current = 'ACTIVE'
    liveUsedHintRef.current = false
    liveResultsRef.current = []
    liveHighestLevelRef.current = 1
    liveCurrentLevelRef.current = 1
    setPendingSubmission(null)
    setUsedHintInRound(false)
    setIsRunComplete(false)
    setFinalElapsedSeconds(0)
    setStartedAt(nextStartedAt)
    setLifecycle('ACTIVE')
  }, [clearAutoAdvanceTimer])

  const markHintUsed = useCallback(() => {
    liveUsedHintRef.current = true
    setUsedHintInRound(true)
  }, [])

  const finalizeSubmittedScore = useCallback(
    (submission: RoundSubmission, scheduleAutoAdvance = false): ScoredRoundResult => {
      const pointsAwarded =
        submission.pointsOverride !== undefined
          ? submission.pointsOverride
          : calculateScoreForOutcome(submission.outcome)
      const scored: ScoredRoundResult = {
        ...submission,
        pointsAwarded,
      }

      const nextLevelNumber =
        submission.outcome === 'correct' ? submission.levelNumber + 1 : submission.levelNumber

      const updatedResults = [...liveResultsRef.current, scored]
      liveResultsRef.current = updatedResults
      const nextHighest = Math.max(liveHighestLevelRef.current, nextLevelNumber)
      liveHighestLevelRef.current = nextHighest
      liveLifecycleRef.current = 'SCORED'

      setResults(updatedResults)
      setHighestLevelReached(nextHighest)
      setLifecycle('SCORED')

      if (scheduleAutoAdvance) {
        clearAutoAdvanceTimer()
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          submissionLockRef.current = false
          liveUsedHintRef.current = false
          liveCurrentLevelRef.current = nextLevelNumber
          liveLifecycleRef.current = 'ACTIVE'
          setPendingSubmission(null)
          setUsedHintInRound(false)
          setCurrentLevelNumber(nextLevelNumber)
          onAdvanceLevelRef.current(nextLevelNumber, submission.outcome)
          setLifecycle('ACTIVE')
        }, autoAdvanceDelayMs)
      }

      return scored
    },
    [autoAdvanceDelayMs, clearAutoAdvanceTimer],
  )

  const advanceToNextRound = useCallback(
    (overrideLevelNumber?: number, outcomeOverride?: RoundOutcome) => {
      clearAutoAdvanceTimer()
      if (liveLifecycleRef.current !== 'SCORED' && liveLifecycleRef.current !== 'SUBMITTED') {
        return false
      }
      const nextLevelNumber =
        overrideLevelNumber !== undefined
          ? Math.max(1, Math.floor(overrideLevelNumber))
          : liveHighestLevelRef.current
      const lastOutcome =
        outcomeOverride ??
        liveResultsRef.current[liveResultsRef.current.length - 1]?.outcome ??
        'correct'

      submissionLockRef.current = false
      liveUsedHintRef.current = false
      liveCurrentLevelRef.current = nextLevelNumber
      liveLifecycleRef.current = 'ACTIVE'
      setPendingSubmission(null)
      setUsedHintInRound(false)
      setCurrentLevelNumber(nextLevelNumber)
      onAdvanceLevelRef.current(nextLevelNumber, lastOutcome)
      setLifecycle('ACTIVE')
      return true
    },
    [clearAutoAdvanceTimer],
  )

  const submitAnswer = useCallback(
    (
      puzzleId: string,
      selectedOptionId: string | null,
      outcome: RoundOutcome,
      totalRunElapsedSeconds: number,
      options: {
        autoScore?: boolean
        autoAdvance?: boolean
        difficultyBand?: EndlessDifficultyBandId
        pointsOverride?: number
        correctAnswer?: RoundSubmission['correctAnswer']
        questionSnapshot?: RoundSubmission['questionSnapshot']
        performance?: RoundPerformanceTelemetry
      } = {},
    ) => {
      const {
        autoScore = true,
        autoAdvance = true,
        difficultyBand,
        pointsOverride,
        correctAnswer,
        questionSnapshot,
        performance,
      } = options
      if (liveLifecycleRef.current !== 'ACTIVE' || submissionLockRef.current) {
        return null
      }

      submissionLockRef.current = true
      const levelElapsed = Math.max(0, totalRunElapsedSeconds - lastLevelElapsedAnchorRef.current)
      lastLevelElapsedAnchorRef.current = totalRunElapsedSeconds

      const finalizedPerformance = performance
        ? finalizeRoundPerformanceWithTiming(performance, outcome, levelElapsed)
        : undefined

      const activeLevelNumber = liveCurrentLevelRef.current
      const band = getDifficultyBandForLevel(activeLevelNumber, difficultyBands)
      const submission: RoundSubmission = {
        puzzleId,
        levelNumber: activeLevelNumber,
        difficultyBand: difficultyBand ?? band.id,
        selectedOptionId,
        elapsedSeconds: levelElapsed,
        usedHint: liveUsedHintRef.current,
        outcome,
        pointsOverride,
        correctAnswer,
        questionSnapshot,
        performance: finalizedPerformance,
      }

      liveLifecycleRef.current = 'SUBMITTED'
      setPendingSubmission(submission)
      setLifecycle('SUBMITTED')

      if (autoScore) {
        return finalizeSubmittedScore(submission, autoAdvance)
      }

      return null
    },
    [difficultyBands, finalizeSubmittedScore],
  )

  const finishRun = useCallback(
    (endState: 'EXPIRED' | 'ABANDONED' | 'INTERRUPTED', totalRunElapsedSeconds: number) => {
      if (
        liveIsRunCompleteRef.current ||
        liveLifecycleRef.current === 'EXPIRED' ||
        liveLifecycleRef.current === 'ABANDONED' ||
        liveLifecycleRef.current === 'INTERRUPTED'
      ) {
        return null
      }
      clearAutoAdvanceTimer()
      submissionLockRef.current = true
      liveIsRunCompleteRef.current = true
      liveLifecycleRef.current = endState

      const finalMetrics = getLiveMetrics(totalRunElapsedSeconds)
      setFinalElapsedSeconds(finalMetrics.totalElapsedSeconds)
      setLifecycle(endState)
      setIsRunComplete(true)

      onRunFinishedRef.current?.({
        metrics: finalMetrics,
        lifecycle: endState,
      })

      return {
        metrics: finalMetrics,
        lifecycle: endState,
      }
    },
    [clearAutoAdvanceTimer, getLiveMetrics],
  )

  const expireRun = useCallback(
    (totalRunElapsedSeconds = runDurationSeconds) => {
      return finishRun('EXPIRED', totalRunElapsedSeconds)
    },
    [finishRun, runDurationSeconds],
  )

  const abandonRun = useCallback(
    (totalRunElapsedSeconds: number) => {
      if (liveLifecycleRef.current === 'READY') return null
      return finishRun('ABANDONED', totalRunElapsedSeconds)
    },
    [finishRun],
  )

  const interruptRun = useCallback(
    (totalRunElapsedSeconds: number) => {
      if (liveLifecycleRef.current === 'READY') return null
      return finishRun('INTERRUPTED', totalRunElapsedSeconds)
    },
    [finishRun],
  )

  const restartRun = useCallback(
    (startImmediately = true) => {
      clearAutoAdvanceTimer()
      const nextAttemptId = createRunAttemptId()
      const nextStartedAt = new Date().toISOString()
      const nextLifecycle: GameLifecycleState = startImmediately ? 'ACTIVE' : 'READY'

      submissionLockRef.current = false
      lastLevelElapsedAnchorRef.current = 0
      liveAttemptIdRef.current = nextAttemptId
      liveStartedAtRef.current = nextStartedAt
      liveCurrentLevelRef.current = 1
      liveHighestLevelRef.current = 1
      liveUsedHintRef.current = false
      liveResultsRef.current = []
      liveIsRunCompleteRef.current = false
      liveLifecycleRef.current = nextLifecycle

      setAttemptId(nextAttemptId)
      setCurrentLevelNumber(1)
      setHighestLevelReached(1)
      setPendingSubmission(null)
      setUsedHintInRound(false)
      setResults([])
      setIsRunComplete(false)
      setFinalElapsedSeconds(0)
      setStartedAt(nextStartedAt)
      setLifecycle(nextLifecycle)
    },
    [clearAutoAdvanceTimer],
  )

  return {
    attemptId,
    runDurationSeconds,
    currentLevelNumber,
    highestLevelReached,
    lifecycle,
    usedHintInRound,
    pendingSubmission,
    lastResult,
    metrics,
    isRunComplete,
    startRun,
    markHintUsed,
    submitAnswer,
    finalizeSubmittedScore,
    advanceToNextRound,
    expireRun,
    abandonRun,
    interruptRun,
    restartRun,
    getLiveMetrics,
  }
}
