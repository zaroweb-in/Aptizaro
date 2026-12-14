import { BookOpen, Clock, Crown, HelpCircle, Play, Sparkles, Trophy, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameControls } from '@/features/games/components/GameControls'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameInstructions } from '@/features/games/components/GameInstructions'
import { GameResultScreen } from '@/features/games/components/GameResultScreen'
import { GameScore } from '@/features/games/components/GameScore'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { GAME_VISUAL_CONFIG } from '@/features/games/gameVisualConfig'
import { useGameAttemptAutosave } from '@/features/games/hooks/useGameAttemptAutosave'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import {
  ENDLESS_DIFFICULTY_BANDS,
  getQueensChallengeLevelScaling,
  QUEENS_DIFFICULTY_LABELS,
  QUEENS_DIFFICULTY_ORDER,
  type EndlessDifficultyBand,
  type QueensDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import {
  finalizeEndlessRun,
  getSavedEndlessStats,
} from '@/features/games/services/endlessProgressionController'
import { saveGameAttemptHistory } from '@/features/games/services/gameAttemptHistoryService'
import type { EndlessRunStats } from '@/features/games/services/gameProgressService'
import { computeQueensChallengeRoundPerformance } from '@/features/games/services/performanceAnalytics'
import {
  AUTO_ADVANCE_DELAY_MS,
  POINTS_PER_CORRECT_ANSWER,
  type GameLifecycleState,
  type GameRunMetrics,
} from '@/features/games/types'
import { cn } from '@/lib/utils/cn'
import { formatDurationSeconds } from '@/lib/utils/formatTime'
import { generateQueensChallengeLevelPuzzle } from './levels'
import { QueensBoard, type QueensInteractionMode } from './QueensBoard'
import { QueensCompletionModal, type QueensRoundCompletionSummary } from './QueensCompletionModal'
import {
  computeQueensStarRating,
  countConflictsForCandidate,
  evaluateQueensBoard,
  toQueenCellKey,
} from './solver'
import type { QueensCoordinate, QueensPuzzle } from './types'

const QUEENS_UNTIMED_RUN_LIMIT_SECONDS = 86_400

const DIFFICULTY_META: Record<
  QueensDifficulty,
  { readonly boardSummary: string; readonly tagline: string }
> = {
  easy: {
    boardSummary: '4×4 to 5×5 regions',
    tagline: 'Compact boards with clear irregular zones',
  },
  medium: {
    boardSummary: '5×5 to 6×6 regions',
    tagline: 'Balanced irregular regions and multi-line logic',
  },
  hard: {
    boardSummary: '7×7 to 8×8 regions',
    tagline: 'Dense regional intersections and diagonal pruning',
  },
  expert: {
    boardSummary: '8×8 to 10×10 regions',
    tagline: 'Large boards requiring deep elimination across every zone',
  },
}

function getNextDifficulty(current: QueensDifficulty): QueensDifficulty | null {
  const index = QUEENS_DIFFICULTY_ORDER.indexOf(current)
  if (index < 0 || index >= QUEENS_DIFFICULTY_ORDER.length - 1) {
    return null
  }
  return QUEENS_DIFFICULTY_ORDER[index + 1] ?? null
}

type MoveHistoryAction =
  | { readonly kind: 'place-queen'; readonly coord: QueensCoordinate }
  | { readonly kind: 'toggle-mark'; readonly coord: QueensCoordinate }

export function QueensChallengeGame() {
  const [selectedDifficulty, setSelectedDifficulty] = useState<QueensDifficulty>('easy')
  const selectedDifficultyRef = useRef<QueensDifficulty>('easy')
  const [instructionsOpen, setInstructionsOpen] = useState(false)
  const [interactionMode, setInteractionMode] = useState<QueensInteractionMode>('queen')

  const runFingerprintsRef = useRef<Set<string>>(new Set())
  const [puzzle, setPuzzle] = useState<QueensPuzzle>(() =>
    generateQueensChallengeLevelPuzzle('easy', 1, new Set()),
  )
  const puzzleRef = useRef<QueensPuzzle>(puzzle)

  useEffect(() => {
    puzzleRef.current = puzzle
    runFingerprintsRef.current.add(puzzle.fingerprint)
  }, [puzzle])

  const [playerQueens, setPlayerQueens] = useState<QueensCoordinate[]>([])
  const playerQueensRef = useRef<QueensCoordinate[]>([])
  const [markedCells, setMarkedCells] = useState<QueensCoordinate[]>([])
  const markedCellsRef = useRef<QueensCoordinate[]>([])
  const [moveHistory, setMoveHistory] = useState<MoveHistoryAction[]>([])
  const [hintedCellKey, setHintedCellKey] = useState<string | null>(null)
  const [hintMessage, setHintMessage] = useState<string | null>(null)
  const [conflictAlert, setConflictAlert] = useState<string | null>(null)

  const [roundElapsedSeconds, setRoundElapsedSeconds] = useState(0)
  const roundElapsedRef = useRef(0)
  const [totalRunElapsedSeconds, setTotalRunElapsedSeconds] = useState(0)
  const totalRunElapsedRef = useRef(0)

  const [roundCorrectPlacements, setRoundCorrectPlacements] = useState(0)
  const [roundMismatchCount, setRoundMismatchCount] = useState(0)
  const roundPlacementRef = useRef({ correct: 0, mismatches: 0 })

  const [runCorrectPlacements, setRunCorrectPlacements] = useState(0)
  const [runMismatchCount, setRunMismatchCount] = useState(0)

  const roundCompletedRef = useRef(false)
  const scoredPuzzleIdsRef = useRef<Set<string>>(new Set())
  const pendingNextActionRef = useRef<'next-level' | 'next-difficulty' | 'replay'>('next-level')

  const [completionSummary, setCompletionSummary] = useState<QueensRoundCompletionSummary | null>(
    null,
  )
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('queens-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)
  const authUserIdRef = useRef<string | null | undefined>(undefined)

  const resetRoundBoardState = useCallback(() => {
    playerQueensRef.current = []
    markedCellsRef.current = []
    setPlayerQueens([])
    setMarkedCells([])
    setMoveHistory([])
    setHintedCellKey(null)
    setHintMessage(null)
    setConflictAlert(null)
    setCompletionSummary(null)
    roundElapsedRef.current = 0
    setRoundElapsedSeconds(0)
    roundPlacementRef.current = { correct: 0, mismatches: 0 }
    setRoundCorrectPlacements(0)
    setRoundMismatchCount(0)
    roundCompletedRef.current = false
  }, [])

  const loadRoundPuzzle = useCallback(
    (difficulty: QueensDifficulty, nextLevel: number) => {
      const nextPuzzle = generateQueensChallengeLevelPuzzle(
        difficulty,
        nextLevel,
        runFingerprintsRef.current,
      )
      runFingerprintsRef.current.add(nextPuzzle.fingerprint)
      setPuzzle(nextPuzzle)
      resetRoundBoardState()
    },
    [resetRoundBoardState],
  )

  const handleAdvanceLevel = useCallback(
    (nextLevelNumber: number) => {
      const mode = pendingNextActionRef.current
      pendingNextActionRef.current = 'next-level'

      if (mode === 'replay') {
        resetRoundBoardState()
        return
      }

      loadRoundPuzzle(selectedDifficultyRef.current, nextLevelNumber)
    },
    [loadRoundPuzzle, resetRoundBoardState],
  )

  const handleRunFinished = useCallback(
    (summary: { metrics: GameRunMetrics; lifecycle: GameLifecycleState }) => {
      const outcome = finalizeEndlessRun({
        gameSlug: 'queens-challenge',
        attemptId: summary.metrics.attemptId,
        score: summary.metrics.totalScore,
        accuracyPercent: summary.metrics.accuracyPercent,
        levelsCompleted: summary.metrics.levelsCompleted,
        highestLevelReached: summary.metrics.highestLevelReached,
        elapsedSeconds: summary.metrics.totalElapsedSeconds,
      })

      setSavedStats(outcome.stats)
      setIsNewBestScore(outcome.isNewBestScore)

      void saveGameAttemptHistory('queens-challenge', summary.metrics, summary.lifecycle, {
        userId: authUserIdRef.current,
      }).catch((error: unknown) => {
        console.error('Unable to save Queens Challenge attempt history:', error)
      })
    },
    [],
  )

  const session = useGameSession({
    runDurationSeconds: QUEENS_UNTIMED_RUN_LIMIT_SECONDS,
    autoAdvanceDelayMs: AUTO_ADVANCE_DELAY_MS,
    onAdvanceLevel: handleAdvanceLevel,
    onRunFinished: handleRunFinished,
  })

  const sessionRef = useRef(session)
  useEffect(() => {
    sessionRef.current = session
  }, [session])

  const { userId } = useGameAttemptAutosave({
    gameSlug: 'queens-challenge',
    session,
    elapsedSeconds: totalRunElapsedSeconds,
  })

  useEffect(() => {
    authUserIdRef.current = userId
  }, [userId])

  // Persist interrupted progress safely using existing 000001-compatible abandonRun if user leaves mid-session.
  useEffect(() => {
    const flushInterruptedIfActive = () => {
      const liveSession = sessionRef.current
      if (
        (liveSession.lifecycle === 'ACTIVE' || liveSession.lifecycle === 'SCORED') &&
        (totalRunElapsedRef.current > 0 || liveSession.metrics.levelsCompleted > 0)
      ) {
        liveSession.abandonRun(Math.max(1, totalRunElapsedRef.current))
      }
    }

    window.addEventListener('pagehide', flushInterruptedIfActive)
    return () => {
      window.removeEventListener('pagehide', flushInterruptedIfActive)
      flushInterruptedIfActive()
    }
  }, [])

  const visual = GAME_VISUAL_CONFIG['queens-challenge']

  // Per-puzzle upward stopwatch starting at 00:00 with no deadline; pauses during modal/rules.
  useEffect(() => {
    if (session.lifecycle !== 'ACTIVE' || instructionsOpen || completionSummary !== null) {
      return undefined
    }

    const timerId = window.setInterval(() => {
      roundElapsedRef.current += 1
      setRoundElapsedSeconds(roundElapsedRef.current)
      totalRunElapsedRef.current += 1
      setTotalRunElapsedSeconds(totalRunElapsedRef.current)
    }, 1000)

    return () => {
      window.clearInterval(timerId)
    }
  }, [completionSummary, instructionsOpen, session.lifecycle])

  const evaluation = useMemo(
    () => evaluateQueensBoard(puzzle.boardSize, playerQueens, puzzle.regions),
    [playerQueens, puzzle.boardSize, puzzle.regions],
  )

  const handleSelectDifficulty = useCallback(
    (difficulty: QueensDifficulty) => {
      selectedDifficultyRef.current = difficulty
      setSelectedDifficulty(difficulty)
      if (session.lifecycle === 'READY') {
        loadRoundPuzzle(difficulty, 1)
      }
    },
    [loadRoundPuzzle, session.lifecycle],
  )

  const startFreshRun = useCallback(
    (difficulty: QueensDifficulty, targetLifecycle: 'ACTIVE' | 'READY') => {
      runFingerprintsRef.current.clear()
      scoredPuzzleIdsRef.current.clear()
      totalRunElapsedRef.current = 0
      setTotalRunElapsedSeconds(0)
      setRunCorrectPlacements(0)
      setRunMismatchCount(0)
      setIsNewBestScore(false)
      setInteractionMode('queen')
      pendingNextActionRef.current = 'next-level'
      selectedDifficultyRef.current = difficulty
      setSelectedDifficulty(difficulty)
      loadRoundPuzzle(difficulty, 1)
      if (targetLifecycle === 'READY') {
        session.restartRun(false)
      } else if (session.lifecycle === 'READY') {
        session.startRun()
      } else {
        session.restartRun(true)
      }
    },
    [loadRoundPuzzle, session],
  )

  const handleStart = useCallback(() => {
    startFreshRun(selectedDifficulty, 'ACTIVE')
  }, [selectedDifficulty, startFreshRun])

  const handleRestartRun = useCallback(() => {
    startFreshRun(selectedDifficulty, 'ACTIVE')
  }, [selectedDifficulty, startFreshRun])

  const handleReturnToDifficultySetup = useCallback(() => {
    startFreshRun(selectedDifficulty, 'READY')
  }, [selectedDifficulty, startFreshRun])

  const handleAbandon = useCallback(() => {
    setCompletionSummary(null)
    session.abandonRun(Math.max(1, totalRunElapsedRef.current))
  }, [session])

  const completeRoundAndShowModal = useCallback(
    (completedPuzzle: QueensPuzzle, finalPlayerQueens: readonly QueensCoordinate[]) => {
      if (roundCompletedRef.current || session.lifecycle !== 'ACTIVE') {
        return
      }
      roundCompletedRef.current = true

      const elapsedSeconds = roundElapsedRef.current
      const { correct, mismatches } = roundPlacementRef.current
      const totalAttempts = correct + mismatches
      const roundAccuracy = totalAttempts > 0 ? Math.round((correct / totalAttempts) * 100) : 100
      const alreadyScored = scoredPuzzleIdsRef.current.has(completedPuzzle.id)
      const roundPoints = alreadyScored ? 0 : POINTS_PER_CORRECT_ANSWER

      const roundPerformance = computeQueensChallengeRoundPerformance({
        difficulty: completedPuzzle.difficulty,
        boardSize: completedPuzzle.boardSize,
        levelNumber: completedPuzzle.levelNumber,
        correctPlacements: correct,
        wrongPlacements: mismatches,
        elapsedSeconds,
        hintUsed: session.usedHintInRound,
        skipped: false,
      })

      const scored = session.submitAnswer(
        completedPuzzle.id,
        finalPlayerQueens.map(toQueenCellKey).join(';'),
        'correct',
        totalRunElapsedRef.current,
        {
          autoScore: true,
          autoAdvance: false,
          pointsOverride: roundPoints,
          correctAnswer: completedPuzzle.solution.map(toQueenCellKey).join(';'),
          questionSnapshot: {
            difficulty: completedPuzzle.difficultyLabel,
            boardSize: completedPuzzle.boardSize,
            mismatches,
            roundAccuracyPercent: roundPerformance.roundAccuracyPercent,
            roundElapsedSeconds: elapsedSeconds,
          },
          performance: roundPerformance,
        },
      )

      if (!scored) {
        roundCompletedRef.current = false
        return
      }

      scoredPuzzleIdsRef.current.add(completedPuzzle.id)

      const stars = computeQueensStarRating({
        accuracyPercent: roundAccuracy,
        mismatchCount: mismatches,
        hintUsed: session.usedHintInRound,
      })

      setCompletionSummary({
        difficulty: completedPuzzle.difficulty,
        levelNumber: completedPuzzle.levelNumber,
        boardSize: completedPuzzle.boardSize,
        solvingTimeSeconds: elapsedSeconds,
        accuracyPercent: roundAccuracy,
        mismatchCount: mismatches,
        roundScore: scored.pointsAwarded,
        totalSessionScore: session.metrics.totalScore + scored.pointsAwarded,
        stars,
      })
    },
    [session],
  )

  const handleToggleMark = useCallback(
    (coord: QueensCoordinate) => {
      if (session.lifecycle !== 'ACTIVE' || instructionsOpen || roundCompletedRef.current) {
        return
      }
      const key = toQueenCellKey(coord)
      const hasQueen = playerQueensRef.current.some((q) => toQueenCellKey(q) === key)
      if (hasQueen) {
        return
      }

      const exists = markedCellsRef.current.some((m) => toQueenCellKey(m) === key)
      const nextMarks = exists
        ? markedCellsRef.current.filter((m) => toQueenCellKey(m) !== key)
        : [...markedCellsRef.current, coord]
      markedCellsRef.current = nextMarks
      setMarkedCells(nextMarks)
      setMoveHistory((prev) => [...prev, { kind: 'toggle-mark', coord }])
    },
    [instructionsOpen, session.lifecycle],
  )

  const handleCellActivate = useCallback(
    (coord: QueensCoordinate) => {
      if (session.lifecycle !== 'ACTIVE' || instructionsOpen || roundCompletedRef.current) {
        return
      }
      if (
        coord.row < 0 ||
        coord.row >= puzzle.boardSize ||
        coord.col < 0 ||
        coord.col >= puzzle.boardSize
      ) {
        return
      }

      const key = toQueenCellKey(coord)

      if (interactionMode === 'mark') {
        handleToggleMark(coord)
        return
      }

      const currentPlayer = playerQueensRef.current
      const existingIndex = currentPlayer.findIndex((q) => toQueenCellKey(q) === key)

      // Clicking any placed queen removes it without altering recorded mismatches or attempts.
      if (existingIndex >= 0) {
        const nextPlayerQueens = currentPlayer.filter((_, idx) => idx !== existingIndex)
        playerQueensRef.current = nextPlayerQueens
        setPlayerQueens(nextPlayerQueens)
        setMoveHistory((prev) =>
          prev.filter(
            (item) => !(item.kind === 'place-queen' && toQueenCellKey(item.coord) === key),
          ),
        )
        setConflictAlert(null)
        return
      }

      // Clear any X mark when placing a queen on that square.
      if (markedCellsRef.current.some((m) => toQueenCellKey(m) === key)) {
        const cleanedMarks = markedCellsRef.current.filter((m) => toQueenCellKey(m) !== key)
        markedCellsRef.current = cleanedMarks
        setMarkedCells(cleanedMarks)
      }

      const newConflictCount = countConflictsForCandidate(coord, currentPlayer, puzzle.regions)
      const nextPlayerQueens = [...currentPlayer, coord]
      playerQueensRef.current = nextPlayerQueens
      setPlayerQueens(nextPlayerQueens)
      setMoveHistory((prev) => [...prev, { kind: 'place-queen', coord }])
      setHintedCellKey((prev) => (prev === key ? null : prev))

      if (newConflictCount > 0) {
        // Count once per conflicting placement attempt regardless of how many rules are violated.
        roundPlacementRef.current = {
          correct: roundPlacementRef.current.correct,
          mismatches: roundPlacementRef.current.mismatches + 1,
        }
        setRoundMismatchCount(roundPlacementRef.current.mismatches)
        setRunMismatchCount((prev) => prev + 1)
        setConflictAlert(
          'Queen conflict detected across row, column, colored region, or diagonal. Click a conflicting queen to remove it.',
        )
        return
      }

      roundPlacementRef.current = {
        correct: roundPlacementRef.current.correct + 1,
        mismatches: roundPlacementRef.current.mismatches,
      }
      setRoundCorrectPlacements(roundPlacementRef.current.correct)
      setRunCorrectPlacements((prev) => prev + 1)
      setConflictAlert(null)

      const nextEval = evaluateQueensBoard(puzzle.boardSize, nextPlayerQueens, puzzle.regions)
      if (nextEval.isComplete) {
        completeRoundAndShowModal(puzzle, nextPlayerQueens)
      }
    },
    [
      completeRoundAndShowModal,
      handleToggleMark,
      instructionsOpen,
      interactionMode,
      puzzle,
      session.lifecycle,
    ],
  )

  const handleUndo = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || roundCompletedRef.current || moveHistory.length === 0) {
      return
    }
    const lastAction = moveHistory[moveHistory.length - 1]
    if (!lastAction) return
    const targetKey = toQueenCellKey(lastAction.coord)

    if (lastAction.kind === 'place-queen') {
      const nextPlayerQueens = playerQueensRef.current.filter(
        (q) => toQueenCellKey(q) !== targetKey,
      )
      playerQueensRef.current = nextPlayerQueens
      setPlayerQueens(nextPlayerQueens)
      setConflictAlert(null)
    } else {
      const exists = markedCellsRef.current.some((m) => toQueenCellKey(m) === targetKey)
      const nextMarks = exists
        ? markedCellsRef.current.filter((m) => toQueenCellKey(m) !== targetKey)
        : [...markedCellsRef.current, lastAction.coord]
      markedCellsRef.current = nextMarks
      setMarkedCells(nextMarks)
    }

    setMoveHistory((prev) => prev.slice(0, -1))
  }, [moveHistory, session.lifecycle])

  const handleResetBoard = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || roundCompletedRef.current) {
      return
    }
    // Preserve recorded mismatches and accuracy attempts when clearing unlocked queens and marks.
    playerQueensRef.current = []
    markedCellsRef.current = []
    setPlayerQueens([])
    setMarkedCells([])
    setMoveHistory([])
    setHintedCellKey(null)
    setHintMessage(null)
    setConflictAlert(null)
  }, [session.lifecycle])

  const handleHint = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || roundCompletedRef.current) {
      return
    }
    const activeQueens = playerQueensRef.current
    const activeSet = new Set(activeQueens.map(toQueenCellKey))

    const candidate = puzzle.solution.find((solCoord) => {
      const solKey = toQueenCellKey(solCoord)
      return (
        !activeSet.has(solKey) &&
        countConflictsForCandidate(solCoord, activeQueens, puzzle.regions) === 0
      )
    })

    session.markHintUsed()

    if (!candidate) {
      setHintMessage('Remove a conflicting queen first, then ask for a safe placement hint.')
      return
    }

    const key = toQueenCellKey(candidate)
    setHintedCellKey(key)
    setHintMessage(
      `Safe square suggested at Row ${candidate.row + 1}, Column ${candidate.col + 1}.`,
    )
  }, [puzzle.regions, puzzle.solution, session])

  const handleSkip = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || roundCompletedRef.current) {
      return
    }
    roundCompletedRef.current = true
    pendingNextActionRef.current = 'next-level'
    const elapsedSeconds = roundElapsedRef.current
    const { correct, mismatches } = roundPlacementRef.current
    const roundPerformance = computeQueensChallengeRoundPerformance({
      difficulty: puzzle.difficulty,
      boardSize: puzzle.boardSize,
      levelNumber: puzzle.levelNumber,
      correctPlacements: correct,
      wrongPlacements: mismatches,
      elapsedSeconds,
      hintUsed: session.usedHintInRound,
      skipped: true,
    })

    const scored = session.submitAnswer(
      puzzle.id,
      'skipped',
      'skipped',
      totalRunElapsedRef.current,
      {
        autoScore: true,
        autoAdvance: true,
        pointsOverride: 0,
        correctAnswer: puzzle.solution.map(toQueenCellKey).join(';'),
        questionSnapshot: {
          difficulty: puzzle.difficultyLabel,
          boardSize: puzzle.boardSize,
          mismatches,
          roundElapsedSeconds: elapsedSeconds,
        },
        performance: roundPerformance,
      },
    )

    if (!scored) {
      roundCompletedRef.current = false
    }
  }, [puzzle, session])

  const handleNextLevelFromModal = useCallback(() => {
    pendingNextActionRef.current = 'next-level'
    session.advanceToNextRound(puzzle.levelNumber + 1, 'correct')
  }, [puzzle.levelNumber, session])

  const handleNextDifficultyFromModal = useCallback(() => {
    const nextDiff = getNextDifficulty(selectedDifficultyRef.current)
    if (!nextDiff) return
    pendingNextActionRef.current = 'next-difficulty'
    selectedDifficultyRef.current = nextDiff
    setSelectedDifficulty(nextDiff)
    session.advanceToNextRound(1, 'correct')
  }, [session])

  const handleReplayLevelFromModal = useCallback(() => {
    pendingNextActionRef.current = 'replay'
    session.advanceToNextRound(puzzle.levelNumber, 'correct')
  }, [puzzle.levelNumber, session])

  const scaling = useMemo(
    () => getQueensChallengeLevelScaling(puzzle.difficulty, session.currentLevelNumber),
    [puzzle.difficulty, session.currentLevelNumber],
  )

  const resultDifficultyBands = useMemo<readonly EndlessDifficultyBand[]>(() => {
    const baseBand = ENDLESS_DIFFICULTY_BANDS[0]
    if (!baseBand) return ENDLESS_DIFFICULTY_BANDS
    return [
      {
        ...baseBand,
        label: QUEENS_DIFFICULTY_LABELS[selectedDifficulty],
        shortLabel: QUEENS_DIFFICULTY_LABELS[selectedDifficulty],
        minLevel: 1,
        maxLevel: 9999,
      },
    ]
  }, [selectedDifficulty])

  const liveTotalAttempts = runCorrectPlacements + runMismatchCount
  const liveRunAccuracy =
    liveTotalAttempts === 0 ? 100 : Math.round((runCorrectPlacements / liveTotalAttempts) * 100)

  const roundTotalAttempts = roundCorrectPlacements + roundMismatchCount
  const roundAccuracy =
    roundTotalAttempts === 0 ? 100 : Math.round((roundCorrectPlacements / roundTotalAttempts) * 100)

  const nextDifficulty = getNextDifficulty(selectedDifficulty)

  return (
    <div className={cn(GAME_SURFACE_CLASSES.shell, 'space-y-4')}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)]">
            <Crown className="size-4.5" style={{ color: visual.accent }} aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                Queens Challenge
              </h2>
              <span className="rounded border border-[var(--border-strong)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text)]">
                {QUEENS_DIFFICULTY_LABELS[selectedDifficulty]}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Place {puzzle.boardSize} queens: one per row, column, and colored region, with no
              diagonal attacks.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.lifecycle !== 'READY' &&
            session.lifecycle !== 'ABANDONED' &&
            session.lifecycle !== 'EXPIRED' && (
              <>
                <div
                  className="inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-[var(--text)]"
                  aria-label="Round stopwatch"
                >
                  <Clock className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Time
                  </span>
                  <span>{formatDurationSeconds(roundElapsedSeconds)}</span>
                </div>

                <GameScore
                  totalScore={session.metrics.totalScore}
                  accuracyPercent={liveRunAccuracy}
                  rankedEligible={session.metrics.rankedEligible}
                />
              </>
            )}

          <button
            type="button"
            onClick={() => setInstructionsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <HelpCircle className="size-3.5" aria-hidden="true" />
            <span>Rules</span>
          </button>
        </div>
      </div>

      {session.lifecycle === 'READY' && (
        <div className="mx-auto max-w-2xl space-y-5 py-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1 font-mono text-xs text-[var(--text-muted)]">
            <Sparkles className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Region Queens · Per-round upward stopwatch · Four difficulty modes</span>
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
              Solve colored Region Queens
            </h3>
            <p className="mx-auto max-w-lg text-sm leading-6 text-[var(--text-muted)]">
              Place exactly one queen in each row, column, and colored region so no two queens share
              any diagonal. Every round starts at 00:00 cleanly with Mark X notes supported.
            </p>
          </div>

          <div className="grid gap-2.5 text-left sm:grid-cols-2">
            {QUEENS_DIFFICULTY_ORDER.map((diffKey) => {
              const isSelected = selectedDifficulty === diffKey
              const meta = DIFFICULTY_META[diffKey]
              return (
                <button
                  key={diffKey}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectDifficulty(diffKey)}
                  className={cn(
                    'rounded-md border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                      : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text)]">
                      {QUEENS_DIFFICULTY_LABELS[diffKey]}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--accent-text)]">
                      {meta.boardSummary}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{meta.tagline}</p>
                </button>
              )
            })}
          </div>

          {savedStats.totalRuns > 0 && (
            <div className="inline-flex flex-wrap items-center justify-center gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-xs text-[var(--text-muted)]">
              <Trophy className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Best score: {savedStats.bestScore} pts</span>
              <span>·</span>
              <span>Best level: {savedStats.highestLevelReached}</span>
              <span>·</span>
              <span>Runs: {savedStats.totalRuns}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-6 py-2.5 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
            >
              <Play className="size-4" aria-hidden="true" />
              <span>Start game</span>
            </button>

            <button
              type="button"
              onClick={() => setInstructionsOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              <span>How to play</span>
            </button>
          </div>
        </div>
      )}

      {(session.lifecycle === 'ACTIVE' ||
        session.lifecycle === 'SUBMITTED' ||
        session.lifecycle === 'SCORED') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-0.5 font-semibold uppercase tracking-wider text-[var(--text)]">
                {puzzle.difficultyLabel}
              </span>
              <span className="text-[var(--text)]">
                Level {session.currentLevelNumber} · {puzzle.boardSize}×{puzzle.boardSize}
              </span>
              <span className="text-[var(--text-muted)]">
                Completed: {session.metrics.levelsCompleted}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[var(--text)]">
                Queens: {evaluation.placedCount}/{puzzle.boardSize}
              </span>
              <span
                className={cn(
                  roundMismatchCount > 0 ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]',
                )}
              >
                Mismatches: {roundMismatchCount}
              </span>
              <span className="text-[var(--text-muted)]">Round acc: {roundAccuracy}%</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Board placement mode"
              className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={interactionMode === 'queen'}
                onClick={() => setInteractionMode('queen')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                  interactionMode === 'queen'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                )}
              >
                <Crown className="size-3.5" aria-hidden="true" />
                <span>Queen</span>
              </button>
              <button
                type="button"
                aria-pressed={interactionMode === 'mark'}
                onClick={() => setInteractionMode('mark')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                  interactionMode === 'mark'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                )}
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Mark X</span>
              </button>
            </div>

            <p className="text-xs text-[var(--text-muted)]">
              {interactionMode === 'mark'
                ? 'Tap empty cells to rule them out with X.'
                : 'Tap to place/remove queens, or right-click to mark X.'}
            </p>
          </div>

          <QueensBoard
            boardSize={puzzle.boardSize}
            regions={puzzle.regions}
            playerQueens={playerQueens}
            markedCells={markedCells}
            conflictingKeys={evaluation.conflictingKeys}
            threatenedKeys={evaluation.threatenedKeys}
            hintedCellKey={hintedCellKey}
            interactionMode={interactionMode}
            disabled={session.lifecycle !== 'ACTIVE'}
            onCellActivate={handleCellActivate}
            onCellToggleMark={handleToggleMark}
          />

          {conflictAlert && session.lifecycle === 'ACTIVE' && (
            <div
              role="alert"
              className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--danger)]"
            >
              {conflictAlert}
            </div>
          )}

          {hintMessage && session.lifecycle === 'ACTIVE' && !conflictAlert && (
            <div className="rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--text)]">
              {hintMessage}
            </div>
          )}

          {(session.lifecycle === 'SUBMITTED' || session.lifecycle === 'SCORED') &&
            session.lastResult &&
            completionSummary === null && (
              <GameFeedback
                result={session.lastResult}
                explanation={`Skipped after ${formatDurationSeconds(roundElapsedSeconds)}. Loading a fresh ${puzzle.difficultyLabel} puzzle.`}
                nextLevelLabel={`Level ${session.currentLevelNumber}`}
              />
            )}

          <GameControls
            lifecycle={session.lifecycle}
            canUseHint={scaling.hintAllowed && session.lifecycle === 'ACTIVE'}
            canUndo={moveHistory.length > 0}
            canSolve={false}
            onUndo={handleUndo}
            onResetBoard={handleResetBoard}
            onHint={handleHint}
            onSkip={handleSkip}
            onAbandon={handleAbandon}
            onRestart={handleRestartRun}
          />
        </div>
      )}

      <QueensCompletionModal
        open={session.lifecycle === 'SCORED' && completionSummary !== null}
        summary={completionSummary}
        nextDifficulty={nextDifficulty}
        onNextLevel={handleNextLevelFromModal}
        onNextDifficulty={handleNextDifficultyFromModal}
        onReplayLevel={handleReplayLevelFromModal}
        onEndRun={handleAbandon}
      />

      {(session.lifecycle === 'ABANDONED' || session.lifecycle === 'EXPIRED') && (
        <div className="space-y-4">
          <GameResultScreen
            open
            gameTitle="Queens Challenge"
            lifecycle={session.lifecycle}
            metrics={session.metrics}
            isNewBestScore={isNewBestScore}
            savedBestScore={savedStats.bestScore}
            savedHighestLevel={savedStats.highestLevelReached}
            difficultyBands={resultDifficultyBands}
            onPlayAgain={handleRestartRun}
          />

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleReturnToDifficultySetup}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Change difficulty ({QUEENS_DIFFICULTY_LABELS[selectedDifficulty]})
            </button>
          </div>
        </div>
      )}

      <GameInstructions
        open={instructionsOpen}
        title="Queens Challenge Rules"
        onClose={() => setInstructionsOpen(false)}
      >
        <p>
          Place <strong>N queens</strong> on an <strong>N×N</strong> Region Queens board so every
          constraint is satisfied simultaneously:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Exactly one queen in every row, column, and colored irregular region.</li>
          <li>No two queens may share any diagonal.</li>
          <li>
            Every board starts empty and every placed queen can be clicked to remove or undone.
          </li>
          <li>
            Use <strong>Mark X</strong> mode (or right-click) to rule out cells without placing a
            queen or counting mismatches.
          </li>
          <li>
            Conflicting placements count toward mismatches permanently and reduce accuracy; removing
            or undoing a queen clears the tile without erasing recorded mismatches.
          </li>
        </ul>
      </GameInstructions>
    </div>
  )
}
