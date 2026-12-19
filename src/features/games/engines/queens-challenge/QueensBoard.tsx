import { Crown, Sparkles, X } from 'lucide-react'
import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils/cn'
import { toQueenCellKey, type QueensHintKind } from './solver'
import type { QueensCoordinate } from './types'

export type QueensInteractionMode = 'queen' | 'mark'

interface RegionPaletteEntry {
  readonly fill: string
  readonly boundary: string
  readonly name: string
}

// Bright pastel fills strictly scoped inside the puzzle board cells with crisp region outlines.
const REGION_PALETTE: readonly RegionPaletteEntry[] = [
  { fill: '#FEF08A', boundary: '#CA8A04', name: 'Yellow' },
  { fill: '#BFDBFE', boundary: '#2563EB', name: 'Blue' },
  { fill: '#BBF7D0', boundary: '#16A34A', name: 'Green' },
  { fill: '#FBCFE8', boundary: '#DB2777', name: 'Pink' },
  { fill: '#E9D5FF', boundary: '#9333EA', name: 'Purple' },
  { fill: '#A5F3FC', boundary: '#0891B2', name: 'Cyan' },
  { fill: '#FED7AA', boundary: '#EA580C', name: 'Orange' },
  { fill: '#99F6E4', boundary: '#0D9488', name: 'Teal' },
  { fill: '#C7D2FE', boundary: '#4F46E5', name: 'Indigo' },
  { fill: '#FECDD3', boundary: '#E11D48', name: 'Rose' },
]

export interface QueensBoardProps {
  readonly boardSize: number
  readonly regions: readonly (readonly number[])[]
  readonly playerQueens: readonly QueensCoordinate[]
  readonly markedCells: readonly QueensCoordinate[]
  readonly conflictingKeys: readonly string[]
  readonly threatenedKeys: readonly string[]
  readonly hintedCellKey?: string | null
  readonly hintKind?: QueensHintKind | null
  readonly interactionMode?: QueensInteractionMode
  readonly disabled?: boolean
  readonly onCellActivate: (coord: QueensCoordinate) => void
  readonly onCellToggleMark?: (coord: QueensCoordinate) => void
}

