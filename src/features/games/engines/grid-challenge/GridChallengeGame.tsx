import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Eye,
  Flag,
  FlipHorizontal2,
  HelpCircle,
  MousePointerClick,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Undo2,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { AuthContext } from '@/features/auth/authContext'
import { GameInstructions } from '@/features/games/components/GameInstructions'
import { GameResultScreen } from '@/features/games/components/GameResultScreen'
import { GameScore } from '@/features/games/components/GameScore'
import { HintCooldownButton } from '@/features/games/components/HintCooldownButton'
import { GameTimer } from '@/features/games/components/GameTimer'
import { RoundDifficultyBadge } from '@/features/games/components/RoundDifficultyBadge'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { GridChallengeBoard } from '@/features/games/engines/grid-challenge/GridChallengeBoard'
import { SymmetryChallengeCard } from '@/features/games/engines/grid-challenge/SymmetryChallengeCard'
import { generateGridChallengeLevelPuzzle } from '@/features/games/engines/grid-challenge/levels'
import {
  GRID_RECALL_DURATION_MS,
  GRID_RESULT_DURATION_MS,
  GRID_SYMMETRY_DURATION_MS,
  GRID_SYMMETRY_FEEDBACK_MS,
  type GridChallengePuzzle,
  type GridCoordinate,
  type GridRoundEvaluation,
  type GridRoundPhase,
  type SymmetryChoice,
  type SymmetryEvaluation,
} from '@/features/games/engines/grid-challenge/types'
import {
  areGridCoordinatesEqual,
  evaluateGridRoundResult,
  evaluateGridSymmetryAnswer,
  formatGridSequenceLabel,
} from '@/features/games/engines/grid-challenge/validator'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import { useGameAttemptAutosave } from '@/features/games/hooks/useGameAttemptAutosave'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import {
  formatRoundLabel,
  type GridChallengeLevelScaling,
  type RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { computeGridRoundPerformance } from '@/features/games/services/performanceAnalytics'
import {
  finalizeEndlessRun,
  getSavedEndlessStats,
} from '@/features/games/services/endlessProgressionController'
import type { EndlessRunStats } from '@/features/games/services/gameProgressService'
import { GameStartStreakBanner } from '@/features/streaks/GameStartStreakBanner'
import { useCompletionStreakCelebration } from '@/features/streaks/useCompletionStreakCelebration'
import {
  STANDARD_RUN_DURATION_SECONDS,
  type GameLifecycleState,
  type GameRunMetrics,
} from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

const PLAYBACK_LEAD_IN_MS = 60
const COUNTDOWN_TICK_MS = 100

const PHASE_STEPS: readonly { id: GridRoundPhase; label: string; seconds: number }[] = [
  { id: 'MEMORIZE', label: 'Memorize', seconds: 4 },
  { id: 'SYMMETRY', label: 'Symmetry', seconds: 3 },
  { id: 'RECALL', label: 'Recall', seconds: 10 },
  { id: 'RESULT', label: 'Result', seconds: 3 },
]

const GRID_MODE_OPTIONS: readonly {
  id: RoundDifficulty
  label: string
  audience: string
  summary: string
  meta: string
  badge?: string
}[] = [
  {
    id: 'easy',
    label: 'Easy',
    audience: 'Recommended for beginners',
    summary: '6×6 board starting at 3 dots, growing progressively up to 6 dots across rounds.',
    meta: '6×6 · 3→6 dots · 4s memorize',
    badge: 'Recommended',
  },
  {
    id: 'medium',
    label: 'Medium',
    audience: 'For players with some experience',
    summary: '8×8 board starting at 6 dots, scaling up to 9 dots with ~1s per target.',
    meta: '8×8 · 6→9 dots · ~1s/dot',
  },
  {
    id: 'hard',
    label: 'Hard',
    audience: 'For experienced players',
    summary: '10×10 board starting at 8 dots, scaling up to 11 dots with ~1s per target.',
    meta: '10×10 · 8→11 dots · ~1s/dot',
  },
]

export function GridChallengeGame() {
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('grid-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)
  const { streakCelebration, clearStreakCelebration, recordCompletionWithStreak } =
    useCompletionStreakCelebration()

  const runFingerprintsRef = useRef<string[]>([])
  const phaseTimersRef = useRef<number[]>([])
  const phaseIntervalRef = useRef<number | null>(null)
  const phaseGenerationRef = useRef(0)
  const pausedPhaseRef = useRef<{ phase: GridRoundPhase; remainingMs: number } | null>(null)

  const [selectedDifficulty, setSelectedDifficulty] = useState<RoundDifficulty>('easy')
  const selectedDifficultyRef = useRef<RoundDifficulty>('easy')
  useEffect(() => {
    selectedDifficultyRef.current = selectedDifficulty
  }, [selectedDifficulty])

  const [levelBundle, setLevelBundle] = useState<{
    puzzle: GridChallengePuzzle
    scaling: GridChallengeLevelScaling
    difficulty: RoundDifficulty
  }>(() => generateGridChallengeLevelPuzzle(1, [], 'easy'))

  const [roundPhase, setRoundPhase] = useState<GridRoundPhase>('MEMORIZE')
  const [phaseTotalMs, setPhaseTotalMs] = useState<number>(
    () => levelBundle.puzzle.memorizeDurationMs,
  )
  const [phaseMsRemaining, setPhaseMsRemaining] = useState<number>(
    () => levelBundle.puzzle.memorizeDurationMs,
  )
  const phaseMsRemainingRef = useRef<number>(levelBundle.puzzle.memorizeDurationMs)

  const [activeFlashIndex, setActiveFlashIndex] = useState<number | null>(null)
  const [symmetryEvaluation, setSymmetryEvaluation] = useState<SymmetryEvaluation | null>(null)
  const symmetryEvalRef = useRef<SymmetryEvaluation | null>(null)

  const [enteredSequence, setEnteredSequence] = useState<GridCoordinate[]>([])
  const enteredSequenceRef = useRef<GridCoordinate[]>([])
  const [recallTimedOut, setRecallTimedOut] = useState(false)
  const [roundEvaluation, setRoundEvaluation] = useState<GridRoundEvaluation | null>(null)

  const [hintCell, setHintCell] = useState<{ cellId: string; stepNumber: number } | null>(null)
  const [instructionsOpen, setInstructionsOpen] = useState(false)

  const clearPhaseTimers = useCallback(() => {
    phaseGenerationRef.current += 1
    for (const timerId of phaseTimersRef.current) {
      window.clearTimeout(timerId)
    }
    phaseTimersRef.current = []
    if (phaseIntervalRef.current !== null) {
      window.clearInterval(phaseIntervalRef.current)
      phaseIntervalRef.current = null
    }
    setActiveFlashIndex(null)
  }, [])

  useEffect(() => {
    return () => {
      clearPhaseTimers()
    }
  }, [clearPhaseTimers])

  const startPhaseCountdown = useCallback((durationMs: number, generation: number) => {
    setPhaseTotalMs(durationMs)
    setPhaseMsRemaining(durationMs)
    phaseMsRemainingRef.current = durationMs

    if (phaseIntervalRef.current !== null) {
      window.clearInterval(phaseIntervalRef.current)
    }

    phaseIntervalRef.current = window.setInterval(() => {
      if (phaseGenerationRef.current !== generation) return
      const nextMs = Math.max(0, phaseMsRemainingRef.current - COUNTDOWN_TICK_MS)
      phaseMsRemainingRef.current = nextMs
      setPhaseMsRemaining(nextMs)
      if (nextMs <= 0 && phaseIntervalRef.current !== null) {
        window.clearInterval(phaseIntervalRef.current)
        phaseIntervalRef.current = null
      }
    }, COUNTDOWN_TICK_MS)
  }, [])

  const authContext = useContext(AuthContext)
  const authUserId = authContext ? (authContext.user?.id ?? null) : undefined

  const puzzleRef = useRef<GridChallengePuzzle>(levelBundle.puzzle)
  useEffect(() => {
    puzzleRef.current = levelBundle.puzzle
  }, [levelBundle.puzzle])

  const startRecallPhaseRef = useRef<(customDurationMs?: number) => void>(() => undefined)
  const startSymmetryPhaseRef = useRef<
    (targetPuzzle: GridChallengePuzzle, customDurationMs?: number) => void
  >(() => undefined)

  const loadPuzzleForLevel = useCallback(
    (
      nextLevelNumber: number,
      resetRunHistory = false,
      difficultyOverride?: RoundDifficulty,
    ): GridChallengePuzzle => {
      const mode = difficultyOverride ?? selectedDifficultyRef.current
      const excludeFingerprints = resetRunHistory
        ? [puzzleRef.current.fingerprint]
        : [...runFingerprintsRef.current, puzzleRef.current.fingerprint]
      const next = generateGridChallengeLevelPuzzle(nextLevelNumber, excludeFingerprints, mode)
      runFingerprintsRef.current = resetRunHistory
        ? [next.puzzle.fingerprint]
        : [...runFingerprintsRef.current, next.puzzle.fingerprint]
      puzzleRef.current = next.puzzle
      setLevelBundle(next)
      enteredSequenceRef.current = []
      setEnteredSequence([])
      symmetryEvalRef.current = null
      setSymmetryEvaluation(null)
      setRecallTimedOut(false)
      setRoundEvaluation(null)
      setHintCell(null)
      return next.puzzle
    },
    [],
  )

  const startMemorizePhase = useCallback(
    (targetPuzzle: GridChallengePuzzle) => {
      clearPhaseTimers()
      const generation = phaseGenerationRef.current

      setRoundPhase('MEMORIZE')
      setActiveFlashIndex(null)
      symmetryEvalRef.current = null
      setSymmetryEvaluation(null)
      enteredSequenceRef.current = []
      setEnteredSequence([])
      setRecallTimedOut(false)
      setRoundEvaluation(null)
      setHintCell(null)

      const memorizeDurationMs = targetPuzzle.memorizeDurationMs
      startPhaseCountdown(memorizeDurationMs, generation)

      const { sequence, stepLitMs, stepGapMs } = targetPuzzle
      const strideMs = stepLitMs + stepGapMs

      for (let i = 0; i < sequence.length; i += 1) {
        const onDelay = PLAYBACK_LEAD_IN_MS + i * strideMs
        const offDelay = Math.min(memorizeDurationMs - 20, onDelay + stepLitMs)

        if (onDelay >= memorizeDurationMs) continue

        const onTimer = window.setTimeout(() => {
          if (phaseGenerationRef.current !== generation) return
          setActiveFlashIndex(i)
        }, onDelay)

        const offTimer = window.setTimeout(() => {
          if (phaseGenerationRef.current !== generation) return
          setActiveFlashIndex(null)
        }, offDelay)

        phaseTimersRef.current.push(onTimer, offTimer)
      }

      const endMemorizeTimer = window.setTimeout(() => {
        if (phaseGenerationRef.current !== generation) return
        setActiveFlashIndex(null)
        startSymmetryPhaseRef.current(targetPuzzle)
      }, memorizeDurationMs)

      phaseTimersRef.current.push(endMemorizeTimer)
    },
    [clearPhaseTimers, startPhaseCountdown],
  )

  const handleAdvanceLevel = useCallback(
    (nextLevelNumber: number) => {
      const nextPuzzle = loadPuzzleForLevel(nextLevelNumber)
      startMemorizePhase(nextPuzzle)
    },
    [loadPuzzleForLevel, startMemorizePhase],
  )

  const handleRunFinished = useCallback(
    (summary: { metrics: GameRunMetrics; lifecycle: GameLifecycleState }) => {
      clearPhaseTimers()
      pausedPhaseRef.current = null
      const outcome = finalizeEndlessRun({
        gameSlug: 'grid-challenge',
        attemptId: summary.metrics.attemptId,
        score: summary.metrics.totalScore,
        accuracyPercent: summary.metrics.accuracyPercent,
        levelsCompleted: summary.metrics.levelsCompleted,
        highestLevelReached: summary.metrics.highestLevelReached,
        elapsedSeconds: summary.metrics.totalElapsedSeconds,
      })

      setSavedStats(outcome.stats)
      setIsNewBestScore(outcome.isNewBestScore)

      if (summary.lifecycle === 'EXPIRED') {
        recordCompletionWithStreak({
          gameId: 'grid-challenge',
          gameName: 'Grid Challenge',
          isCompletedPlay: true,
          completionTimeSeconds: summary.metrics.totalElapsedSeconds,
          pointsEarned: summary.metrics.totalScore,
          playToken: summary.metrics.attemptId,
          userId: authUserId,
        })
      }
    },
    [authUserId, clearPhaseTimers, recordCompletionWithStreak],
  )

  const session = useGameSession({
    runDurationSeconds: STANDARD_RUN_DURATION_SECONDS,
    autoAdvanceDelayMs: GRID_RESULT_DURATION_MS,
    onAdvanceLevel: handleAdvanceLevel,
    onRunFinished: handleRunFinished,
  })

  const currentPuzzle = levelBundle.puzzle
  const currentScaling = levelBundle.scaling

  const buildQuestionSnapshot = useCallback(
    (
      puzzle: GridChallengePuzzle,
      symEval: SymmetryEvaluation | null,
      evalResult: GridRoundEvaluation | null,
    ) => ({
      game: 'grid-challenge',
      gridSize: puzzle.gridSize,
      sequence: puzzle.sequence.map((cell) => cell.cellId),
      symmetrical: puzzle.symmetryPattern.isVerticallySymmetrical,
      symmetryOutcome: symEval?.outcome ?? 'skipped',
      recallTimedOut: evalResult?.recallTimedOut ?? false,
      explanation: evalResult ? `${evalResult.reason} ${puzzle.explanation}` : puzzle.explanation,
    }),
    [],
  )

  const isTimerRunning =
    !session.isRunComplete &&
    !instructionsOpen &&
    (session.lifecycle === 'ACTIVE' ||
      session.lifecycle === 'SUBMITTED' ||
      session.lifecycle === 'SCORED')

  const timer = useGameTimer({
    durationSeconds: STANDARD_RUN_DURATION_SECONDS,
    isRunning: isTimerRunning,
    onExpire: () => {
      clearPhaseTimers()
      session.expireRun(STANDARD_RUN_DURATION_SECONDS)
    },
  })

  const elapsedSecondsRef = useRef(timer.elapsedSeconds)
  useEffect(() => {
    elapsedSecondsRef.current = timer.elapsedSeconds
  }, [timer.elapsedSeconds])

  const { flushInterruptedBeforeRestart } = useGameAttemptAutosave({
    gameSlug: 'grid-challenge',
    session,
    elapsedSeconds: timer.elapsedSeconds,
  })

  const finalizeRound = useCallback(
    (finalEntered: readonly GridCoordinate[], didRecallTimeout: boolean) => {
      if (session.lifecycle !== 'ACTIVE') return
      clearPhaseTimers()

      const puzzle = puzzleRef.current
      const symEval =
        symmetryEvalRef.current ?? evaluateGridSymmetryAnswer(puzzle.symmetryPattern, null)

      const evalResult = evaluateGridRoundResult({
        puzzle,
        symmetryEvaluation: symEval,
        enteredSequence: finalEntered,
        recallTimedOut: didRecallTimeout,
      })

      setRecallTimedOut(didRecallTimeout)
      setRoundEvaluation(evalResult)
      setRoundPhase('RESULT')
      startPhaseCountdown(GRID_RESULT_DURATION_MS, phaseGenerationRef.current)

      const symLabel = symEval.answered ?? 'TIMEOUT'
      const enteredLabel =
        finalEntered.length > 0 ? formatGridSequenceLabel(finalEntered) : 'None selected'
      const selectedSummary = `Symmetry: ${symLabel} · ${enteredLabel}${didRecallTimeout ? ' (Recall timeout)' : ''}`
      const expectedSymLabel = puzzle.symmetryPattern.isVerticallySymmetrical
        ? 'Symmetrical (YES)'
        : 'Asymmetrical (NO)'

      session.submitAnswer(
        puzzle.puzzleId,
        selectedSummary,
        evalResult.isCorrect ? 'correct' : 'incorrect',
        elapsedSecondsRef.current,
        {
          difficultyBand: puzzle.difficultyBand,
          correctAnswer: [expectedSymLabel, ...puzzle.sequence.map((cell) => cell.cellId)],
          questionSnapshot: buildQuestionSnapshot(puzzle, symEval, evalResult),
          performance: computeGridRoundPerformance({
            symmetryCorrectCount: symEval.isCorrect ? 1 : 0,
            symmetryTotalCount: 1,
            recallMatchedPositions: evalResult.matchedSteps,
            recallRequiredPositions: evalResult.expectedLength,
            skipped: false,
            recallTimedOut: didRecallTimeout,
            symmetryTimedOut: symEval.outcome === 'timeout',
            levelNumber: session.currentLevelNumber,
            hintUsed: session.usedHintInRound,
          }),
        },
      )
    },
    [buildQuestionSnapshot, clearPhaseTimers, session, startPhaseCountdown],
  )

  const finalizeRoundRef = useRef(finalizeRound)
  useEffect(() => {
    finalizeRoundRef.current = finalizeRound
  }, [finalizeRound])

  const startRecallPhase = useCallback(
    (customDurationMs = GRID_RECALL_DURATION_MS) => {
      clearPhaseTimers()
      const generation = phaseGenerationRef.current
      setRoundPhase('RECALL')
      setRecallTimedOut(false)
      startPhaseCountdown(customDurationMs, generation)

      const timeoutId = window.setTimeout(() => {
        if (phaseGenerationRef.current !== generation) return
        finalizeRoundRef.current(enteredSequenceRef.current, true)
      }, customDurationMs)

      phaseTimersRef.current.push(timeoutId)
    },
    [clearPhaseTimers, startPhaseCountdown],
  )

  useEffect(() => {
    startRecallPhaseRef.current = startRecallPhase
  }, [startRecallPhase])

  const handleSymmetryChoice = useCallback(
    (choice: SymmetryChoice | null) => {
      if (
        session.lifecycle !== 'ACTIVE' ||
        roundPhase !== 'SYMMETRY' ||
        symmetryEvalRef.current !== null
      ) {
        return
      }

      clearPhaseTimers()
      const generation = phaseGenerationRef.current
      const evaluation = evaluateGridSymmetryAnswer(puzzleRef.current.symmetryPattern, choice)
      symmetryEvalRef.current = evaluation
      setSymmetryEvaluation(evaluation)
      setPhaseMsRemaining(0)
      phaseMsRemainingRef.current = 0

      const advanceTimer = window.setTimeout(() => {
        if (phaseGenerationRef.current !== generation) return
        startRecallPhaseRef.current(GRID_RECALL_DURATION_MS)
      }, GRID_SYMMETRY_FEEDBACK_MS)

      phaseTimersRef.current.push(advanceTimer)
    },
    [clearPhaseTimers, roundPhase, session.lifecycle],
  )

  const handleSymmetryChoiceRef = useRef(handleSymmetryChoice)
  useEffect(() => {
    handleSymmetryChoiceRef.current = handleSymmetryChoice
  }, [handleSymmetryChoice])

  const startSymmetryPhase = useCallback(
    (targetPuzzle: GridChallengePuzzle, customDurationMs = GRID_SYMMETRY_DURATION_MS) => {
      void targetPuzzle
      clearPhaseTimers()
      const generation = phaseGenerationRef.current

      setRoundPhase('SYMMETRY')
      symmetryEvalRef.current = null
      setSymmetryEvaluation(null)
      startPhaseCountdown(customDurationMs, generation)

      const timeoutId = window.setTimeout(() => {
        if (phaseGenerationRef.current !== generation) return
        handleSymmetryChoiceRef.current(null)
      }, customDurationMs)

      phaseTimersRef.current.push(timeoutId)
    },
    [clearPhaseTimers, startPhaseCountdown],
  )

  useEffect(() => {
    startSymmetryPhaseRef.current = startSymmetryPhase
  }, [startSymmetryPhase])

  const handleSelectDifficulty = useCallback(
    (mode: RoundDifficulty) => {
      if (session.lifecycle !== 'READY') return
      selectedDifficultyRef.current = mode
      setSelectedDifficulty(mode)
      loadPuzzleForLevel(1, true, mode)
    },
    [loadPuzzleForLevel, session.lifecycle],
  )

  const handleStartGame = useCallback(() => {
    clearStreakCelebration()
    setIsNewBestScore(false)
    pausedPhaseRef.current = null
    const firstPuzzle = loadPuzzleForLevel(1, true, selectedDifficultyRef.current)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.startRun()
    startMemorizePhase(firstPuzzle)
  }, [clearStreakCelebration, loadPuzzleForLevel, session, startMemorizePhase, timer])

  const handlePlayAgain = useCallback(() => {
    flushInterruptedBeforeRestart()
    clearStreakCelebration()
    clearPhaseTimers()
    pausedPhaseRef.current = null
    setIsNewBestScore(false)
    const firstPuzzle = loadPuzzleForLevel(1, true, selectedDifficultyRef.current)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.restartRun(true)
    startMemorizePhase(firstPuzzle)
  }, [
    clearPhaseTimers,
    clearStreakCelebration,
    flushInterruptedBeforeRestart,
    loadPuzzleForLevel,
    session,
    startMemorizePhase,
    timer,
  ])

  const handleSelectCell = useCallback(
    (coord: GridCoordinate) => {
      if (session.lifecycle !== 'ACTIVE' || roundPhase !== 'RECALL' || recallTimedOut) return
      if (enteredSequenceRef.current.some((item) => areGridCoordinatesEqual(item, coord))) {
        return
      }

      const nextEntered = [...enteredSequenceRef.current, coord]
      enteredSequenceRef.current = nextEntered
      setEnteredSequence(nextEntered)

      if (hintCell && nextEntered.length >= hintCell.stepNumber) {
        setHintCell(null)
      }

      if (nextEntered.length >= currentPuzzle.sequence.length) {
        finalizeRound(nextEntered, false)
      }
    },
    [
      currentPuzzle.sequence.length,
      finalizeRound,
      hintCell,
      recallTimedOut,
      roundPhase,
      session.lifecycle,
    ],
  )

  const handleUndo = useCallback(() => {
    if (
      session.lifecycle !== 'ACTIVE' ||
      roundPhase !== 'RECALL' ||
      recallTimedOut ||
      enteredSequenceRef.current.length === 0
    ) {
      return
    }
    const nextEntered = enteredSequenceRef.current.slice(0, -1)
    enteredSequenceRef.current = nextEntered
    setEnteredSequence(nextEntered)
  }, [recallTimedOut, roundPhase, session.lifecycle])

  const handleResetBoard = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || roundPhase !== 'RECALL' || recallTimedOut) return
    enteredSequenceRef.current = []
    setEnteredSequence([])
  }, [recallTimedOut, roundPhase, session.lifecycle])

  const handleHint = useCallback(() => {
    if (
      session.lifecycle !== 'ACTIVE' ||
      roundPhase !== 'RECALL' ||
      recallTimedOut ||
      session.usedHintInRound ||
      !currentScaling.hintAllowed
    ) {
      return
    }

    const nextStepIndex = enteredSequenceRef.current.length
    const targetCell = currentPuzzle.sequence[nextStepIndex]
    if (!targetCell) return

    session.markHintUsed()
    setHintCell({
      cellId: targetCell.cellId,
      stepNumber: nextStepIndex + 1,
    })
  }, [currentPuzzle.sequence, currentScaling.hintAllowed, recallTimedOut, roundPhase, session])

  const handleSkip = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE') return
    clearPhaseTimers()
    pausedPhaseRef.current = null
    const puzzle = puzzleRef.current
    const expectedSymLabel = puzzle.symmetryPattern.isVerticallySymmetrical
      ? 'Symmetrical (YES)'
      : 'Asymmetrical (NO)'

    setRoundPhase('RESULT')
    setRoundEvaluation({
      isCorrect: false,
      symmetryCorrect: false,
      sequenceCorrect: false,
      recallTimedOut: false,
      matchedSteps: 0,
      expectedLength: puzzle.sequence.length,
      pointsAwarded: 0,
      reason: 'Round skipped. Generating a fresh round at this level.',
    })
    startPhaseCountdown(GRID_RESULT_DURATION_MS, phaseGenerationRef.current)

    session.submitAnswer(puzzle.puzzleId, null, 'skipped', timer.elapsedSeconds, {
      difficultyBand: puzzle.difficultyBand,
      correctAnswer: [expectedSymLabel, ...puzzle.sequence.map((cell) => cell.cellId)],
      questionSnapshot: buildQuestionSnapshot(puzzle, symmetryEvalRef.current, null),
      performance: computeGridRoundPerformance({
        symmetryCorrectCount: 0,
        symmetryTotalCount: 1,
        recallMatchedPositions: 0,
        recallRequiredPositions: puzzle.sequence.length,
        skipped: true,
        recallTimedOut: false,
        symmetryTimedOut: false,
        levelNumber: session.currentLevelNumber,
        hintUsed: session.usedHintInRound,
      }),
    })
  }, [buildQuestionSnapshot, clearPhaseTimers, session, startPhaseCountdown, timer.elapsedSeconds])

  const handleAbandon = useCallback(() => {
    clearPhaseTimers()
    pausedPhaseRef.current = null
    session.abandonRun(timer.elapsedSeconds)
  }, [clearPhaseTimers, session, timer.elapsedSeconds])

  const handleOpenInstructions = useCallback(() => {
    if (session.lifecycle === 'ACTIVE' && roundPhase !== 'RESULT') {
      pausedPhaseRef.current = {
        phase: roundPhase,
        remainingMs: Math.max(1000, phaseMsRemainingRef.current),
      }
      clearPhaseTimers()
    } else {
      pausedPhaseRef.current = null
    }
    setInstructionsOpen(true)
  }, [clearPhaseTimers, roundPhase, session.lifecycle])

  const handleCloseInstructions = useCallback(() => {
    setInstructionsOpen(false)
    const paused = pausedPhaseRef.current
    pausedPhaseRef.current = null

    if (!paused || session.lifecycle !== 'ACTIVE' || session.isRunComplete) {
      return
    }

    if (paused.phase === 'MEMORIZE') {
      startMemorizePhase(currentPuzzle)
    } else if (paused.phase === 'SYMMETRY' && symmetryEvalRef.current === null) {
      startSymmetryPhase(currentPuzzle, paused.remainingMs)
    } else if (paused.phase === 'RECALL') {
      startRecallPhase(paused.remainingMs)
    }
  }, [
    currentPuzzle,
    session.isRunComplete,
    session.lifecycle,
    startMemorizePhase,
    startRecallPhase,
    startSymmetryPhase,
  ])

  useEffect(() => {
    if (session.lifecycle !== 'ACTIVE' || instructionsOpen) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return
      }

      if (roundPhase === 'SYMMETRY' && symmetryEvalRef.current === null) {
        if (event.key === 'y' || event.key === 'Y') {
          event.preventDefault()
          handleSymmetryChoice('YES')
          return
        }
        if (event.key === 'n' || event.key === 'N') {
          event.preventDefault()
          handleSymmetryChoice('NO')
          return
        }
      }

      if (roundPhase === 'RECALL' && !recallTimedOut && event.key === 'Backspace') {
        event.preventDefault()
        handleUndo()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    handleSymmetryChoice,
    handleUndo,
    instructionsOpen,
    recallTimedOut,
    roundPhase,
    session.lifecycle,
  ])

  const isTimerActive =
    session.lifecycle === 'ACTIVE' ||
    session.lifecycle === 'SUBMITTED' ||
    session.lifecycle === 'SCORED'

  const canUseHint =
    session.lifecycle === 'ACTIVE' &&
    roundPhase === 'RECALL' &&
    !recallTimedOut &&
    !session.usedHintInRound &&
    currentScaling.hintAllowed
  const canUndo =
    session.lifecycle === 'ACTIVE' &&
    roundPhase === 'RECALL' &&
    !recallTimedOut &&
    enteredSequence.length > 0
  const canResetBoard = session.lifecycle === 'ACTIVE' && roundPhase === 'RECALL' && !recallTimedOut

  const phaseSecondsLeft = Math.ceil(phaseMsRemaining / 1000)
  const memorizeSecondsTotal = Math.ceil(currentPuzzle.memorizeDurationMs / 1000)
  const phaseProgressPercent =
    phaseTotalMs > 0 ? Math.max(0, Math.min(100, (phaseMsRemaining / phaseTotalMs) * 100)) : 0

  const phaseInstruction = useMemo(() => {
    switch (roundPhase) {
      case 'MEMORIZE':
        return {
          heading: 'Phase 1 · Memorize target dots',
          detail:
            activeFlashIndex !== null
              ? `Spot #${activeFlashIndex + 1} of ${currentPuzzle.sequence.length} illuminated — remember both position and exact order.`
              : `Watch ${currentPuzzle.sequence.length} target positions illuminate one by one (${memorizeSecondsTotal}s). Input is locked.`,
        }
      case 'SYMMETRY':
        return {
          heading: 'Phase 2 · Mirror-image symmetry',
          detail: 'Compare left and right halves across the vertical mirror line within 3 seconds.',
        }
      case 'RECALL':
        return {
          heading: 'Phase 3 · Ordered recall',
          detail: `Click or tap all ${currentPuzzle.sequence.length} memorized cells in exact original order within 10 seconds.`,
        }
      case 'RESULT':
        return {
          heading: 'Phase 4 · Round result',
          detail:
            session.lastResult?.outcome === 'correct'
              ? `Both checks passed (+10 pts). Advancing to Level ${session.currentLevelNumber + 1}...`
              : session.lastResult?.outcome === 'skipped'
                ? 'Round skipped (0 pts). Generating a fresh round at this level...'
                : 'Both symmetry and exact ordered sequence must pass (+0 pts). Retrying this level...',
        }
    }
  }, [
    activeFlashIndex,
    currentPuzzle.sequence.length,
    memorizeSecondsTotal,
    roundPhase,
    session.currentLevelNumber,
    session.lastResult?.outcome,
  ])

  return (
    <div style={getGameAccentStyle('grid-challenge')} className={GAME_SURFACE_CLASSES.shell}>
      {session.lifecycle === 'READY' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h1 className="font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-3xl">
                  Grid Challenge
                </h1>
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text)] tabular-nums">
                  {formatRoundLabel(session.currentLevelNumber)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Memory &amp; focus
                </span>
                <RoundDifficultyBadge difficulty={levelBundle.difficulty} />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <GameTimer
                secondsRemaining={timer.secondsRemaining}
                totalDurationSeconds={STANDARD_RUN_DURATION_SECONDS}
                isActive={false}
              />
              <button
                type="button"
                onClick={handleOpenInstructions}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <HelpCircle className="size-3.5" aria-hidden="true" />
                <span>Rules</span>
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-2xl rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 text-center sm:p-8">
            <span
              className="inline-flex items-center gap-1.5 rounded border px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em]"
              style={{
                color: 'var(--game-color)',
                backgroundColor: 'var(--game-color-soft)',
                borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
              }}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>Four-phase 6-minute challenge</span>
            </span>

            <h2 className="mt-4 font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
              Memorize dots, judge vertical symmetry &amp; recall order
            </h2>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)]">
              Choose{' '}
              <strong className="font-medium text-[var(--text)]">Easy (6×6)</strong>,{' '}
              <strong className="font-medium text-[var(--text)]">Medium (8×8)</strong>, or{' '}
              <strong className="font-medium text-[var(--text)]">Hard (10×10)</strong> before
              starting. Your selected mode stays locked as rounds get progressively more challenging
              (4s Memorize on 6×6, ~1s per target dot on 8×8 &amp; 10×10 → 3s Symmetry → 10s Recall
              → 3s Result).
            </p>

            <div
              role="group"
              aria-label="Select difficulty mode"
              className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-3"
            >
              {GRID_MODE_OPTIONS.map((mode) => {
                const isSelected = selectedDifficulty === mode.id
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-mode-option={mode.id}
                    onClick={() => handleSelectDifficulty(mode.id)}
                    style={
                      isSelected
                        ? {
                            borderColor: 'var(--game-color)',
                            backgroundColor: 'var(--game-color-soft)',
                          }
                        : undefined
                    }
                    className={cn(
                      'flex flex-col justify-between rounded-md border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]',
                      isSelected
                        ? 'text-[var(--text)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-normal">{mode.label}</span>
                        {isSelected ? (
                          <span
                            className="rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider"
                            style={{
                              borderColor: 'var(--game-color)',
                              color: 'var(--game-color)',
                            }}
                          >
                            Selected
                          </span>
                        ) : mode.badge ? (
                          <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                            {mode.badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-[var(--text)]/90">
                        {mode.audience}
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-[var(--text-muted)]">
                        {mode.summary}
                      </p>
                    </div>
                    <p className="mt-3 border-t border-[var(--border)]/70 pt-2 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      {mode.meta}
                    </p>
                  </button>
                )
              })}
            </div>

            {savedStats.totalRuns > 0 && (
              <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3 font-mono">
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Best score
                  </p>
                  <p
                    className="mt-1 text-lg font-medium tabular-nums"
                    style={{ color: 'var(--game-color)' }}
                  >
                    {savedStats.bestScore}
                  </p>
                </div>
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Peak level
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-lg font-medium tabular-nums text-[var(--text)]">
                    <Trophy
                      className="size-4"
                      style={{ color: 'var(--game-color)' }}
                      aria-hidden="true"
                    />
                    {savedStats.highestLevelReached}
                  </p>
                </div>
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Best accuracy
                  </p>
                  <p className="mt-1 text-lg font-medium tabular-nums text-[var(--text)]">
                    {savedStats.bestAccuracyPercent}%
                  </p>
                </div>
              </div>
            )}

            <GameStartStreakBanner gameId="grid-challenge" gameTitle="Grid Challenge" />

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStartGame}
                style={{
                  backgroundColor: 'var(--game-color)',
                  borderColor: 'var(--game-color)',
                  color: '#0B0B0B',
                }}
                className="inline-flex items-center gap-2 rounded-md border px-6 py-3 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
              >
                <Play className="size-4" aria-hidden="true" />
                <span>Start game</span>
              </button>
              <Link
                to="/games"
                className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                All games
              </Link>
            </div>
          </div>
        </div>
      ) : (
        /* Landscape Two-Column Game Arena */
        <div
          data-testid="grid-landscape-workspace"
          className="grid gap-4 lg:grid-cols-[minmax(0,1.22fr)_minmax(330px,0.78fr)] lg:items-start"
        >
          {/* LEFT SECTION: Header above board + Interactive Board / Symmetry Challenge */}
          <div className="space-y-3 min-w-0">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h1 className="font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)]">
                  Grid Challenge
                </h1>
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text)] tabular-nums">
                  {formatRoundLabel(session.currentLevelNumber)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Memory &amp; focus
                </span>
                <RoundDifficultyBadge difficulty={levelBundle.difficulty} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]"
                    style={{ color: 'var(--game-color)' }}
                  >
                    {roundPhase === 'MEMORIZE' ? (
                      <Eye className="size-3.5" aria-hidden="true" />
                    ) : roundPhase === 'SYMMETRY' ? (
                      <FlipHorizontal2 className="size-3.5" aria-hidden="true" />
                    ) : roundPhase === 'RECALL' ? (
                      <MousePointerClick className="size-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{phaseInstruction.heading}</span>
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{phaseInstruction.detail}</p>
              </div>

              <span className="shrink-0 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text)]">
                {currentPuzzle.gridSize}×{currentPuzzle.gridSize} Grid ·{' '}
                {currentPuzzle.sequence.length} Dots
              </span>
            </div>

            {roundPhase === 'SYMMETRY' ? (
              <SymmetryChallengeCard
                pattern={currentPuzzle.symmetryPattern}
                secondsRemaining={phaseSecondsLeft}
                evaluation={symmetryEvaluation}
                disabled={session.lifecycle !== 'ACTIVE' || instructionsOpen}
                onAnswer={handleSymmetryChoice}
              />
            ) : (
              <GridChallengeBoard
                puzzle={currentPuzzle}
                lifecycle={session.lifecycle}
                roundPhase={roundPhase}
                activeFlashIndex={activeFlashIndex}
                enteredSequence={enteredSequence}
                hintCell={hintCell}
                recallTimedOut={recallTimedOut}
                onSelectCell={handleSelectCell}
              />
            )}

            {/* Selected-cell indicators & Phase D Result banner */}
            {roundPhase === 'RECALL' && (
              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Selected:
                  </span>
                  {enteredSequence.length === 0 ? (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      Tap cell 1 of {currentPuzzle.sequence.length}
                    </span>
                  ) : (
                    enteredSequence.map((cell, idx) => (
                      <span
                        key={`${cell.cellId}-${idx}`}
                        className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text)]"
                        style={{
                          borderColor: 'color-mix(in srgb, var(--game-color) 45%, transparent)',
                          backgroundColor: 'var(--game-color-soft)',
                        }}
                      >
                        <span style={{ color: 'var(--game-color)' }}>{idx + 1}.</span>
                        {cell.cellId}
                      </span>
                    ))
                  )}
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text)]">
                  {enteredSequence.length}/{currentPuzzle.sequence.length} selected
                </span>
              </div>
            )}

            {roundPhase === 'RESULT' && (
              <div
                role="status"
                aria-live="polite"
                className={cn(
                  'rounded-lg border px-4 py-3',
                  session.lastResult?.outcome === 'correct'
                    ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                    : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-sm font-semibold">
                    {session.lastResult?.outcome === 'correct' ? (
                      <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="size-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {session.lastResult?.outcome === 'correct'
                        ? 'Correct!'
                        : session.lastResult?.outcome === 'skipped'
                          ? 'Skipped'
                          : 'Incorrect'}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    +{session.lastResult?.pointsAwarded ?? 0} pts
                  </span>
                </div>
                {roundEvaluation && (
                  <p className="mt-1 text-xs text-[var(--text)]">{roundEvaluation.reason}</p>
                )}
                <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                  Target sequence: {formatGridSequenceLabel(currentPuzzle.sequence)}
                </p>
              </div>
            )}
          </div>

          {/* RIGHT SECTION: Continuous 6m Timer, Score, Accuracy, Phase Countdown & Controls */}
          <aside className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Completed: <strong className="text-[var(--text)]">{session.metrics.levelsCompleted}</strong>
              </span>

              <GameTimer
                secondsRemaining={timer.secondsRemaining}
                totalDurationSeconds={STANDARD_RUN_DURATION_SECONDS}
                isActive={isTimerActive}
              />
            </div>

            <GameScore
              totalScore={session.metrics.totalScore}
              accuracyPercent={session.metrics.accuracyPercent}
              rankedEligible={session.metrics.rankedEligible}
            />

            {/* Phase Tracker + Live Phase Countdown */}
            <div className="space-y-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Phase countdown
                </span>
                <span
                  data-testid="active-phase-countdown"
                  className="font-mono text-base font-semibold tabular-nums"
                  style={{ color: 'var(--game-color)' }}
                >
                  {phaseSecondsLeft}s
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                <div
                  className="h-full transition-[width] duration-100 ease-linear motion-reduce:transition-none"
                  style={{
                    width: `${phaseProgressPercent}%`,
                    backgroundColor: 'var(--game-color)',
                  }}
                />
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-0.5 font-mono text-[10px]">
                {PHASE_STEPS.map((step) => {
                  const isCurrent = step.id === roundPhase
                  const displaySeconds =
                    step.id === 'MEMORIZE' ? memorizeSecondsTotal : step.seconds
                  return (
                    <div
                      key={step.id}
                      data-phase-active={isCurrent ? 'true' : undefined}
                      className={cn(
                        'rounded border px-1.5 py-1 text-center transition-colors',
                        isCurrent
                          ? 'font-semibold text-[var(--text)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]',
                      )}
                      style={
                        isCurrent
                          ? {
                              borderColor: 'var(--game-color)',
                              backgroundColor: 'var(--game-color-soft)',
                              color: 'var(--game-color)',
                            }
                          : undefined
                      }
                    >
                      <div>{step.label}</div>
                      <div className="text-[9px] opacity-80">{displaySeconds}s</div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Sequence & Symmetry Progress Readout */}
            <div className="grid grid-cols-2 gap-2.5 font-mono">
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Recall progress
                </p>
                <p
                  data-testid="sequence-progress-counter"
                  className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--text)]"
                >
                  {enteredSequence.length}/{currentPuzzle.sequence.length} selected
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Symmetry check
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--text)]">
                  {symmetryEvaluation
                    ? symmetryEvaluation.outcome === 'correct'
                      ? 'Passed'
                      : symmetryEvaluation.outcome === 'timeout'
                        ? 'Timed out'
                        : 'Wrong'
                    : roundPhase === 'SYMMETRY'
                      ? 'Awaiting...'
                      : 'Pending'}
                </p>
              </div>
            </div>

            {hintCell && (
              <p
                role="status"
                className="rounded border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-1.5 font-mono text-xs text-[var(--warning)]"
              >
                Hint: Step {hintCell.stepNumber} is cell {hintCell.cellId}.
              </p>
            )}

            {!session.metrics.rankedEligible && (
              <p className="rounded border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-1.5 text-xs text-[var(--warning)]">
                Unranked practice — Hint was used during this run.
              </p>
            )}

            {/* Action Controls */}
            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              {session.lifecycle === 'ACTIVE' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Undo2 className="size-3.5" aria-hidden="true" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetBoard}
                    disabled={!canResetBoard}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>Restart board</span>
                  </button>

                  <HintCooldownButton
                    onClick={handleHint}
                    disabled={!canUseHint}
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenInstructions}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <HelpCircle className="size-3.5" aria-hidden="true" />
                    <span>Rules</span>
                  </button>

                  {session.lifecycle === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={handleAbandon}
                      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <Flag className="size-3.5" aria-hidden="true" />
                      <span>End run</span>
                    </button>
                  )}

                  {session.lifecycle === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={handleSkip}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <SkipForward className="size-3.5" aria-hidden="true" />
                      <span>Skip</span>
                    </button>
                  )}
                </div>

                <Link
                  to="/games"
                  className="inline-flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  All games
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      <GameInstructions
        open={instructionsOpen}
        title="How to play Grid Challenge"
        onClose={handleCloseInstructions}
      >
        <>
          <p>
            Every Grid Challenge round has{' '}
            <strong className="text-[var(--text)]">four sequential phases</strong> combining working
            memory with mirror-image judgment:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Three difficulty modes:</strong> Pick <strong>Easy</strong> (6×6, 3→6 dots,
              4s memorize), <strong>Medium</strong> (8×8, 6→9 dots, ~1s per dot), or{' '}
              <strong>Hard</strong> (10×10, 8→11 dots, ~1s per dot) before starting. Your chosen
              mode stays locked for the entire run while difficulty scales round by round.
            </li>
            <li>
              <strong>Phase 2 — Mirror symmetry (3 seconds):</strong> Inspect the separate geometric
              shape and answer <strong>YES</strong> or <strong>NO</strong> to whether it is
              vertically symmetrical before the 3-second clock expires.
            </li>
            <li>
              <strong>Phase 3 — Ordered recall (10 seconds):</strong> Return to the empty grid and
              select all memorized cells in exact order. Use <strong>Undo</strong> or{' '}
              <strong>Restart board</strong> before finishing if needed.
            </li>
            <li>
              <strong>Phase 4 — Result (3 seconds):</strong> A round earns{' '}
              <strong>10 points</strong> and advances the level only when BOTH the symmetry check
              and the full ordered sequence are correct. Any wrong answer or timeout scores 0 and
              loads a fresh board at the same level.
            </li>
          </ul>
        </>
      </GameInstructions>

      <GameResultScreen
        open={session.isRunComplete}
        gameTitle="Grid Challenge"
        lifecycle={session.lifecycle}
        metrics={session.metrics}
        isNewBestScore={isNewBestScore}
        savedBestScore={savedStats.bestScore}
        savedHighestLevel={savedStats.highestLevelReached}
        streakCelebration={streakCelebration}
        onPlayAgain={handlePlayAgain}
      />
    </div>
  )
}
