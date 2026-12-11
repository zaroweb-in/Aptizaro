import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ENDLESS_DIFFICULTY_BANDS,
  getDifficultyBandForLevel,
  type EndlessDifficultyBand,
} from '@/features/games/services/difficultyScalingEngine'
import { createRunAttemptId } from '@/features/games/services/endlessProgressionController'
import {
  AUTO_ADVANCE_DELAY_MS,
  POINTS_PER_CORRECT_ANSWER,
  POINTS_PER_INCORRECT_ANSWER,
  POINTS_PER_SKIPPED_ANSWER,
  STANDARD_RUN_DURATION_SECONDS,
  type GameLifecycleState,
  type GameRunMetrics,
  type RoundOutcome,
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

  const totalAnswered = results.length
  const accuracyPercent = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0

  return {
    attemptId,
    startedAt,
    totalScore,
    correctCount,
    incorrectCount,
    skippedCount,
    levelsCompleted: correctCount,
    highestLevelReached,
    accuracyPercent,
    totalElapsedSeconds,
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
  )

  const startRun = useCallback(() => {
    clearAutoAdvanceTimer()
    submissionLockRef.current = false
    lastLevelElapsedAnchorRef.current = 0
    setPendingSubmission(null)
    setUsedHintInRound(false)
    setIsRunComplete(false)
    setFinalElapsedSeconds(0)
    setStartedAt(new Date().toISOString())
    setLifecycle('ACTIVE')
  }, [clearAutoAdvanceTimer])

  const markHintUsed = useCallback(() => {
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

      setResults((prev) => [...prev, scored])
      if (nextLevelNumber > highestLevelReached) {
        setHighestLevelReached(nextLevelNumber)
      }
      setLifecycle('SCORED')

      if (scheduleAutoAdvance) {
        clearAutoAdvanceTimer()
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          submissionLockRef.current = false
          setPendingSubmission(null)
          setUsedHintInRound(false)
          setCurrentLevelNumber(nextLevelNumber)
          onAdvanceLevelRef.current(nextLevelNumber, submission.outcome)
          setLifecycle('ACTIVE')
        }, autoAdvanceDelayMs)
      }

      return scored
    },
    [autoAdvanceDelayMs, clearAutoAdvanceTimer, highestLevelReached],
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
        pointsOverride?: number
        correctAnswer?: RoundSubmission['correctAnswer']
        questionSnapshot?: RoundSubmission['questionSnapshot']
      } = {},
    ) => {
      const {
        autoScore = true,
        autoAdvance = true,
        pointsOverride,
        correctAnswer,
        questionSnapshot,
      } = options
      if (lifecycle !== 'ACTIVE' || submissionLockRef.current) {
        return null
      }

      submissionLockRef.current = true
      const levelElapsed = Math.max(0, totalRunElapsedSeconds - lastLevelElapsedAnchorRef.current)
      lastLevelElapsedAnchorRef.current = totalRunElapsedSeconds

      const band = getDifficultyBandForLevel(currentLevelNumber, difficultyBands)
      const submission: RoundSubmission = {
        puzzleId,
        levelNumber: currentLevelNumber,
        difficultyBand: band.id,
        selectedOptionId,
        elapsedSeconds: levelElapsed,
        usedHint: usedHintInRound,
        outcome,
        pointsOverride,
        correctAnswer,
        questionSnapshot,
      }

      setPendingSubmission(submission)
      setLifecycle('SUBMITTED')

      if (autoScore) {
        return finalizeSubmittedScore(submission, autoAdvance)
      }

      return null
    },
    [currentLevelNumber, difficultyBands, finalizeSubmittedScore, lifecycle, usedHintInRound],
  )

  const finishRun = useCallback(
    (endState: 'EXPIRED' | 'ABANDONED', totalRunElapsedSeconds: number) => {
      if (isRunComplete || lifecycle === 'EXPIRED' || lifecycle === 'ABANDONED') {
        return
      }
      clearAutoAdvanceTimer()
      submissionLockRef.current = true
      setFinalElapsedSeconds(totalRunElapsedSeconds)
      setLifecycle(endState)
      setIsRunComplete(true)

      const finalMetrics = computeRunMetrics(
        attemptId,
        results,
        highestLevelReached,
        totalRunElapsedSeconds,
        usedHintInRound,
        startedAt,
      )
      onRunFinishedRef.current?.({
        metrics: finalMetrics,
        lifecycle: endState,
      })
    },
    [
      attemptId,
      clearAutoAdvanceTimer,
      highestLevelReached,
      isRunComplete,
      lifecycle,
      results,
      usedHintInRound,
      startedAt,
    ],
  )

  const expireRun = useCallback(
    (totalRunElapsedSeconds = runDurationSeconds) => {
      finishRun('EXPIRED', totalRunElapsedSeconds)
    },
    [finishRun, runDurationSeconds],
  )

  const abandonRun = useCallback(
    (totalRunElapsedSeconds: number) => {
      if (lifecycle === 'READY') return
      finishRun('ABANDONED', totalRunElapsedSeconds)
    },
    [finishRun, lifecycle],
  )

  const restartRun = useCallback(
    (startImmediately = true) => {
      clearAutoAdvanceTimer()
      submissionLockRef.current = false
      lastLevelElapsedAnchorRef.current = 0
      setAttemptId(createRunAttemptId())
      setCurrentLevelNumber(1)
      setHighestLevelReached(1)
      setPendingSubmission(null)
      setUsedHintInRound(false)
      setResults([])
      setIsRunComplete(false)
      setFinalElapsedSeconds(0)
      setStartedAt(new Date().toISOString())
      setLifecycle(startImmediately ? 'ACTIVE' : 'READY')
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
    expireRun,
    abandonRun,
    restartRun,
  }
}
