import type { DifficultyLevel } from '@/features/games/registry'
import { cn } from '@/lib/utils/cn'

export interface DifficultyIndicatorProps {
  level: DifficultyLevel
  useGameColor?: boolean
  className?: string
}

const difficultyMeta: Record<DifficultyLevel, { label: string; bars: number; colorClass: string }> =
  {
    foundational: {
      label: 'Foundational',
      bars: 1,
      colorClass: 'text-[var(--text-muted)]',
    },
    intermediate: {
      label: 'Intermediate',
      bars: 2,
      colorClass: 'text-[var(--accent-text)]',
    },
    advanced: {
      label: 'Advanced',
      bars: 3,
      colorClass: 'text-[var(--text)]',
    },
  }

export function DifficultyIndicator({
  level,
  useGameColor = false,
  className,
}: DifficultyIndicatorProps) {
  const meta = difficultyMeta[level]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-mono text-[11px] font-medium',
        !useGameColor && meta.colorClass,
        className,
      )}
      style={useGameColor ? { color: 'var(--game-color)' } : undefined}
      aria-label={`Difficulty: ${meta.label}`}
    >
      <span className="inline-flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            className={cn(
              'w-1 rounded-xs transition-colors',
              bar === 1 && 'h-2',
              bar === 2 && 'h-3',
              bar === 3 && 'h-4',
              bar <= meta.bars ? 'bg-current' : 'bg-[var(--border)]',
            )}
          />
        ))}
      </span>
      <span>{meta.label}</span>
    </span>
  )
}
