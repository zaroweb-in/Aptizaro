import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  Flag,
  Lightbulb,
  Move,
  Play,
  RotateCcw,
  Route,
  SkipForward,
  Sparkles,
  Trophy,
  Undo2,
  Wand2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { AuthContext } from '@/features/auth/authContext'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameShell } from '@/features/games/components/GameShell'
import { HintCooldownButton } from '@/features/games/components/HintCooldownButton'
import { MotionBoard } from '@/features/games/engines/motion-challenge/MotionBoard'
import {
  applyMotionMove,
  boardsEqual,
  calculateMotionScore,
  cloneMotionBoard,
  isBoardSolved,
} from '@/features/games/engines/motion-challenge/engine'
import { recordTimedRecentKey } from '@/features/games/engines/motion-challenge/bankSelector'
import { generateMotionChallengeLevelPuzzle } from '@/features/games/engines/motion-challenge/levels'
import { solveMotionBoard } from '@/features/games/engines/motion-challenge/solver'
import type {
  MotionBoardState,
  MotionChallengePuzzle,
  MotionMove,
} from '@/features/games/engines/motion-challenge/types'
import { useGameAttemptAutosave } from '@/features/games/hooks/useGameAttemptAutosave'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import {
  MOTION_CHALLENGE_DIFFICULTY_BANDS,
  type MotionChallengeLevelScaling,
  type RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { computeMotionRoundPerformance } from '@/features/games/services/performanceAnalytics'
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

const SOLVE_STEP_DELAY_MS = 280

export function MotionChallengeGame() {
  const authContext = useContext(AuthContext)
  const authUserId = authContext ? (authContext.user?.id ?? null) : undefined

  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('motion-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)
  const { streakCelebration, clearStreakCelebration, recordCompletionWithStreak } =
    useCompletionStreakCelebration()

  const runFingerprintsRef = useRef<string[]>([])
  const solveTimerRef = useRef<number | null>(null)
  const invalidAttemptsRef = useRef(0)
  const moveCountRef = useRef(0)

  const [levelBundle, setLevelBundle] = useState<{
    puzzle: MotionChallengePuzzle
    scaling: MotionChallengeLevelScaling
    difficulty: RoundDifficulty
  }>(() => generateMotionChallengeLevelPuzzle(1, [], undefined, authUserId))

  const [board, setBoard] = useState<MotionBoardState>(() =>
    cloneMotionBoard(levelBundle.puzzle.initialBoard),
  )
  const [moveHistory, setMoveHistory] = useState<MotionBoardState[]>([])
  const [moveCount, setMoveCount] = useState(0)
  const [isSolving, setIsSolving] = useState(false)
  const [autoSolvedRound, setAutoSolvedRound] = useState(false)
  const [hintMove, setHintMove] = useState<MotionMove | null>(null)
  const [instructionsOpen, setInstructionsOpen] = useState(false)
  const [generationError, setGenerationError] = useState<string | null>(null)

  const clearSolveTimer = useCallback(() => {
    if (solveTimerRef.current !== null) {
      window.clearTimeout(solveTimerRef.current)
      solveTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearSolveTimer()
  }, [clearSolveTimer])

  const loadPuzzleForLevel = useCallback(
    (nextLevelNumber: number, resetRunHistory = false): boolean => {
      clearSolveTimer()
      const excludeFingerprints = resetRunHistory
        ? [levelBundle.puzzle.fingerprint]
        : [...runFingerprintsRef.current, levelBundle.puzzle.fingerprint]
      try {
        const next = generateMotionChallengeLevelPuzzle(
          nextLevelNumber,
          excludeFingerprints,
          undefined,
          authUserId,
        )
        runFingerprintsRef.current = resetRunHistory
          ? [next.puzzle.fingerprint]
          : [...runFingerprintsRef.current, next.puzzle.fingerprint]
        recordTimedRecentKey(next.puzzle.fingerprint, authUserId)
        setLevelBundle(next)
        setBoard(cloneMotionBoard(next.puzzle.initialBoard))
        setMoveHistory([])
        setMoveCount(0)
        moveCountRef.current = 0
        invalidAttemptsRef.current = 0
        setIsSolving(false)
        setAutoSolvedRound(false)
        setHintMove(null)
        setGenerationError(null)
        return true
      } catch (error: unknown) {
        setIsSolving(false)
        setGenerationError(
          error instanceof Error
            ? error.message
            : 'Unable to generate a qualifying Motion Challenge puzzle.',
        )
        return false
      }
    },
    [authUserId, clearSolveTimer, levelBundle.puzzle.fingerprint],
  )

  const handleAdvanceLevel = useCallback(
    (nextLevelNumber: number) => {
      loadPuzzleForLevel(nextLevelNumber)
    },
    [loadPuzzleForLevel],
  )

  const handleRunFinished = useCallback(
    (summary: { metrics: GameRunMetrics; lifecycle: GameLifecycleState }) => {
      clearSolveTimer()
      setIsSolving(false)
      const outcome = finalizeEndlessRun({
        gameSlug: 'motion-challenge',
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
          gameId: 'motion-challenge',
          gameName: 'Motion Challenge',
          isCompletedPlay: true,
          completionTimeSeconds: summary.metrics.totalElapsedSeconds,
          pointsEarned: summary.metrics.totalScore,
          playToken: summary.metrics.attemptId,
          userId: authUserId,
        })
      }
    },
    [authUserId, clearSolveTimer, recordCompletionWithStreak],
  )

  const session = useGameSession({
    runDurationSeconds: STANDARD_RUN_DURATION_SECONDS,
    difficultyBands: MOTION_CHALLENGE_DIFFICULTY_BANDS,
    onAdvanceLevel: handleAdvanceLevel,
    onRunFinished: handleRunFinished,
  })

  const currentPuzzle = levelBundle.puzzle
  const currentScaling = levelBundle.scaling
  const questionSnapshot = useMemo(
    () => ({
      game: 'motion-challenge',
      initialBoard: currentPuzzle.initialBoard,
      optimalMoves: currentPuzzle.optimalMoves,
      solutionPath: currentPuzzle.solutionPath,
      solutionStates: currentPuzzle.solutionStates,
      explanation: currentPuzzle.explanation,
    }),
    [currentPuzzle],
  )

  const isTimerRunning =
    !session.isRunComplete &&
    !instructionsOpen &&
    generationError === null &&
    (session.lifecycle === 'ACTIVE' ||
      session.lifecycle === 'SUBMITTED' ||
      session.lifecycle === 'SCORED')

  const timer = useGameTimer({
    durationSeconds: STANDARD_RUN_DURATION_SECONDS,
    isRunning: isTimerRunning,
    onExpire: () => {
      clearSolveTimer()
      if (
        session.lifecycle === 'ACTIVE' &&
        !isSolving &&
        (moveCountRef.current > 0 || invalidAttemptsRef.current > 0)
      ) {
        session.submitAnswer(
          currentPuzzle.puzzleId,
          'timed-out',
          'incorrect',
          STANDARD_RUN_DURATION_SECONDS,
          {
            autoAdvance: false,
            pointsOverride: 0,
            correctAnswer: currentPuzzle.solutionPath,
            questionSnapshot,
            performance: computeMotionRoundPerformance({
              solved: false,
              timedOut: true,
              autoSolved: false,
              optimalMoves: currentPuzzle.optimalMoves,
              actualMoves: moveCountRef.current,
              invalidAttempts: invalidAttemptsRef.current,
              levelNumber: session.currentLevelNumber,
              hintUsed: session.usedHintInRound,
            }),
          },
        )
      }
      session.expireRun(STANDARD_RUN_DURATION_SECONDS)
    },
  })

  const { flushInterruptedBeforeRestart } = useGameAttemptAutosave({
    gameSlug: 'motion-challenge',
    session,
    elapsedSeconds: timer.elapsedSeconds,
  })

  const handleStartGame = useCallback(() => {
    clearStreakCelebration()
    setIsNewBestScore(false)
    loadPuzzleForLevel(1, true)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.startRun()
  }, [clearStreakCelebration, loadPuzzleForLevel, session, timer])

  const handlePlayAgain = useCallback(() => {
    flushInterruptedBeforeRestart()
    clearStreakCelebration()
    setIsNewBestScore(false)
    loadPuzzleForLevel(1, true)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.restartRun(true)
  }, [clearStreakCelebration, flushInterruptedBeforeRestart, loadPuzzleForLevel, session, timer])

  const handleMove = useCallback(
    (move: MotionMove) => {
      if (session.lifecycle !== 'ACTIVE' || isSolving) return

      const applied = applyMotionMove(board, move)
      if (!applied.moved) return

      const nextMoves = moveCount + 1
      moveCountRef.current = nextMoves
      setMoveHistory((prev) => [...prev, board])
      setBoard(applied.board)
      setMoveCount(nextMoves)
      setHintMove(null)

      if (isBoardSolved(applied.board)) {
        const awarded = calculateMotionScore(nextMoves, currentPuzzle.optimalMoves, false)
        session.submitAnswer(
          currentPuzzle.puzzleId,
          `solved:${nextMoves}`,
          'correct',
          timer.elapsedSeconds,
          {
            difficultyBand: levelBundle.difficulty,
            pointsOverride: awarded,
            correctAnswer: currentPuzzle.solutionPath,
            questionSnapshot,
            performance: computeMotionRoundPerformance({
              solved: true,
              timedOut: false,
              autoSolved: false,
              optimalMoves: currentPuzzle.optimalMoves,
              actualMoves: nextMoves,
              invalidAttempts: invalidAttemptsRef.current,
              levelNumber: session.currentLevelNumber,
              hintUsed: session.usedHintInRound,
            }),
          },
        )
      }
    },
    [
      board,
      currentPuzzle.optimalMoves,
      currentPuzzle.puzzleId,
      currentPuzzle.solutionPath,
      questionSnapshot,
      isSolving,
      levelBundle.difficulty,
      moveCount,
      session,
      timer.elapsedSeconds,
    ],
  )

  const handleBallPathMove = useCallback(
    (moves: readonly MotionMove[]) => {
      if (session.lifecycle !== 'ACTIVE' || isSolving || moves.length === 0) return

      let workingBoard = board
      for (const move of moves) {
        const applied = applyMotionMove(workingBoard, move)
        if (!applied.moved) return
        workingBoard = applied.board
      }
      if (boardsEqual(board, workingBoard)) return

      const nextMoves = moveCount + 1
      moveCountRef.current = nextMoves
      setMoveHistory((prev) => [...prev, board])
      setBoard(workingBoard)
      setMoveCount(nextMoves)
      setHintMove(null)

      if (isBoardSolved(workingBoard)) {
        const awarded = calculateMotionScore(nextMoves, currentPuzzle.optimalMoves, false)
        session.submitAnswer(
          currentPuzzle.puzzleId,
          `solved:${nextMoves}`,
          'correct',
          timer.elapsedSeconds,
          {
            difficultyBand: levelBundle.difficulty,
            pointsOverride: awarded,
            correctAnswer: currentPuzzle.solutionPath,
            questionSnapshot,
            performance: computeMotionRoundPerformance({
              solved: true,
              timedOut: false,
              autoSolved: false,
              optimalMoves: currentPuzzle.optimalMoves,
              actualMoves: nextMoves,
              invalidAttempts: invalidAttemptsRef.current,
              levelNumber: session.currentLevelNumber,
              hintUsed: session.usedHintInRound,
            }),
          },
        )
      }
    },
    [
      board,
      currentPuzzle.optimalMoves,
      currentPuzzle.puzzleId,
      currentPuzzle.solutionPath,
      questionSnapshot,
      isSolving,
      levelBundle.difficulty,
      moveCount,
      session,
      timer.elapsedSeconds,
    ],
  )

  const handleInvalidAttempt = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving) return
    invalidAttemptsRef.current += 1
  }, [isSolving, session.lifecycle])

  const handleUndo = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving || moveHistory.length === 0) return
    const previous = moveHistory[moveHistory.length - 1]
    if (!previous) return
    setBoard(previous)
    setMoveHistory((prev) => prev.slice(0, -1))
    setMoveCount((prev) => {
      const next = Math.max(0, prev - 1)
      moveCountRef.current = next
      return next
    })
    setHintMove(null)
  }, [isSolving, moveHistory, session.lifecycle])

  const handleResetBoard = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving) return
    clearSolveTimer()
    setBoard(cloneMotionBoard(currentPuzzle.initialBoard))
    setMoveHistory([])
    setMoveCount(0)
    moveCountRef.current = 0
    setHintMove(null)
  }, [clearSolveTimer, currentPuzzle.initialBoard, isSolving, session.lifecycle])

  const handleHint = useCallback(() => {
    if (
      session.lifecycle !== 'ACTIVE' ||
      isSolving ||
      session.usedHintInRound ||
      !currentScaling.hintAllowed
    ) {
      return
    }
    const solved = solveMotionBoard(board, { maxVisitedStates: 15_000 })
    if (solved.solvable && solved.steps[0]) {
      setHintMove(solved.steps[0])
      session.markHintUsed()
    }
  }, [board, currentScaling.hintAllowed, isSolving, session])

  const handleSolve = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving) return
    clearSolveTimer()

    // Solve from current board, falling back to initialBoard if player reached dead-end
    const fromCurrent = solveMotionBoard(board, { maxVisitedStates: 20_000 })
    const startBoard = fromCurrent.solvable ? board : currentPuzzle.initialBoard
    const steps = fromCurrent.solvable ? fromCurrent.steps : currentPuzzle.solutionPath

    if (steps.length === 0) return

    setBoard(cloneMotionBoard(startBoard))
    setAutoSolvedRound(true)
    setIsSolving(true)
    setHintMove(null)

    let stepIndex = 0
    let workingBoard = cloneMotionBoard(startBoard)

    const advanceStep = () => {
      const move = steps[stepIndex]
      if (!move) {
        setIsSolving(false)
        session.submitAnswer(
          currentPuzzle.puzzleId,
          'auto-solved',
          'skipped',
          timer.elapsedSeconds,
          {
            difficultyBand: levelBundle.difficulty,
            pointsOverride: 0,
            correctAnswer: currentPuzzle.solutionPath,
            questionSnapshot,
            performance: computeMotionRoundPerformance({
              solved: false,
              timedOut: false,
              autoSolved: true,
              optimalMoves: currentPuzzle.optimalMoves,
              actualMoves: moveCountRef.current,
              invalidAttempts: invalidAttemptsRef.current,
              levelNumber: session.currentLevelNumber,
              hintUsed: session.usedHintInRound,
            }),
          },
        )
        return
      }

      const next = applyMotionMove(workingBoard, move)
      if (next.moved) {
        workingBoard = next.board
        setBoard(workingBoard)
        setMoveCount((prev) => {
          const updated = prev + 1
          moveCountRef.current = updated
          return updated
        })
      }

      stepIndex += 1
      if (stepIndex >= steps.length) {
        solveTimerRef.current = window.setTimeout(() => {
          setIsSolving(false)
          session.submitAnswer(
            currentPuzzle.puzzleId,
            'auto-solved',
            'skipped',
            timer.elapsedSeconds,
            {
              pointsOverride: 0,
              correctAnswer: currentPuzzle.solutionPath,
              questionSnapshot,
              performance: computeMotionRoundPerformance({
                solved: false,
                timedOut: false,
                autoSolved: true,
                optimalMoves: currentPuzzle.optimalMoves,
                actualMoves: moveCountRef.current,
                invalidAttempts: invalidAttemptsRef.current,
                levelNumber: session.currentLevelNumber,
                hintUsed: session.usedHintInRound,
              }),
            },
          )
        }, SOLVE_STEP_DELAY_MS)
      } else {
        solveTimerRef.current = window.setTimeout(advanceStep, SOLVE_STEP_DELAY_MS)
      }
    }

    solveTimerRef.current = window.setTimeout(advanceStep, SOLVE_STEP_DELAY_MS)
  }, [
    board,
    clearSolveTimer,
    currentPuzzle.initialBoard,
    currentPuzzle.optimalMoves,
    currentPuzzle.puzzleId,
    currentPuzzle.solutionPath,
    questionSnapshot,
    isSolving,
    levelBundle.difficulty,
    session,
    timer.elapsedSeconds,
  ])

  const handleSkip = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving) return
    session.submitAnswer(currentPuzzle.puzzleId, null, 'skipped', timer.elapsedSeconds, {
      difficultyBand: levelBundle.difficulty,
      pointsOverride: 0,
      correctAnswer: currentPuzzle.solutionPath,
      questionSnapshot,
      performance: computeMotionRoundPerformance({
        solved: false,
        timedOut: false,
        autoSolved: false,
        optimalMoves: currentPuzzle.optimalMoves,
        actualMoves: moveCountRef.current,
        invalidAttempts: invalidAttemptsRef.current,
        levelNumber: session.currentLevelNumber,
        hintUsed: session.usedHintInRound,
      }),
    })
  }, [
    currentPuzzle.optimalMoves,
    currentPuzzle.puzzleId,
    currentPuzzle.solutionPath,
    isSolving,
    levelBundle.difficulty,
    questionSnapshot,
    session,
    timer.elapsedSeconds,
  ])

  const handleAbandon = useCallback(() => {
    clearSolveTimer()
    setIsSolving(false)
    session.abandonRun(timer.elapsedSeconds)
  }, [clearSolveTimer, session, timer.elapsedSeconds])

  const showFeedback = session.lifecycle === 'SUBMITTED' || session.lifecycle === 'SCORED'
  const lastResult = session.lastResult
  const canUseHint = !session.usedHintInRound && currentScaling.hintAllowed

  const isOverTarget = moveCount > currentPuzzle.optimalMoves

  return (
    <div className="az-motion-theme">
      <GameShell
        gameSlug="motion-challenge"
        title="Motion Challenge"
        category="Logical reasoning"
        levelNumber={session.currentLevelNumber}
        difficulty={levelBundle.difficulty}
        highestLevelSaved={savedStats.highestLevelReached}
        secondsRemaining={timer.secondsRemaining}
        totalDurationSeconds={STANDARD_RUN_DURATION_SECONDS}
        lifecycle={session.lifecycle}
        metrics={session.metrics}
        isNewBestScore={isNewBestScore}
        savedBestScore={savedStats.bestScore}
        savedHighestLevel={savedStats.highestLevelReached}
        streakCelebration={streakCelebration}
        canUseHint={canUseHint}
        canUndo={moveHistory.length > 0}
        canSolve={true}
        isSolving={isSolving}
        isSessionComplete={session.isRunComplete}
        difficultyBands={MOTION_CHALLENGE_DIFFICULTY_BANDS}
        hideFooterControls={session.lifecycle !== 'READY'}
        instructionsOpen={instructionsOpen}
        onOpenInstructions={() => setInstructionsOpen(true)}
        onCloseInstructions={() => setInstructionsOpen(false)}
        onStart={handleStartGame}
        onUndo={handleUndo}
        onResetBoard={handleResetBoard}
        onHint={handleHint}
        onSolve={handleSolve}
        onSkip={handleSkip}
        onAbandon={handleAbandon}
        onRestart={handlePlayAgain}
        instructionsContent={
          <>
            <p>
              Slide horizontal and vertical obstacles out of the way so the{' '}
              <strong className="text-[var(--danger)]">red ball</strong> can reach the{' '}
              <strong className="text-[var(--accent-text)]">goal hole</strong>.
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Ball movement:</strong> Press and drag the red ball continuously in any open
                horizontal or vertical lane, click a reachable cell, or use Arrow keys when focused.
              </li>
              <li>
                <strong>Movable blocks:</strong> Drag horizontal blocks left/right and vertical
                blocks up/down. Every drag across any distance counts as 1 move.
              </li>
              <li>
                <strong>Fixed rocks:</strong> Embedded stone blocks cannot be moved by either blocks
                or the ball.
              </li>
              <li>
                <strong>Scoring &amp; Controls:</strong> Fewer moves earn up to{' '}
                <strong>15 points</strong> per level. Using <strong>Solve</strong> demonstrates the
                solver&apos;s solution step-by-step and awards <strong>0 points</strong>.
              </li>
            </ul>
          </>
        }
      >
        {session.lifecycle === 'READY' ? (
          <div className="mx-auto max-w-[560px] rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 text-center sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
              <Route className="size-3.5" aria-hidden="true" />
              <span>6-minute endless challenge</span>
            </span>

            <h2 className="mt-4 font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
              Clear sliding blocks &amp; reach the hole
            </h2>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)]">
              Drag blocks along their lanes and slide the{' '}
              <strong className="font-medium text-[var(--text)]">red ball</strong> to the goal hole
              in as few moves as possible across a continuous{' '}
              <strong className="font-mono font-medium text-[var(--text)]">06:00</strong> timed run.
            </p>

            {savedStats.totalRuns > 0 && (
              <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3 font-mono">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Best score
                  </p>
                  <p className="mt-1 text-lg font-medium tabular-nums text-[var(--accent-text)]">
                    {savedStats.bestScore}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Peak level
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-lg font-medium tabular-nums text-[var(--text)]">
                    <Trophy className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
                    {savedStats.highestLevelReached}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Best accuracy
                  </p>
                  <p className="mt-1 text-lg font-medium tabular-nums text-[var(--text)]">
                    {savedStats.bestAccuracyPercent}%
                  </p>
                </div>
              </div>
            )}

            <GameStartStreakBanner gameId="motion-challenge" gameTitle="Motion Challenge" />

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
              >
                <Play className="size-4" aria-hidden="true" />
                <span>Start game</span>
              </button>
              <Link
                to="/games/motion-challenge?mode=practice"
                className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Route className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
                <span>Practice 180 levels</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3">
            {/* HUD ABOVE BOARD: MOVES / TARGET + SINGLE-ROW 40px CONTROLS */}
            <div
              data-testid="motion-hud"
              className="flex w-full flex-col gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-baseline gap-2">
                    <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      <Move className="size-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      MOVES
                    </span>
                    <span
                      data-testid="motion-current-moves"
                      className={
                        isOverTarget
                          ? 'font-mono text-2xl font-semibold leading-none tabular-nums text-[var(--warning)]'
                          : 'font-mono text-2xl font-semibold leading-none tabular-nums text-[var(--success)]'
                      }
                    >
                      {moveCount}
                    </span>
                  </div>

                  <div className="h-5 w-px bg-[var(--border)]" aria-hidden="true" />

                  <div className="flex items-baseline gap-2">
                    <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      <Sparkles className="size-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                      TARGET
                    </span>
                    <span
                      data-testid="motion-target-moves"
                      className="font-mono text-2xl font-semibold leading-none tabular-nums text-[var(--accent-text)]"
                    >
                      {currentPuzzle.optimalMoves}
                    </span>
                  </div>
                </div>
              </div>

              {session.lifecycle === 'ACTIVE' && (
                <div className="flex w-full flex-nowrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={moveHistory.length === 0 || isSolving}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-transparent px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Undo2 className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSolve}
                    disabled={isSolving}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Wand2 className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{isSolving ? 'Solving...' : 'Solve (0 pts)'}</span>
                  </button>
                </div>
              )}
            </div>

            {isSolving && (
              <div
                role="status"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-center text-xs font-medium text-[var(--text)]"
              >
                Auto-solving with BFS pathfinding (0 pts awarded for auto-solve)...
              </div>
            )}

            {session.usedHintInRound && hintMove && session.lifecycle === 'ACTIVE' && (
              <div
                role="status"
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-1.5 text-xs text-[var(--accent-text)]"
              >
                <Lightbulb className="size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Hint:{' '}
                  {hintMove.kind === 'ball'
                    ? `Slide Red Ball to Row ${hintMove.toRow + 1}, Column ${hintMove.toCol + 1}.`
                    : `Slide block ${hintMove.blockId} to Row ${hintMove.toRow + 1}, Column ${hintMove.toCol + 1}.`}
                </span>
              </div>
            )}

            {showFeedback && lastResult && (
              <GameFeedback
                result={lastResult}
                explanation={
                  autoSolvedRound
                    ? 'Auto-solved using the independent solver (0 points awarded).'
                    : `Solved in ${moveCount} ${moveCount === 1 ? 'move' : 'moves'} (target optimal: ${currentPuzzle.optimalMoves}).`
                }
                nextLevelLabel={
                  lastResult.outcome === 'correct'
                    ? `Round ${session.currentLevelNumber + 1}`
                    : undefined
                }
                className="w-full"
              />
            )}

            <MotionBoard
              board={board}
              lifecycle={session.lifecycle}
              isSolving={isSolving}
              hintMove={hintMove}
              levelKey={currentPuzzle.puzzleId}
              onMove={handleMove}
              onBallPathMove={handleBallPathMove}
              onInvalidAttempt={handleInvalidAttempt}
            />

            {/* Secondary session utilities below board */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {session.lifecycle === 'ACTIVE' && (
                  <>
                    <button
                      type="button"
                      onClick={handleResetBoard}
                      disabled={isSolving}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      <span>Restart board</span>
                    </button>

                    {canUseHint && (
                      <HintCooldownButton
                        onClick={handleHint}
                        disabled={isSolving}
                        className="h-9 rounded-[8px] bg-[var(--surface)]"
                      />
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {session.lifecycle === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={handleAbandon}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <Flag className="size-3.5" aria-hidden="true" />
                    <span>End run</span>
                  </button>
                )}

                {session.lifecycle === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={handleSkip}
                    disabled={isSolving}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <SkipForward className="size-3.5" aria-hidden="true" />
                    <span>Skip</span>
                  </button>
                )}
              </div>
            </div>

            {generationError && (
              <div
                role="alert"
                className="w-full rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-center text-xs text-[var(--danger)]"
              >
                <p className="font-medium">{generationError}</p>
                <button
                  type="button"
                  onClick={() => loadPuzzleForLevel(session.currentLevelNumber)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--danger-border)] bg-[var(--surface)] px-3.5 py-1.5 font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)]"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Retry puzzle generation</span>
                </button>
              </div>
            )}
          </div>
        )}
      </GameShell>
    </div>
  )
}
