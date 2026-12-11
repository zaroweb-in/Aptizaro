import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Lightbulb, Play, Sparkles, Trophy } from 'lucide-react'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameShell } from '@/features/games/components/GameShell'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { GeoSudokuBoard } from '@/features/games/engines/geo-sudoku/GeoSudokuBoard'
import { GeoSymbolIcon } from '@/features/games/engines/geo-sudoku/GeoSymbolIcon'
import { generateGeoSudokuLevelPuzzle } from '@/features/games/engines/geo-sudoku/levels'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSudokuPuzzle, GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import {
  getDifficultyBandForLevel,
  type GeoSudokuLevelScaling,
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
import { cn } from '@/lib/utils/cn'

export function GeoSudokuGame() {
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('geo-sudoku'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)

  const runFingerprintsRef = useRef<string[]>([])
  const [levelBundle, setLevelBundle] = useState<{
    puzzle: GeoSudokuPuzzle
    scaling: GeoSudokuLevelScaling
  }>(() => generateGeoSudokuLevelPuzzle(1, []))

  const [selectedChoice, setSelectedChoice] = useState<GeoSymbolId | null>(null)
  const [choicePuzzleId, setChoicePuzzleId] = useState<string>('')
  const [instructionsOpen, setInstructionsOpen] = useState(false)

  const loadPuzzleForLevel = useCallback(
    (nextLevelNumber: number, resetRunHistory = false) => {
      const excludeFingerprints = resetRunHistory
        ? [levelBundle.puzzle.fingerprint]
        : [...runFingerprintsRef.current, levelBundle.puzzle.fingerprint]
      const next = generateGeoSudokuLevelPuzzle(nextLevelNumber, excludeFingerprints)
      runFingerprintsRef.current = resetRunHistory
        ? [next.puzzle.fingerprint]
        : [...runFingerprintsRef.current, next.puzzle.fingerprint]
      setLevelBundle(next)
      setSelectedChoice(null)
      setChoicePuzzleId('')
    },
    [levelBundle.puzzle.fingerprint],
  )

  const handleAdvanceLevel = useCallback(
    (nextLevelNumber: number) => {
      loadPuzzleForLevel(nextLevelNumber)
    },
    [loadPuzzleForLevel],
  )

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
      void saveGameAttemptHistory('geo-sudoku', summary.metrics, summary.lifecycle).catch(
        (error: unknown) => {
          console.error('Unable to save Geo Sudoku attempt history:', error)
        },
      )
    },
    [],
  )

  const session = useGameSession({
    runDurationSeconds: STANDARD_RUN_DURATION_SECONDS,
    onAdvanceLevel: handleAdvanceLevel,
    onRunFinished: handleRunFinished,
  })

  const currentPuzzle = levelBundle.puzzle
  const currentScaling = levelBundle.scaling
  const questionSnapshot = useMemo(
    () => ({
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
    }),
    [currentPuzzle],
  )
  const displayedChoice = choicePuzzleId === currentPuzzle.puzzleId ? selectedChoice : null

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
      session.expireRun(STANDARD_RUN_DURATION_SECONDS)
    },
  })

  const handleStartGame = useCallback(() => {
    setIsNewBestScore(false)
    loadPuzzleForLevel(1, true)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.startRun()
  }, [loadPuzzleForLevel, session, timer])

  const handlePlayAgain = useCallback(() => {
    setIsNewBestScore(false)
    loadPuzzleForLevel(1, true)
    timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
    session.restartRun(true)
  }, [loadPuzzleForLevel, session, timer])

  const handleSelectChoice = useCallback(
    (symbolId: GeoSymbolId) => {
      if (session.lifecycle !== 'ACTIVE') return
      setSelectedChoice(symbolId)
      setChoicePuzzleId(currentPuzzle.puzzleId)
      const outcome = symbolId === currentPuzzle.correctAnswer ? 'correct' : 'incorrect'
      session.submitAnswer(currentPuzzle.puzzleId, symbolId, outcome, timer.elapsedSeconds, {
        correctAnswer: currentPuzzle.correctAnswer,
        questionSnapshot,
      })
    },
    [
      currentPuzzle.correctAnswer,
      currentPuzzle.puzzleId,
      questionSnapshot,
      session,
      timer.elapsedSeconds,
    ],
  )

  const handleHint = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE' || session.usedHintInRound || !currentScaling.hintAllowed) {
      return
    }
    session.markHintUsed()
  }, [currentScaling.hintAllowed, session])

  const handleSkip = useCallback(() => {
    if (session.lifecycle !== 'ACTIVE') return
    setSelectedChoice(null)
    setChoicePuzzleId(currentPuzzle.puzzleId)
    session.submitAnswer(currentPuzzle.puzzleId, null, 'skipped', timer.elapsedSeconds, {
      correctAnswer: currentPuzzle.correctAnswer,
      questionSnapshot,
    })
  }, [
    currentPuzzle.correctAnswer,
    currentPuzzle.puzzleId,
    questionSnapshot,
    session,
    timer.elapsedSeconds,
  ])

  const handleAbandon = useCallback(() => {
    session.abandonRun(timer.elapsedSeconds)
  }, [session, timer.elapsedSeconds])

  useEffect(() => {
    if (session.lifecycle !== 'ACTIVE' || instructionsOpen) {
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
  }, [currentPuzzle.choices, handleSelectChoice, instructionsOpen, session.lifecycle])

  const showFeedback = session.lifecycle === 'SUBMITTED' || session.lifecycle === 'SCORED'
  const lastResult = session.lastResult
  const nextBand =
    lastResult?.outcome === 'correct'
      ? getDifficultyBandForLevel(session.currentLevelNumber + 1)
      : null

  const canUseHint = !session.usedHintInRound && currentScaling.hintAllowed
  const firstEliminatedSymbol =
    currentPuzzle.rowEliminatedSymbols[0] ?? currentPuzzle.colEliminatedSymbols[0]

  return (
    <GameShell
      title="Geo Sudoku"
      category="Quantitative aptitude"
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
      isSessionComplete={session.isRunComplete}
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
            <strong className="text-lime-300">highlighted target cell</strong> using{' '}
            <strong className="text-white">Latin-square row and column uniqueness</strong>.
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
      {session.lifecycle === 'READY' ? (
        <div className="mx-auto max-w-2xl rounded-2xl border border-indigo-300/20 bg-[#0d1230]/85 p-6 text-center backdrop-blur-md sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-300/35 bg-lime-300/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-lime-200">
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>6-Minute Endless Challenge</span>
          </span>

          <h2 className="mt-4 text-2xl font-black text-white sm:text-3xl">
            Eliminate row &amp; column symbols at speed
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-300">
            Start at Level 1 (<strong className="text-white">Very Easy</strong>) and advance
            automatically through{' '}
            <strong className="text-white">
              Easy, Medium, Hard, Very Hard, Expert, Advanced Expert, and Master
            </strong>{' '}
            within one continuous 6-minute timer.
          </p>

          {savedStats.totalRuns > 0 && (
            <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Best Score
                </p>
                <p className="mt-1 text-lg font-black tabular-nums text-lime-300">
                  {savedStats.bestScore}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Peak Level
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-lg font-black tabular-nums text-cyan-200">
                  <Trophy className="size-4" aria-hidden="true" />
                  {savedStats.highestLevelReached}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Best Accuracy
                </p>
                <p className="mt-1 text-lg font-black tabular-nums text-white">
                  {savedStats.bestAccuracyPercent}%
                </p>
              </div>
            </div>
          )}

          <div className="mt-7">
            <button
              type="button"
              onClick={handleStartGame}
              className="inline-flex items-center gap-2.5 rounded-full bg-lime-300 px-8 py-4 text-base font-extrabold text-slate-950 shadow-[0_0_30px_rgba(190,242,100,0.4)] transition hover:-translate-y-0.5 hover:bg-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1230]"
            >
              <Play className="size-5" aria-hidden="true" />
              <span>START GAME</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
          <GeoSudokuBoard
            puzzle={currentPuzzle}
            lifecycle={session.lifecycle}
            selectedChoice={displayedChoice}
          />

          <div className="space-y-4 rounded-2xl border border-indigo-300/20 bg-[#0d1230]/80 p-4 backdrop-blur-md sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-indigo-200">
                  Select missing symbol (one-click)
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Click an option or press 1–{currentPuzzle.choices.length} to submit immediately.
                </p>
              </div>
              {!currentScaling.hintAllowed && (
                <span className="rounded-full border border-violet-300/30 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-bold text-violet-200">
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
                    disabled={session.lifecycle !== 'ACTIVE'}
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
                    <span className="absolute right-2.5 top-2.5 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
                      {index + 1}
                    </span>

                    <GeoSymbolIcon
                      symbol={symbolId}
                      animated
                      className="size-13 sm:size-15 lg:size-16"
                    />

                    <span className="text-xs font-extrabold tracking-wide text-slate-100 sm:text-sm">
                      {meta.label}
                    </span>
                  </button>
                )
              })}
            </div>

            {session.usedHintInRound && session.lifecycle === 'ACTIVE' && firstEliminatedSymbol && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-300/35 bg-amber-400/15 p-3.5 text-xs leading-5 text-amber-100"
              >
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  Hint: Check Row {currentPuzzle.targetRow + 1} and Column{' '}
                  {currentPuzzle.targetCol + 1}. For example,{' '}
                  <strong>{GEO_SYMBOL_MAP[firstEliminatedSymbol].label}</strong> is already present
                  and can be eliminated.
                </span>
              </div>
            )}

            {showFeedback && lastResult && (
              <GameFeedback
                result={lastResult}
                correctAnswerLabel={GEO_SYMBOL_MAP[currentPuzzle.correctAnswer].label}
                explanation={currentPuzzle.explanation}
                nextLevelLabel={
                  nextBand
                    ? `Level ${session.currentLevelNumber + 1} (${nextBand.label})`
                    : undefined
                }
              />
            )}
          </div>
        </div>
      )}
    </GameShell>
  )
}
