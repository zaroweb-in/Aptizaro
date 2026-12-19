import type { KeyboardEvent } from 'react'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import type {
  GridChallengePuzzle,
  GridCoordinate,
  GridRoundPhase,
} from '@/features/games/engines/grid-challenge/types'
import {
  areGridCoordinatesEqual,
  createGridCoordinate,
  toGridCellId,
} from '@/features/games/engines/grid-challenge/validator'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import type { GameLifecycleState } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface GridChallengeBoardProps {
  puzzle: GridChallengePuzzle
  lifecycle: GameLifecycleState
  roundPhase: GridRoundPhase
  activeFlashIndex: number | null
  enteredSequence: readonly GridCoordinate[]
  hintCell: { cellId: string; stepNumber: number } | null
  recallTimedOut: boolean
  onSelectCell: (coord: GridCoordinate) => void
}

const GRID_MAX_WIDTH_CLASS: Record<GridChallengePuzzle['gridSize'], string> = {
  6: 'max-w-[min(100%,460px)] lg:max-w-[min(100%,calc(100dvh-250px),460px)]',
  8: 'max-w-[min(100%,496px)] lg:max-w-[min(100%,calc(100dvh-250px),496px)]',
  10: 'max-w-[min(100%,520px)] lg:max-w-[min(100%,calc(100dvh-240px),520px)]',
}

const CELL_SIZE_CLASS: Record<GridChallengePuzzle['gridSize'], string> = {
  6: 'min-h-[38px] sm:min-h-[44px] text-sm sm:text-base',
  8: 'min-h-[32px] sm:min-h-[40px] text-xs sm:text-sm',
  10: 'min-h-[26px] sm:min-h-[36px] text-[11px] sm:text-xs',
}

