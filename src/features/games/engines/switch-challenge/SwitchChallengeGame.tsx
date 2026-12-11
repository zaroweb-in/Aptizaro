import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Lightbulb, Play, Shuffle, Trophy } from 'lucide-react'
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
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import {
  SWITCH_CHALLENGE_DIFFICULTY_BANDS,
  getDifficultyBandForLevel,
  type SwitchChallengeLevelScaling,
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

const SWITCH_AUTO_ADVANCE_DELAY_MS = 800

export function SwitchChallengeGame() {
  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('switch-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)

  const runFingerprintsRef = useRef<string[]>([])
  const [levelBundle, setLevelBundle] = useState<{
    puzzle: SwitchChallengePuzzle
    scaling: SwitchChallengeLevelScaling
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
      void saveGameAttemptHistory('switch-challenge', summary.metrics, summary.lifecycle).catch(
        (error: unknown) => {
          console.error('Unable to save Switch Challenge attempt history:', error)
        },
      )
    },
    [],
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
        session.submitAnswer(
          currentPuzzle.puzzleId,
          chosenCodes.join('+'),
          isAllCorrect ? 'correct' : 'incorrect',
          timer.elapsedSeconds,
          { correctAnswer: currentPuzzle.correctCombinationCodes.join('+'), questionSnapshot },
        )
      }
    },
    [
      activeSelections,
      currentPuzzle.correctCombinationCodes,
      currentPuzzle.puzzleId,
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
      correctAnswer: currentPuzzle.correctCombinationCodes.join('+'),
      questionSnapshot,
    })
  }, [
    currentPuzzle.correctCombinationCodes,
    currentPuzzle.puzzleId,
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
  const nextBand =
    lastResult?.outcome === 'correct'
      ? getDifficultyBandForLevel(session.currentLevelNumber + 1, SWITCH_CHALLENGE_DIFFICULTY_BANDS)
      : null

  const canUseHint = !session.usedHintInRound && currentScaling.hintAllowed

  const hintTargetLayer =
    selectableLayers.find((l) => l.id === activeSelectableLayerId) ?? selectableLayers[0]
  const correctComboSummary = selectableLayers
    .map((layer) => `Layer ${layer.layerIndex + 1}: ${formatOperatorSpaced(layer.correctOperator)}`)
    .join(' · ')

  return (
    <GameShell
      title="Switch Challenge"
      category="Problem solving"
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
            Select the <strong className="text-lime-300">four-digit permutation code</strong> for
            each selectable layer so the Top Input transforms step-by-step into the Bottom Target.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Exact Permutation Rule:</strong> Each digit in an operator tells which input
              position supplies that output slot. For example, Input{' '}
              <code className="text-white">[A, B, C, D]</code> with{' '}
              <code className="text-lime-200">1 4 2 3</code> outputs{' '}
              <code className="text-white">[A, D, B, C]</code>; applying{' '}
              <code className="text-lime-200">3 1 4 2</code> next yields{' '}
              <code className="text-white">[B, A, C, D]</code>.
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
              <strong>Tiers:</strong> Easy (L1–10: 1 selectable layer) → Medium (L11–20: 1 fixed + 1
              selectable) → Hard (L21–30: 2 selectable layers) → Expert (L31+: 3 transformation
              layers). One continuous <strong>06:00</strong> timer per run.
            </li>
          </ul>
        </>
      }
    >
      {session.lifecycle === 'READY' ? (
        <div className="mx-auto max-w-2xl rounded-2xl border border-indigo-300/20 bg-[#0d1230]/85 p-6 text-center backdrop-blur-md sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-300/35 bg-lime-300/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-lime-200">
            <Shuffle className="size-3.5" aria-hidden="true" />
            <span>6-Minute Endless Challenge</span>
          </span>

          <h2 className="mt-4 text-2xl font-black text-white sm:text-3xl">
            Solve multi-layer permutation pipelines
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-300">
            Trace Top Input shapes down through 1, 2, or 3 transformation layers to match the Bottom
            Target. Example: <strong className="text-white">[A B C D]</strong> +{' '}
            <strong className="text-lime-200">1 4 2 3</strong> →{' '}
            <strong className="text-cyan-200">[A D B C]</strong>.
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
        <div className="space-y-4">
          {/* Compact Top-Down / Bottom-Up reasoning status strip (never overlaps board) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-300/20 bg-[#0d1230]/80 px-4 py-2.5 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 font-bold text-cyan-200">
                <ArrowDown className="size-3.5" aria-hidden="true" />
                Top-Down: Apply layers 1→{currentPuzzle.layers.length}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-violet-200">
                <ArrowUp className="size-3.5" aria-hidden="true" />
                Bottom-Up: Invert from Target
              </span>
            </div>
            <span className="font-semibold text-slate-300">
              Selected {Object.keys(activeSelections).length} / {selectableLayers.length}{' '}
              {selectableLayers.length === 1 ? 'layer' : 'layers'} · Keys 1–3 or A–C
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
              className="flex items-start gap-2.5 rounded-2xl border border-amber-300/35 bg-amber-400/15 p-3.5 text-xs leading-5 text-amber-100"
            >
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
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
                nextBand ? `Level ${session.currentLevelNumber + 1} (${nextBand.label})` : undefined
              }
            />
          )}
        </div>
      )}
    </GameShell>
  )
}
