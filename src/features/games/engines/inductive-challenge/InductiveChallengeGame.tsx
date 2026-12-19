import {
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthContext } from '@/features/auth/authContext'
import { GameInstructions } from '@/features/games/components/GameInstructions'
import { GameScore } from '@/features/games/components/GameScore'
import { GameTimer } from '@/features/games/components/GameTimer'
import { RoundDifficultyBadge } from '@/features/games/components/RoundDifficultyBadge'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { useGameFocusModeState } from '@/features/games/context/gameFocusMode'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import { useGameTimer } from '@/features/games/hooks/useGameTimer'
import {
  finalizeEndlessRun,
  getSavedEndlessStats,
} from '@/features/games/services/endlessProgressionController'
import type { EndlessRunStats } from '@/features/games/services/gameProgressService'
import { STANDARD_RUN_DURATION_SECONDS } from '@/features/games/types'
import { GameStartStreakBanner } from '@/features/streaks/GameStartStreakBanner'
import { useCompletionStreakCelebration } from '@/features/streaks/useCompletionStreakCelebration'
import { cn } from '@/lib/utils/cn'
import { formatDurationSeconds } from '@/lib/utils/formatTime'
import { explain, mark, solve, toggle, type Level } from './game.mjs'
import rawLevels from './levels.json'

export type InductiveDifficulty = 'easy' | 'medium' | 'hard'
type RunPhase = 'READY' | 'PLAYING' | 'REVIEW' | 'FINISHED'

const ALL_LEVELS = rawLevels as Level[]
const CHOICE_LETTERS = ['A', 'B', 'C', 'D'] as const
const SHAPE_NAMES: Record<string, string> = {
  T: 'triangle',
  S: 'square',
  C: 'circle',
  P: 'plus',
}

const RULE_CLUES: Record<string, string> = {
  '=': 'Look for a solid group where every cell uses the same shape.',
  '!': 'Look for a group where no shape repeats.',
  '#': 'Count how frequently each shape appears across the entire grid.',
  '~': 'Compare corresponding paired positions for matching shapes.',
}

const MODE_OPTIONS: readonly {
  readonly id: InductiveDifficulty
  readonly label: string
  readonly gridSize: 3 | 5 | 6
  readonly audience: string
  readonly summary: string
  readonly badge?: string
}[] = [
  {
    id: 'easy',
    label: 'Easy',
    gridSize: 3,
    audience: 'Beginner-friendly',
    summary: '3×3 grids · 30 sequential questions focused on clear single visual rules.',
    badge: 'Recommended',
  },
  {
    id: 'medium',
    label: 'Medium',
    gridSize: 5,
    audience: 'Intermediate patterns',
    summary: '5×5 grids · 30 sequential questions with larger regions, mirrors, and turns.',
  },
  {
    id: 'hard',
    label: 'Hard',
    gridSize: 6,
    audience: 'Advanced reasoning',
    summary: '6×6 grids · 30 sequential questions requiring two simultaneous conditions.',
  },
]

function getLevelsForDifficulty(difficulty: InductiveDifficulty): Level[] {
  const targetSize = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 5 : 6
  return ALL_LEVELS.filter((level) => level.n === targetSize)
}

function buildHintClue(level: Level): string {
  const firstOp = level.t[0]?.[0]?.[0] ?? '='
  const base = RULE_CLUES[firstOp] ?? 'Compare the example grids carefully to spot the shared rule.'
  return level.t.length === 2 ? `${base} Check both conditions.` : base
}

