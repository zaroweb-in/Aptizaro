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
import { AuthContext } from '@/features/auth/authContext'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameShell } from '@/features/games/components/GameShell'
import { MotionBoard } from '@/features/games/engines/motion-challenge/MotionBoard'
import {
  applyMotionMove,
  calculateMotionScore,
  cloneMotionBoard,
  isBoardSolved,
} from '@/features/games/engines/motion-challenge/engine'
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
  getDifficultyBandForLevel,
  type MotionChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import {
  finalizeEndlessRun,
  getSavedEndlessStats,
} from '@/features/games/services/endlessProgressionController'
import type { EndlessRunStats } from '@/features/games/services/gameProgressService'
import { saveGameAttemptHistory } from '@/features/games/services/gameAttemptHistoryService'
import {
  STANDARD_RUN_DURATION_SECONDS,
  type GameLifecycleState,
  type GameRunMetrics,
} from '@/features/games/types'

const SOLVE_STEP_DELAY_MS = 280

export function MotionChallengeGame() {
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('motion-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)

  const runFingerprintsRef = useRef<string[]>([])
  const solveTimerRef = useRef<number | null>(null)

  const [levelBundle, setLevelBundle] = useState<{
    puzzle: MotionChallengePuzzle
    scaling: MotionChallengeLevelScaling
  }>(() => generateMotionChallengeLevelPuzzle(1, []))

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
        const next = generateMotionChallengeLevelPuzzle(nextLevelNumber, excludeFingerprints)
        runFingerprintsRef.current = resetRunHistory
          ? [next.puzzle.fingerprint]
          : [...runFingerprintsRef.current, next.puzzle.fingerprint]
        setLevelBundle(next)
        setBoard(cloneMotionBoard(next.puzzle.initialBoard))
        setMoveHistory([])
        setMoveCount(0)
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
    [clearSolveTimer, levelBundle.puzzle.fingerprint],
  )

  const handleAdvanceLevel = useCallback(
    (nextLevelNumber: number) => {
      loadPuzzleForLevel(nextLevelNumber)
    },
    [loadPuzzleForLevel],
  )

  const authContext = useContext(AuthContext)
  const authUserId = authContext ? (authContext.user?.id ?? null) : undefined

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
      void saveGameAttemptHistory('motion-challenge', summary.metrics, summary.lifecycle, {
        userId: authUserId,
      }).catch((error: unknown) => {
        console.error('Unable to save Motion Challenge attempt history:', error)
      })
    },
    [authUserId, clearSolveTimer],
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
      session.expireRun(STANDARD_RUN_DURATION_SECONDS)
    },
  })

  const { flushInterruptedBeforeRestart } = useGameAttemptAutosave({
    gameSlug: 'motion-challenge',
    session,
    elapsedSeconds: timer.elapsedSeconds,
  })

  const handleStartGame = useCallback(() => {
    setIsNewBestScore(false)
    loadPuzzleForLevel(1, true)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.startRun()
  }, [loadPuzzleForLevel, session, timer])

  const handlePlayAgain = useCallback(() => {
    flushInterruptedBeforeRestart()
    setIsNewBestScore(false)
    loadPuzzleForLevel(1, true)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.restartRun(true)
  }, [flushInterruptedBeforeRestart, loadPuzzleForLevel, session, timer])

  const handleMove = useCallback(
    (move: MotionMove) => {
      if (session.lifecycle !== 'ACTIVE' || isSolving) return

      const applied = applyMotionMove(board, move)
      if (!applied.moved) return

      const nextMoves = moveCount + 1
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
          { pointsOverride: awarded, correctAnswer: currentPuzzle.solutionPath, questionSnapshot },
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
      moveCount,
      session,
      timer.elapsedSeconds,
    ],
  )

  const handleUndo = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving || moveHistory.length === 0) return
    const previous = moveHistory[moveHistory.length - 1]
    if (!previous) return
    setBoard(previous)
    setMoveHistory((prev) => prev.slice(0, -1))
    setMoveCount((prev) => Math.max(0, prev - 1))
    setHintMove(null)
  }, [isSolving, moveHistory, session.lifecycle])

  const handleResetBoard = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving) return
    clearSolveTimer()
    setBoard(cloneMotionBoard(currentPuzzle.initialBoard))
    setMoveHistory([])
    setMoveCount(0)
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
          { pointsOverride: 0, correctAnswer: currentPuzzle.solutionPath, questionSnapshot },
        )
        return
      }

      const next = applyMotionMove(workingBoard, move)
      if (next.moved) {
        workingBoard = next.board
        setBoard(workingBoard)
        setMoveCount((prev) => prev + 1)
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
            { pointsOverride: 0, correctAnswer: currentPuzzle.solutionPath, questionSnapshot },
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
    currentPuzzle.puzzleId,
    currentPuzzle.solutionPath,
    questionSnapshot,
    isSolving,
    session,
    timer.elapsedSeconds,
  ])

  const handleSkip = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || isSolving) return
    session.submitAnswer(currentPuzzle.puzzleId, null, 'skipped', timer.elapsedSeconds, {
      pointsOverride: 0,
      correctAnswer: currentPuzzle.solutionPath,
      questionSnapshot,
    })
  }, [
    currentPuzzle.puzzleId,
    currentPuzzle.solutionPath,
    isSolving,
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
  const nextBand =
    lastResult?.outcome === 'correct'
      ? getDifficultyBandForLevel(session.currentLevelNumber + 1, MOTION_CHALLENGE_DIFFICULTY_BANDS)
      : null
  const canUseHint = !session.usedHintInRound && currentScaling.hintAllowed

  return (
    <GameShell
      title="Motion Challenge"
      category="Logical reasoning"
      levelNumber={session.currentLevelNumber}
      highestLevelSaved={savedStats.highestLevelReached}
      secondsRemaining={timer.secondsRemaining}
      totalDurationSeconds={STANDARD_RUN_DURATION_SECONDS}
      lifecycle={session.lifecycle}
      metrics={session.metrics}
      isNewBestScore={isNewBestScore}
      savedBestScore={savedStats.bestScore}
      savedHighestLevel={savedStats.highestLevelReached}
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
            <strong className="text-[var(--az-chartreuse-ink)]">active ball</strong> can reach the{' '}
            <strong className="text-[var(--az-lavender-ink)]">target hole</strong>.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Ball movement:</strong> Drag or use Arrow keys when focused to move
              horizontally or vertically across open cells and into the target hole.
            </li>
            <li>
              <strong>Movable blocks:</strong> Drag horizontal blocks left/right and vertical blocks
              up/down. Every drag across any distance counts as 1 move.
            </li>
            <li>
              <strong>Fixed walls:</strong> Solid wall tiles block both blocks and the ball.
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
        <div className="mx-auto max-w-2xl rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 text-center sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
            <Route className="size-3.5" aria-hidden="true" />
            <span>6-minute endless challenge</span>
          </span>

          <h2 className="mt-4 font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
            Clear sliding blocks &amp; reach the hole
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)]">
            Drag blocks along their lanes and slide the{' '}
            <strong className="font-medium text-[var(--text)]">active ball</strong> to the target
            hole in as few moves as possible across a continuous{' '}
            <strong className="font-mono font-medium text-[var(--text)]">06:00</strong> timed run.
          </p>

          {savedStats.totalRuns > 0 && (
            <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3 font-mono">
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Best score
                </p>
                <p className="mt-1 text-lg font-medium tabular-nums text-[var(--accent-text)]">
                  {savedStats.bestScore}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Peak level
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-lg font-medium tabular-nums text-[var(--text)]">
                  <Trophy className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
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

          <div className="mt-6">
            <button
              type="button"
              onClick={handleStartGame}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-6 py-3 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
            >
              <Play className="size-4" aria-hidden="true" />
              <span>Start game</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3">
          {/* MOVES / TARGET / COMPACT HORIZONTAL CONTROLS TOOLBAR ABOVE BOARD */}
          <div className="flex w-full max-w-[780px] flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <div className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                <Move className="size-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Moves
                </span>
                <span
                  data-testid="motion-current-moves"
                  className="text-sm font-medium tabular-nums text-[var(--text)]"
                >
                  {moveCount}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                <Sparkles className="size-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Target
                </span>
                <span
                  data-testid="motion-target-moves"
                  className="text-sm font-medium tabular-nums text-[var(--accent-text)]"
                >
                  {currentPuzzle.optimalMoves}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {session.lifecycle === 'ACTIVE' && (
                <>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={moveHistory.length === 0 || isSolving}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Undo2 className="size-3.5" aria-hidden="true" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetBoard}
                    disabled={isSolving}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>Restart board</span>
                  </button>

                  {canUseHint && (
                    <button
                      type="button"
                      onClick={handleHint}
                      disabled={isSolving}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--warning-border)] hover:text-[var(--warning)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                    >
                      <Lightbulb className="size-3.5" aria-hidden="true" />
                      <span>Hint</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSolve}
                    disabled={isSolving}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-hover)] px-3 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Wand2 className="size-3.5" aria-hidden="true" />
                    <span>{isSolving ? 'Solving...' : 'Solve (0 pts)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    disabled={isSolving}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <SkipForward className="size-3.5" aria-hidden="true" />
                    <span>Skip</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAbandon}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <Flag className="size-3.5" aria-hidden="true" />
                    <span>End run</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handlePlayAgain}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Restart run</span>
              </button>
            </div>
          </div>

          {isSolving && (
            <div
              role="status"
              className="w-full max-w-[510px] rounded-md border border-[var(--border)] bg-[var(--surface-hover)] px-3 py-1.5 text-center text-xs font-medium text-[var(--text)]"
            >
              Auto-solving with BFS pathfinding (0 pts awarded for auto-solve)...
            </div>
          )}

          {session.usedHintInRound && hintMove && session.lifecycle === 'ACTIVE' && (
            <div
              role="status"
              className="flex w-full max-w-[510px] items-center justify-center gap-2 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-1.5 text-xs text-[var(--warning)]"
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
                nextBand ? `Level ${session.currentLevelNumber + 1} (${nextBand.label})` : undefined
              }
              className="w-full max-w-[510px]"
            />
          )}

          <MotionBoard
            board={board}
            lifecycle={session.lifecycle}
            isSolving={isSolving}
            hintMove={hintMove}
            onMove={handleMove}
          />

          {generationError && (
            <div
              role="alert"
              className="w-full max-w-[510px] rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-center text-xs text-[var(--danger)]"
            >
              <p className="font-medium">{generationError}</p>
              <button
                type="button"
                onClick={() => loadPuzzleForLevel(session.currentLevelNumber)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[var(--danger-border)] bg-[var(--surface)] px-3.5 py-1 font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Retry puzzle generation</span>
              </button>
            </div>
          )}
        </div>
      )}
    </GameShell>
  )
}
