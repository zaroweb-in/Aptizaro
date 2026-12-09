import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Crown,
  Grid3X3,
  Hash,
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
        'relative flex h-24 w-full items-center justify-between overflow-hidden rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3',
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-4 -top-4 size-20 rounded-full bg-lime-300/10 blur-xl" />

      {slug === 'motion-challenge' && (
        <>
          <div className="grid grid-cols-4 gap-1">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((cell) => (
              <span
                key={cell}
                className={cn(
                  'size-3.5 rounded-[3px]',
                  cell === 0 && 'bg-lime-300',
                  cell === 1 || cell === 5 || cell === 6 ? 'bg-lime-300/25' : '',
                  cell === 7 && 'border border-cyan-300 bg-cyan-300/30',
                  cell !== 0 &&
                    cell !== 1 &&
                    cell !== 5 &&
                    cell !== 6 &&
                    cell !== 7 &&
                    'bg-slate-800',
                )}
              />
            ))}
          </div>
          <Route className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'geo-sudoku' && (
        <>
          <div className="grid grid-cols-3 gap-1">
            {['1', '•', '3', '•', '2', '•', '3', '•', '1'].map((token, idx) => (
              <span
                key={idx}
                className={cn(
                  'grid size-4 place-items-center rounded-[3px] text-[9px] font-bold',
                  token === '•' ? 'bg-slate-800 text-slate-500' : 'bg-lime-300/15 text-lime-200',
                )}
              >
                {token}
              </span>
            ))}
          </div>
          <Hash className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'inductive-challenge' && (
        <>
          <div className="flex items-center gap-1.5">
            <span className="size-4 rotate-45 rounded-[2px] border border-lime-300/60 bg-lime-300/20" />
            <ArrowRight className="size-3 text-slate-500" />
            <span className="size-4 rounded-full border border-cyan-300/60 bg-cyan-300/20" />
            <ArrowRight className="size-3 text-slate-500" />
            <span className="grid size-4 place-items-center rounded-[3px] border border-dashed border-lime-300 text-[9px] font-bold text-lime-300">
              ?
            </span>
          </div>
          <Sparkles className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'grid-challenge' && (
        <>
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
              <span
                key={cell}
                className={cn(
                  'size-3.5 rounded-[3px]',
                  cell === 1 || cell === 4 || cell === 6 ? 'bg-lime-300' : 'bg-slate-800',
                )}
              />
            ))}
          </div>
          <Grid3X3 className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'switch-challenge' && (
        <>
          <div className="flex items-center gap-1.5 text-[10px] font-bold">
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">A B C</span>
            <span className="rounded bg-lime-300/15 px-1.5 py-0.5 text-lime-200">3 1 2</span>
            <span className="rounded bg-cyan-300/15 px-1.5 py-0.5 text-cyan-200">C A B</span>
          </div>
          <Shuffle className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'tab-based-di' && (
        <>
          <div className="flex items-end gap-1.5">
            <span className="h-4 w-2.5 rounded-t bg-slate-700" />
            <span className="h-7 w-2.5 rounded-t bg-lime-300/70" />
            <span className="h-5 w-2.5 rounded-t bg-cyan-300/60" />
            <span className="h-9 w-2.5 rounded-t bg-lime-300" />
          </div>
          <BarChart3 className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'tab-based-rc' && (
        <>
          <div className="w-28 space-y-1.5">
            <span className="block h-1.5 w-16 rounded-full bg-lime-300/50" />
            <span className="block h-1.5 w-full rounded-full bg-slate-700" />
            <span className="block h-1.5 w-24 rounded-full bg-slate-700" />
            <span className="block h-1.5 w-20 rounded-full bg-cyan-300/40" />
          </div>
          <BookOpen className="size-6 text-lime-300/80" />
        </>
      )}

      {slug === 'queens-challenge' && (
        <>
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
              <span
                key={cell}
                className={cn(
                  'grid size-4 place-items-center rounded-[3px] text-[9px] font-bold',
                  cell === 1 || cell === 6
                    ? 'bg-lime-300/20 text-lime-300'
                    : cell % 2 === 0
                      ? 'bg-slate-800 text-slate-600'
                      : 'bg-slate-800/60 text-slate-600',
                )}
              >
                {cell === 1 || cell === 6 ? '♛' : ''}
              </span>
            ))}
          </div>
          <Crown className="size-6 text-lime-300/80" />
        </>
      )}
    </div>
  )
}
