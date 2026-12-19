import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, Crown, Medal, Minus, Sparkles } from 'lucide-react'
import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  formatAccuracyPercent,
  formatPoints,
  getNextTierProgress,
  type LeaderboardPlayer,
  type LeaderboardTier,
} from '@/features/leaderboard/leaderboardHelpers'
import { cn } from '@/lib/utils/cn'

export interface RankRowProps {
  readonly player: LeaderboardPlayer
}

const TIER_STYLES: Record<LeaderboardTier, { readonly label: string; readonly color: string }> = {
  platinum: { label: 'Platinum', color: 'text-[var(--lb-platinum)]' },
  gold: { label: 'Gold', color: 'text-[var(--lb-gold)]' },
  silver: { label: 'Silver', color: 'text-[var(--lb-silver)]' },
  bronze: { label: 'Bronze', color: 'text-[var(--lb-bronze)]' },
  rising: { label: 'Rising', color: 'text-[var(--lb-rising)]' },
}

export function RankRow({ player }: RankRowProps) {
  const [tierOpen, setTierOpen] = useState(false)
  const tierPopoverId = useId()
  const tierStyle = TIER_STYLES[player.tier]
  const nextTierText = getNextTierProgress(player.points, player.tier)

  return (
    <li
      data-leaderboard-rank={player.rank}
      data-current-user={player.isCurrentUser ? 'true' : undefined}
      className={cn(
        'flex min-h-[64px] items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-2.5 transition-colors duration-150 last:border-b-0 sm:px-5',
        player.isCurrentUser
          ? 'border-l-2 border-l-[var(--accent)] bg-[var(--accent-tint)]'
          : 'hover:bg-[var(--surface-hover)]',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-10 shrink-0 font-mono text-[20px] font-medium tabular-nums text-[var(--text-muted)]">
          #{player.rank}
        </span>

        <UserAvatar
          avatar={player.avatar}
          size="md"
          className="size-10 shrink-0 rounded-full"
          label={`${player.name} avatar`}
        />

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-[var(--text)]">{player.name}</span>
            {player.isCurrentUser && (
              <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                You
              </span>
            )}
          </div>
          <p className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            {formatPoints(player.points)} pts · {player.gamesCompleted}{' '}
            {player.gamesCompleted === 1 ? 'game' : 'games'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
        <span
          data-leaderboard-accuracy={
            player.accuracyPercent === null ? 'none' : player.accuracyPercent
          }
          aria-label={`Today's accuracy ${formatAccuracyPercent(player.accuracyPercent)}`}
          className={cn(
            'min-w-[44px] text-right font-mono text-xs font-semibold tabular-nums sm:text-sm',
            player.accuracyPercent === null ? 'text-[var(--text-muted)]' : 'text-[var(--text)]',
          )}
        >
          {formatAccuracyPercent(player.accuracyPercent)}
        </span>

        {player.rankDelta !== undefined && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums',
              player.rankDelta > 0
                ? 'text-[var(--success)]'
                : player.rankDelta < 0
                  ? 'text-[var(--danger)]'
                  : 'text-[var(--text-muted)]',
            )}
            aria-label={
              player.rankDelta > 0
                ? `Up ${player.rankDelta}`
                : player.rankDelta < 0
                  ? `Down ${Math.abs(player.rankDelta)}`
                  : 'No rank change'
            }
          >
            {player.rankDelta > 0 ? (
              <ArrowUp className="size-3" aria-hidden="true" />
            ) : player.rankDelta < 0 ? (
              <ArrowDown className="size-3" aria-hidden="true" />
            ) : (
              <Minus className="size-3" aria-hidden="true" />
            )}
          </span>
        )}

        <div
          className="relative"
          onMouseEnter={() => setTierOpen(true)}
          onMouseLeave={() => setTierOpen(false)}
        >
          <button
            type="button"
            aria-describedby={tierOpen ? tierPopoverId : undefined}
            aria-label={`${tierStyle.label} tier: ${nextTierText}`}
            onFocus={() => setTierOpen(true)}
            onBlur={() => setTierOpen(false)}
            onClick={() => setTierOpen((prev) => !prev)}
            className={cn(
              'grid size-8 place-items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
              tierStyle.color,
            )}
          >
            {player.tier === 'platinum' || player.tier === 'gold' ? (
              <Crown className="size-4" aria-hidden="true" />
            ) : player.tier === 'silver' || player.tier === 'bronze' ? (
              <Medal className="size-4" aria-hidden="true" />
            ) : (
              <Sparkles className="size-4" aria-hidden="true" />
            )}
          </button>

          {tierOpen && (
            <div
              id={tierPopoverId}
              role="tooltip"
              className="lb-popover-enter pointer-events-none absolute bottom-full right-0 z-40 mb-2 w-44 rounded-[12px] border-[0.5px] border-[var(--border-strong)] bg-[var(--surface)] p-2.5 text-left shadow-lg"
            >
              <p className={cn('text-xs font-semibold', tierStyle.color)}>{tierStyle.label} tier</p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                {nextTierText}
              </p>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
