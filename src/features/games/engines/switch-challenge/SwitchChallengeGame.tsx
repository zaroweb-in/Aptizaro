import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Lightbulb, Play, Shuffle, Trophy } from 'lucide-react'
import { AuthContext } from '@/features/auth/authContext'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameShell } from '@/features/games/components/GameShell'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import { SwitchChallengeBoard } from '@/features/games/engines/switch-challenge/SwitchChallengeBoard'
import { generateSwitchChallengeLevelPuzzle } from '@/features/games/engines/switch-challenge/levels'
import type {
  SelectableOperatorLayer,
  SwitchChallengePuzzle,
  SwitchOperatorTuple,
} from '@/features/games/engines/switch-challenge/types'
import {
  formatOperatorCode,
  formatOperatorSpaced,
} from '@/features/games/engines/switch-challenge/validator'
import { useGameAttemptAutosave } from '@/features/games/hooks/useGameAttemptAutosave'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import {
  SWITCH_CHALLENGE_DIFFICULTY_BANDS,
  type RoundDifficulty,
  type SwitchChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import { computeSwitchRoundPerformance } from '@/features/games/services/performanceAnalytics'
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

const SWITCH_AUTO_ADVANCE_DELAY_MS = 800

export function SwitchChallengeGame() {
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('switch-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)
  const { streakCelebration, clearStreakCelebration, recordCompletionWithStreak } =
    useCompletionStreakCelebration()

  const runFingerprintsRef = useRef<string[]>([])
  const [levelBundle, setLevelBundle] = useState<{
    puzzle: SwitchChallengePuzzle
    scaling: SwitchChallengeLevelScaling
    difficulty: RoundDifficulty
  }>(() => generateSwitchChallengeLevelPuzzle(1, []))

  const [selectedByLayer, setSelectedByLayer] = useState<Record<string, SwitchOperatorTuple>>({})
  const [selectionPuzzleId, setSelectionPuzzleId] = useState<string>('')
  const [focusedLayerId, setFocusedLayerId] = useState<string | null>(null)
  const [instructionsOpen, setInstructionsOpen] = useState(false)

  const loadPuzzleForLevel = useCallback(
    (nextLevelNumber: number, resetRunHistory = false) => {
      const excludeFingerprints = resetRunHistory
        ? [levelBundle.puzzle.fingerprint]
        : [...runFingerprintsRef.current, levelBundle.puzzle.fingerprint]
      const next = generateSwitchChallengeLevelPuzzle(nextLevelNumber, excludeFingerprints)
      runFingerprintsRef.current = resetRunHistory
        ? [next.puzzle.fingerprint]
        : [...runFingerprintsRef.current, next.puzzle.fingerprint]
      setLevelBundle(next)
      setSelectedByLayer({})
      setSelectionPuzzleId(next.puzzle.puzzleId)
      const firstSelectable = next.puzzle.layers.find(
        (l): l is SelectableOperatorLayer => l.kind === 'selectable',
      )
      setFocusedLayerId(firstSelectable?.id ?? null)
    },
    [levelBundle.puzzle.fingerprint],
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
      const outcome = finalizeEndlessRun({
        gameSlug: 'switch-challenge',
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
          gameId: 'switch-challenge',
          gameName: 'Switch Challenge',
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
    autoAdvanceDelayMs: SWITCH_AUTO_ADVANCE_DELAY_MS,
    difficultyBands: SWITCH_CHALLENGE_DIFFICULTY_BANDS,
    onAdvanceLevel: handleAdvanceLevel,
    onRunFinished: handleRunFinished,
  })

  const currentPuzzle = levelBundle.puzzle
  const currentScaling = levelBundle.scaling
  const questionSnapshot = useMemo(
    () => ({
      game: 'switch-challenge',
      tier: currentPuzzle.tier,
      inputSequence: currentPuzzle.inputSequence,
      targetOutput: currentPuzzle.targetOutput,
      layers: currentPuzzle.layers,
      intermediateSequences: currentPuzzle.intermediateSequences,
      correctCombinationCodes: currentPuzzle.correctCombinationCodes,
      topDownSteps: currentPuzzle.topDownSteps,
      bottomUpSteps: currentPuzzle.bottomUpSteps,
      explanation: currentPuzzle.explanation,
    }),
    [currentPuzzle],
  )

  const selectableLayers = useMemo(
    () =>
      currentPuzzle.layers.filter(
        (layer): layer is SelectableOperatorLayer => layer.kind === 'selectable',
      ),
    [currentPuzzle.layers],
  )

  const activeSelections: Record<string, SwitchOperatorTuple> = useMemo(
    () => (selectionPuzzleId === currentPuzzle.puzzleId ? selectedByLayer : {}),
    [currentPuzzle.puzzleId, selectedByLayer, selectionPuzzleId],
  )

  const activeSelectableLayerId = useMemo(() => {
    if (
      focusedLayerId &&
      selectableLayers.some((layer) => layer.id === focusedLayerId && !activeSelections[layer.id])
    ) {
      return focusedLayerId
    }
    const nextUnselected = selectableLayers.find((layer) => !activeSelections[layer.id])
    return nextUnselected?.id ?? selectableLayers[0]?.id ?? null
  }, [activeSelections, focusedLayerId, selectableLayers])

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

  const { flushInterruptedBeforeRestart } = useGameAttemptAutosave({
    gameSlug: 'switch-challenge',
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

  const handleSelectLayerOption = useCallback(
    (layerId: string, operator: SwitchOperatorTuple) => {
      if (session.lifecycle !== 'ACTIVE') return

      const updatedSelections: Record<string, SwitchOperatorTuple> = {
        ...activeSelections,
        [layerId]: operator,
      }

      setSelectionPuzzleId(currentPuzzle.puzzleId)
      setSelectedByLayer(updatedSelections)

      const nextUnselected = selectableLayers.find((layer) => !updatedSelections[layer.id])
      setFocusedLayerId(nextUnselected?.id ?? layerId)

      const allSelected = selectableLayers.every((layer) => Boolean(updatedSelections[layer.id]))
      if (allSelected) {
        const chosenCodes = selectableLayers.map((layer) =>
          formatOperatorCode(updatedSelections[layer.id]!),
        )
        const isAllCorrect = chosenCodes.every(
          (code, idx) => code === currentPuzzle.correctCombinationCodes[idx],
        )
        const outcome = isAllCorrect ? 'correct' : 'incorrect'
        session.submitAnswer(
          currentPuzzle.puzzleId,
          chosenCodes.join('+'),
          outcome,
          timer.elapsedSeconds,
          {
            difficultyBand: levelBundle.difficulty,
            correctAnswer: currentPuzzle.correctCombinationCodes.join('+'),
            questionSnapshot,
            performance: computeSwitchRoundPerformance({
              outcome,
              timedOut: false,
              levelNumber: session.currentLevelNumber,
              hintUsed: session.usedHintInRound,
            }),
          },
        )
      }
    },
    [
      activeSelections,
      currentPuzzle.correctCombinationCodes,
      currentPuzzle.puzzleId,
      levelBundle.difficulty,
      questionSnapshot,
      selectableLayers,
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
    setSelectionPuzzleId(currentPuzzle.puzzleId)
    setSelectedByLayer({})
    session.submitAnswer(currentPuzzle.puzzleId, null, 'skipped', timer.elapsedSeconds, {
      difficultyBand: levelBundle.difficulty,
      correctAnswer: currentPuzzle.correctCombinationCodes.join('+'),
      questionSnapshot,
      performance: computeSwitchRoundPerformance({
        outcome: 'skipped',
        timedOut: false,
        levelNumber: session.currentLevelNumber,
        hintUsed: session.usedHintInRound,
      }),
    })
  }, [
    currentPuzzle.correctCombinationCodes,
    currentPuzzle.puzzleId,
    levelBundle.difficulty,
    questionSnapshot,
    session,
    timer.elapsedSeconds,
  ])

  const handleAbandon = useCallback(() => {
    session.abandonRun(timer.elapsedSeconds)
  }, [session, timer.elapsedSeconds])

  useEffect(() => {
    if (session.lifecycle !== 'ACTIVE' || instructionsOpen || !activeSelectableLayerId) {
      return
    }

    const activeLayer = selectableLayers.find((layer) => layer.id === activeSelectableLayerId)
    if (!activeLayer) return

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return
      }

      const keyUpper = event.key.toUpperCase()
      let choiceIdx = -1
      if (keyUpper === '1' || keyUpper === 'A') choiceIdx = 0
      if (keyUpper === '2' || keyUpper === 'B') choiceIdx = 1
      if (keyUpper === '3' || keyUpper === 'C') choiceIdx = 2

      if (choiceIdx >= 0) {
        const chosen = activeLayer.choices[choiceIdx]
        if (chosen) {
          handleSelectLayerOption(activeLayer.id, chosen)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    activeSelectableLayerId,
    handleSelectLayerOption,
    instructionsOpen,
    selectableLayers,
    session.lifecycle,
  ])

  const showFeedback = session.lifecycle === 'SUBMITTED' || session.lifecycle === 'SCORED'
  const lastResult = session.lastResult

  const canUseHint = !session.usedHintInRound && currentScaling.hintAllowed

  const hintTargetLayer =
    selectableLayers.find((l) => l.id === activeSelectableLayerId) ?? selectableLayers[0]
  const correctComboSummary = selectableLayers
    .map((layer) => `Layer ${layer.layerIndex + 1}: ${formatOperatorSpaced(layer.correctOperator)}`)
    .join(' · ')

  return (
    <GameShell
      gameSlug="switch-challenge"
      title="Switch Challenge"
      category="Problem solving"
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
      isSessionComplete={session.isRunComplete}
      difficultyBands={SWITCH_CHALLENGE_DIFFICULTY_BANDS}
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
            Select the{' '}
            <strong className="text-[var(--az-chartreuse-ink)]">four-digit permutation code</strong>{' '}
            for each selectable layer so the Top Input transforms step-by-step into the Bottom
            Target.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Exact Permutation Rule:</strong> Each digit in an operator tells which input
              position supplies that output slot. For example, Input{' '}
              <code className="text-[var(--az-text)]">[A, B, C, D]</code> with{' '}
              <code className="text-[var(--az-chartreuse-ink)]">1 4 2 3</code> outputs{' '}
              <code className="text-[var(--az-text)]">[A, D, B, C]</code>; applying{' '}
              <code className="text-[var(--az-chartreuse-ink)]">3 1 4 2</code> next yields{' '}
              <code className="text-[var(--az-text)]">[B, A, C, D]</code>.
            </li>
            <li>
              <strong>Sequential Layers:</strong> The output of one layer becomes the input of the
              next layer. Fixed layers are preset; selectable layers each show 3 operator choices.
            </li>
            <li>
              <strong>Top-Down &amp; Bottom-Up:</strong> Trace forwards from Input through top
              layers, or work backwards from Target Output using inverse permutations!
            </li>
            <li>
              <strong>Difficulties:</strong> Each round randomly selects Easy (1 selectable layer),
              Medium (1 fixed + 1 selectable layer), or Hard (2 selectable layers) within one
              continuous <strong>06:00</strong> timer.
            </li>
          </ul>
        </>
      }
    >
      {session.lifecycle === 'READY' ? (
        <div className="mx-auto max-w-2xl rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 text-center sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
            <Shuffle className="size-3.5" aria-hidden="true" />
            <span>6-minute endless challenge</span>
          </span>

          <h2 className="mt-4 font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
            Solve multi-layer permutation pipelines
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)]">
            Trace Top Input shapes down through 1, 2, or 3 transformation layers to match the Bottom
            Target. Example:{' '}
            <strong className="font-mono font-medium text-[var(--text)]">[A B C D]</strong> +{' '}
            <strong className="font-mono font-medium text-[var(--accent-text)]">1 4 2 3</strong> →{' '}
            <strong className="font-mono font-medium text-[var(--text)]">[A D B C]</strong>.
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

          <GameStartStreakBanner gameId="switch-challenge" gameTitle="Switch Challenge" />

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
        <div className="space-y-4">
          {/* Compact Top-Down / Bottom-Up reasoning status strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-3 font-mono">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)]">
                <ArrowDown className="size-3.5" aria-hidden="true" />
                Top-down: Layers 1→{currentPuzzle.layers.length}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-[var(--text)]">
                <ArrowUp className="size-3.5" aria-hidden="true" />
                Bottom-up: Invert target
              </span>
            </div>
            <span className="font-mono font-medium text-[var(--text)]">
              Selected {Object.keys(activeSelections).length} / {selectableLayers.length}{' '}
              {selectableLayers.length === 1 ? 'layer' : 'layers'} · Keys 1–3 / A–C
            </span>
          </div>

          <SwitchChallengeBoard
            puzzle={currentPuzzle}
            lifecycle={session.lifecycle}
            selectedByLayer={activeSelections}
            activeSelectableLayerId={activeSelectableLayerId}
            onSelectLayerOption={handleSelectLayerOption}
            onFocusSelectableLayer={(layerId) => setFocusedLayerId(layerId)}
          />

          {session.usedHintInRound && session.lifecycle === 'ACTIVE' && hintTargetLayer && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3.5 text-xs leading-5 text-[var(--warning)]"
            >
              <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Hint (Layer {hintTargetLayer.layerIndex + 1}): Notice position 1 of the answer is{' '}
                <strong>{hintTargetLayer.correctOperator[0]}</strong> (moving{' '}
                {currentPuzzle.layers.length === 1
                  ? GEO_SYMBOL_MAP[currentPuzzle.targetOutput[0]].label
                  : `slot #${hintTargetLayer.correctOperator[0]}`}{' '}
                to slot 1).
              </span>
            </div>
          )}

          {showFeedback && lastResult && (
            <GameFeedback
              result={lastResult}
              correctAnswerLabel={correctComboSummary}
              explanation={`Top-Down: ${currentPuzzle.topDownSteps.join(' ')} | Bottom-Up: ${currentPuzzle.bottomUpSteps.join(' ')}`}
              nextLevelLabel={
                lastResult.outcome === 'correct'
                  ? `Round ${session.currentLevelNumber + 1}`
                  : undefined
              }
            />
          )}
        </div>
      )}
    </GameShell>
  )
}
