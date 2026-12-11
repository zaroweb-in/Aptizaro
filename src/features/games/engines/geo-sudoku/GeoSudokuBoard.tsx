import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { GeoSymbolIcon } from '@/features/games/engines/geo-sudoku/GeoSymbolIcon'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSudokuPuzzle, GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import type { GameLifecycleState } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface GeoSudokuBoardProps {
  puzzle: GeoSudokuPuzzle
  lifecycle: GameLifecycleState
  selectedChoice: GeoSymbolId | null
}

const gridColsClasses: Record<4 | 5 | 6, string> = {
  4: 'grid-cols-4 max-w-[260px] sm:max-w-[300px]',
  5: 'grid-cols-5 max-w-[290px] sm:max-w-[340px]',
  6: 'grid-cols-6 max-w-[310px] sm:max-w-[370px]',
}

const boardSymbolSizeClasses: Record<4 | 5 | 6, string> = {
  4: 'size-11 sm:size-13',
  5: 'size-9 sm:size-11',
  6: 'size-8 sm:size-10',
}

export function GeoSudokuBoard({ puzzle, lifecycle, selectedChoice }: GeoSudokuBoardProps) {
  const isRevealed = lifecycle === 'SUBMITTED' || lifecycle === 'SCORED'
  const isReady = lifecycle === 'READY'

  return (
    <div key={puzzle.puzzleId} className="animate-level-enter motion-reduce:animate-none space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--az-text-muted)]">
        <span>
          Grid:{' '}
          <strong className="text-[var(--az-text)]">
            {puzzle.gridSize} × {puzzle.gridSize}
          </strong>{' '}
          (row &amp; column uniqueness)
        </span>
        <span>
          Target:{' '}
          <strong className="text-[var(--az-chartreuse-ink)]">
            Row {puzzle.targetRow + 1}, Col {puzzle.targetCol + 1}
          </strong>
        </span>
      </div>

      <div
        role="grid"
        aria-label={`Geo Sudoku ${puzzle.gridSize} by ${puzzle.gridSize} puzzle grid`}
        className={cn(
          'mx-auto grid gap-2 sm:gap-2.5',
          GAME_SURFACE_CLASSES.boardContainer,
          gridColsClasses[puzzle.gridSize],
        )}
      >
        {puzzle.puzzleGrid.map((row, rowIndex) =>
          row.map((cell, colIndex) => {
            const isTarget = rowIndex === puzzle.targetRow && colIndex === puzzle.targetCol
            const isIntersecting =
              !isTarget && (rowIndex === puzzle.targetRow || colIndex === puzzle.targetCol)

            const displaySymbol: GeoSymbolId | null = isTarget
              ? isRevealed
                ? puzzle.correctAnswer
                : selectedChoice
              : cell

            const symbolMeta = displaySymbol ? GEO_SYMBOL_MAP[displaySymbol] : null

            const cellLabel = isTarget
              ? displaySymbol
                ? `Target cell row ${rowIndex + 1} column ${colIndex + 1}, selected ${symbolMeta?.label}`
                : `Target cell row ${rowIndex + 1} column ${colIndex + 1}, missing symbol`
              : symbolMeta
                ? `Row ${rowIndex + 1} column ${colIndex + 1}, ${symbolMeta.label}`
                : `Row ${rowIndex + 1} column ${colIndex + 1}, empty`

            return (
              <div
                key={`${rowIndex}-${colIndex}`}
                role="gridcell"
                aria-label={cellLabel}
                className={cn(
                  GAME_SURFACE_CLASSES.boardCellBase,
                  isTarget
                    ? GAME_SURFACE_CLASSES.boardCellTarget
                    : isIntersecting
                      ? GAME_SURFACE_CLASSES.boardCellIntersecting
                      : GAME_SURFACE_CLASSES.boardCellDefault,
                )}
              >
                {isReady && !isTarget ? (
                  <span
                    className="size-2.5 rounded-full bg-[var(--az-lavender-border)]"
                    aria-hidden="true"
                  />
                ) : displaySymbol ? (
                  <GeoSymbolIcon
                    symbol={displaySymbol}
                    animated={!isReady}
                    className={cn(
                      boardSymbolSizeClasses[puzzle.gridSize],
                      isTarget && !isRevealed && 'opacity-90',
                    )}
                  />
                ) : isTarget ? (
                  <span
                    className="font-display text-2xl font-extrabold text-[var(--az-chartreuse-ink)] sm:text-3xl"
                    aria-hidden="true"
                  >
                    ?
                  </span>
                ) : (
                  <span
                    className="text-sm font-bold text-[var(--az-text-muted)]/45"
                    aria-hidden="true"
                  >
                    •
                  </span>
                )}
              </div>
            )
          }),
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--az-text-muted)]">
          Symbols:
        </span>
        {puzzle.symbolPool.map((symbolId) => {
          const meta = GEO_SYMBOL_MAP[symbolId]
          return (
            <span
              key={symbolId}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-2.5 py-1 text-[11px] font-semibold text-[var(--az-text)]"
            >
              <GeoSymbolIcon symbol={symbolId} className="size-4" />
              <span>{meta.label}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}