function InductiveGridSvg({ grid, size }: { grid: string; size: number }) {
  const cellPx = 24
  const side = cellPx * size
  const alt = useMemo(() => {
    const parts: string[] = []
    for (let i = 0; i < grid.length; i += 1) {
      if (i % size === 0) parts.push(`Row ${Math.floor(i / size) + 1}:`)
      parts.push(SHAPE_NAMES[grid[i] ?? ''] ?? 'shape')
    }
    return parts.join(' ')
  }, [grid, size])

  return (
    <svg
      role="img"
      aria-label={alt}
      viewBox={`0 0 ${side} ${side}`}
      className="mx-auto block aspect-square w-full max-w-[190px] rounded bg-white"
    >
      {Array.from({ length: grid.length }, (_, i) => {
        const ch = grid[i] ?? 'S'
        const x = (i % size) * cellPx
        const y = Math.floor(i / size) * cellPx
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width={cellPx} height={cellPx} fill="#FFFFFF" stroke="#CAD0E0" strokeWidth="1" />
            {ch === 'S' && <rect x="5" y="5" width="14" height="14" fill="#08765C" />}
            {ch === 'T' && <path d="M12 3L21 20H3Z" fill="#214D9F" />}
            {ch === 'P' && <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" fill="#C54515" />}
            {ch === 'C' && <circle cx="12" cy="12" r="8" fill="#963BC1" />}
          </g>
        )
      })}
    </svg>
  )
}

const CORRECT_AUTO_ADVANCE_MS = 1500
const INCORRECT_AUTO_ADVANCE_MS = 2000

function createAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `ind-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function InductiveChallengeGame() {
  const authContext = useContext(AuthContext)
  const authUserId = authContext ? (authContext.user?.id ?? null) : undefined

  const [savedStats, setSavedStats] = useState<EndlessRunStats>(() =>
    getSavedEndlessStats('inductive-challenge'),
  )
  const [isNewBestScore, setIsNewBestScore] = useState(false)
  const { streakCelebration, clearStreakCelebration, recordCompletionWithStreak } =
    useCompletionStreakCelebration()

  const [selectedDifficulty, setSelectedDifficulty] = useState<InductiveDifficulty>('easy')
  const [phase, setPhase] = useState<RunPhase>('READY')
  useGameFocusModeState(
    phase !== 'READY',
    phase === 'PLAYING' || phase === 'REVIEW',
    'Inductive Challenge',
  )
  const [questionIndex, setQuestionIndex] = useState(0)
  const [selectedPair, setSelectedPair] = useState('')
  const [hintAvailable, setHintAvailable] = useState(true)
  const [hintUsedInCurrentQuestion, setHintUsedInCurrentQuestion] = useState(false)
  const [hintUsedInRun, setHintUsedInRun] = useState(false)
  const [hintClue, setHintClue] = useState<string | null>(null)
  const [hintedChoiceLetter, setHintedChoiceLetter] = useState<string | null>(null)

  const [points, setPoints] = useState(0)
  const [attemptedCount, setAttemptedCount] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [incorrectCount, setIncorrectCount] = useState(0)
  const [hintedQuestionCount, setHintedQuestionCount] = useState(0)

  const [lastFeedback, setLastFeedback] = useState<{
    key: string
    correct: boolean
    points: number
    submittedPair: string
    wrongReasons: Record<string, string>
  } | null>(null)
  const [showIncorrectFlash, setShowIncorrectFlash] = useState(false)
  const [completionStatus, setCompletionStatus] = useState<'time-up' | 'completed-all'>('time-up')
  const [finalElapsedSeconds, setFinalElapsedSeconds] = useState(0)
  const [instructionsOpen, setInstructionsOpen] = useState(false)

  const attemptIdRef = useRef<string>(createAttemptId())
  const finalizedAttemptRef = useRef<string | null>(null)
  const incorrectFlashTimerRef = useRef<number | null>(null)
  const autoAdvanceTimerRef = useRef<number | null>(null)

  const statsRef = useRef({
    points: 0,
    attemptedCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    difficulty: 'easy' as InductiveDifficulty,
  })
  useEffect(() => {
    statsRef.current = {
      points,
      attemptedCount,
      correctCount,
      incorrectCount,
      difficulty: selectedDifficulty,
    }
  }, [attemptedCount, correctCount, incorrectCount, points, selectedDifficulty])

  const clearIncorrectFlashTimer = useCallback(() => {
    if (incorrectFlashTimerRef.current !== null) {
      window.clearTimeout(incorrectFlashTimerRef.current)
      incorrectFlashTimerRef.current = null
    }
    setShowIncorrectFlash(false)
  }, [])

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearIncorrectFlashTimer()
      clearAutoAdvanceTimer()
    }
  }, [clearAutoAdvanceTimer, clearIncorrectFlashTimer])

  const activeLevels = useMemo(
    () => getLevelsForDifficulty(selectedDifficulty),
    [selectedDifficulty],
  )
  const currentQuestion = activeLevels[questionIndex] ?? activeLevels[0]!

  const finalizeRun = useCallback(
    (status: 'time-up' | 'completed-all', elapsedSeconds: number) => {
      const attemptId = attemptIdRef.current
      if (finalizedAttemptRef.current === attemptId) return
      finalizedAttemptRef.current = attemptId
      clearIncorrectFlashTimer()
      clearAutoAdvanceTimer()

      const snapshot = statsRef.current
      const clampedElapsed = Math.max(
        1,
        Math.min(STANDARD_RUN_DURATION_SECONDS, Math.round(elapsedSeconds)),
      )
      const accuracyPercent =
        snapshot.attemptedCount > 0
          ? Math.round((snapshot.correctCount / snapshot.attemptedCount) * 100)
          : 0

      setCompletionStatus(status)
      setFinalElapsedSeconds(clampedElapsed)
      setPhase('FINISHED')

      const outcome = finalizeEndlessRun({
        gameSlug: 'inductive-challenge',
        attemptId,
        score: snapshot.points,
        accuracyPercent,
        levelsCompleted: snapshot.correctCount,
        highestLevelReached: Math.max(1, snapshot.attemptedCount),
        elapsedSeconds: clampedElapsed,
      })

      setSavedStats(outcome.stats)
      setIsNewBestScore(outcome.isNewBestScore)

      recordCompletionWithStreak({
        gameId: 'inductive-challenge',
        gameName: 'Inductive Challenge',
        isCompletedPlay: true,
        completionTimeSeconds: clampedElapsed,
        pointsEarned: snapshot.points,
        playToken: attemptId,
        userId: authUserId,
      })
    },
    [authUserId, clearAutoAdvanceTimer, clearIncorrectFlashTimer, recordCompletionWithStreak],
  )

  const isTimerRunning = (phase === 'PLAYING' || phase === 'REVIEW') && !instructionsOpen

  const timer = useGameTimer({
    durationSeconds: STANDARD_RUN_DURATION_SECONDS,
    isRunning: isTimerRunning,
    onExpire: () => {
      finalizeRun('time-up', STANDARD_RUN_DURATION_SECONDS)
    },
  })

  const elapsedSecondsRef = useRef(timer.elapsedSeconds)
  useEffect(() => {
    elapsedSecondsRef.current = timer.elapsedSeconds
  }, [timer.elapsedSeconds])

  const startNewRun = useCallback(
    (difficulty: InductiveDifficulty = selectedDifficulty) => {
      clearStreakCelebration()
      clearIncorrectFlashTimer()
      clearAutoAdvanceTimer()
      attemptIdRef.current = createAttemptId()
      finalizedAttemptRef.current = null
      statsRef.current = {
        points: 0,
        attemptedCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        difficulty,
      }
      setSelectedDifficulty(difficulty)
      setQuestionIndex(0)
      setSelectedPair('')
      setHintAvailable(true)
      setHintUsedInCurrentQuestion(false)
      setHintUsedInRun(false)
      setHintClue(null)
      setHintedChoiceLetter(null)
      setPoints(0)
      setAttemptedCount(0)
      setCorrectCount(0)
      setIncorrectCount(0)
      setHintedQuestionCount(0)
      setLastFeedback(null)
      setIsNewBestScore(false)
      setFinalElapsedSeconds(0)
      timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
      setPhase('PLAYING')
    },
    [
      clearAutoAdvanceTimer,
      clearIncorrectFlashTimer,
      clearStreakCelebration,
      selectedDifficulty,
      timer,
    ],
  )

  const handleToggleChoice = useCallback(
    (letter: string) => {
      if (phase !== 'PLAYING') return
      const next = toggle(selectedPair, letter)
      setSelectedPair(next)
      if (letter === hintedChoiceLetter && next.includes(letter)) {
        setHintedChoiceLetter(null)
      }
    },
    [hintedChoiceLetter, phase, selectedPair],
  )

  const handleClear = useCallback(() => {
    if (phase !== 'PLAYING') return
    setSelectedPair('')
  }, [phase])

  const handleUseHint = useCallback(() => {
    if (phase !== 'PLAYING' || !hintAvailable || hintUsedInCurrentQuestion) return
    const correctLetters = solve(currentQuestion).split('')
    const targetLetter = correctLetters.find((letter) => !selectedPair.includes(letter)) ?? null
    setHintAvailable(false)
    setHintUsedInCurrentQuestion(true)
    setHintUsedInRun(true)
    setHintedQuestionCount((prev) => prev + 1)
    setHintedChoiceLetter(targetLetter)
    setHintClue(buildHintClue(currentQuestion))
  }, [currentQuestion, hintAvailable, hintUsedInCurrentQuestion, phase, selectedPair])

  const handleSubmit = useCallback(() => {
    if (phase !== 'PLAYING' || selectedPair.length !== 2) return
    const result = mark(currentQuestion, selectedPair, hintUsedInCurrentQuestion)
    const wrongReasons: Record<string, string> = {}
    CHOICE_LETTERS.forEach((letter, idx) => {
      if (!result.key.includes(letter)) {
        const reason = explain(currentQuestion, currentQuestion.g[idx + 2] ?? '')
        if (reason) wrongReasons[letter] = reason
      }
    })

    const nextPoints = points + result.points
    const nextAttempted = attemptedCount + 1
    const nextCorrect = correctCount + (result.correct ? 1 : 0)
    const nextIncorrect = incorrectCount + (result.correct ? 0 : 1)

    statsRef.current = {
      points: nextPoints,
      attemptedCount: nextAttempted,
      correctCount: nextCorrect,
      incorrectCount: nextIncorrect,
      difficulty: selectedDifficulty,
    }

    setPoints(nextPoints)
    setAttemptedCount(nextAttempted)
    setCorrectCount(nextCorrect)
    setIncorrectCount(nextIncorrect)
    setLastFeedback({
      key: result.key,
      correct: result.correct,
      points: result.points,
      submittedPair: selectedPair,
      wrongReasons,
    })
    setPhase('REVIEW')

    if (!result.correct) {
      clearIncorrectFlashTimer()
      setShowIncorrectFlash(true)
      incorrectFlashTimerRef.current = window.setTimeout(() => {
        incorrectFlashTimerRef.current = null
        setShowIncorrectFlash(false)
      }, INCORRECT_AUTO_ADVANCE_MS)
    }

    clearAutoAdvanceTimer()
    const delayMs = result.correct ? CORRECT_AUTO_ADVANCE_MS : INCORRECT_AUTO_ADVANCE_MS
    const currentIdx = questionIndex
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      autoAdvanceTimerRef.current = null
      if (finalizedAttemptRef.current === attemptIdRef.current) return
      clearIncorrectFlashTimer()
      if (currentIdx + 1 >= activeLevels.length) {
        finalizeRun('completed-all', elapsedSecondsRef.current)
        return
      }
      setQuestionIndex(currentIdx + 1)
      setSelectedPair('')
      setHintAvailable(true)
      setHintUsedInCurrentQuestion(false)
      setHintedChoiceLetter(null)
      setHintClue(null)
      setLastFeedback(null)
      setPhase('PLAYING')
    }, delayMs)
  }, [
    activeLevels.length,
    attemptedCount,
    clearAutoAdvanceTimer,
    clearIncorrectFlashTimer,
    correctCount,
    currentQuestion,
    finalizeRun,
    hintUsedInCurrentQuestion,
    incorrectCount,
    phase,
    points,
    questionIndex,
    selectedDifficulty,
    selectedPair,
  ])

  const accuracyPercent = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0
  const difficultyLabel =
    selectedDifficulty === 'easy' ? 'Easy' : selectedDifficulty === 'medium' ? 'Medium' : 'Hard'

  return (
    <div style={getGameAccentStyle('inductive-challenge')} className={GAME_SURFACE_CLASSES.shell}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h1 className="font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-3xl">
                Inductive Challenge
              </h1>
              {phase !== 'READY' && (
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text)] tabular-nums">
                  ROUND {String(questionIndex + 1).padStart(2, '0')} · Q
                  {String(questionIndex + 1).padStart(2, '0')} / {activeLevels.length}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Abstract reasoning · {currentQuestion.n}×{currentQuestion.n} grid
              </span>
              <RoundDifficultyBadge difficulty={selectedDifficulty} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GameTimer
              secondsRemaining={timer.secondsRemaining}
              totalDurationSeconds={STANDARD_RUN_DURATION_SECONDS}
              isActive={isTimerRunning}
            />
            {phase !== 'READY' && (
              <GameScore
                totalScore={points}
                accuracyPercent={accuracyPercent}
                rankedEligible={true}
              />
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

        {phase === 'READY' && (
          <div className="mx-auto max-w-2xl space-y-5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-5 text-center sm:p-8">
            <span
              className="inline-flex items-center gap-1.5 rounded border px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em]"
              style={{
                color: 'var(--game-color)',
                backgroundColor: 'var(--game-color-soft)',
                borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
              }}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>90 questions · 6-minute session</span>
            </span>

            <div className="space-y-2">
              <h2 className="font-display text-3xl font-normal text-[var(--text)] sm:text-4xl">
                Find the shared rule &amp; pick both matching grids
              </h2>
              <p className="mx-auto max-w-xl text-sm leading-6 text-[var(--text-muted)]">
                Study the two example grids on the left, then select the{' '}
                <strong className="font-medium text-[var(--text)]">exact two choices</strong> among
                A, B, C, and D that obey the same rule. Shapes may change between grids. You have
                one hint available on every round.
              </p>
            </div>

            <div
              role="group"
              aria-label="Select difficulty mode"
              className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3"
            >
              {MODE_OPTIONS.map((mode) => {
                const isSelected = selectedDifficulty === mode.id
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-mode-option={mode.id}
                    onClick={() => setSelectedDifficulty(mode.id)}
                    style={
                      isSelected
                        ? {
                            borderColor: 'var(--game-color)',
                            backgroundColor: 'var(--game-color-soft)',
                          }
                        : undefined
                    }
                    className={cn(
                      'flex flex-col justify-between rounded-md border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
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
                            style={{ borderColor: 'var(--game-color)', color: 'var(--game-color)' }}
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
                      {mode.gridSize}×{mode.gridSize} · 30 questions
                    </p>
                  </button>
                )
              })}
            </div>

            {savedStats.totalRuns > 0 && (
              <div className="mx-auto inline-flex flex-wrap items-center justify-center gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-mono text-xs text-[var(--text-muted)]">
                <Trophy
                  className="size-3.5"
                  style={{ color: 'var(--game-color)' }}
                  aria-hidden="true"
                />
                <span>Best score: {savedStats.bestScore} pts</span>
                <span>·</span>
                <span>Runs: {savedStats.totalRuns}</span>
              </div>
            )}

            <GameStartStreakBanner gameId="inductive-challenge" gameTitle="Inductive Challenge" />

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => startNewRun(selectedDifficulty)}
                style={{
                  backgroundColor: 'var(--game-color)',
                  borderColor: 'var(--game-color)',
                  color: '#0B0B0B',
                }}
                className="inline-flex items-center gap-2 rounded-md border px-6 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Play className="size-4" aria-hidden="true" />
                <span>Start game</span>
              </button>
              <Link
                to="/games"
                className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                All games
              </Link>
            </div>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'REVIEW') && (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              {/* EXAMPLES */}
              <section
                aria-label="Example grids"
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4"
              >
                <h2 className="mb-3 text-center font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Examples (follow this rule)
                </h2>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                  {currentQuestion.g.slice(0, 2).map((grid, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-2 text-center"
                    >
                      <p className="mb-1.5 font-mono text-xs font-medium text-[var(--text)]">
                        Example {idx + 1}
                      </p>
                      <InductiveGridSvg grid={grid} size={currentQuestion.n} />
                    </div>
                  ))}
                </div>
              </section>

              {/* CHOICES */}
              <section
                aria-label="Answer choices"
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Choose two matching grids
                  </h2>
                  <span className="font-mono text-[11px] font-medium text-[var(--text)] tabular-nums">
                    Selected: {selectedPair.length}/2
                    {selectedPair.length > 0 ? ` (${selectedPair.split('').join(' + ')})` : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {CHOICE_LETTERS.map((letter, idx) => {
                    const grid = currentQuestion.g[idx + 2] ?? ''
                    const isSelected = selectedPair.includes(letter)
                    const isHintedChoice = phase === 'PLAYING' && hintedChoiceLetter === letter
                    const isCorrectAnswer =
                      phase === 'REVIEW' && lastFeedback?.key.includes(letter) === true
                    const isWrongSelection = phase === 'REVIEW' && isSelected && !isCorrectAnswer

                    return (
                      <button
                        key={letter}
                        type="button"
                        data-choice={letter}
                        data-hinted={isHintedChoice ? 'true' : undefined}
                        data-feedback-state={
                          phase === 'REVIEW'
                            ? isCorrectAnswer
                              ? 'correct'
                              : isWrongSelection
                                ? showIncorrectFlash
                                  ? 'incorrect-flash'
                                  : 'incorrect'
                                : 'neutral'
                            : isSelected
                              ? 'selected'
                              : 'idle'
                        }
                        aria-pressed={isSelected}
                        aria-label={`Choice ${letter}${isSelected ? ', selected' : ''}${
                          isHintedChoice ? ', hinted match' : ''
                        }${
                          phase === 'REVIEW'
                            ? isCorrectAnswer
                              ? ', correct match'
                              : isWrongSelection
                                ? ', incorrect selection'
                                : ', does not match'
                            : ''
                        }`}
                        disabled={phase === 'REVIEW'}
                        onClick={() => handleToggleChoice(letter)}
                        className={cn(
                          'rounded-md border-2 p-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-default sm:p-2.5',
                          isHintedChoice
                            ? isSelected
                              ? 'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/70 animate-pulse motion-reduce:animate-none'
                              : 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/70 animate-pulse motion-reduce:animate-none'
                            : phase === 'PLAYING' && isSelected
                              ? 'border-[var(--game-color)] bg-[var(--game-color-soft)]'
                              : phase === 'PLAYING'
                                ? 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]'
                                : isCorrectAnswer
                                  ? 'border-emerald-500 bg-emerald-500/15'
                                  : isWrongSelection
                                    ? showIncorrectFlash
                                      ? 'border-red-500 bg-red-500/20 ring-2 ring-red-500/60'
                                      : 'border-red-500/70 bg-red-500/10'
                                    : 'border-[var(--border)] bg-[var(--surface)] opacity-80',
                        )}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-1 font-mono text-xs font-semibold text-[var(--text)]">
                          <span>{letter}</span>
                          {phase === 'PLAYING' && isHintedChoice && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] uppercase tracking-wider text-emerald-400">
                              <Sparkles className="size-3" aria-hidden="true" />
                              {isSelected ? 'Selected' : 'Hint'}
                            </span>
                          )}
                          {phase === 'PLAYING' && !isHintedChoice && isSelected && (
                            <span
                              className="text-[10px] uppercase tracking-wider"
                              style={{ color: 'var(--game-color)' }}
                            >
                              Selected
                            </span>
                          )}
                          {phase === 'REVIEW' && isCorrectAnswer && (
                            <span className="text-[10px] uppercase tracking-wider text-emerald-400">
                              Match
                            </span>
                          )}
                          {phase === 'REVIEW' && isWrongSelection && (
                            <span className="text-[10px] uppercase tracking-wider text-red-400">
                              Incorrect
                            </span>
                          )}
                        </div>
                        <InductiveGridSvg grid={grid} size={currentQuestion.n} />
                      </button>
                    )
                  })}
                </div>
              </section>
            </div>

            {/* HINT CLUE */}
            {hintClue && phase === 'PLAYING' && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-xs text-[var(--warning)]"
              >
                <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Hint:</strong> {hintClue}{' '}
                  <span className="opacity-85">
                    (This question earns 0 pts, but a correct answer still counts toward accuracy.)
                  </span>
                </div>
              </div>
            )}

            {/* FEEDBACK */}
            {phase === 'REVIEW' && lastFeedback && (
              <div
                role="status"
                aria-live="polite"
                className={cn(
                  'space-y-2 rounded-lg border px-4 py-3 text-xs',
                  lastFeedback.correct
                    ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--text)]'
                    : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--text)]',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-sm font-semibold">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5',
                      lastFeedback.correct ? 'text-[var(--success)]' : 'text-[var(--danger)]',
                    )}
                  >
                    {lastFeedback.correct ? (
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                    ) : (
                      <XCircle className="size-4" aria-hidden="true" />
                    )}
                    <span>
                      {lastFeedback.correct ? 'Correct!' : 'Incorrect'} — Answer:{' '}
                      {lastFeedback.key.split('').join(' + ')}
                    </span>
                  </span>
                  <span className="tabular-nums">+{lastFeedback.points} pts</span>
                </div>
                <p className="leading-5">
                  <strong className="font-semibold">Shared rule:</strong>{' '}
                  {currentQuestion.t.map((entry) => entry[1]).join(' ')}
                </p>
                <ul className="space-y-1 text-[var(--text-muted)]">
                  {CHOICE_LETTERS.filter((letter) => !lastFeedback.key.includes(letter)).map(
                    (letter) => (
                      <li key={letter}>
                        <strong className="text-[var(--text)]">{letter}:</strong>{' '}
                        {lastFeedback.wrongReasons[letter]}
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}

            {/* CONTROLS */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                {phase === 'PLAYING' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleClear}
                      disabled={selectedPair.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                    >
                      Clear
                    </button>

                    <button
                      type="button"
                      onClick={handleUseHint}
                      disabled={!hintAvailable}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--warning-border)] hover:text-[var(--warning)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                    >
                      <Lightbulb className="size-3.5" aria-hidden="true" />
                      <span>HINT — {hintAvailable ? '1' : '0'} AVAILABLE</span>
                    </button>
                  </>
                ) : (
                  <p className="font-mono text-xs font-medium text-[var(--text-muted)]">
                    {questionIndex + 1 >= activeLevels.length
                      ? 'Finishing run...'
                      : 'Advancing to next question...'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {phase === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={selectedPair.length !== 2}
                    style={
                      selectedPair.length === 2
                        ? {
                            backgroundColor: 'var(--game-color)',
                            borderColor: 'var(--game-color)',
                            color: '#0B0B0B',
                          }
                        : undefined
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-45"
                  >
                    Submit ({selectedPair.length}/2)
                  </button>
                )}

                <Link
                  to="/games"
                  className="inline-flex items-center rounded-md px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  All games
                </Link>
              </div>
            </div>
          </div>
        )}

        {phase === 'FINISHED' && (
          <div
            role="dialog"
            aria-label="Inductive Challenge results"
            className="mx-auto max-w-xl space-y-5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 text-center sm:p-8"
          >
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {completionStatus === 'completed-all' ? 'All 30 questions completed' : 'Time is up'}
              </p>
              <h2 className="font-display text-3xl font-normal text-[var(--text)]">
                {difficultyLabel} Run Complete
              </h2>
              {isNewBestScore && (
                <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                  New personal best!
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono sm:grid-cols-4">
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Score
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text)]">
                  {points}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Accuracy
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text)]">
                  {accuracyPercent}%
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Correct
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--success)]">
                  {correctCount}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Incorrect
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--danger)]">
                  {incorrectCount}
                </p>
              </div>
            </div>

            <div className="space-y-1 text-xs text-[var(--text-muted)]">
              <p>
                Difficulty: <strong className="text-[var(--text)]">{difficultyLabel}</strong> ·
                Attempted: <strong className="text-[var(--text)]">{attemptedCount}</strong> /{' '}
                {activeLevels.length} · Time:{' '}
                <strong className="text-[var(--text)]">
                  {formatDurationSeconds(finalElapsedSeconds)}
                </strong>
              </p>
              <p>
                Hint used:{' '}
                <strong className="text-[var(--text)]">
                  {hintUsedInRun
                    ? `Yes (${hintedQuestionCount} ${hintedQuestionCount === 1 ? 'question' : 'questions'})`
                    : 'No'}
                </strong>
              </p>
              {streakCelebration && (
                <p className="pt-1 font-medium text-[var(--accent-text)]">
                  {streakCelebration.milestoneLabel ??
                    `Streak active: ${streakCelebration.overallCurrentStreak} day${streakCelebration.overallCurrentStreak === 1 ? '' : 's'}`}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => startNewRun(selectedDifficulty)}
                style={{
                  backgroundColor: 'var(--game-color)',
                  borderColor: 'var(--game-color)',
                  color: '#0B0B0B',
                }}
                className="inline-flex items-center gap-2 rounded-md border px-6 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>Play again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearStreakCelebration()
                  clearIncorrectFlashTimer()
                  clearAutoAdvanceTimer()
                  setHintedChoiceLetter(null)
                  setHintClue(null)
                  timer.resetTimer(STANDARD_RUN_DURATION_SECONDS)
                  setPhase('READY')
                }}
                className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Change difficulty
              </button>
            </div>
          </div>
        )}
      </div>

      <GameInstructions
        open={instructionsOpen}
        title="Inductive Challenge Rules"
        onClose={() => setInstructionsOpen(false)}
      >
        <p>
          Compare the two example grids and select the{' '}
          <strong className="text-[var(--text)]">two matching answer grids</strong> among A, B, C,
          and D. Shapes may change between grids — focus on the underlying structural rule.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Four shapes:</strong> Triangle (T), Square (S), Circle (C), and Plus (P).
          </li>
          <li>
            <strong>Selection:</strong> Pick exactly two distinct choices (order does not matter).
            Click a selected choice again to remove it, or use Clear.
          </li>
          <li>
            <strong>6-minute run:</strong> The countdown runs continuously across all 30 questions
            in your selected mode (Easy 3×3, Medium 5×5, or Hard 6×6).
          </li>
          <li>
            <strong>One hint per round:</strong> Correct unaided answers earn{' '}
            <strong>+10 pts</strong>. A hinted question earns <strong>0 pts</strong>, though a
            correct answer still counts toward accuracy.
          </li>
        </ul>
      </GameInstructions>
    </div>
  )
}