export function GridChallengeBoard({
  puzzle,
  lifecycle,
  roundPhase,
  activeFlashIndex,
  enteredSequence,
  hintCell,
  recallTimedOut,
  onSelectCell,
}: GridChallengeBoardProps) {
  const isMemorize = lifecycle === 'ACTIVE' && roundPhase === 'MEMORIZE'
  const isRecall = lifecycle === 'ACTIVE' && roundPhase === 'RECALL' && !recallTimedOut
  const showFeedback =
    lifecycle === 'SUBMITTED' || lifecycle === 'SCORED' || roundPhase === 'RESULT'

  const activeTargetCell =
    isMemorize && activeFlashIndex !== null ? puzzle.sequence[activeFlashIndex] : undefined

  function handleCellKeyDown(row: number, col: number, event: KeyboardEvent<HTMLButtonElement>) {
    if (!isRecall) return

    let nextRow = row
    let nextCol = col
    if (event.key === 'ArrowUp') {
      nextRow = Math.max(0, row - 1)
    } else if (event.key === 'ArrowDown') {
      nextRow = Math.min(puzzle.gridSize - 1, row + 1)
    } else if (event.key === 'ArrowLeft') {
      nextCol = Math.max(0, col - 1)
    } else if (event.key === 'ArrowRight') {
      nextCol = Math.min(puzzle.gridSize - 1, col + 1)
    } else {
      return
    }

    event.preventDefault()
    const nextCellId = toGridCellId(nextRow, nextCol)
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`[data-cell-id="${nextCellId}"]`)
      ?.focus()
  }

  return (
    <div
      style={getGameAccentStyle('grid-challenge')}
      className={cn(GAME_SURFACE_CLASSES.boardContainer, 'select-none')}
    >
      <div
        role="grid"
        aria-label={`Grid Challenge ${puzzle.gridSize} by ${puzzle.gridSize} board`}
        className={cn(
          'mx-auto grid w-full touch-manipulation',
          puzzle.gridSize === 10 ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2',
          GRID_MAX_WIDTH_CLASS[puzzle.gridSize],
        )}
        style={{
          gridTemplateColumns: `repeat(${puzzle.gridSize}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: puzzle.gridSize }).map((_, rowIdx) =>
          Array.from({ length: puzzle.gridSize }).map((__, colIdx) => {
            const cellId = toGridCellId(rowIdx, colIdx)
            const coord = createGridCoordinate(rowIdx, colIdx)

            const isFlashActive =
              activeTargetCell !== undefined && areGridCoordinatesEqual(activeTargetCell, coord)

            const enteredIndex = enteredSequence.findIndex((item) =>
              areGridCoordinatesEqual(item, coord),
            )
            const isSelectedInRecall = enteredIndex !== -1
            const targetIndex = puzzle.sequence.findIndex((item) =>
              areGridCoordinatesEqual(item, coord),
            )
            const isHintTarget = isRecall && hintCell?.cellId === cellId

            const isMatchedAtFeedback =
              showFeedback &&
              enteredIndex !== -1 &&
              targetIndex !== -1 &&
              enteredIndex === targetIndex
            const isWrongAtFeedback =
              showFeedback && enteredIndex !== -1 && enteredIndex !== targetIndex
            const isMissedExpectedAtFeedback =
              showFeedback && targetIndex !== -1 && enteredIndex !== targetIndex

            let stateDetail = ''
            if (isFlashActive && activeFlashIndex !== null) {
              stateDetail = `, illuminated dot ${activeFlashIndex + 1}`
            } else if (isSelectedInRecall) {
              stateDetail = `, selected step ${enteredIndex + 1}`
            } else if (isHintTarget && hintCell) {
              stateDetail = `, hint next step ${hintCell.stepNumber}`
            } else if (isMatchedAtFeedback) {
              stateDetail = `, matched step ${targetIndex + 1}`
            } else if (isMissedExpectedAtFeedback) {
              stateDetail = `, expected step ${targetIndex + 1}`
            }

            return (
              <button
                key={cellId}
                type="button"
                disabled={!isRecall}
                aria-disabled={isSelectedInRecall || undefined}
                aria-pressed={isRecall ? isSelectedInRecall : undefined}
                aria-label={`Row ${rowIdx + 1} Column ${colIdx + 1} (${cellId})${stateDetail}`}
                data-cell-id={cellId}
                data-flashing={isFlashActive ? 'true' : undefined}
                onKeyDown={(event) => handleCellKeyDown(rowIdx, colIdx, event)}
                onClick={() => {
                  if (!isRecall || isSelectedInRecall) return
                  onSelectCell(coord)
                }}
                style={
                  isFlashActive
                    ? {
                        backgroundColor: 'var(--game-color)',
                        borderColor: 'var(--game-color)',
                        color: '#0B0B0B',
                        boxShadow:
                          '0 0 0 2px color-mix(in srgb, var(--game-color) 45%, transparent)',
                      }
                    : isSelectedInRecall && !showFeedback
                      ? {
                          backgroundColor: 'var(--game-color-soft)',
                          borderColor: 'var(--game-color)',
                        }
                      : undefined
                }
                className={cn(
                  'relative grid aspect-square w-full place-items-center rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg)]',
                  CELL_SIZE_CLASS[puzzle.gridSize],
                  isFlashActive
                    ? 'z-10 border-2 font-mono font-bold transition-none ring-2 ring-[var(--text)]/70'
                    : isMatchedAtFeedback
                      ? 'transition-colors duration-150 border-2 border-[var(--success)] bg-[var(--success-bg)] text-[var(--success)] font-mono font-semibold'
                      : isWrongAtFeedback
                        ? 'transition-colors duration-150 border-2 border-[var(--danger)] bg-[var(--danger-bg)] text-[var(--danger)] font-mono font-semibold'
                        : isMissedExpectedAtFeedback
                          ? 'transition-colors duration-150 border-2 border-dashed border-[var(--game-color)] bg-[var(--game-color-soft)] font-mono font-semibold text-[var(--text)]'
                          : isSelectedInRecall
                            ? 'transition-colors duration-150 border-2 font-mono font-semibold text-[var(--text)]'
                            : isHintTarget
                              ? 'transition-colors duration-150 border-2 border-dashed border-[var(--warning)] bg-[var(--warning-bg)] font-mono text-[var(--warning)]'
                              : isRecall
                                ? 'transition-colors duration-150 border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--game-color)] hover:bg-[var(--surface-hover)] cursor-pointer'
                                : 'transition-colors duration-150 border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] cursor-default',
                )}
              >
                {isFlashActive && activeFlashIndex !== null ? (
                  <span className="flex size-[68%] items-center justify-center rounded-full bg-[#0B0B0B]/20 font-mono font-bold tabular-nums text-[#0B0B0B]">
                    {activeFlashIndex + 1}
                  </span>
                ) : !isFlashActive && isSelectedInRecall && !showFeedback ? (
                  <span
                    className="flex size-[64%] items-center justify-center rounded-full font-mono font-bold tabular-nums"
                    style={{
                      backgroundColor: 'var(--game-color)',
                      color: '#0B0B0B',
                    }}
                  >
                    {enteredIndex + 1}
                  </span>
                ) : !isFlashActive && isHintTarget && hintCell && !isSelectedInRecall ? (
                  <span className="font-mono text-[10px] font-semibold tabular-nums sm:text-xs">
                    #{hintCell.stepNumber}
                  </span>
                ) : showFeedback && targetIndex !== -1 ? (
                  <span className="font-mono font-bold tabular-nums">{targetIndex + 1}</span>
                ) : showFeedback && isWrongAtFeedback ? (
                  <span className="font-mono font-bold">✕</span>
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'rounded-full bg-[var(--border-strong)]/60',
                      puzzle.gridSize === 10 ? 'size-1.5' : 'size-2',
                    )}
                  />
                )}
              </button>
            )
          }),
        )}
      </div>
    </div>
  )
}
