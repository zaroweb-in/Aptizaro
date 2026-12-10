/** Shared visual tokens for AptiZaro game boards, cells, answer cards, and feedback banners. */
export const GAME_SURFACE_CLASSES = {
  shell:
    'relative overflow-hidden rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-[#0b1026] via-[#131136] to-[#1b1548] p-3.5 text-slate-50 shadow-[0_18px_56px_rgba(6,8,28,0.65)] sm:p-5',
  boardContainer:
    'rounded-2xl border border-indigo-300/20 bg-[#0b1029]/80 p-2.5 shadow-inner shadow-black/40 backdrop-blur-sm sm:p-3.5',
  boardCellBase:
    'relative grid aspect-square place-items-center rounded-2xl border transition-all duration-200',
  boardCellDefault:
    'border-indigo-300/15 bg-[#151b3d]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
  boardCellIntersecting:
    'border-violet-400/35 bg-violet-500/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
  boardCellTarget:
    'animate-target-attention motion-reduce:animate-none border-2 border-lime-300 bg-gradient-to-br from-lime-300/25 via-violet-500/20 to-indigo-500/20',
  answerCardBase:
    'group relative flex min-h-20 items-center justify-between gap-3 rounded-2xl border bg-[#141a3d]/90 px-4 py-3 text-left shadow-lg shadow-black/30 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131136] disabled:cursor-default',
  answerCardCorrect:
    'animate-feedback-correct motion-reduce:animate-none border-emerald-400 bg-emerald-500/20 text-emerald-50 shadow-[0_0_24px_rgba(16,185,129,0.35)] ring-2 ring-emerald-400/50',
  answerCardIncorrect:
    'animate-feedback-incorrect motion-reduce:animate-none border-rose-400 bg-rose-500/20 text-rose-50 shadow-[0_0_24px_rgba(244,63,94,0.3)] ring-2 ring-rose-400/50',
} as const
