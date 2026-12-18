import type {
  GeoSudokuDifficulty,
  RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { cn } from '@/lib/utils/cn'

export type DisplayDifficulty = RoundDifficulty | GeoSudokuDifficulty

export interface RoundDifficultyBadgeProps {
  difficulty: DisplayDifficulty
  className?: string
}

const DIFFICULTY_BADGE_STYLES: Record<DisplayDifficulty, { label: string; classes: string }> = {
  easy: {
    label: 'EASY',
    classes: 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]',
  },
  medium: {
    label: 'MEDIUM',
    classes: 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]',
  },
  hard: {
    label: 'HARD',
    classes: 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]',
  },
  expert: {
    label: 'EXPERT',
    classes: 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]',
  },
}

export function RoundDifficultyBadge({ difficulty, className }: RoundDifficultyBadgeProps) {
  const meta = DIFFICULTY_BADGE_STYLES[difficulty]

  return (
    <span
      data-difficulty={difficulty}
      aria-label={`Difficulty: ${meta.label}`}
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em]',
        meta.classes,
        className,
      )}
    >
      {meta.label}
    </span>
  )
}
