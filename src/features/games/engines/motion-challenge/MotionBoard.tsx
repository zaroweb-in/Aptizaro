import { useRef } from 'react'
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
  type MotionMove,
  type MotionSlideRange,
} from '@/features/games/engines/motion-challenge/types'
import type { GameLifecycleState } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface MotionBoardProps {
  board: MotionBoardState
  lifecycle: GameLifecycleState
  isSolving: boolean
  hintMove?: MotionMove | null
  onMove: (move: MotionMove) => void
}

const BLOCK_COLOR_STYLES: Record<MotionBlockColor, string> = {
  cyan: 'border-cyan-200/50 bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-700 shadow-[0_6px_16px_rgba(14,165,233,0.35),inset_0_1px_0_rgba(255,255,255,0.4)]',
  amber:
    'border-amber-200/50 bg-gradient-to-br from-amber-300 via-amber-500 to-orange-700 shadow-[0_6px_16px_rgba(245,158,11,0.35),inset_0_1px_0_rgba(255,255,255,0.45)]',
  violet:
    'border-violet-200/50 bg-gradient-to-br from-violet-400 via-purple-500 to-indigo-800 shadow-[0_6px_16px_rgba(139,92,246,0.35),inset_0_1px_0_rgba(255,255,255,0.4)]',
  emerald:
    'border-emerald-200/50 bg-gradient-to-br from-emerald-300 via-emerald-500 to-teal-800 shadow-[0_6px_16px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.4)]',
  blue: 'border-indigo-200/50 bg-gradient-to-br from-blue-400 via-indigo-500 to-slate-800 shadow-[0_6px_16px_rgba(99,102,241,0.35),inset_0_1px_0_rgba(255,255,255,0.4)]',
  orange:
    'border-orange-200/50 bg-gradient-to-br from-orange-300 via-orange-500 to-rose-700 shadow-[0_6px_16px_rgba(249,115,22,0.35),inset_0_1px_0_rgba(255,255,255,0.4)]',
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
  cellPx: number
  range: MotionSlideRange
  offsetX: number
  offsetY: number
  element: HTMLButtonElement
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function buildRestTransform(
  col: number,
  row: number,
  xWidthCells: number,
  yHeightCells: number,
): string {
  return `translate3d(${(col / xWidthCells) * 100}%, ${(row / yHeightCells) * 100}%, 0)`
}

function buildDragTransform(
  startCol: number,
  startRow: number,
  xWidthCells: number,
  yHeightCells: number,
  offsetX: number,
  offsetY: number,
): string {
  return `translate3d(calc(${(startCol / xWidthCells) * 100}% + ${offsetX}px), calc(${(startRow / yHeightCells) * 100}% + ${offsetY}px), 0)`
}

export function MotionBoard({ board, lifecycle, isSolving, hintMove, onMove }: MotionBoardProps) {
  const boardContainerRef = useRef<HTMLDivElement>(null)
  const targetCellRef = useRef<HTMLDivElement>(null)
  const dragSessionRef = useRef<RefDragSession | null>(null)

  const isInteractive = lifecycle === 'ACTIVE' && !isSolving
  const ballReachableSet = new Set(
    isInteractive ? getBallReachableCells(board).map((c) => `${c.row},${c.col}`) : [],
  )
  const isTargetReachable = ballReachableSet.has(`${board.target.row},${board.target.col}`)
  const wallSet = new Set(board.walls.map((w) => `${w.row},${w.col}`))

  const measureCellPx = (): number => {
    const rect = boardContainerRef.current?.getBoundingClientRect()
    return rect && rect.width > 0 ? rect.width / MOTION_GRID_SIZE : 54
  }

  const updateTargetApproachAttr = (active: boolean) => {
    if (!targetCellRef.current) return
    if (active) {
      targetCellRef.current.setAttribute('data-target-approached', 'true')
    } else {
      targetCellRef.current.removeAttribute('data-target-approached')
    }
  }

  const flushDragTransform = (session: RefDragSession) => {
    const xCells =
      session.targetType === 'block' && session.orientation === 'horizontal'
        ? session.blockLength
        : 1
    const yCells =
      session.targetType === 'block' && session.orientation === 'vertical' ? session.blockLength : 1
    session.element.style.transition = 'none'
    session.element.style.transform = buildDragTransform(
      session.startCol,
      session.startRow,
      xCells,
      yCells,
      session.offsetX,
      session.offsetY,
    )
  }

  const startBallDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isInteractive) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragSessionRef.current = {
      targetType: 'ball',
      blockLength: 1,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRow: board.ball.row,
      startCol: board.ball.col,
      cellPx: measureCellPx(),
      range: getBallSlideRange(board),
      offsetX: 0,
      offsetY: 0,
      element: e.currentTarget,
    }
  }

  const startBlockDrag = (e: React.PointerEvent<HTMLButtonElement>, block: MotionBlock) => {
    if (!isInteractive) return
    const range = getBlockSlideRange(board, block.id)
    if (!range) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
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
      cellPx: measureCellPx(),
      range,
      offsetX: 0,
      offsetY: 0,
      element: e.currentTarget,
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return

    const dx = e.clientX - session.startX
    const dy = e.clientY - session.startY
    const { range, cellPx, startRow, startCol } = session

    if (session.targetType === 'block') {
      if (session.orientation === 'horizontal') {
        session.offsetX = clamp(
          dx,
          (range.minCol - startCol) * cellPx,
          (range.maxCol - startCol) * cellPx,
        )
        session.offsetY = 0
      } else {
        session.offsetX = 0
        session.offsetY = clamp(
          dy,
          (range.minRow - startRow) * cellPx,
          (range.maxRow - startRow) * cellPx,
        )
      }
    } else {
      // Ball locks onto one orthogonal axis (never diagonal) once past 3px
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) {
        return
      }
      const useHorizontal =
        session.orientation === 'horizontal' ||
        (session.orientation === undefined && Math.abs(dx) >= Math.abs(dy))

      if (useHorizontal) {
        session.orientation = 'horizontal'
        session.offsetX = clamp(
          dx,
          (range.minCol - startCol) * cellPx,
          (range.maxCol - startCol) * cellPx,
        )
        session.offsetY = 0
      } else {
        session.orientation = 'vertical'
        session.offsetX = 0
        session.offsetY = clamp(
          dy,
          (range.minRow - startRow) * cellPx,
          (range.maxRow - startRow) * cellPx,
        )
      }

      const previewCol = startCol + Math.round(session.offsetX / cellPx)
      const previewRow = startRow + Math.round(session.offsetY / cellPx)
      updateTargetApproachAttr(previewRow === board.target.row && previewCol === board.target.col)
    }

    // Mutate only DOM transform on drag frames for zero React re-renders and zero jitter
    flushDragTransform(session)
  }

  const finishDrag = (e: React.PointerEvent, cancelled: boolean) => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return
    dragSessionRef.current = null
    updateTargetApproachAttr(false)

    const {
      targetType,
      blockId,
      blockLength,
      orientation,
      cellPx,
      startRow,
      startCol,
      range,
      offsetX,
      offsetY,
      element,
    } = session
    element.style.transition = ''

    const xCells = targetType === 'block' && orientation === 'horizontal' ? blockLength : 1
    const yCells = targetType === 'block' && orientation === 'vertical' ? blockLength : 1

    if (cancelled) {
      element.style.transform = buildRestTransform(startCol, startRow, xCells, yCells)
      return
    }

    let deltaCol = Math.round(offsetX / cellPx)
    let deltaRow = Math.round(offsetY / cellPx)

    // Snap directly into reachable target hole when dragged close to it, preventing overshoot
    if (targetType === 'ball' && isTargetReachable) {
      if (orientation === 'horizontal' && startRow === board.target.row) {
        const targetColDelta = board.target.col - startCol
        if (Math.abs(offsetX - targetColDelta * cellPx) <= cellPx * 0.6) {
          deltaCol = clamp(targetColDelta, range.minCol - startCol, range.maxCol - startCol)
          deltaRow = 0
        }
      } else if (orientation === 'vertical' && startCol === board.target.col) {
        const targetRowDelta = board.target.row - startRow
        if (Math.abs(offsetY - targetRowDelta * cellPx) <= cellPx * 0.6) {
          deltaRow = clamp(targetRowDelta, range.minRow - startRow, range.maxRow - startRow)
          deltaCol = 0
        }
      }
    }

    if (deltaCol === 0 && deltaRow === 0) {
      element.style.transform = buildRestTransform(startCol, startRow, xCells, yCells)
      return
    }

    const nextRow = startRow + deltaRow
    const nextCol = startCol + deltaCol
    element.style.transform = buildRestTransform(nextCol, nextRow, xCells, yCells)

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
    onMove({
      kind: 'ball',
      toRow: board.ball.row + dRow,
      toCol: board.ball.col + dCol,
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
    onMove({
      kind: 'block',
      blockId: block.id,
      toRow: block.row + dRow,
      toCol: block.col + dCol,
    })
  }

  const isSolvedState = board.ball.row === board.target.row && board.ball.col === board.target.col

  return (
    <div
      data-testid="motion-board-frame"
      className="mx-auto w-full max-w-[min(92vw,440px)] md:w-[min(90vw,calc(100dvh-250px),510px)] md:max-w-[510px]"
    >
      <div
        role="grid"
        aria-label="Motion Challenge 6 by 6 puzzle board"
        className="relative aspect-square w-full touch-none select-none rounded-2xl border-2 border-indigo-300/30 bg-[#0b1029]/95 p-2 shadow-[0_16px_48px_rgba(6,8,28,0.75)]"
      >
        <div ref={boardContainerRef} className="relative h-full w-full">
          {/* 6x6 Base Grid Layer */}
          <div className="grid h-full w-full grid-cols-6 grid-rows-6">
            {Array.from({ length: MOTION_GRID_SIZE }).map((_, r) =>
              Array.from({ length: MOTION_GRID_SIZE }).map((__, c) => {
                const cellKey = `${r},${c}`
                const isWall = wallSet.has(cellKey)
                const isTarget = r === board.target.row && c === board.target.col
                const isReachableByBall = ballReachableSet.has(cellKey)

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
                        onMove({ kind: 'ball', toRow: r, toCol: c })
                      }
                    }}
                    className={cn(
                      'relative m-[1.5px] grid place-items-center rounded-lg border transition-colors duration-150',
                      isWall
                        ? 'border-slate-500/45 bg-gradient-to-br from-slate-700 to-slate-900 shadow-inner'
                        : isTarget
                          ? isTargetReachable
                            ? 'border-lime-300/75 bg-lime-300/15 shadow-[0_0_20px_rgba(190,242,100,0.28)] data-[target-approached=true]:border-lime-200 data-[target-approached=true]:bg-lime-300/30'
                            : 'border-lime-300/35 bg-lime-300/10'
                          : isReachableByBall
                            ? 'cursor-pointer border-rose-300/20 bg-rose-500/5 hover:border-rose-300/50 hover:bg-rose-500/15'
                            : 'border-indigo-300/10 bg-[#141b3d]/70',
                    )}
                  >
                    {isWall && (
                      <span
                        aria-hidden="true"
                        className="size-2.5 rotate-45 rounded-[2px] border border-slate-400/50 bg-slate-600/70"
                      />
                    )}

                    {isTarget && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'grid size-[74%] place-items-center rounded-full border-2 bg-slate-950 transition-all duration-150',
                          isTargetReachable
                            ? 'border-lime-300 shadow-[inset_0_4px_10px_rgba(0,0,0,0.95),0_0_22px_rgba(190,242,100,0.55)]'
                            : 'border-lime-300/70 shadow-[inset_0_4px_10px_rgba(0,0,0,0.95),0_0_16px_rgba(190,242,100,0.3)]',
                        )}
                      >
                        <span
                          className={cn(
                            'rounded-full transition-all duration-150',
                            isTargetReachable ? 'size-3 bg-lime-300/70' : 'size-2 bg-lime-300/40',
                          )}
                        />
                      </span>
                    )}

                    {!isTarget && isReachableByBall && (
                      <span aria-hidden="true" className="size-2 rounded-full bg-rose-300/45" />
                    )}
                  </div>
                )
              }),
            )}
          </div>

          {/* Movable Blocks */}
          {board.blocks.map((block) => {
            const isHinted = hintMove?.kind === 'block' && hintMove.blockId === block.id
            const xCells = block.orientation === 'horizontal' ? block.length : 1
            const yCells = block.orientation === 'vertical' ? block.length : 1

            return (
              <button
                key={block.id}
                type="button"
                disabled={!isInteractive}
                aria-label={`${block.orientation} block ${block.id}, length ${block.length} at row ${block.row + 1} column ${block.col + 1}`}
                onPointerDown={(e) => startBlockDrag(e, block)}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => finishDrag(e, false)}
                onPointerCancel={(e) => finishDrag(e, true)}
                onKeyDown={(e) => handleBlockKeyDown(e, block)}
                style={{
                  left: 0,
                  top: 0,
                  width: `${(xCells / MOTION_GRID_SIZE) * 100}%`,
                  height: `${(yCells / MOTION_GRID_SIZE) * 100}%`,
                  transform: buildRestTransform(block.col, block.row, xCells, yCells),
                }}
                className={cn(
                  'absolute touch-none select-none p-[3.5px] transition-transform duration-150 ease-out focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 motion-reduce:transition-none disabled:cursor-default',
                  isInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
                )}
              >
                <span
                  className={cn(
                    'flex h-full w-full items-center justify-center rounded-xl border',
                    BLOCK_COLOR_STYLES[block.color],
                    isHinted && 'ring-2 ring-lime-300 ring-offset-1 ring-offset-[#0b1029]',
                  )}
                >
                  {block.orientation === 'horizontal' ? (
                    <span className="flex gap-1" aria-hidden="true">
                      <span className="h-1.5 w-5 rounded-full bg-white/45" />
                      <span className="h-1.5 w-2 rounded-full bg-white/35" />
                    </span>
                  ) : (
                    <span className="flex flex-col gap-1" aria-hidden="true">
                      <span className="h-5 w-1.5 rounded-full bg-white/45" />
                      <span className="h-2 w-1.5 rounded-full bg-white/35" />
                    </span>
                  )}
                </span>
              </button>
            )
          })}

          {/* Glossy Red Ball — smooth translate3d glide with zero bounce */}
          <button
            type="button"
            disabled={!isInteractive}
            data-draggable={isInteractive ? 'true' : 'false'}
            aria-label={`Red ball at row ${board.ball.row + 1} column ${board.ball.col + 1}`}
            onPointerDown={startBallDrag}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishDrag(e, false)}
            onPointerCancel={(e) => finishDrag(e, true)}
            onKeyDown={handleBallKeyDown}
            style={{
              left: 0,
              top: 0,
              width: `${100 / MOTION_GRID_SIZE}%`,
              height: `${100 / MOTION_GRID_SIZE}%`,
              transform: buildRestTransform(board.ball.col, board.ball.row, 1, 1),
            }}
            className={cn(
              'absolute z-10 grid touch-none select-none place-items-center p-1 transition-transform duration-150 ease-out focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1029] motion-reduce:transition-none',
              isInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
            )}
          >
            <span
              data-testid="motion-red-ball-visual"
              className={cn(
                'relative block size-[82%] rounded-full border bg-gradient-to-br from-rose-300 via-red-500 to-rose-900 transition-shadow duration-200 ease-out',
                isSolvedState
                  ? 'border-lime-200 shadow-[0_0_26px_rgba(190,242,100,0.85),inset_0_-3px_6px_rgba(0,0,0,0.45)] ring-2 ring-lime-300'
                  : isInteractive
                    ? 'border-rose-100/85 shadow-[0_0_20px_rgba(244,63,94,0.72),inset_0_-3px_6px_rgba(0,0,0,0.45)] ring-1 ring-white/25 hover:shadow-[0_0_26px_rgba(244,63,94,0.9)]'
                    : 'border-rose-100/75 shadow-[0_0_16px_rgba(244,63,94,0.55),inset_0_-3px_6px_rgba(0,0,0,0.45)]',
                hintMove?.kind === 'ball' && 'ring-2 ring-lime-300',
              )}
            >
              <span
                aria-hidden="true"
                className="absolute left-[22%] top-[18%] h-[24%] w-[38%] -rotate-12 rounded-full bg-white/65 blur-[0.5px]"
              />
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
