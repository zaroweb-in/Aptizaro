import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Crown,
  Grid3X3,
  Route,
  Shuffle,
  Sparkles,
} from 'lucide-react'
import type { GameSlug } from '@/features/games/registry'
import { cn } from '@/lib/utils/cn'

export interface GamePreviewProps {
  slug: GameSlug
  className?: string
}

export function GamePreview({ slug, className }: GamePreviewProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative flex h-28 w-full items-center justify-between overflow-hidden rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-4 py-3',
        className,
      )}
    >
      {slug === 'motion-challenge' && (
        <>
          <div className="relative grid grid-cols-4 gap-1 rounded-lg border border-[var(--az-border)] bg-[var(--az-surface)] p-1.5">
            <span className="grid size-4 place-items-center rounded-[4px] bg-[var(--az-surface-inset)]">
              <span className="size-2.5 rounded-full bg-[#D4FF3F] shadow-[0_0_8px_rgba(212,255,63,0.7)]" />
            </span>
            <span className="size-4 rounded-[4px] bg-[var(--az-surface-inset)]" />
            <span className="size-4 rounded-[4px] bg-[#CBB3E8]" />
            <span className="size-4 rounded-[4px] bg-[var(--az-surface-inset)]" />

            <span className="size-4 rounded-[4px] bg-[var(--az-surface-inset)]" />
            <span className="col-span-2 h-4 rounded-[4px] bg-[#CBB3E8]/80" />
            <span className="size-4 rounded-[4px] bg-[var(--az-surface-inset)]" />

            <span className="size-4 rounded-[4px] bg-[var(--az-text-muted)]" />
            <span className="size-4 rounded-[4px] bg-[var(--az-surface-inset)]" />
            <span className="size-4 rounded-[4px] bg-[#CBB3E8]/55" />
            <span className="grid size-4 place-items-center rounded-[4px] border border-[#D4FF3F] bg-[var(--az-surface-inset)]">
              <span className="size-2 rounded-full border-2 border-[#D4FF3F]" />
            </span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Route className="size-5 text-[var(--az-lavender-ink)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
              6×6 Path
            </span>
          </div>
        </>
      )}

      {slug === 'geo-sudoku' && (
        <>
          <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--az-border)] bg-[var(--az-surface)] p-1.5">
            {[
              'circle',
              'triangle',
              'square',
              'diamond',
              'square',
              'active',
              'diamond',
              'triangle',
              'triangle',
              'diamond',
              'circle',
              'square',
            ].map((cell, idx) => (
              <span
                key={idx}
                className={cn(
                  'grid size-4 place-items-center rounded-[3px]',
                  cell === 'active'
                    ? 'border border-[#D4FF3F] bg-[var(--az-chartreuse-tint)] text-[9px] font-bold text-[var(--az-chartreuse-ink)]'
                    : 'bg-[var(--az-surface-inset)] text-[var(--az-text)]',
                )}
              >
                {cell === 'circle' && <span className="size-2 rounded-full bg-[#D4FF3F]" />}
                {cell === 'square' && <span className="size-2 rounded-[1px] bg-[#CBB3E8]" />}
                {cell === 'diamond' && (
                  <span className="size-2 rotate-45 bg-[var(--az-text-muted)]" />
                )}
                {cell === 'triangle' && (
                  <span className="size-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-[var(--az-text)]" />
                )}
                {cell === 'active' && '?'}
              </span>
            ))}
          </div>
          <div className="flex flex-col items-end gap-1">
            <Grid3X3 className="size-5 text-[var(--az-lavender-ink)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
              Latin Grid
            </span>
          </div>
        </>
      )}

      {slug === 'switch-challenge' && (
        <>
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1">
              <span className="size-3.5 rounded-full bg-[#D4FF3F]" />
              <span className="size-3.5 rounded-[3px] bg-[#CBB3E8]" />
              <span className="size-3.5 rotate-45 rounded-[2px] bg-[var(--az-text-muted)]" />
            </div>
            <div className="flex items-center gap-1 rounded-md border border-[var(--az-lavender-border)] bg-[var(--az-surface)] px-2 py-0.5 text-[10px] font-bold tracking-widest text-[var(--az-text)]">
              <span>3</span>
              <span className="text-[var(--az-chartreuse-ink)]">1</span>
              <span className="text-[var(--az-lavender-ink)]">2</span>
            </div>
            <div className="flex items-center gap-1 text-[var(--az-text-muted)]">
              <ArrowDown className="size-3" />
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Shuffle className="size-5 text-[var(--az-lavender-ink)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--az-text-muted)]">
              Pipeline
            </span>
          </div>
        </>
      )}

      {slug === 'inductive-challenge' && (
        <>
          <div className="flex items-center gap-1.5">
            <span className="size-4 rotate-45 rounded-[2px] border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)]" />
            <ArrowRight className="size-3 text-[var(--az-text-muted)]" />
            <span className="size-4 rounded-full border border-[#CBB3E8] bg-[#CBB3E8]/35" />
            <ArrowRight className="size-3 text-[var(--az-text-muted)]" />
            <span className="grid size-4 place-items-center rounded-[3px] border border-dashed border-[#D4FF3F] text-[9px] font-bold text-[var(--az-chartreuse-ink)]">
              ?
            </span>
          </div>
          <Sparkles className="size-5 text-[var(--az-text-muted)]" />
        </>
      )}

      {slug === 'grid-challenge' && (
        <>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--az-border)] bg-[var(--az-surface)] p-1.5">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
              <span
                key={cell}
                className={cn(
                  'size-3.5 rounded-[3px]',
                  cell === 1 || cell === 4 || cell === 6
                    ? 'bg-[#CBB3E8]'
                    : 'bg-[var(--az-surface-inset)]',
                )}
              />
            ))}
          </div>
          <Grid3X3 className="size-5 text-[var(--az-text-muted)]" />
        </>
      )}

      {slug === 'tab-based-di' && (
        <>
          <div className="flex items-end gap-1.5 rounded-lg border border-[var(--az-border)] bg-[var(--az-surface)] px-2.5 py-2">
            <span className="h-4 w-2.5 rounded-t bg-[var(--az-text-muted)]" />
            <span className="h-7 w-2.5 rounded-t bg-[#CBB3E8]" />
            <span className="h-5 w-2.5 rounded-t bg-[var(--az-lavender-tint)]" />
            <span className="h-9 w-2.5 rounded-t bg-[#D4FF3F]" />
          </div>
          <BarChart3 className="size-5 text-[var(--az-text-muted)]" />
        </>
      )}

      {slug === 'tab-based-rc' && (
        <>
          <div className="w-28 space-y-1.5 rounded-lg border border-[var(--az-border)] bg-[var(--az-surface)] p-2">
            <span className="block h-1.5 w-16 rounded-full bg-[#CBB3E8]" />
            <span className="block h-1.5 w-full rounded-full bg-[var(--az-surface-inset)]" />
            <span className="block h-1.5 w-20 rounded-full bg-[var(--az-border-strong)]" />
            <span className="block h-1.5 w-14 rounded-full bg-[#D4FF3F]" />
          </div>
          <BookOpen className="size-5 text-[var(--az-text-muted)]" />
        </>
      )}

      {slug === 'queens-challenge' && (
        <>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--az-border)] bg-[var(--az-surface)] p-1.5">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
              <span
                key={cell}
                className={cn(
                  'grid size-4 place-items-center rounded-[3px]',
                  cell === 1 || cell === 6
                    ? 'bg-[#CBB3E8] text-[#0B0B0B]'
                    : cell % 2 === 0
                      ? 'bg-[var(--az-surface-inset)]'
                      : 'bg-[var(--az-surface)]',
                )}
              >
                {(cell === 1 || cell === 6) && <Crown className="size-2.5" />}
              </span>
            ))}
          </div>
          <Crown className="size-5 text-[var(--az-text-muted)]" />
        </>
      )}
    </div>
  )
}
