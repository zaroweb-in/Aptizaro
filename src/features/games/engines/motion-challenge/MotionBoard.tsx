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
  cyan: 'border-[#0B66C3]/60 border-b-[3px] border-b-[#074B94] bg-gradient-to-b from-[#72E2FF] via-[#22B5F9] to-[#0E74CE] text-white shadow-[0_6px_14px_-2px_rgba(14,116,206,0.42),inset_0_2px_2px_rgba(255,255,255,0.65)]',
  amber:
    'border-[#C26A00]/55 border-b-[3px] border-b-[#8A4600] bg-gradient-to-b from-[#FFE985] via-[#FFBD24] to-[#DC7B06] text-[#4A2600] shadow-[0_6px_14px_-2px_rgba(220,123,6,0.38),inset_0_2px_2px_rgba(255,255,255,0.72)]',
  violet:
    'border-[#5E1CC2]/60 border-b-[3px] border-b-[#431094] bg-gradient-to-b from-[#E5B8FF] via-[#A34DFF] to-[#6820CC] text-white shadow-[0_6px_14px_-2px_rgba(104,32,204,0.42),inset_0_2px_2px_rgba(255,255,255,0.6)]',
  emerald:
    'border-[#0B8748]/60 border-b-[3px] border-b-[#066132] bg-gradient-to-b from-[#82FFC0] via-[#22D172] to-[#0D9149] text-white shadow-[0_6px_14px_-2px_rgba(13,145,73,0.42),inset_0_2px_2px_rgba(255,255,255,0.65)]',
  blue: 'border-[#1C3FA8]/60 border-b-[3px] border-b-[#112A7A] bg-gradient-to-b from-[#96BCFF] via-[#3E76FF] to-[#1A43BD] text-white shadow-[0_6px_14px_-2px_rgba(26,67,189,0.42),inset_0_2px_2px_rgba(255,255,255,0.62)]',
  orange:
    'border-[#BA3B06]/60 border-b-[3px] border-b-[#852602] bg-gradient-to-b from-[#FFC48A] via-[#FF7724] to-[#CE4106] text-white shadow-[0_6px_14px_-2px_rgba(206,65,6,0.42),inset_0_2px_2px_rgba(255,255,255,0.65)]',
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
        className="relative aspect-square w-full touch-none select-none rounded-2xl border-2 border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] p-2 shadow-[var(--az-shadow)]"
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
                        ? 'border-[#394150] border-b-[3px] border-b-[#1E232D] bg-gradient-to-b from-[#6B7487] via-[#4B5261] to-[#2F3541] shadow-[0_4px_8px_rgba(0,0,0,0.28),inset_0_1.5px_1px_rgba(255,255,255,0.28)]'
                        : isTarget
                          ? isTargetReachable
                            ? 'border-emerald-400 bg-emerald-500/15 shadow-[0_0_20px_rgba(36,209,114,0.38)] data-[target-approached=true]:bg-emerald-400/35'
                            : 'border-[var(--az-lavender-border)] bg-[var(--az-surface-inset)]'
                          : isReachableByBall
                            ? 'cursor-pointer border-rose-400/50 bg-rose-500/10 hover:border-rose-400'
                            : 'border-[var(--az-border)] bg-[var(--az-surface)]',
                    )}
                  >
                    {isWall && (
                      <span
                        aria-hidden="true"
                        className="size-3 rotate-45 rounded-[3px] border border-white/30 bg-gradient-to-br from-[#929CB0] to-[#49505F] shadow-[0_2px_4px_rgba(0,0,0,0.35)]"
                      />
                    )}

                    {isTarget && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'grid size-[76%] place-items-center rounded-full border-2 bg-[radial-gradient(circle_at_50%_62%,#252936_0%,#0E1016_68%,#050608_100%)] transition-all duration-150',
                          isTargetReachable
                            ? 'border-emerald-400 shadow-[inset_0_5px_10px_rgba(0,0,0,0.92),0_0_18px_rgba(36,209,114,0.62)]'
                            : 'border-sky-300/80 shadow-[inset_0_5px_10px_rgba(0,0,0,0.92),0_2px_6px_rgba(0,0,0,0.25)]',
                        )}
                      >
                        <span
                          className={cn(
                            'rounded-full transition-all duration-150',
                            isTargetReachable
                              ? 'size-3.5 bg-gradient-to-br from-[#A6FFD1] via-[#24D67B] to-[#098749] shadow-[0_0_10px_rgba(36,214,123,0.9)]'
                              : 'size-2.5 bg-gradient-to-br from-[#B5EEFF] to-[#38A8FF] shadow-[0_1px_4px_rgba(56,168,255,0.65)]',
                          )}
                        />
                      </span>
                    )}

                    {!isTarget && isReachableByBall && (
                      <span
                        aria-hidden="true"
                        className="size-2.5 rounded-full bg-gradient-to-br from-[#FFB0C0] via-[#FF476D] to-[#BD0F34] shadow-[0_2px_6px_rgba(255,71,109,0.5)]"
                      />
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
                  'absolute touch-none select-none p-[3.5px] transition-transform duration-150 ease-out focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] motion-reduce:transition-none disabled:cursor-default',
                  isInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
                )}
              >
                <span
                  className={cn(
                    'relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border',
                    BLOCK_COLOR_STYLES[block.color],
                    isHinted && 'ring-2 ring-[#D4FF3F] ring-offset-1 ring-offset-[#0B0B0B]',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-1.5 top-1 h-[30%] rounded-xl bg-gradient-to-b from-white/45 to-transparent"
                  />
                  {block.orientation === 'horizontal' ? (
                    <span className="relative flex gap-1.5" aria-hidden="true">
                      <span className="h-1.5 w-5 rounded-full bg-current opacity-55 shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
                      <span className="h-1.5 w-2 rounded-full bg-current opacity-40 shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
                    </span>
                  ) : (
                    <span className="relative flex flex-col gap-1.5" aria-hidden="true">
                      <span className="h-5 w-1.5 rounded-full bg-current opacity-55 shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
                      <span className="h-2 w-1.5 rounded-full bg-current opacity-40 shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
                    </span>
                  )}
                </span>
              </button>
            )
          })}

          {/* Soft 3D Coral-Red Active Ball — smooth translate3d glide with zero bounce */}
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
              'absolute z-10 grid touch-none select-none place-items-center p-1 transition-transform duration-150 ease-out focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-surface-inset)] motion-reduce:transition-none',
              isInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
            )}
          >
            <span
              data-testid="motion-red-ball-visual"
              className={cn(
                'relative block size-[82%] rounded-full border border-[#9E0B2D]/75 bg-[radial-gradient(circle_at_32%_28%,#FFB8C6_0%,#FF4268_42%,#C91038_84%,#8A0724_100%)] transition-shadow duration-200 ease-out',
                isSolvedState
                  ? 'shadow-[0_0_24px_rgba(36,214,123,0.85),inset_0_-4px_7px_rgba(95,0,22,0.45),inset_0_2px_4px_rgba(255,255,255,0.65)] ring-2 ring-emerald-400'
                  : isInteractive
                    ? 'shadow-[0_6px_15px_rgba(201,16,56,0.48),inset_0_-4px_7px_rgba(95,0,22,0.45),inset_0_2px_4px_rgba(255,255,255,0.65)] hover:shadow-[0_6px_22px_rgba(255,66,104,0.75),inset_0_-4px_7px_rgba(95,0,22,0.45),inset_0_2px_4px_rgba(255,255,255,0.7)]'
                    : 'shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_-3px_5px_rgba(95,0,22,0.4)]',
                hintMove?.kind === 'ball' && 'ring-2 ring-amber-300',
              )}
            >
              <span
                aria-hidden="true"
                className="absolute left-[21%] top-[16%] h-[25%] w-[40%] -rotate-18 rounded-full bg-white/75 blur-[0.5px]"
              />
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
