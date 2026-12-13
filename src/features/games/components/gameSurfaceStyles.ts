/** Shared visual tokens for AptiZaro game boards, cells, answer cards, and feedback banners. */
export const GAME_SURFACE_CLASSES = {
  shell:
    'relative rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--text)] sm:p-6',
  boardContainer: 'rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4',
  boardCellBase:
    'relative grid aspect-square place-items-center rounded-md border transition-colors duration-150',
  boardCellDefault: 'border-[var(--border)] bg-[var(--surface)]',
  boardCellIntersecting: 'border-[var(--border-strong)] bg-[var(--surface-hover)]',
  boardCellTarget:
    'animate-target-attention motion-reduce:animate-none border-2 border-[var(--accent)] bg-[var(--accent-tint)]',
  answerCardBase:
    'group relative flex min-h-20 items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-default',
  answerCardCorrect:
    'animate-feedback-correct motion-reduce:animate-none border-[var(--success)] bg-[var(--success-bg)] text-[var(--success)]',
  answerCardIncorrect:
    'animate-feedback-incorrect motion-reduce:animate-none border-[var(--danger)] bg-[var(--danger-bg)] text-[var(--danger)]',
} as const