export function QueensBoard({
  boardSize,
  regions,
  playerQueens,
  markedCells,
  conflictingKeys,
  threatenedKeys,
  hintedCellKey = null,
  hintKind = null,
  interactionMode = 'queen',
  disabled = false,
  onCellActivate,
  onCellToggleMark,
}: QueensBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null)

  const playerSet = new Set(playerQueens.map(toQueenCellKey))
  const markedSet = new Set(markedCells.map(toQueenCellKey))
  const conflictingSet = new Set(conflictingKeys)
  const threatenedSet = new Set(threatenedKeys)

  const maxWidthClass =
    boardSize >= 9
      ? 'max-w-[490px]'
      : boardSize >= 7
        ? 'max-w-[460px]'
        : boardSize === 6
          ? 'max-w-[420px]'
          : 'max-w-[360px]'

  const iconSizeClass =
    boardSize >= 9 ? 'size-4 sm:size-5' : boardSize >= 7 ? 'size-5 sm:size-6' : 'size-6 sm:size-7'

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, row: number, col: number) => {
    let nextRow = row
    let nextCol = col

    if (event.key === 'ArrowUp') nextRow = Math.max(0, row - 1)
    else if (event.key === 'ArrowDown') nextRow = Math.min(boardSize - 1, row + 1)
    else if (event.key === 'ArrowLeft') nextCol = Math.max(0, col - 1)
    else if (event.key === 'ArrowRight') nextCol = Math.min(boardSize - 1, col + 1)
    else return

    event.preventDefault()
    const target = boardRef.current?.querySelector<HTMLButtonElement>(
      `[data-cell-id="queens-cell-${nextRow}-${nextCol}"]`,
    )
    target?.focus()
  }

  return (
    <div className="mx-auto w-full">
      <div
        ref={boardRef}
        role="grid"
        aria-label={`${boardSize} by ${boardSize} Region Queens board`}
        className={cn(
          'mx-auto grid w-full overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg)]',
          maxWidthClass,
        )}
        style={{
          gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: boardSize }, (_, row) =>
          Array.from({ length: boardSize }, (_, col) => {
            const key = `${row},${col}`
            const regionId = regions[row]?.[col] ?? 0
            const palette = REGION_PALETTE[regionId % REGION_PALETTE.length]!

            const isPlayerQueen = playerSet.has(key)
            const isMarked = !isPlayerQueen && markedSet.has(key)
            const isConflicting = conflictingSet.has(key)
            const isThreatened = threatenedSet.has(key)
            const isHintTarget = hintedCellKey === key
            const isHintSuggestion = isHintTarget && hintKind === 'suggestion' && !isPlayerQueen
            const isHintDeadEnd = isHintTarget && hintKind === 'dead-end' && isPlayerQueen
            const isHinted =
              isHintSuggestion || (isHintTarget && hintKind === null && !isPlayerQueen)

            // Distinguish region outer boundary edges from thin neutral inner cell dividers.
            const diffTop = row === 0 || regions[row - 1]?.[col] !== regionId
            const diffRight = col === boardSize - 1 || regions[row]?.[col + 1] !== regionId
            const diffBottom = row === boardSize - 1 || regions[row + 1]?.[col] !== regionId
            const diffLeft = col === 0 || regions[row]?.[col - 1] !== regionId

            const innerBorder = '1px solid rgba(15, 23, 42, 0.18)'
            const outerColor = isConflicting ? '#DC2626' : palette.boundary
            const outerBorder = `2.5px solid ${outerColor}`

            const cellDisabled = disabled || (interactionMode === 'mark' && isPlayerQueen)

            const cellStyle: CSSProperties = {
              backgroundColor: isConflicting ? '#FECACA' : isThreatened ? '#FEE2E2' : palette.fill,
              borderTop: diffTop ? outerBorder : innerBorder,
              borderRight: diffRight ? outerBorder : innerBorder,
              borderBottom: diffBottom ? outerBorder : innerBorder,
              borderLeft: diffLeft ? outerBorder : innerBorder,
            }

            const ariaLabel = isPlayerQueen
              ? isConflicting
                ? `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, conflicting queen, click to remove`
                : isHintDeadEnd
                  ? `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, conflict-free queen blocking completion, click to move`
                  : `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, placed queen, click to remove`
              : isHintSuggestion
                ? `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, suggested valid placement`
                : isMarked
                  ? `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, marked X`
                  : isThreatened
                    ? `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, highlighted conflict square`
                    : `Row ${row + 1} Column ${col + 1}, Region ${palette.name}, empty square`

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                data-cell-id={`queens-cell-${row}-${col}`}
                data-region-id={regionId}
                data-state={
                  isPlayerQueen
                    ? isConflicting
                      ? 'queen-conflict'
                      : isHintDeadEnd
                        ? 'queen-blocked'
                        : 'queen'
                    : isHintSuggestion
                      ? 'hint-suggestion'
                      : isMarked
                        ? 'marked-x'
                        : isThreatened
                          ? 'conflict-square'
                          : 'empty'
                }
                data-hint={isHintTarget ? (hintKind ?? 'suggestion') : undefined}
                aria-label={ariaLabel}
                aria-pressed={interactionMode === 'mark' ? isMarked : isPlayerQueen}
                disabled={cellDisabled}
                style={cellStyle}
                onClick={() => {
                  if (!cellDisabled) {
                    onCellActivate({ row, col })
                  }
                }}
                onContextMenu={(event) => {
                  if (!disabled && !isPlayerQueen && onCellToggleMark) {
                    event.preventDefault()
                    onCellToggleMark({ row, col })
                  }
                }}
                onKeyDown={(event) => handleKeyDown(event, row, col)}
                className={cn(
                  'relative grid aspect-square min-h-[26px] w-full cursor-pointer place-items-center text-[#111827] transition-[filter,box-shadow] duration-150 hover:brightness-95 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B0B0B] sm:min-h-[36px]',
                  isHintSuggestion &&
                    'z-10 ring-[3px] ring-inset ring-emerald-700 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6)]',
                  isHintDeadEnd && 'z-10 ring-[3px] ring-inset ring-amber-600',
                  !isHintSuggestion &&
                    !isHintDeadEnd &&
                    isHinted &&
                    'ring-2 ring-inset ring-dashed ring-[#0B0B0B]',
                  disabled && 'pointer-events-none opacity-85',
                )}
              >
                {isPlayerQueen && (
                  <Crown
                    className={cn(
                      iconSizeClass,
                      isConflicting ? 'text-[#B91C1C]' : 'text-[#111827]',
                    )}
                    aria-hidden="true"
                  />
                )}

                {isMarked && (
                  <X
                    className={cn(
                      boardSize >= 9 ? 'size-3.5 sm:size-4' : 'size-4 sm:size-5',
                      'text-[#334155]',
                    )}
                    aria-hidden="true"
                  />
                )}

                {isHinted && !isMarked && (
                  <span
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full shadow-sm sm:size-7',
                      isHintSuggestion ? 'bg-emerald-700 text-white' : 'bg-[#0F172A] text-white',
                    )}
                    aria-hidden="true"
                  >
                    <Sparkles className="size-3.5" aria-hidden="true" />
                  </span>
                )}
              </button>
            )
          }),
        )}
      </div>
    </div>
  )
}
