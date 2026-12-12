/** Shared visual tokens for AptiZaro game boards, cells, answer cards, and feedback banners. */
export const GAME_SURFACE_CLASSES = {
  shell:
    'relative overflow-hidden rounded-2xl border border-[var(--az-border-strong)] bg-[var(--az-surface)] p-3.5 text-[var(--az-text)] shadow-[var(--az-shadow)] sm:p-5',
  boardContainer:
    'rounded-2xl border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] p-2.5 sm:p-3.5',
  boardCellBase:
    'relative grid aspect-square place-items-center rounded-2xl border transition-all duration-200',
  boardCellDefault: 'border-[var(--az-border)] bg-[var(--az-surface)]',
  boardCellIntersecting: 'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)]',
  boardCellTarget:
    'animate-target-attention motion-reduce:animate-none border-2 border-[#D4FF3F] bg-[var(--az-chartreuse-tint)]',
  answerCardBase:
    'group relative flex min-h-20 items-center justify-between gap-3 rounded-2xl border border-[var(--az-border-strong)] bg-[var(--az-surface)] px-4 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-surface)] disabled:cursor-default',
  answerCardCorrect:
    'animate-feedback-correct motion-reduce:animate-none border-[var(--az-success-border)] bg-[var(--az-success-bg)] text-[var(--az-success-ink)] ring-2 ring-[#D4FF3F]/60',
  answerCardIncorrect:
    'animate-feedback-incorrect motion-reduce:animate-none border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] text-[var(--az-danger-ink)] ring-2 ring-red-400/50',
} as const
