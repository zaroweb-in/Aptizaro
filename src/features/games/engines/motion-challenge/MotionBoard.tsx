import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ArrowUpDown } from 'lucide-react'
import {
  getBallReachableCells,
  getBallSlideRange,
  getBlockSlideRange,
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

interface RefDragSession {
  targetType: 'ball' | 'block'
  blockId?: string
  blockLength: number
  orientation?: 'horizontal' | 'vertical'
  pointerId: number
  startX: number
  startY: number
  startRow: number
  startCol: number
  stepPx: number
  range: MotionSlideRange
  offsetX: number
  offsetY: number
  attemptedBlockedCell: MotionCoordinate | null
  element: HTMLButtonElement
}

interface BallDragPreview {
  axis: 'horizontal' | 'vertical'
  previewKeys: Set<string>
  snapKey: string | null
  dx: number
  dy: number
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

    // Check horizontal run first
    let hLen = 1
    while (remaining.has(`${wall.row},${wall.col + hLen}`)) {
      hLen += 1
    }

    // Check vertical run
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
}: MotionBoardProps) {
  const boardContainerRef = useRef<HTMLDivElement>(null)
  const targetCellRef = useRef<HTMLDivElement>(null)
  const ballVisualRef = useRef<HTMLSpanElement>(null)
  const dragSessionRef = useRef<RefDragSession | null>(null)
  const thudTimerRef = useRef<number | null>(null)
  const snapTimerRef = useRef<number | null>(null)
  const trailTimerRef = useRef<number | null>(null)
  const prevBallRef = useRef<MotionCoordinate>(board.ball)
  const prevSolvedRef = useRef(false)

  const [dragPreview, setDragPreview] = useState<BallDragPreview | null>(null)
  const [thudRockId, setThudRockId] = useState<string | null>(null)
  const [invalidFeedback, setInvalidFeedback] = useState(false)
  const [snappingTarget, setSnappingTarget] = useState<string | null>(null)
  const [ballTrail, setBallTrail] = useState<{
    axis: 'horizontal' | 'vertical'
    dir: 1 | -1
  } | null>(null)
  const [ballRollDeg, setBallRollDeg] = useState(0)

  const isInteractive = lifecycle === 'ACTIVE' && !isSolving
  const isSolvedState = board.ball.row === board.target.row && board.ball.col === board.target.col

  const ballReachableSet = useMemo(
    () =>
      new Set(isInteractive ? getBallReachableCells(board).map((c) => `${c.row},${c.col}`) : []),
    [board, isInteractive],
  )
  const isTargetReachable = ballReachableSet.has(`${board.target.row},${board.target.col}`)
  const wallSet = useMemo(() => new Set(board.walls.map((w) => `${w.row},${w.col}`)), [board.walls])
  const rockFormations = useMemo(() => buildRockFormations(board.walls), [board.walls])

  useEffect(() => {
    return () => {
      if (thudTimerRef.current !== null) window.clearTimeout(thudTimerRef.current)
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current)
      if (trailTimerRef.current !== null) window.clearTimeout(trailTimerRef.current)
    }
  }, [])

  // Play win sound hook once when ball reaches goal
  useEffect(() => {
    if (isSolvedState && !prevSolvedRef.current) {
      soundHooks.onWin?.()
    }
    prevSolvedRef.current = isSolvedState
  }, [isSolvedState, soundHooks])

  // Subtle rolling & motion trail when ball changes grid cell
  useEffect(() => {
    const prev = prevBallRef.current
    const dCol = board.ball.col - prev.col
    const dRow = board.ball.row - prev.row
    prevBallRef.current = board.ball

    if (dCol === 0 && dRow === 0) return

    const dir: 1 | -1 = dCol !== 0 ? (dCol > 0 ? 1 : -1) : dRow > 0 ? 1 : -1
    const axis: 'horizontal' | 'vertical' = dCol !== 0 ? 'horizontal' : 'vertical'
    setBallRollDeg((deg) => deg + dir * 24)
    setBallTrail({ axis, dir })
    if (trailTimerRef.current !== null) window.clearTimeout(trailTimerRef.current)
    trailTimerRef.current = window.setTimeout(() => {
      setBallTrail(null)
    }, 180)
  }, [board.ball])

  const measureStepPx = (): number => {
    const rect = boardContainerRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return FALLBACK_STEP_PX
    return (rect.width + GRID_GAP_PX) / MOTION_GRID_SIZE
  }

  const updateTargetApproachAttr = (active: boolean) => {
    if (!targetCellRef.current) return
    if (active) {
      targetCellRef.current.setAttribute('data-target-approached', 'true')
    } else {
      targetCellRef.current.removeAttribute('data-target-approached')
    }
  }

  const triggerRockThud = (rockId: string) => {
    soundHooks.onThud?.()
    setThudRockId(rockId)
    if (thudTimerRef.current !== null) window.clearTimeout(thudTimerRef.current)
    thudTimerRef.current = window.setTimeout(() => {
      setThudRockId(null)
    }, 170)
  }

  const triggerBlockedCellFeedback = (cell: MotionCoordinate | null) => {
    soundHooks.onThud?.()
    if (cell) {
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
    if (session.targetType === 'ball' && ballVisualRef.current) {
      const dist = session.orientation === 'horizontal' ? session.offsetX : session.offsetY
      const rot = (dist / Math.max(1, session.stepPx)) * 28
      ballVisualRef.current.style.transform = `rotate(${rot}deg)`
    }
  }

  const updateBallPreviewState = (
    axis: 'horizontal' | 'vertical',
    range: MotionSlideRange,
    startRow: number,
    startCol: number,
    snapRow: number,
    snapCol: number,
    dx: number,
    dy: number,
  ) => {
    const previewKeys = new Set<string>()
    if (axis === 'horizontal') {
      for (let c = range.minCol; c <= range.maxCol; c += 1) {
        if (c !== startCol) previewKeys.add(`${startRow},${c}`)
      }
    } else {
      for (let r = range.minRow; r <= range.maxRow; r += 1) {
        if (r !== startRow) previewKeys.add(`${r},${startCol}`)
      }
    }

    const snapKey = snapRow !== startRow || snapCol !== startCol ? `${snapRow},${snapCol}` : null

    setDragPreview((prev) => {
      if (
        prev &&
        prev.axis === axis &&
        prev.snapKey === snapKey &&
        prev.previewKeys.size === previewKeys.size
      ) {
        return prev
      }
      return { axis, previewKeys, snapKey, dx, dy }
    })
  }

  const startBallDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isInteractive) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.currentTarget.setAttribute('data-dragging', 'true')
    dragSessionRef.current = {
      targetType: 'ball',
      blockLength: 1,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRow: board.ball.row,
      startCol: board.ball.col,
      stepPx: measureStepPx(),
      range: getBallSlideRange(board),
      offsetX: 0,
      offsetY: 0,
      attemptedBlockedCell: null,
      element: e.currentTarget,
    }
  }

  const startBlockDrag = (e: React.PointerEvent<HTMLButtonElement>, block: MotionBlock) => {
    if (!isInteractive) return
    const range = getBlockSlideRange(board, block.id)
    if (!range) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.currentTarget.setAttribute('data-dragging', 'true')
    dragSessionRef.current = {
      targetType: 'block',
      blockId: block.id,
      blockLength: block.length,
      orientation: block.orientation,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRow: block.row,
      startCol: block.col,
      stepPx: measureStepPx(),
      range,
      offsetX: 0,
      offsetY: 0,
      attemptedBlockedCell: null,
      element: e.currentTarget,
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return

    const dx = e.clientX - session.startX
    const dy = e.clientY - session.startY
    const { range, stepPx, startRow, startCol } = session

    if (session.targetType === 'block') {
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

    // Ball drag: wait for intentional movement past 3px
    if (Math.abs(dx) < 3 && Math.abs(dy) < 3) {
      return
    }

    // Re-evaluate axis near origin so slight initial diagonal wobble never locks wrong lane
    const nearOrigin = Math.hypot(session.offsetX, session.offsetY) < stepPx * 0.32
    const useHorizontal =
      session.orientation === undefined || nearOrigin
        ? Math.abs(dx) >= Math.abs(dy)
        : session.orientation === 'horizontal'

    if (useHorizontal) {
      session.orientation = 'horizontal'
      const minPx = (range.minCol - startCol) * stepPx
      const maxPx = (range.maxCol - startCol) * stepPx
      session.offsetX = clamp(dx, minPx, maxPx)
      session.offsetY = 0
      if (dx > maxPx + 14 && range.maxCol === startCol) {
        session.attemptedBlockedCell = { row: startRow, col: startCol + 1 }
      } else if (dx < minPx - 14 && range.minCol === startCol) {
        session.attemptedBlockedCell = { row: startRow, col: startCol - 1 }
      } else if (Math.abs(session.offsetX) > 4) {
        session.attemptedBlockedCell = null
      }
    } else {
      session.orientation = 'vertical'
      const minPx = (range.minRow - startRow) * stepPx
      const maxPx = (range.maxRow - startRow) * stepPx
      session.offsetX = 0
      session.offsetY = clamp(dy, minPx, maxPx)
      if (dy > maxPx + 14 && range.maxRow === startRow) {
        session.attemptedBlockedCell = { row: startRow + 1, col: startCol }
      } else if (dy < minPx - 14 && range.minRow === startRow) {
        session.attemptedBlockedCell = { row: startRow - 1, col: startCol }
      } else if (Math.abs(session.offsetY) > 4) {
        session.attemptedBlockedCell = null
      }
    }

    const previewCol = startCol + Math.round(session.offsetX / stepPx)
    const previewRow = startRow + Math.round(session.offsetY / stepPx)
    updateTargetApproachAttr(previewRow === board.target.row && previewCol === board.target.col)
    updateBallPreviewState(
      session.orientation,
      range,
      startRow,
      startCol,
      previewRow,
      previewCol,
      dx,
      dy,
    )

    // Mutate only DOM transform on drag frames for zero jitter
    flushDragTransform(session)
  }

  const finishDrag = (e: React.PointerEvent, cancelled: boolean) => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return
    dragSessionRef.current = null
    updateTargetApproachAttr(false)
    setDragPreview(null)

    const {
      targetType,
      blockId,
      orientation,
      stepPx,
      startRow,
      startCol,
      range,
      offsetX,
      offsetY,
      attemptedBlockedCell,
      element,
    } = session
    element.removeAttribute('data-dragging')
    element.style.transition = ''
    if (element.hasPointerCapture?.(e.pointerId)) {
      element.releasePointerCapture?.(e.pointerId)
    }
    if (targetType === 'ball' && ballVisualRef.current) {
      ballVisualRef.current.style.transform = ''
    }

    if (cancelled) {
      triggerSnapTransition(targetType === 'ball' ? 'ball' : (blockId ?? ''))
      element.style.transform = buildRestTransform(startCol, startRow)
      return
    }

    let deltaCol = Math.round(offsetX / stepPx)
    let deltaRow = Math.round(offsetY / stepPx)

    // Snap directly into reachable target hole when dragged close to it, preventing overshoot
    if (targetType === 'ball' && isTargetReachable) {
      if (orientation === 'horizontal' && startRow === board.target.row) {
        const targetColDelta = board.target.col - startCol
        if (Math.abs(offsetX - targetColDelta * stepPx) <= stepPx * 0.6) {
          deltaCol = clamp(targetColDelta, range.minCol - startCol, range.maxCol - startCol)
          deltaRow = 0
        }
      } else if (orientation === 'vertical' && startCol === board.target.col) {
        const targetRowDelta = board.target.row - startRow
        if (Math.abs(offsetY - targetRowDelta * stepPx) <= stepPx * 0.6) {
          deltaRow = clamp(targetRowDelta, range.minRow - startRow, range.maxRow - startRow)
          deltaCol = 0
        }
      }
    }

    if (deltaCol === 0 && deltaRow === 0) {
      triggerSnapTransition(targetType === 'ball' ? 'ball' : (blockId ?? ''))
      element.style.transform = buildRestTransform(startCol, startRow)
      if (attemptedBlockedCell) {
        triggerBlockedCellFeedback(attemptedBlockedCell)
      }
      return
    }

    const nextRow = startRow + deltaRow
    const nextCol = startCol + deltaCol
    triggerSnapTransition(targetType === 'ball' ? 'ball' : (blockId ?? ''))
    element.style.transform = buildRestTransform(nextCol, nextRow)
    soundHooks.onSlide?.()

    if (targetType === 'ball') {
      onMove({
        kind: 'ball',
        toRow: nextRow,
        toCol: nextCol,
      })
    } else if (blockId) {
      onMove({
        kind: 'block',
        blockId,
        toRow: nextRow,
        toCol: nextCol,
      })
    }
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
    const range = getBallSlideRange(board)
    const canMove =
      nextRow >= range.minRow &&
      nextRow <= range.maxRow &&
      nextCol >= range.minCol &&
      nextCol <= range.maxCol
    if (canMove) {
      soundHooks.onSlide?.()
    } else {
      triggerBlockedCellFeedback({ row: nextRow, col: nextCol })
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
    soundHooks.onSlide?.()
    onMove({
      kind: 'block',
      blockId: block.id,
      toRow: block.row + dRow,
      toCol: block.col + dCol,
    })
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
              const isReachableByBall = ballReachableSet.has(cellKey)
              const isDragPreview = dragPreview?.previewKeys.has(cellKey) ?? false
              const isSnapTarget = dragPreview?.snapKey === cellKey

              return (
                <div
                  key={cellKey}
                  ref={isTarget ? targetCellRef : undefined}
                  role="gridcell"
                  aria-label={
                    isTarget
                      ? `Target hole row ${r + 1} column ${c + 1}`
                      : isWall
                        ? `Fixed wall row ${r + 1} column ${c + 1}`
                        : `Empty cell row ${r + 1} column ${c + 1}`
                  }
                  onClick={() => {
                    if (isInteractive && isReachableByBall) {
                      soundHooks.onSlide?.()
                      onMove({ kind: 'ball', toRow: r, toCol: c })
                    }
                  }}
                  className={cn(
                    'az-motion-cell',
                    isWall && 'az-motion-cell--wall',
                    isTarget && 'az-motion-cell--target',
                    !isWall && isReachableByBall && 'az-motion-cell--reachable',
                    isDragPreview && 'az-motion-cell--preview',
                    isSnapTarget && 'az-motion-cell--snap-target',
                  )}
                >
                  {!isTarget && isReachableByBall && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'rounded-full transition-all duration-150',
                        isSnapTarget
                          ? 'size-3 bg-[#38BDF8] shadow-[0_0_10px_rgba(56,189,248,0.8)]'
                          : isDragPreview
                            ? 'size-2.5 bg-[#38BDF8]/80'
                            : 'size-1.5 bg-[#38BDF8]/45',
                      )}
                    />
                  )}
                </div>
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
                  {/* Subtle stone crack lines */}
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
          {/* Expanding ripple ring */}
          <span
            aria-hidden="true"
            className={cn(
              'az-motion-goal-ripple absolute size-[82%] rounded-full border-2',
              isSolvedState ? 'border-[#4ADE80]' : 'border-[#38BDF8]',
            )}
          />
          {/* Pulsing glow ring */}
          <span
            aria-hidden="true"
            className={cn(
              'az-motion-goal-pulse absolute size-[82%] rounded-full',
              isSolvedState
                ? 'shadow-[0_0_16px_2px_rgba(74,222,128,0.85)] ring-2 ring-[#4ADE80]'
                : 'shadow-[0_0_14px_2px_rgba(56,189,248,0.65)] ring-2 ring-[#38BDF8]',
            )}
          />
          {/* Metallic rim + black core */}
          <span
            aria-hidden="true"
            className="relative grid size-[80%] place-items-center rounded-full border-2 border-[#2B2F35] bg-[radial-gradient(circle_at_50%_55%,#000000_0%,#050507_62%,#0A0A0A_100%)] shadow-[inset_0_3px_8px_rgba(0,0,0,0.95),inset_0_1px_1px_rgba(255,255,255,0.2),0_1px_0_rgba(255,255,255,0.12)]"
          >
            <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#38BDF8]/90">
              GOAL
            </span>
          </span>

          {/* Particle burst on win */}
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
              disabled={!isInteractive}
              data-snapping={snappingTarget === block.id ? 'true' : 'false'}
              aria-label={`${block.orientation} block ${block.id}, length ${block.length} at row ${block.row + 1} column ${block.col + 1}`}
              onPointerDown={(e) => startBlockDrag(e, block)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
              onKeyDown={(e) => handleBlockKeyDown(e, block)}
              style={{
                left: 0,
                top: 0,
                width: `calc(${xCells} * var(--motion-cell) + ${xCells - 1} * var(--motion-gap))`,
                height: `calc(${yCells} * var(--motion-cell) + ${yCells - 1} * var(--motion-gap))`,
                transform: buildRestTransform(block.col, block.row),
              }}
              className={cn(
                'az-motion-block-btn absolute z-10 touch-none select-none transition-transform duration-[160ms] ease-out focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101214] motion-reduce:transition-none disabled:cursor-default',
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
                    isHinted && 'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#101214]',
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

        {/* Glossy 3D Red Ball Layer (z-20) */}
        <button
          type="button"
          disabled={!isInteractive}
          data-draggable={isInteractive ? 'true' : 'false'}
          data-solved={isSolvedState ? 'true' : 'false'}
          data-snapping={snappingTarget === 'ball' ? 'true' : 'false'}
          data-invalid={invalidFeedback ? 'true' : 'false'}
          aria-label={`Red ball at row ${board.ball.row + 1} column ${board.ball.col + 1}`}
          onPointerDown={startBallDrag}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onKeyDown={handleBallKeyDown}
          style={{
            left: 0,
            top: 0,
            width: 'var(--motion-cell)',
            height: 'var(--motion-cell)',
            transform: buildRestTransform(board.ball.col, board.ball.row),
          }}
          className={cn(
            'az-motion-ball-btn absolute z-20 grid touch-none select-none place-items-center transition-transform duration-[160ms] ease-out focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101214] motion-reduce:transition-none',
            isInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
          )}
        >
          {/* Short motion trail during slide */}
          {ballTrail && !isSolvedState && (
            <span
              aria-hidden="true"
              className={cn(
                'az-motion-ball-trail pointer-events-none absolute rounded-full bg-gradient-to-r from-[#FF6B6B]/0 via-[#C81E1E]/35 to-[#FF6B6B]/0 opacity-75 blur-[1px]',
                ballTrail.axis === 'horizontal'
                  ? 'h-[48%] w-[85%]'
                  : 'h-[85%] w-[48%] bg-gradient-to-b',
                ballTrail.axis === 'horizontal'
                  ? ballTrail.dir > 0
                    ? '-translate-x-3'
                    : 'translate-x-3'
                  : ballTrail.dir > 0
                    ? '-translate-y-3'
                    : 'translate-y-3',
              )}
            />
          )}

          {/* Soft elliptical ground shadow */}
          {!isSolvedState && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[10%] h-[16%] w-[58%] rounded-full bg-black/65 blur-[2px] transition-transform duration-150"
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
              ref={ballVisualRef}
              data-testid="motion-red-ball-visual"
              style={{
                transform: `rotate(${ballRollDeg}deg)`,
              }}
              className={cn(
                'az-motion-ball-sphere relative block size-[70%] rounded-full transition-transform duration-150 ease-out',
                hintMove?.kind === 'ball' &&
                  'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#101214]',
                invalidFeedback && 'ring-2 ring-[#F87171]',
              )}
            />
          </span>
        </button>
      </div>
    </div>
  )
}
