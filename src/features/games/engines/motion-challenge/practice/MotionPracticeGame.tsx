import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  ArrowLeft,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  RotateCcw,
  SkipForward,
  Trophy,
  Undo2,
  Wand2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { useGameFocusModeState } from '@/features/games/context/gameFocusMode'
import { MotionBoard } from '@/features/games/engines/motion-challenge/MotionBoard'
import {
  applyMotionMove,
  boardsEqual,
  cloneMotionBoard,
  isBoardSolved,
} from '@/features/games/engines/motion-challenge/engine'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import type { MotionBoardState, MotionMove } from '@/features/games/engines/motion-challenge/types'
import { cn } from '@/lib/utils/cn'
import { formatDurationSeconds } from '@/lib/utils/formatTime'
import rawBank from './motion-bank.txt?raw'
import {
  formatRecord,
  moves as getLegalBankMoves,
  readBank,
  score as scorePracticeMoves,
  solve as solveBankPosition,
  tier,
  type FormattedMotionRecord,
  type MotionBankRecord,
} from './motion.mjs'

type PracticeSet = 'campaign' | 'originals' | 'screenshots'
type PracticePhase = 'active' | 'demo' | 'review'

const PRACTICE_SOLVE_STEP_MS = 550
const DIRECTION_NAMES: Record<string, string> = {
  U: 'up',
  D: 'down',
  L: 'left',
  R: 'right',
}

interface ParsedPracticeBank {
  readonly all: readonly MotionBankRecord[]
  readonly campaign: readonly MotionBankRecord[]
  readonly originals: readonly MotionBankRecord[]
  readonly screenshots: readonly MotionBankRecord[]
  readonly byId: ReadonlyMap<string, MotionBankRecord>
}

let cachedBank: ParsedPracticeBank | null = null

function getPracticeBank(): ParsedPracticeBank {
  if (cachedBank) return cachedBank
  const all = readBank(rawBank)
  const campaign = all.slice(0, 180)
  const originals = all.slice(180, 192)
  const screenshots = all.slice(192)
  const byId = new Map<string, MotionBankRecord>()
  for (const record of all) byId.set(record.id, record)
  cachedBank = { all, campaign, originals, screenshots, byId }
  return cachedBank
}

function getStoragePrefix(playerId: string): string {
  return `az.motion.180.v2.${playerId}.`
}

function readProgress(playerId: string, suffix: string): string | null {
  try {
    return window.localStorage.getItem(getStoragePrefix(playerId) + suffix)
  } catch {
    return null
  }
}

function writeProgress(playerId: string, suffix: string, value: string): void {
  try {
    window.localStorage.setItem(getStoragePrefix(playerId) + suffix, value)
  } catch {
    // Ignore storage quota/private-mode errors safely.
  }
}

function boardToBankPos(record: MotionBankRecord, board: MotionBoardState): number[] {
  const byBlockId = new Map(board.blocks.map((b) => [b.id, b]))
  return record.pieces.map((piece, idx) => {
    if (idx === 0) return board.ball.row * 6 + board.ball.col
    const block = byBlockId.get(piece.c)
    return block ? block.row * 6 + block.col : piece.first
  })
}

function getRecordSet(id: string): PracticeSet {
  if (id.startsWith('V')) return 'originals'
  if (id.startsWith('S')) return 'screenshots'
  return 'campaign'
}

function getRecordLabel(record: MotionBankRecord): string {
  if (record.id.startsWith('S')) return `${record.id} · Screenshot · ${record.m}m`
  if (record.id.startsWith('V')) return `${record.id} · Original · ${record.m}m`
  const num = Number(record.id.slice(1))
  return `${record.id} · ${tier(num)} · ${record.m}m`
}

function describeMoveToken(token: string): string {
  const piece = token[0] === 'o' ? 'the red ball' : `block ${token[0]}`
  const dir = DIRECTION_NAMES[token[1] ?? ''] ?? ''
  const dist = Number(token.slice(2)) || 1
  return `Move ${piece} ${dir} ${dist} ${dist === 1 ? 'cell' : 'cells'} (${token}).`
}

function countSolvedInCampaign(playerId: string, campaign: readonly MotionBankRecord[]): number {
  let count = 0
  for (const record of campaign) {
    const val = Number(readProgress(playerId, `best.${record.id}`))
    if (Number.isFinite(val) && val > 0) count += 1
  }
  return count
}

