import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ArrowUpDown } from 'lucide-react'
import {
  applyMotionMove,
  cloneMotionBoard,
  getBallSlideRange,
  getBlockSlideRange,
  isInBounds,
} from '@/features/games/engines/motion-challenge/engine'
import {
  MOTION_GRID_SIZE,
  type MotionBlock,
  type MotionBlockColor,
  type MotionBoardState,
  type MotionCoordinate,
  type MotionMove,
  type MotionSlideRange,
} from '@/features/games/engines/motion-challenge/types'
import type { GameLifecycleState } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface MotionSoundHooks {
  onSlide?: () => void
  onThud?: () => void
  onWin?: () => void
}

const NOOP_MOTION_SOUND_HOOKS: MotionSoundHooks = {
  onSlide: () => {},
  onThud: () => {},
  onWin: () => {},
}

export interface MotionBoardProps {
  board: MotionBoardState
  lifecycle: GameLifecycleState
  isSolving: boolean
  hintMove?: MotionMove | null
  levelKey?: string
  soundHooks?: MotionSoundHooks
  onMove: (move: MotionMove) => void
  onBallPathMove?: (moves: readonly MotionMove[]) => void
  onInvalidAttempt?: (kind: 'rock' | 'blocked-drag' | 'blocked-key') => void
}

const GRID_GAP_PX = 6
const FALLBACK_STEP_PX = 54

const BLOCK_COLOR_CLASSES: Record<MotionBlockColor, string> = {
  blue: 'az-motion-color-blue',
  orange: 'az-motion-color-orange',
  emerald: 'az-motion-color-emerald',
  violet: 'az-motion-color-violet',
  amber: 'az-motion-color-amber',
  cyan: 'az-motion-color-cyan',
}

interface RockFormation {
  id: string
  row: number
  col: number
  widthCells: number
  heightCells: number
  cellKeys: string[]
}

interface BoardMetrics {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  cellPx: number
  stepPx: number
}

interface RefDragSession {
  targetType: 'ball' | 'block'
  blockId?: string
  blockLength: number
  orientation?: 'horizontal' | 'vertical'
  pointerId: number
  startX: number
  startY: number
  originCenterX: number
  originCenterY: number
  startRow: number
  startCol: number
  metrics: BoardMetrics
  range: MotionSlideRange
  virtualBoard: MotionBoardState
  pathCells: MotionCoordinate[]
  offsetX: number
  offsetY: number
  attemptedBlockedCell: MotionCoordinate | null
  element: HTMLButtonElement
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function buildRestTransform(col: number, row: number): string {
  return `translate3d(calc(${col} * var(--motion-step)), calc(${row} * var(--motion-step)), 0)`
}

function buildDragTransform(
  startCol: number,
  startRow: number,
  offsetX: number,
  offsetY: number,
): string {
  return `translate3d(calc(${startCol} * var(--motion-step) + ${offsetX}px), calc(${startRow} * var(--motion-step) + ${offsetY}px), 0)`
}

/**
 * Compresses a contiguous orthogonal cell trail into minimal straight-line MotionMove segments.
 */
function compressBallPathToMoves(pathCells: readonly MotionCoordinate[]): MotionMove[] {
  if (pathCells.length < 2) return []

  const moves: MotionMove[] = []
  let segmentAxis: 'horizontal' | 'vertical' | null = null

  for (let i = 1; i < pathCells.length; i += 1) {
    const prev = pathCells[i - 1]!
    const curr = pathCells[i]!
    const axis: 'horizontal' | 'vertical' = curr.row === prev.row ? 'horizontal' : 'vertical'

    if (axis !== segmentAxis) {
      moves.push({ kind: 'ball', toRow: curr.row, toCol: curr.col })
      segmentAxis = axis
    } else {
      moves[moves.length - 1] = { kind: 'ball', toRow: curr.row, toCol: curr.col }
    }
  }

  return moves
}

/**
 * Groups contiguous orthogonal wall cells into single-cell or multi-cell rock slabs
 * so adjacent walls render as unified chiseled rock formations.
 */
function buildRockFormations(walls: readonly MotionCoordinate[]): RockFormation[] {
  const remaining = new Map<string, MotionCoordinate>()
  for (const wall of walls) {
    remaining.set(`${wall.row},${wall.col}`, wall)
  }

  const sorted = [...walls].sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col))
  const formations: RockFormation[] = []

  for (const wall of sorted) {
    const startKey = `${wall.row},${wall.col}`
    if (!remaining.has(startKey)) continue

    let hLen = 1
    while (remaining.has(`${wall.row},${wall.col + hLen}`)) {
      hLen += 1
    }

    let vLen = 1
    while (remaining.has(`${wall.row + vLen},${wall.col}`)) {
      vLen += 1
    }

    if (hLen >= vLen && hLen > 1) {
      const cellKeys: string[] = []
      for (let i = 0; i < hLen; i += 1) {
        const key = `${wall.row},${wall.col + i}`
        remaining.delete(key)
        cellKeys.push(key)
      }
      formations.push({
        id: `rock-h-${wall.row}-${wall.col}`,
        row: wall.row,
        col: wall.col,
        widthCells: hLen,
        heightCells: 1,
        cellKeys,
      })
    } else if (vLen > 1) {
      const cellKeys: string[] = []
      for (let i = 0; i < vLen; i += 1) {
        const key = `${wall.row + i},${wall.col}`
        remaining.delete(key)
        cellKeys.push(key)
      }
      formations.push({
        id: `rock-v-${wall.row}-${wall.col}`,
        row: wall.row,
        col: wall.col,
        widthCells: 1,
        heightCells: vLen,
        cellKeys,
      })
    } else {
      remaining.delete(startKey)
      formations.push({
        id: `rock-s-${wall.row}-${wall.col}`,
        row: wall.row,
        col: wall.col,
        widthCells: 1,
        heightCells: 1,
        cellKeys: [startKey],
      })
    }
  }

  return formations
}

