import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  formatAccuracyPercent,
  formatPoints,
  type LeaderboardPlayer,
} from '@/features/leaderboard/leaderboardHelpers'
import { cn } from '@/lib/utils/cn'

export interface PlayerPopoverProps {
  readonly id: string
  readonly player: LeaderboardPlayer
  readonly align?: 'left' | 'center' | 'right'
}

export function PlayerPopover({ id, player, align = 'center' }: PlayerPopoverProps) {
  const positionClass =
    align === 'left' ? 'left-0' : align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'

  const arrowClass =
    align === 'left' ? 'left-6' : align === 'right' ? 'right-6' : 'left-1/2 -translate-x-1/2'

  return (
    <div
      id={id}
      role="tooltip"
      className={cn(
        'lb-popover-enter pointer-events-none absolute bottom-full z-50 mb-3 w-52 rounded-[12px] border-[0.5px] border-[var(--border-strong)] bg-[var(--surface)] p-3 text-left shadow-lg',
        positionClass,
      )}
    >
      <div className="flex items-center gap-2.5">
        <UserAvatar
          avatar={player.avatar}
          size="md"
          className="size-10 shrink-0 rounded-full"
          label={`${player.name} avatar`}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-[var(--text)]">{player.name}</p>
          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--accent-text)]">#{player.rank}</span>
            <span>·</span>
            <span>Lv.{player.level}</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 space-y-1.5 border-t border-[var(--border)] pt-2 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[var(--text)]">
            {formatPoints(player.points)} pts
          </span>
          <span className="text-[var(--text-muted)]">
            {player.gamesCompleted} {player.gamesCompleted === 1 ? 'game' : 'games'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-muted)]">Today&apos;s Accuracy</span>
          <span className="font-semibold text-[var(--text)]">
            {formatAccuracyPercent(player.accuracyPercent)}
          </span>
        </div>
      </div>

      <span
        aria-hidden="true"
        className={cn(
          'absolute -bottom-1.5 size-2.5 rotate-45 border-b-[0.5px] border-r-[0.5px] border-[var(--border-strong)] bg-[var(--surface)]',
          arrowClass,
        )}
      />
    </div>
  )
}