export interface MotionPracticeGameProps {
  readonly playerId: string
}

export function MotionPracticeGame({ playerId }: MotionPracticeGameProps) {
  const bank = useMemo(() => getPracticeBank(), [])
  const solveTimerRef = useRef<number | null>(null)
  const stopwatchStartRef = useRef<number | null>(null)

  const initialRecord = useMemo(() => {
    const savedLast = readProgress(playerId, 'last')
    if (savedLast) {
      const match = bank.byId.get(savedLast)
      if (match) return match
    }
    return bank.campaign[0]!
  }, [bank, playerId])

  const [currentRecord, setCurrentRecord] = useState<MotionBankRecord>(initialRecord)
  const formatted: FormattedMotionRecord = useMemo(
    () => formatRecord(currentRecord),
    [currentRecord],
  )

  const [board, setBoard] = useState<MotionBoardState>(() =>
    cloneMotionBoard(formatted.initialBoard),
  )
  const [history, setHistory] = useState<MotionBoardState[]>([])
  const [phase, setPhase] = useState<PracticePhase>('active')
  const [hintUsed, setHintUsed] = useState(false)
  const [hintMove, setHintMove] = useState<MotionMove | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [demoStep, setDemoStep] = useState(0)
  const [statusMessage, setStatusMessage] = useState(
    'Slide the red ball to the goal. Each straight slide counts as one move.',
  )
  const [lastResult, setLastResult] = useState<{
    outcome: 'solved' | 'skipped' | 'shown'
    moves: number
    points: number
  } | null>(null)
  const [solvedCampaignCount, setSolvedCampaignCount] = useState(() =>
    countSolvedInCampaign(playerId, bank.campaign),
  )

  useGameFocusModeState(true, phase === 'active' && history.length > 0, 'Motion Challenge Practice')

  const clearSolveTimer = useCallback(() => {
    if (solveTimerRef.current !== null) {
      window.clearTimeout(solveTimerRef.current)
      solveTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearSolveTimer()
  }, [clearSolveTimer])

  // Stopwatch ticks only while a puzzle is active and has started.
  useEffect(() => {
    if (phase !== 'active' || stopwatchStartRef.current === null) return
    const interval = window.setInterval(() => {
      if (stopwatchStartRef.current !== null) {
        setElapsedSeconds(Math.floor((Date.now() - stopwatchStartRef.current) / 1000))
      }
    }, 250)
    return () => window.clearInterval(interval)
  }, [phase, history.length])

  const loadRecord = useCallback(
    (next: MotionBankRecord, preserveHint = false) => {
      clearSolveTimer()
      const nextFormatted = formatRecord(next)
      setCurrentRecord(next)
      if (next.id.startsWith('L')) {
        writeProgress(playerId, 'last', next.id)
      }
      setBoard(cloneMotionBoard(nextFormatted.initialBoard))
      setHistory([])
      setPhase('active')
      if (!preserveHint) {
        setHintUsed(false)
      }
      setHintMove(null)
      stopwatchStartRef.current = null
      setElapsedSeconds(0)
      setDemoStep(0)
      setLastResult(null)
      setStatusMessage('Slide the red ball to the goal. Each straight slide counts as one move.')
    },
    [clearSolveTimer, playerId],
  )

  const activeSet = getRecordSet(currentRecord.id)
  const activeList =
    activeSet === 'originals'
      ? bank.originals
      : activeSet === 'screenshots'
        ? bank.screenshots
        : bank.campaign
  const activeIndex = activeList.findIndex((r) => r.id === currentRecord.id)
  const isLastInSet = activeIndex >= activeList.length - 1
  const bestMoves = Number(readProgress(playerId, `best.${currentRecord.id}`))
  const hasBest = Number.isFinite(bestMoves) && bestMoves > 0

  const handleMove = useCallback(
    (move: MotionMove) => {
      if (phase !== 'active') return
      const result = applyMotionMove(board, move)
      if (!result.moved || boardsEqual(result.board, board)) return
      const nextBoard = result.board

      if (stopwatchStartRef.current === null) {
        stopwatchStartRef.current = Date.now()
      }

      const nextHistory = [...history, cloneMotionBoard(board)]
      setHistory(nextHistory)
      setBoard(nextBoard)
      setHintMove(null)

      if (isBoardSolved(nextBoard)) {
        const finalElapsed =
          stopwatchStartRef.current !== null
            ? Math.floor((Date.now() - stopwatchStartRef.current) / 1000)
            : elapsedSeconds
        setElapsedSeconds(finalElapsed)
        stopwatchStartRef.current = null

        const used = nextHistory.length
        const pts = scorePracticeMoves(used, currentRecord.m, false)
        const existingBest = Number(readProgress(playerId, `best.${currentRecord.id}`))
        const nextBest =
          Number.isFinite(existingBest) && existingBest > 0 ? Math.min(existingBest, used) : used
        writeProgress(playerId, `best.${currentRecord.id}`, String(nextBest))
        if (currentRecord.id.startsWith('L')) {
          setSolvedCampaignCount(countSolvedInCampaign(playerId, bank.campaign))
        }

        setPhase('review')
        setLastResult({ outcome: 'solved', moves: used, points: pts })
        setStatusMessage(
          `Solved in ${used} ${used === 1 ? 'move' : 'moves'} (target ${currentRecord.m}). +${pts} pts.`,
        )
      } else {
        setStatusMessage(`Move ${nextHistory.length} recorded.`)
      }
    },
    [
      bank.campaign,
      board,
      currentRecord.id,
      currentRecord.m,
      elapsedSeconds,
      history,
      phase,
      playerId,
    ],
  )

  const handleBallPathMove = useCallback(
    (pathMoves: readonly MotionMove[]) => {
      if (phase !== 'active' || pathMoves.length === 0) return
      let working = board
      const addedHistory: MotionBoardState[] = []
      let solved = false

      for (const move of pathMoves) {
        const result = applyMotionMove(working, move)
        if (!result.moved || boardsEqual(result.board, working)) break
        addedHistory.push(cloneMotionBoard(working))
        working = result.board
        if (isBoardSolved(working)) {
          solved = true
          break
        }
      }

      if (addedHistory.length === 0) return
      if (stopwatchStartRef.current === null) {
        stopwatchStartRef.current = Date.now()
      }

      const nextHistory = [...history, ...addedHistory]
      setHistory(nextHistory)
      setBoard(working)
      setHintMove(null)

      if (solved) {
        const finalElapsed =
          stopwatchStartRef.current !== null
            ? Math.floor((Date.now() - stopwatchStartRef.current) / 1000)
            : elapsedSeconds
        setElapsedSeconds(finalElapsed)
        stopwatchStartRef.current = null

        const used = nextHistory.length
        const pts = scorePracticeMoves(used, currentRecord.m, false)
        const existingBest = Number(readProgress(playerId, `best.${currentRecord.id}`))
        const nextBest =
          Number.isFinite(existingBest) && existingBest > 0 ? Math.min(existingBest, used) : used
        writeProgress(playerId, `best.${currentRecord.id}`, String(nextBest))
        if (currentRecord.id.startsWith('L')) {
          setSolvedCampaignCount(countSolvedInCampaign(playerId, bank.campaign))
        }

        setPhase('review')
        setLastResult({ outcome: 'solved', moves: used, points: pts })
        setStatusMessage(
          `Solved in ${used} ${used === 1 ? 'move' : 'moves'} (target ${currentRecord.m}). +${pts} pts.`,
        )
      } else {
        setStatusMessage(
          `${addedHistory.length} straight ${addedHistory.length === 1 ? 'slide' : 'slides'} recorded.`,
        )
      }
    },
    [
      bank.campaign,
      board,
      currentRecord.id,
      currentRecord.m,
      elapsedSeconds,
      history,
      phase,
      playerId,
    ],
  )

  const handleUndo = useCallback(() => {
    if (phase !== 'active' || history.length === 0) return
    const previous = history[history.length - 1]!
    setHistory((prev) => prev.slice(0, -1))
    setBoard(previous)
    setHintMove(null)
    setStatusMessage('Last slide undone.')
  }, [history, phase])

  const handleRestart = useCallback(() => {
    loadRecord(currentRecord, true)
  }, [currentRecord, loadRecord])

  const handleHint = useCallback(() => {
    if (phase !== 'active') return
    const pos = boardToBankPos(currentRecord, board)
    const path = solveBankPosition(currentRecord, pos)
    if (!path || path.length === 0) {
      setStatusMessage('No route found within the search limit. Try Undo or Restart.')
      return
    }
    const token = path[0]!
    const candidate = getLegalBankMoves(currentRecord, pos).find((m) => m.code === token)
    if (!candidate) {
      setStatusMessage('No legal hint move available. Try Undo or Restart.')
      return
    }
    const toRow = Math.floor(candidate.to / 6)
    const toCol = candidate.to % 6
    const move: MotionMove =
      candidate.j === 0
        ? { kind: 'ball', toRow, toCol }
        : { kind: 'block', blockId: token[0]!, toRow, toCol }

    setHintUsed(true)
    setHintMove(move)
    setStatusMessage(`Hint: ${describeMoveToken(token)} (${path.length} moves from here).`)
  }, [board, currentRecord, phase])

  const handleSkip = useCallback(() => {
    if (phase !== 'active') return
    clearSolveTimer()
    stopwatchStartRef.current = null
    setHintMove(null)
    setPhase('review')
    setLastResult({ outcome: 'skipped', moves: history.length, points: 0 })
    setStatusMessage('Skipped. 0 pts — previous best unchanged.')
  }, [clearSolveTimer, history.length, phase])

  const handleSolve = useCallback(() => {
    if (phase !== 'active') return
    clearSolveTimer()
    stopwatchStartRef.current = null
    setHintMove(null)
    setPhase('demo')
    setHistory([])
    setDemoStep(0)

    let working = cloneMotionBoard(formatted.initialBoard)
    setBoard(working)
    setStatusMessage('Showing the verified shortest solution from the start...')

    const steps = formatted.solutionPath
    const playStep = (index: number) => {
      if (index >= steps.length) {
        setPhase('review')
        setLastResult({ outcome: 'shown', moves: steps.length, points: 0 })
        setStatusMessage(`Solution shown (${steps.length} moves). 0 pts — best unchanged.`)
        return
      }
      solveTimerRef.current = window.setTimeout(() => {
        const move = steps[index]!
        const result = applyMotionMove(working, move)
        if (result.moved) working = result.board
        setBoard(working)
        setDemoStep(index + 1)
        const token = currentRecord.answer[index] ?? ''
        setStatusMessage(`Step ${index + 1} / ${steps.length}${token ? ` · ${token}` : ''}`)
        playStep(index + 1)
      }, PRACTICE_SOLVE_STEP_MS)
    }
    playStep(0)
  }, [clearSolveTimer, currentRecord.answer, formatted.initialBoard, formatted.solutionPath, phase])

  const handleNext = useCallback(() => {
    const nextRecord = isLastInSet ? activeList[0]! : activeList[activeIndex + 1]!
    loadRecord(nextRecord, false)
  }, [activeIndex, activeList, isLastInSet, loadRecord])

  const difficultyLabel = currentRecord.id.startsWith('S')
    ? 'Screenshot Ref'
    : currentRecord.id.startsWith('V')
      ? 'Saved Original'
      : tier(Number(currentRecord.id.slice(1)))

  const displayedMoves = phase === 'demo' ? demoStep : history.length

  return (
    <div style={getGameAccentStyle('motion-challenge')} className={GAME_SURFACE_CLASSES.shell}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)] sm:text-3xl">
                Motion Challenge
              </h1>
              <span
                className="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{
                  color: 'var(--game-color)',
                  backgroundColor: 'var(--game-color-soft)',
                  borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
                }}
              >
                Practice · 180 Levels
              </span>
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
              {currentRecord.id} · {difficultyLabel}
              {currentRecord.id.startsWith('L') && currentRecord.p === -1 && ' · Refreshed'}
              {currentRecord.id.startsWith('S') && ` · Printed target ${currentRecord.p}`}
              {` · Solved ${solvedCampaignCount}/180`}
            </p>
          </div>

          <Link
            to="/games/motion-challenge"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to timed mode</span>
          </Link>
        </div>

        {/* Set selector & quick jump bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => loadRecord(bank.campaign[0]!, false)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors',
                currentRecord.id === 'L001'
                  ? 'border-[var(--game-color)] bg-[var(--game-color-soft)] text-[var(--text)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              <Layers className="size-3" aria-hidden="true" />
              <span>Level 001</span>
            </button>
            <button
              type="button"
              onClick={() => loadRecord(bank.campaign[80]!, false)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors',
                currentRecord.id === 'L081'
                  ? 'border-[var(--game-color)] bg-[var(--game-color-soft)] text-[var(--text)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              <span>Start at 081</span>
            </button>
            <button
              type="button"
              onClick={() => loadRecord(bank.originals[0]!, false)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors',
                activeSet === 'originals'
                  ? 'border-[var(--game-color)] bg-[var(--game-color-soft)] text-[var(--text)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              <Archive className="size-3" aria-hidden="true" />
              <span>Originals (12)</span>
            </button>
            <button
              type="button"
              onClick={() => loadRecord(bank.screenshots[0]!, false)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors',
                activeSet === 'screenshots'
                  ? 'border-[var(--game-color)] bg-[var(--game-color-soft)] text-[var(--text)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              <ImageIcon className="size-3" aria-hidden="true" />
              <span>Screenshots (71)</span>
            </button>
          </div>

          <select
            aria-label="Select practice level"
            value={currentRecord.id}
            onChange={(e) => {
              const target = bank.byId.get(e.target.value)
              if (target) loadRecord(target, false)
            }}
            className="h-9 max-w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 font-mono text-xs text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <optgroup label="Campaign (L001–L180)">
              {bank.campaign.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {getRecordLabel(rec)}
                </option>
              ))}
            </optgroup>
            <optgroup label="Saved Originals (V009–V078)">
              {bank.originals.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {getRecordLabel(rec)}
                </option>
              ))}
            </optgroup>
            <optgroup label="Screenshot References (S01–S71)">
              {bank.screenshots.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {getRecordLabel(rec)}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* HUD Stats */}
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-2 font-mono text-xs tabular-nums">
          <span>
            Moves: <strong className="text-[var(--text)]">{displayedMoves}</strong>
          </span>
          <span className="text-[var(--border-strong)]">|</span>
          <span>
            Target: <strong className="text-[var(--accent-text)]">{currentRecord.m}</strong>
          </span>
          <span className="text-[var(--border-strong)]">|</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <time className="text-[var(--text)]">{formatDurationSeconds(elapsedSeconds)}</time>
          </span>
          {hasBest && (
            <>
              <span className="text-[var(--border-strong)]">|</span>
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Trophy className="size-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                Best: <strong className="text-[var(--text)]">{bestMoves}</strong>
              </span>
            </>
          )}
        </div>

        {/* Original AptiZaro MotionBoard */}
        <div className="mx-auto flex w-full max-w-[440px] justify-center">
          <MotionBoard
            board={board}
            lifecycle={phase === 'active' ? 'ACTIVE' : 'SCORED'}
            isSolving={phase === 'demo'}
            hintMove={hintMove}
            levelKey={currentRecord.id}
            onMove={handleMove}
            onBallPathMove={handleBallPathMove}
          />
        </div>

        {/* Status / result banner */}
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'rounded-md border px-3.5 py-2.5 text-center text-xs',
            lastResult?.outcome === 'solved'
              ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
              : lastResult?.outcome === 'skipped' || lastResult?.outcome === 'shown'
                ? 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--text)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]',
          )}
        >
          <p className="font-medium">{statusMessage}</p>
          {hintUsed && phase === 'active' && (
            <p className="mt-0.5 text-[11px] opacity-80">
              Hint used on this board (hints do not reduce practice score).
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {phase === 'active' ? (
              <>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] disabled:pointer-events-none disabled:opacity-45"
                >
                  <Undo2 className="size-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={handleHint}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--warning-border)] hover:text-[var(--warning)]"
                >
                  <Lightbulb className="size-3.5" aria-hidden="true" />
                  <span>Hint</span>
                </button>
                <button
                  type="button"
                  onClick={handleSolve}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-hover)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <Wand2 className="size-3.5" aria-hidden="true" />
                  <span>Solve (0 pts)</span>
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"
                >
                  <SkipForward className="size-3.5" aria-hidden="true" />
                  <span>Skip</span>
                </button>
              </>
            ) : phase === 'review' ? (
              <button
                type="button"
                onClick={handleNext}
                style={{
                  backgroundColor: 'var(--game-color)',
                  borderColor: 'var(--game-color)',
                  color: '#0B0B0B',
                }}
                className="inline-flex items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90"
              >
                <span>{isLastInSet ? 'Play set again' : 'Next level'}</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleRestart}
            disabled={phase === 'demo'}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] disabled:pointer-events-none disabled:opacity-45"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Restart</span>
          </button>
        </div>
      </div>
    </div>
  )
}
