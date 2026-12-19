import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Lightbulb, Play, RotateCw, Sparkles, Trophy } from 'lucide-react'
import { AuthContext } from '@/features/auth/authContext'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameShell } from '@/features/games/components/GameShell'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { GeoSudokuBoard } from '@/features/games/engines/geo-sudoku/GeoSudokuBoard'
import { GeoSymbolIcon } from '@/features/games/engines/geo-sudoku/GeoSymbolIcon'
import { generateGeoSudokuLevelPuzzle } from '@/features/games/engines/geo-sudoku/levels'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSudokuPuzzle, GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { useGameAttemptAutosave } from '@/features/games/hooks/useGameAttemptAutosave'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import type {
  GeoSudokuDifficulty,
  GeoSudokuLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { computeGeoSudokuRoundPerformance } from '@/features/games/services/performanceAnalytics'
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

interface GeoSudokuLevelBundle {
  puzzle: GeoSudokuPuzzle
  scaling: GeoSudokuLevelScaling
  difficulty: GeoSudokuDifficulty
}

interface PendingGenerationFailure {
  levelNumber: number
  resetRunHistory: boolean
  context: 'initial' | 'start' | 'restart' | 'advance'
  message: string
}

function formatGenerationError(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'Unable to generate a validated Geo Sudoku puzzle right now.'
}

export function GeoSudokuGame() {
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('geo-sudoku'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)
  const { streakCelebration, clearStreakCelebration, recordCompletionWithStreak } =
    useCompletionStreakCelebration()

  const runFingerprintsRef = useRef<string[]>([])
  const generationLockRef = useRef(false)
  const [initialGeneration] = useState<{
    bundle: GeoSudokuLevelBundle | null
    failure: PendingGenerationFailure | null
  }>(() => {
    try {
      const bundle = generateGeoSudokuLevelPuzzle(1, [])
      return { bundle, failure: null }
    } catch (error: unknown) {
      return {
        bundle: null,
        failure: {
          levelNumber: 1,
          resetRunHistory: true,
          context: 'initial',
          message: formatGenerationError(error),
        },
      }
    }
  })
  const [levelBundle, setLevelBundle] = useState<GeoSudokuLevelBundle | null>(
    initialGeneration.bundle,
  )
  const [generationFailure, setGenerationFailure] = useState<PendingGenerationFailure | null>(
    initialGeneration.failure,
  )
  const [isRetryingGeneration, setIsRetryingGeneration] = useState(false)

  const [selectedChoice, setSelectedChoice] = useState<GeoSymbolId | null>(null)
  const [choicePuzzleId, setChoicePuzzleId] = useState<string>('')
  const [instructionsOpen, setInstructionsOpen] = useState(false)

  const loadPuzzleForLevel = useCallback(
    (
      nextLevelNumber: number,
      resetRunHistory = false,
      context: PendingGenerationFailure['context'] = 'advance',
    ): boolean => {
      if (generationLockRef.current) {
        return false
      }
      generationLockRef.current = true
      try {
        const currentFingerprint = levelBundle?.puzzle.fingerprint
        const excludeFingerprints = resetRunHistory
          ? currentFingerprint
            ? [currentFingerprint]
            : []
          : [
              ...runFingerprintsRef.current,
              ...(currentFingerprint ? [currentFingerprint] : []),
            ]
        const next = generateGeoSudokuLevelPuzzle(nextLevelNumber, excludeFingerprints)
        runFingerprintsRef.current = resetRunHistory
          ? [next.puzzle.fingerprint]
          : [...runFingerprintsRef.current, next.puzzle.fingerprint]
        setLevelBundle(next)
        setGenerationFailure(null)
        setSelectedChoice(null)
        setChoicePuzzleId('')
        return true
      } catch (error: unknown) {
        setGenerationFailure({
          levelNumber: nextLevelNumber,
          resetRunHistory,
          context,
          message: formatGenerationError(error),
        })
        return false
      } finally {
        generationLockRef.current = false
      }
    },
    [levelBundle],
  )

  const handleAdvanceLevel = useCallback(
    (nextLevelNumber: number) => {
      loadPuzzleForLevel(nextLevelNumber, false, 'advance')
    },
    [loadPuzzleForLevel],
  )

  const authContext = useContext(AuthContext)
  const authUserId = authContext ? (authContext.user?.id ?? null) : undefined

  const handleRunFinished = useCallback(
    (summary: { metrics: GameRunMetrics; lifecycle: GameLifecycleState }) => {
      const outcome = finalizeEndlessRun({
        gameSlug: 'geo-sudoku',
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
          gameId: 'geo-sudoku',
          gameName: 'Geo Sudoku',
          isCompletedPlay: true,
          completionTimeSeconds: summary.metrics.totalElapsedSeconds,
          pointsEarned: summary.metrics.totalScore,
          playToken: summary.metrics.attemptId,
          userId: authUserId,
        })
      }
    },
    [authUserId, recordCompletionWithStreak],
  )

  const session = useGameSession({
    runDurationSeconds: STANDARD_RUN_DURATION_SECONDS,
    onAdvanceLevel: handleAdvanceLevel,
    onRunFinished: handleRunFinished,
  })

  const currentPuzzle = levelBundle?.puzzle ?? null
  const currentScaling = levelBundle?.scaling ?? null
  const questionSnapshot = useMemo(
    () =>
      currentPuzzle
        ? {
            game: 'geo-sudoku',
            gridSize: currentPuzzle.gridSize,
            symbolPool: currentPuzzle.symbolPool,
            solutionGrid: currentPuzzle.solutionGrid,
            puzzleGrid: currentPuzzle.puzzleGrid,
            targetRow: currentPuzzle.targetRow,
            targetCol: currentPuzzle.targetCol,
            choices: currentPuzzle.choices,
            rowEliminatedSymbols: currentPuzzle.rowEliminatedSymbols,
            colEliminatedSymbols: currentPuzzle.colEliminatedSymbols,
            explanation: currentPuzzle.explanation,
          }
        : undefined,
    [currentPuzzle],
  )
  const displayedChoice =
    currentPuzzle && choicePuzzleId === currentPuzzle.puzzleId ? selectedChoice : null

  const isTimerRunning =
    !generationFailure &&
    !session.isRunComplete &&
    !instructionsOpen &&
    (session.lifecycle === 'ACTIVE' ||
      session.lifecycle === 'SUBMITTED' ||
      session.lifecycle === 'SCORED')

  const timer = useGameTimer({
    durationSeconds: STANDARD_RUN_DURATION_SECONDS,
    isRunning: isTimerRunning,
    onExpire: () => {
      session.expireRun(STANDARD_RUN_DURATION_SECONDS)
    },
  })

  const { flushInterruptedBeforeRestart } = useGameAttemptAutosave({
    gameSlug: 'geo-sudoku',
    session,
    elapsedSeconds: timer.elapsedSeconds,
  })

  const handleStartGame = useCallback(() => {
    if (isRetryingGeneration) return
    clearStreakCelebration()
    setIsNewBestScore(false)
    if (!loadPuzzleForLevel(1, true, 'start')) {
      return
    }
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.startRun()
  }, [clearStreakCelebration, isRetryingGeneration, loadPuzzleForLevel, session, timer])

  const handlePlayAgain = useCallback(() => {
    if (isRetryingGeneration) return
    flushInterruptedBeforeRestart()
    clearStreakCelebration()
    setIsNewBestScore(false)
    if (!loadPuzzleForLevel(1, true, 'restart')) {
      return
    }
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.restartRun(true)
  }, [
    clearStreakCelebration,
    flushInterruptedBeforeRestart,
    isRetryingGeneration,
    loadPuzzleForLevel,
    session,
    timer,
  ])

  const handleRetryGeneration = useCallback(() => {
    if (!generationFailure || isRetryingGeneration || generationLockRef.current) return
    setIsRetryingGeneration(true)
    try {
      const { levelNumber, resetRunHistory, context } = generationFailure
      const loaded = loadPuzzleForLevel(levelNumber, resetRunHistory, context)
      if (!loaded) return

      if (context === 'start') {
        timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
        session.startRun()
      } else if (context === 'restart') {
        timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
        session.restartRun(true)
      }
    } finally {
      setIsRetryingGeneration(false)
    }
  }, [generationFailure, isRetryingGeneration, loadPuzzleForLevel, session, timer])

  const handleSelectChoice = useCallback(
    (symbolId: GeoSymbolId) => {
      if (
        session.lifecycle !== 'ACTIVE' ||
        generationFailure ||
        !currentPuzzle ||
        !levelBundle ||
        !questionSnapshot
      ) {
        return
      }
      setSelectedChoice(symbolId)
      setChoicePuzzleId(currentPuzzle.puzzleId)
      const isCorrect = symbolId === currentPuzzle.correctAnswer
      const outcome = isCorrect ? 'correct' : 'incorrect'
      session.submitAnswer(currentPuzzle.puzzleId, symbolId, outcome, timer.elapsedSeconds, {
        difficultyBand: levelBundle.difficulty,
        correctAnswer: currentPuzzle.correctAnswer,
        questionSnapshot,
        performance: computeGeoSudokuRoundPerformance({
          correctPlacements: isCorrect ? 1 : 0,
          wrongPlacements: isCorrect ? 0 : 1,
          skipped: false,
          timedOut: false,
          levelNumber: session.currentLevelNumber,
          hintUsed: session.usedHintInRound,
        }),
      })
    },
    [
      currentPuzzle,
      generationFailure,
      levelBundle,
      questionSnapshot,
      session,
      timer.elapsedSeconds,
    ],
  )

  const handleHint = useCallback(() => {
    if (
      session.lifecycle !== 'ACTIVE' ||
      generationFailure ||
      session.usedHintInRound ||
      !currentScaling?.hintAllowed
    ) {
      return
    }
    session.markHintUsed()
  }, [currentScaling, generationFailure, session])

  const handleSkip = useCallback(() => {
    if (
      session.lifecycle !== 'ACTIVE' ||
      generationFailure ||
      !currentPuzzle ||
      !levelBundle ||
      !questionSnapshot
    ) {
      return
    }
    setSelectedChoice(null)
    setChoicePuzzleId(currentPuzzle.puzzleId)
    session.submitAnswer(currentPuzzle.puzzleId, null, 'skipped', timer.elapsedSeconds, {
      difficultyBand: levelBundle.difficulty,
      correctAnswer: currentPuzzle.correctAnswer,
      questionSnapshot,
      performance: computeGeoSudokuRoundPerformance({
        correctPlacements: 0,
        wrongPlacements: 0,
        skipped: true,
        timedOut: false,
        levelNumber: session.currentLevelNumber,
        hintUsed: session.usedHintInRound,
      }),
    })
  }, [
    currentPuzzle,
    generationFailure,
    levelBundle,
    questionSnapshot,
    session,
    timer.elapsedSeconds,
  ])

  const handleAbandon = useCallback(() => {
    session.abandonRun(timer.elapsedSeconds)
  }, [session, timer.elapsedSeconds])

  useEffect(() => {
    if (
      session.lifecycle !== 'ACTIVE' ||
      instructionsOpen ||
      generationFailure ||
      !currentPuzzle
    ) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return
      }

      const keyIndex = Number(event.key) - 1
      if (keyIndex >= 0 && keyIndex < currentPuzzle.choices.length) {
        const chosen = currentPuzzle.choices[keyIndex]
        if (chosen) {
          handleSelectChoice(chosen)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentPuzzle, generationFailure, handleSelectChoice, instructionsOpen, session.lifecycle])

  const showFeedback = session.lifecycle === 'SUBMITTED' || session.lifecycle === 'SCORED'
  const lastResult = session.lastResult

  const canUseHint = Boolean(
    !generationFailure && !session.usedHintInRound && currentScaling?.hintAllowed,
  )
  const firstEliminatedSymbol =
    currentPuzzle?.rowEliminatedSymbols[0] ?? currentPuzzle?.colEliminatedSymbols[0]

  return (
    <GameShell
      gameSlug="geo-sudoku"
      title="Geo Sudoku"
      category="Quantitative aptitude"
      levelNumber={session.currentLevelNumber}
      difficulty={levelBundle?.difficulty ?? 'easy'}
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
      isSessionComplete={session.isRunComplete && generationFailure?.context !== 'restart'}
      instructionsOpen={instructionsOpen}
      onOpenInstructions={() => setInstructionsOpen(true)}
      onCloseInstructions={() => setInstructionsOpen(false)}
      onStart={handleStartGame}
      onHint={handleHint}
      onSkip={handleSkip}
      onAbandon={handleAbandon}
      onRestart={handlePlayAgain}
      instructionsContent={
        <>
          <p>
            Find the missing geometric symbol for the{' '}
            <strong className="text-[var(--az-chartreuse-ink)]">highlighted target cell</strong>{' '}
            using{' '}
            <strong className="text-[var(--az-text)]">
              Latin-square row and column uniqueness
            </strong>
            .
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Each symbol appears exactly once in every row and once in every column.</li>
            <li>
              No traditional 3×3 Sudoku subgrid rules apply—focus strictly on the highlighted
              cell&apos;s intersecting row and column.
            </li>
            <li>
              Click <strong>START GAME</strong> to begin a 6-minute continuous timed run starting at
              Level 1. Correct answers automatically advance to the next level with fresh puzzles
              and gradually rising difficulty.
            </li>
            <li>
              Scoring: <strong>10 points</strong> per correct level completed. Hints mark the run as
              unranked practice and are disabled from Level 41 onward.
            </li>
          </ul>
        </>
      }
    >
      {generationFailure && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">
                {generationFailure.context === 'advance'
                  ? `Could not load Round ${generationFailure.levelNumber} puzzle.`
                  : 'Could not generate a Geo Sudoku puzzle.'}
              </p>
              <p className="mt-0.5 opacity-90">{generationFailure.message}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isRetryingGeneration}
            aria-busy={isRetryingGeneration}
            onClick={handleRetryGeneration}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-55"
          >
            <RotateCw
              className={cn('size-3.5', isRetryingGeneration && 'animate-spin')}
              aria-hidden="true"
            />
            <span>{isRetryingGeneration ? 'Retrying...' : 'Retry'}</span>
          </button>
        </div>
      )}

      {session.lifecycle === 'READY' ? (
        <div className="mx-auto max-w-2xl rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 text-center sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>6-minute endless challenge</span>
          </span>

          <h2 className="mt-4 font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
            Eliminate row &amp; column symbols at speed
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)]">
            Solve fresh{' '}
            <strong className="font-medium text-[var(--text)]">
              6×6 Easy, Medium, Hard, and Expert
            </strong>{' '}
            Latin-square puzzles with row and column uniqueness within one continuous 6-minute
            timer.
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

          <GameStartStreakBanner gameId="geo-sudoku" gameTitle="Geo Sudoku" />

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
      ) : currentPuzzle && currentScaling ? (
        <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
          <GeoSudokuBoard
            puzzle={currentPuzzle}
            lifecycle={session.lifecycle}
            selectedChoice={displayedChoice}
          />

          <div className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
                  Select missing symbol (one-click)
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Click an option or press 1–{currentPuzzle.choices.length} to submit immediately.
                </p>
              </div>
              {!currentScaling.hintAllowed && (
                <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)]">
                  No hints ({currentScaling.band.label})
                </span>
              )}
            </div>

            <div
              key={`choices-${currentPuzzle.puzzleId}`}
              role="group"
              aria-label="Answer choices"
              className={cn(
                'animate-level-enter motion-reduce:animate-none grid gap-3',
                currentPuzzle.choices.length === 3 ? 'grid-cols-3' : 'grid-cols-2',
              )}
            >
              {currentPuzzle.choices.map((symbolId, index) => {
                const meta = GEO_SYMBOL_MAP[symbolId]
                const isSelected = displayedChoice === symbolId
                const isCorrectChoice = symbolId === currentPuzzle.correctAnswer
                const showCorrect = showFeedback && isCorrectChoice
                const showWrong = showFeedback && isSelected && !isCorrectChoice

                return (
                    <button
                    key={symbolId}
                    type="button"
                    disabled={session.lifecycle !== 'ACTIVE' || Boolean(generationFailure)}
                    aria-pressed={isSelected}
                    aria-label={`Choice ${index + 1}: ${meta.label}`}
                    onClick={() => handleSelectChoice(symbolId)}
                    className={cn(
                      GAME_SURFACE_CLASSES.answerCardBase,
                      'flex-col items-center justify-center gap-2 py-4 text-center sm:min-h-28',
                      showCorrect
                        ? GAME_SURFACE_CLASSES.answerCardCorrect
                        : showWrong
                          ? GAME_SURFACE_CLASSES.answerCardIncorrect
                          : isSelected
                            ? meta.cardSelectedClass
                            : meta.cardAccentClass,
                    )}
                  >
                    <span className="absolute right-2.5 top-2.5 rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)]">
                      {index + 1}
                    </span>

                    <GeoSymbolIcon symbol={symbolId} animated className="size-12 sm:size-14" />

                    <span className="text-xs font-medium text-[var(--text)] sm:text-sm">
                      {meta.label}
                    </span>
                  </button>
                )
              })}
            </div>

            {session.usedHintInRound && session.lifecycle === 'ACTIVE' && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3 text-xs leading-5 text-[var(--warning)]"
              >
                <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  {firstEliminatedSymbol ? (
                    <>
                      Hint: Check Row {currentPuzzle.targetRow + 1} and Column{' '}
                      {currentPuzzle.targetCol + 1}. For example,{' '}
                      <strong>{GEO_SYMBOL_MAP[firstEliminatedSymbol].label}</strong> is already
                      present and can be eliminated.
                    </>
                  ) : (
                    <>
                      Hint: Deduce surrounding cells in Row {currentPuzzle.targetRow + 1} and
                      Column {currentPuzzle.targetCol + 1} using row-and-column uniqueness to narrow
                      down the missing symbol.
                    </>
                  )}
                </span>
              </div>
            )}

            {showFeedback && lastResult && (
              <GameFeedback
                result={lastResult}
                correctAnswerLabel={GEO_SYMBOL_MAP[currentPuzzle.correctAnswer].label}
                explanation={currentPuzzle.explanation}
                nextLevelLabel={
                  lastResult.outcome === 'correct'
                    ? `Round ${session.currentLevelNumber + 1}`
                    : undefined
                }
              />
            )}
          </div>
        </div>
      ) : null}
    </GameShell>
  )
}