const WIN_PARTICLES = [
  { px: '0px', py: '-30px', color: '#4ADE80' },
  { px: '22px', py: '-22px', color: '#38BDF8' },
  { px: '30px', py: '0px', color: '#4ADE80' },
  { px: '22px', py: '22px', color: '#38BDF8' },
  { px: '0px', py: '30px', color: '#4ADE80' },
  { px: '-22px', py: '22px', color: '#38BDF8' },
  { px: '-30px', py: '0px', color: '#4ADE80' },
  { px: '-22px', py: '-22px', color: '#38BDF8' },
] as const

export function MotionBoard({
  board,
  lifecycle,
  isSolving,
  hintMove,
  levelKey = 'default',
  soundHooks = NOOP_MOTION_SOUND_HOOKS,
  onMove,
  onBallPathMove,
  onInvalidAttempt,
}: MotionBoardProps) {
  const boardContainerRef = useRef<HTMLDivElement>(null)
  const dragSessionRef = useRef<RefDragSession | null>(null)
  const thudTimerRef = useRef<number | null>(null)
  const snapTimerRef = useRef<number | null>(null)
  const prevBallRef = useRef<MotionCoordinate>(board.ball)
  const prevSolvedRef = useRef(false)

  const [isDraggingBall, setIsDraggingBall] = useState(false)
  const [thudRockId, setThudRockId] = useState<string | null>(null)
  const [invalidFeedback, setInvalidFeedback] = useState(false)
  const [snappingTarget, setSnappingTarget] = useState<string | null>(null)
  const [ballRollDeg, setBallRollDeg] = useState(0)

  const isInteractive = lifecycle === 'ACTIVE' && !isSolving
  const isSolvedState = board.ball.row === board.target.row && board.ball.col === board.target.col

  const wallSet = useMemo(() => new Set(board.walls.map((w) => `${w.row},${w.col}`)), [board.walls])
  const rockFormations = useMemo(() => buildRockFormations(board.walls), [board.walls])

  useEffect(() => {
    return () => {
      if (thudTimerRef.current !== null) window.clearTimeout(thudTimerRef.current)
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current)
    }
  }, [])

  // Cancel any active drag safely if board becomes non-interactive (e.g., timer expires or solve starts)
  useEffect(() => {
    if (isInteractive || !dragSessionRef.current) return
    const session = dragSessionRef.current
    dragSessionRef.current = null
    session.element.removeAttribute('data-dragging')
    session.element.style.transition = ''
    session.element.style.transform = buildRestTransform(session.startCol, session.startRow)
    setIsDraggingBall(false)
  }, [isInteractive])

  // Play win sound hook once when ball reaches goal
  useEffect(() => {
    if (isSolvedState && !prevSolvedRef.current) {
      soundHooks.onWin?.()
    }
    prevSolvedRef.current = isSolvedState
  }, [isSolvedState, soundHooks])

  // Subtle rolling rotation when ball changes grid cell
  useEffect(() => {
    const prev = prevBallRef.current
    const dCol = board.ball.col - prev.col
    const dRow = board.ball.row - prev.row
    prevBallRef.current = board.ball

    if (dCol === 0 && dRow === 0) return

    const dir: 1 | -1 = dCol !== 0 ? (dCol > 0 ? 1 : -1) : dRow > 0 ? 1 : -1
    setBallRollDeg((deg) => deg + dir * 24)
  }, [board.ball])

  const measureBoardMetrics = (): BoardMetrics => {
    const rect = boardContainerRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) {
      return {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        width: 0,
        cellPx: FALLBACK_STEP_PX - GRID_GAP_PX,
        stepPx: FALLBACK_STEP_PX,
      }
    }
    const cellPx = (rect.width - (MOTION_GRID_SIZE - 1) * GRID_GAP_PX) / MOTION_GRID_SIZE
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      cellPx,
      stepPx: cellPx + GRID_GAP_PX,
    }
  }

  const triggerRockThud = (rockId: string) => {
    soundHooks.onThud?.()
    if (isInteractive) {
      onInvalidAttempt?.('rock')
    }
    setThudRockId(rockId)
    if (thudTimerRef.current !== null) window.clearTimeout(thudTimerRef.current)
    thudTimerRef.current = window.setTimeout(() => {
      setThudRockId(null)
    }, 170)
  }

  const triggerBlockedCellFeedback = (
    cell: MotionCoordinate | null,
    kind: 'blocked-drag' | 'blocked-key' = 'blocked-drag',
  ) => {
    soundHooks.onThud?.()
    if (isInteractive) {
      onInvalidAttempt?.(kind)
    }
    if (cell && isInBounds(cell.row, cell.col)) {
      const cellKey = `${cell.row},${cell.col}`
      const hitRock = rockFormations.find((f) => f.cellKeys.includes(cellKey))
      if (hitRock) {
        setThudRockId(hitRock.id)
        if (thudTimerRef.current !== null) window.clearTimeout(thudTimerRef.current)
        thudTimerRef.current = window.setTimeout(() => {
          setThudRockId(null)
        }, 170)
        return
      }
    }
    setInvalidFeedback(true)
    if (thudTimerRef.current !== null) window.clearTimeout(thudTimerRef.current)
    thudTimerRef.current = window.setTimeout(() => {
      setInvalidFeedback(false)
    }, 180)
  }

  const triggerSnapTransition = (id: string) => {
    setSnappingTarget(id)
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current)
    snapTimerRef.current = window.setTimeout(() => {
      setSnappingTarget(null)
    }, 200)
  }

  const flushDragTransform = (session: RefDragSession) => {
    session.element.style.transition = 'none'
    session.element.style.transform = buildDragTransform(
      session.startCol,
      session.startRow,
      session.offsetX,
      session.offsetY,
    )
  }

  const startBallDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isInteractive) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (dragSessionRef.current) return

    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.currentTarget.setAttribute('data-dragging', 'true')
    setIsDraggingBall(true)
    setInvalidFeedback(false)

    const metrics = measureBoardMetrics()
    const hasBoardRect = metrics.width > 0
    const originCenterX = hasBoardRect
      ? metrics.left + board.ball.col * metrics.stepPx + metrics.cellPx / 2
      : e.clientX
    const originCenterY = hasBoardRect
      ? metrics.top + board.ball.row * metrics.stepPx + metrics.cellPx / 2
      : e.clientY

    dragSessionRef.current = {
      targetType: 'ball',
      blockLength: 1,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originCenterX,
      originCenterY,
      startRow: board.ball.row,
      startCol: board.ball.col,
      metrics,
      range: getBallSlideRange(board),
      virtualBoard: cloneMotionBoard(board),
      pathCells: [{ row: board.ball.row, col: board.ball.col }],
      offsetX: 0,
      offsetY: 0,
      attemptedBlockedCell: null,
      element: e.currentTarget,
    }
  }

  const startBlockDrag = (e: React.PointerEvent<HTMLButtonElement>, block: MotionBlock) => {
    if (!isInteractive) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (dragSessionRef.current) return

    const range = getBlockSlideRange(board, block.id)
    if (!range) return

    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.currentTarget.setAttribute('data-dragging', 'true')
    const metrics = measureBoardMetrics()

    dragSessionRef.current = {
      targetType: 'block',
      blockId: block.id,
      blockLength: block.length,
      orientation: block.orientation,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originCenterX: e.clientX,
      originCenterY: e.clientY,
      startRow: block.row,
      startCol: block.col,
      metrics,
      range,
      virtualBoard: board,
      pathCells: [],
      offsetX: 0,
      offsetY: 0,
      attemptedBlockedCell: null,
      element: e.currentTarget,
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return

    const { range, metrics, startRow, startCol } = session
    const { stepPx } = metrics

    if (session.targetType === 'block') {
      const dx = e.clientX - session.startX
      const dy = e.clientY - session.startY

      if (session.orientation === 'horizontal') {
        const minPx = (range.minCol - startCol) * stepPx
        const maxPx = (range.maxCol - startCol) * stepPx
        session.offsetX = clamp(dx, minPx, maxPx)
        session.offsetY = 0
        if (dx > maxPx + 14 && range.maxCol === startCol) {
          session.attemptedBlockedCell = { row: startRow, col: startCol + session.blockLength }
        } else if (dx < minPx - 14 && range.minCol === startCol) {
          session.attemptedBlockedCell = { row: startRow, col: startCol - 1 }
        }
      } else {
        const minPx = (range.minRow - startRow) * stepPx
        const maxPx = (range.maxRow - startRow) * stepPx
        session.offsetX = 0
        session.offsetY = clamp(dy, minPx, maxPx)
        if (dy > maxPx + 14 && range.maxRow === startRow) {
          session.attemptedBlockedCell = { row: startRow + session.blockLength, col: startCol }
        } else if (dy < minPx - 14 && range.minRow === startRow) {
          session.attemptedBlockedCell = { row: startRow - 1, col: startCol }
        }
      }
      flushDragTransform(session)
      return
    }

    // Continuous free ball dragging across any legal path (including direction changes & turns)
    const pointerColF =
      metrics.width > 0
        ? clamp((e.clientX - metrics.left - metrics.cellPx / 2) / stepPx, 0, MOTION_GRID_SIZE - 1)
        : clamp(startCol + (e.clientX - session.originCenterX) / stepPx, 0, MOTION_GRID_SIZE - 1)
    const pointerRowF =
      metrics.width > 0
        ? clamp((e.clientY - metrics.top - metrics.cellPx / 2) / stepPx, 0, MOTION_GRID_SIZE - 1)
        : clamp(startRow + (e.clientY - session.originCenterY) / stepPx, 0, MOTION_GRID_SIZE - 1)

    const STEP_THRESHOLD = 0.5
    const maxIterations = MOTION_GRID_SIZE * 4

    for (let iter = 0; iter < maxIterations; iter += 1) {
      const curr = session.pathCells[session.pathCells.length - 1]!
      const dColF = pointerColF - curr.col
      const dRowF = pointerRowF - curr.row

      const candidates: MotionCoordinate[] = []
      const tryHoriz = Math.abs(dColF) >= STEP_THRESHOLD
      const tryVert = Math.abs(dRowF) >= STEP_THRESHOLD

      if (!tryHoriz && !tryVert) break

      if (Math.abs(dColF) >= Math.abs(dRowF)) {
        if (tryHoriz) candidates.push({ row: curr.row, col: curr.col + (dColF > 0 ? 1 : -1) })
        if (tryVert) candidates.push({ row: curr.row + (dRowF > 0 ? 1 : -1), col: curr.col })
      } else {
        if (tryVert) candidates.push({ row: curr.row + (dRowF > 0 ? 1 : -1), col: curr.col })
        if (tryHoriz) candidates.push({ row: curr.row, col: curr.col + (dColF > 0 ? 1 : -1) })
      }

      let advanced = false
      for (const nextCell of candidates) {
        const res = applyMotionMove(session.virtualBoard, {
          kind: 'ball',
          toRow: nextCell.row,
          toCol: nextCell.col,
        })
        if (res.moved) {
          const existingIdx = session.pathCells.findIndex(
            (c) => c.row === nextCell.row && c.col === nextCell.col,
          )
          if (existingIdx !== -1) {
            // Backtrack cleanly if the player reverses over an earlier cell in the same drag
            session.pathCells = session.pathCells.slice(0, existingIdx + 1)
            session.virtualBoard = {
              ...session.virtualBoard,
              ball: { row: nextCell.row, col: nextCell.col },
            }
          } else {
            session.pathCells.push(nextCell)
            session.virtualBoard = res.board
          }
          session.attemptedBlockedCell = null
          advanced = true
          break
        } else if (!session.attemptedBlockedCell) {
          session.attemptedBlockedCell = nextCell
        }
      }

      if (!advanced) break
    }

    const curr = session.pathCells[session.pathCells.length - 1]!
    const currRange = getBallSlideRange(session.virtualBoard)
    const remColF = clamp(
      pointerColF - curr.col,
      currRange.minCol - curr.col,
      currRange.maxCol - curr.col,
    )
    const remRowF = clamp(
      pointerRowF - curr.row,
      currRange.minRow - curr.row,
      currRange.maxRow - curr.row,
    )

    // Also record blocked attempt if player presses toward an adjacent obstacle without stepping
    const rawRemColF =
      metrics.width > 0
        ? (e.clientX - metrics.left - metrics.cellPx / 2) / stepPx - curr.col
        : (e.clientX - session.originCenterX) / stepPx - (curr.col - startCol)
    const rawRemRowF =
      metrics.width > 0
        ? (e.clientY - metrics.top - metrics.cellPx / 2) / stepPx - curr.row
        : (e.clientY - session.originCenterY) / stepPx - (curr.row - startRow)
    if (Math.abs(rawRemColF) >= Math.abs(rawRemRowF)) {
      if (rawRemColF > 0.25 && currRange.maxCol === curr.col) {
        session.attemptedBlockedCell = { row: curr.row, col: curr.col + 1 }
      } else if (rawRemColF < -0.25 && currRange.minCol === curr.col) {
        session.attemptedBlockedCell = { row: curr.row, col: curr.col - 1 }
      }
    } else if (rawRemRowF > 0.25 && currRange.maxRow === curr.row) {
      session.attemptedBlockedCell = { row: curr.row + 1, col: curr.col }
    } else if (rawRemRowF < -0.25 && currRange.minRow === curr.row) {
      session.attemptedBlockedCell = { row: curr.row - 1, col: curr.col }
    }

    let subX = 0
    let subY = 0
    if (Math.abs(remColF) >= Math.abs(remRowF)) {
      subX = remColF * stepPx
    } else {
      subY = remRowF * stepPx
    }

    session.offsetX = (curr.col - startCol) * stepPx + subX
    session.offsetY = (curr.row - startRow) * stepPx + subY
    flushDragTransform(session)
  }

  const finishDrag = (e: React.PointerEvent, cancelled: boolean) => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return
    dragSessionRef.current = null

    const {
      targetType,
      blockId,
      metrics,
      startRow,
      startCol,
      offsetX,
      offsetY,
      attemptedBlockedCell,
      element,
    } = session
    const { stepPx } = metrics

    element.removeAttribute('data-dragging')
    element.style.transition = ''
    if (element.hasPointerCapture?.(e.pointerId)) {
      element.releasePointerCapture?.(e.pointerId)
    }

    if (targetType === 'ball') {
      setIsDraggingBall(false)
    }

    if (cancelled) {
      triggerSnapTransition(targetType === 'ball' ? 'ball' : (blockId ?? ''))
      element.style.transform = buildRestTransform(startCol, startRow)
      return
    }

    if (targetType === 'ball') {
      const segments = compressBallPathToMoves(session.pathCells)
      const dest = session.pathCells[session.pathCells.length - 1] ?? {
        row: startRow,
        col: startCol,
      }

      if (segments.length === 0 || (dest.row === startRow && dest.col === startCol)) {
        triggerSnapTransition('ball')
        element.style.transform = buildRestTransform(startCol, startRow)
        if (attemptedBlockedCell) {
          triggerBlockedCellFeedback(attemptedBlockedCell)
        }
        return
      }

      // Re-verify complete path sequentially against the existing engine
      let checkBoard = board
      for (const seg of segments) {
        const res = applyMotionMove(checkBoard, seg)
        if (!res.moved) {
          triggerSnapTransition('ball')
          element.style.transform = buildRestTransform(startCol, startRow)
          triggerBlockedCellFeedback(attemptedBlockedCell ?? { row: dest.row, col: dest.col })
          return
        }
        checkBoard = res.board
      }

      triggerSnapTransition('ball')
      element.style.transform = buildRestTransform(dest.col, dest.row)
      soundHooks.onSlide?.()

      if (segments.length === 1) {
        onMove(segments[0]!)
      } else if (onBallPathMove) {
        onBallPathMove(segments)
      } else {
        for (const seg of segments) {
          onMove(seg)
        }
      }
      return
    }

    const deltaCol = Math.round(offsetX / stepPx)
    const deltaRow = Math.round(offsetY / stepPx)

    if (deltaCol === 0 && deltaRow === 0) {
      triggerSnapTransition(blockId ?? '')
      element.style.transform = buildRestTransform(startCol, startRow)
      if (attemptedBlockedCell) {
        triggerBlockedCellFeedback(attemptedBlockedCell)
      }
      return
    }

    const nextRow = clamp(startRow + deltaRow, 0, MOTION_GRID_SIZE - 1)
    const nextCol = clamp(startCol + deltaCol, 0, MOTION_GRID_SIZE - 1)

    const candidateMove: MotionMove = {
      kind: 'block',
      blockId: blockId ?? '',
      toRow: nextRow,
      toCol: nextCol,
    }

    const validation = applyMotionMove(board, candidateMove)
    if (!validation.moved) {
      triggerSnapTransition(blockId ?? '')
      element.style.transform = buildRestTransform(startCol, startRow)
      triggerBlockedCellFeedback(attemptedBlockedCell ?? { row: nextRow, col: nextCol })
      return
    }

    triggerSnapTransition(blockId ?? '')
    element.style.transform = buildRestTransform(nextCol, nextRow)
    soundHooks.onSlide?.()
    onMove(candidateMove)
  }

  const handleBallKeyDown = (e: React.KeyboardEvent) => {
    if (!isInteractive) return
    let dRow = 0
    let dCol = 0
    if (e.key === 'ArrowUp') dRow = -1
    if (e.key === 'ArrowDown') dRow = 1
    if (e.key === 'ArrowLeft') dCol = -1
    if (e.key === 'ArrowRight') dCol = 1
    if (dRow === 0 && dCol === 0) return
    e.preventDefault()

    const nextRow = board.ball.row + dRow
    const nextCol = board.ball.col + dCol
    const validation = applyMotionMove(board, {
      kind: 'ball',
      toRow: nextRow,
      toCol: nextCol,
    })
    if (validation.moved) {
      soundHooks.onSlide?.()
    } else {
      triggerBlockedCellFeedback({ row: nextRow, col: nextCol }, 'blocked-key')
    }

    onMove({
      kind: 'ball',
      toRow: nextRow,
      toCol: nextCol,
    })
  }

  const handleBlockKeyDown = (e: React.KeyboardEvent, block: MotionBlock) => {
    if (!isInteractive) return
    let dRow = 0
    let dCol = 0
    if (block.orientation === 'horizontal') {
      if (e.key === 'ArrowLeft') dCol = -1
      if (e.key === 'ArrowRight') dCol = 1
    } else {
      if (e.key === 'ArrowUp') dRow = -1
      if (e.key === 'ArrowDown') dRow = 1
    }
    if (dRow === 0 && dCol === 0) return
    e.preventDefault()

    const candidateMove: MotionMove = {
      kind: 'block',
      blockId: block.id,
      toRow: block.row + dRow,
      toCol: block.col + dCol,
    }
    const validation = applyMotionMove(board, candidateMove)
    if (validation.moved) {
      soundHooks.onSlide?.()
    } else {
      const blockedRow = dRow > 0 ? block.row + block.length : dRow < 0 ? block.row - 1 : block.row
      const blockedCol = dCol > 0 ? block.col + block.length : dCol < 0 ? block.col - 1 : block.col
      triggerBlockedCellFeedback({ row: blockedRow, col: blockedCol }, 'blocked-key')
    }
    onMove(candidateMove)
  }

  return (
    <div data-testid="motion-board-frame" className="az-motion-tray mx-auto">
      <div
        ref={boardContainerRef}
        role="grid"
        aria-label="Motion Challenge 6 by 6 puzzle board"
        className="az-motion-stage"
      >
        {/* 6x6 Base Recessed Grid Layer */}
        <div className="az-motion-grid">
          {Array.from({ length: MOTION_GRID_SIZE }).map((_, r) =>
            Array.from({ length: MOTION_GRID_SIZE }).map((__, c) => {
              const cellKey = `${r},${c}`
              const isWall = wallSet.has(cellKey)
              const isTarget = r === board.target.row && c === board.target.col

              return (
                <div
                  key={cellKey}
                  role="gridcell"
                  aria-label={
                    isTarget
                      ? `Target hole row ${r + 1} column ${c + 1}`
                      : isWall
                        ? `Fixed wall row ${r + 1} column ${c + 1}`
                        : `Empty cell row ${r + 1} column ${c + 1}`
                  }
                  className={cn(
                    'az-motion-cell',
                    isWall && 'az-motion-cell--wall',
                    isTarget && 'az-motion-cell--target',
                  )}
                />
              )
            }),
          )}
        </div>

        {/* Embedded Rock Obstacles Layer (single-cell & multi-cell) */}
        <div className="pointer-events-none absolute inset-0 z-[4]">
          {rockFormations.map((rock) => {
            const isThudding = thudRockId === rock.id
            return (
              <div
                key={rock.id}
                aria-hidden="true"
                data-testid={`motion-rock-${rock.id}`}
                data-thud={isThudding ? 'true' : 'false'}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  triggerRockThud(rock.id)
                }}
                style={{
                  left: 0,
                  top: 0,
                  width: `calc(${rock.widthCells} * var(--motion-cell) + ${rock.widthCells - 1} * var(--motion-gap))`,
                  height: `calc(${rock.heightCells} * var(--motion-cell) + ${rock.heightCells - 1} * var(--motion-gap))`,
                  transform: buildRestTransform(rock.col, rock.row),
                }}
                className="pointer-events-auto absolute"
              >
                <div
                  className="az-motion-rock overflow-hidden"
                  data-thud={isThudding ? 'true' : 'false'}
                >
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none h-full w-full opacity-45"
                  >
                    <path
                      d="M18 14 L34 32 L28 48 L44 62"
                      fill="none"
                      stroke="#2B2F35"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M72 22 L62 41 L78 55"
                      fill="none"
                      stroke="#2B2F35"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M54 78 L66 68 L84 74"
                      fill="none"
                      stroke="#7A808A"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      opacity="0.4"
                    />
                  </svg>
                </div>
              </div>
            )
          })}
        </div>

        {/* Goal Hole Layer — above board cells (z-0), below movable blocks (z-10) */}
        <div
          aria-label="Goal hole"
          role="img"
          data-testid="motion-goal-hole"
          data-solved={isSolvedState ? 'true' : 'false'}
          style={{
            left: 0,
            top: 0,
            width: 'var(--motion-cell)',
            height: 'var(--motion-cell)',
            transform: buildRestTransform(board.target.col, board.target.row),
          }}
          className="pointer-events-none absolute z-[5] grid place-items-center"
        >
          <span
            aria-hidden="true"
            className={cn(
              'az-motion-goal-ripple absolute size-[82%] rounded-full border-2',
              isSolvedState ? 'border-[#4ADE80]' : 'border-[#38BDF8]',
            )}
          />
          <span
            aria-hidden="true"
            className={cn(
              'az-motion-goal-pulse absolute size-[82%] rounded-full',
              isSolvedState
                ? 'shadow-[0_0_16px_2px_rgba(74,222,128,0.85)] ring-2 ring-[#4ADE80]'
                : 'shadow-[0_0_14px_2px_rgba(56,189,248,0.65)] ring-2 ring-[#38BDF8]',
            )}
          />
          <span
            aria-hidden="true"
            className="relative grid size-[80%] place-items-center rounded-full border-2 border-[#2B2F35] bg-[radial-gradient(circle_at_50%_55%,#000000_0%,#050507_62%,#0A0A0A_100%)] shadow-[inset_0_3px_8px_rgba(0,0,0,0.95),inset_0_1px_1px_rgba(255,255,255,0.2),0_1px_0_rgba(255,255,255,0.12)]"
          >
            <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#38BDF8]/90">
              GOAL
            </span>
          </span>

          {isSolvedState && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid place-items-center"
            >
              {WIN_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  style={
                    {
                      '--px': p.px,
                      '--py': p.py,
                      backgroundColor: p.color,
                    } as React.CSSProperties
                  }
                  className="az-motion-win-particle absolute size-1.5 rounded-full"
                />
              ))}
            </span>
          )}
        </div>

        {/* Movable Blocks Layer (z-10) */}
        {board.blocks.map((block, index) => {
          const isHinted = hintMove?.kind === 'block' && hintMove.blockId === block.id
          const xCells = block.orientation === 'horizontal' ? block.length : 1
          const yCells = block.orientation === 'vertical' ? block.length : 1

          return (
            <button
              key={block.id}
              type="button"
              draggable={false}
              disabled={!isInteractive}
              data-snapping={snappingTarget === block.id ? 'true' : 'false'}
              aria-label={`${block.orientation} block ${block.id}, length ${block.length} at row ${block.row + 1} column ${block.col + 1}`}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => startBlockDrag(e, block)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
              onLostPointerCapture={(e) => finishDrag(e, true)}
              onKeyDown={(e) => handleBlockKeyDown(e, block)}
              style={{
                left: 0,
                top: 0,
                width: `calc(${xCells} * var(--motion-cell) + ${xCells - 1} * var(--motion-gap))`,
                height: `calc(${yCells} * var(--motion-cell) + ${yCells - 1} * var(--motion-gap))`,
                transform: buildRestTransform(block.col, block.row),
              }}
              className={cn(
                'az-motion-block-btn absolute z-10 touch-none select-none transition-transform duration-[160ms] ease-out focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--motion-ring-offset)] motion-reduce:transition-none disabled:cursor-default',
                BLOCK_COLOR_CLASSES[block.color],
                isInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
              )}
            >
              <span
                key={`${levelKey}-${block.id}`}
                style={{ animationDelay: `${index * 40}ms` }}
                className="az-motion-block-enter block h-full w-full"
              >
                <span
                  className={cn(
                    'az-motion-block-tile',
                    isHinted &&
                      'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--motion-ring-offset)]',
                  )}
                >
                  {block.orientation === 'horizontal' ? (
                    <span className="flex items-center gap-1.5 text-black/45" aria-hidden="true">
                      <span className="h-1.5 w-4 rounded-full bg-black/25 shadow-[inset_0_1px_1px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.28)]" />
                      <ArrowLeftRight className="az-motion-block-hint size-3.5 text-white/90 drop-shadow" />
                      <span className="h-1.5 w-4 rounded-full bg-black/25 shadow-[inset_0_1px_1px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.28)]" />
                    </span>
                  ) : (
                    <span
                      className="flex flex-col items-center gap-1.5 text-black/45"
                      aria-hidden="true"
                    >
                      <span className="h-4 w-1.5 rounded-full bg-black/25 shadow-[inset_0_1px_1px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.28)]" />
                      <ArrowUpDown className="az-motion-block-hint size-3.5 text-white/90 drop-shadow" />
                      <span className="h-4 w-1.5 rounded-full bg-black/25 shadow-[inset_0_1px_1px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.28)]" />
                    </span>
                  )}
                </span>
              </span>
            </button>
          )
        })}

        {/* Glossy 3D Red Ball Layer (z-20, z-30 while dragging) */}
        <button
          type="button"
          draggable={false}
          disabled={!isInteractive}
          data-draggable={isInteractive ? 'true' : 'false'}
          data-solved={isSolvedState ? 'true' : 'false'}
          data-snapping={snappingTarget === 'ball' ? 'true' : 'false'}
          data-invalid={invalidFeedback ? 'true' : 'false'}
          aria-label={`Red ball at row ${board.ball.row + 1} column ${board.ball.col + 1}`}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={startBallDrag}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onLostPointerCapture={(e) => finishDrag(e, true)}
          onKeyDown={handleBallKeyDown}
          style={{
            left: 0,
            top: 0,
            width: 'var(--motion-cell)',
            height: 'var(--motion-cell)',
            transform: buildRestTransform(board.ball.col, board.ball.row),
          }}
          className={cn(
            'az-motion-ball-btn absolute z-20 grid touch-none select-none place-items-center transition-transform duration-[160ms] ease-out focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--motion-ring-offset)] motion-reduce:transition-none',
            isDraggingBall && 'z-30',
            isInteractive
              ? isDraggingBall
                ? 'cursor-grabbing'
                : 'cursor-grab active:cursor-grabbing'
              : 'cursor-default',
          )}
        >
          {/* Soft elliptical ground shadow */}
          {!isSolvedState && (
            <span
              aria-hidden="true"
              className="az-motion-ball-shadow pointer-events-none absolute bottom-[10%] h-[16%] w-[58%] rounded-full bg-black/65 blur-[2px] transition-all duration-150"
            />
          )}

          {/* Idle float + win shrink/rotate wrapper */}
          <span
            className={cn(
              'grid h-full w-full place-items-center',
              isSolvedState ? 'az-motion-ball-win' : 'az-motion-ball-bob',
            )}
          >
            <span
              data-testid="motion-red-ball-visual"
              style={{
                transform: isDraggingBall ? undefined : `rotate(${ballRollDeg}deg)`,
              }}
              className={cn(
                'az-motion-ball-sphere relative block size-[70%] rounded-full',
                hintMove?.kind === 'ball' &&
                  'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--motion-ring-offset)]',
                invalidFeedback && 'ring-2 ring-[var(--danger)]',
              )}
            />
          </span>
        </button>
      </div>
    </div>
  )
}
