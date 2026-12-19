import { Award, Crown, Lock, Medal, Sparkles } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  formatAccuracyPercent,
  formatPoints,
  type LeaderboardPlayer,
  type LeaderboardTier,
} from '@/features/leaderboard/leaderboardHelpers'
import { cn } from '@/lib/utils/cn'

export interface YouCardProps {
  readonly isAuthenticated: boolean
  readonly player: LeaderboardPlayer | null
  readonly compact?: boolean
  readonly className?: string
}

const TIER_META: Record<LeaderboardTier, { readonly label: string; readonly colorClass: string }> =
  {
    platinum: { label: 'Platinum', colorClass: 'text-[var(--lb-platinum)]' },
    gold: { label: 'Gold', colorClass: 'text-[var(--lb-gold)]' },
    silver: { label: 'Silver', colorClass: 'text-[var(--lb-silver)]' },
    bronze: { label: 'Bronze', colorClass: 'text-[var(--lb-bronze)]' },
    rising: { label: 'Rising', colorClass: 'text-[var(--lb-rising)]' },
  }

function TierBadgeIcon({ tier, className }: { tier: LeaderboardTier; className?: string }) {
  if (tier === 'platinum' || tier === 'gold') {
    return <Crown className={className} aria-hidden="true" />
  }
  if (tier === 'silver' || tier === 'bronze') {
    return <Medal className={className} aria-hidden="true" />
  }
  return <Sparkles className={className} aria-hidden="true" />
}

export function YouCard({ isAuthenticated, player, compact = false, className }: YouCardProps) {
  if (!isAuthenticated) {
    return (
      <div
        className={cn(
          'flex flex-col items-start justify-between gap-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center',
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--accent-text)]">
            <Lock className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-medium text-[var(--text)]">Sign in to see your rank</p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Track your daily standing, level, and completed runs.
            </p>
          </div>
        </div>

        <ButtonLink to="/login" size="sm" variant="primary" className="shrink-0">
          Sign in
        </ButtonLink>
      </div>
    )
  }

  if (!player) {
    return (
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--accent-border)] bg-[var(--surface)] p-4 sm:p-5',
          className,
        )}
      >
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
            You
          </span>
          <p className="text-sm text-[var(--text-muted)]">
            Complete a challenge today to claim your spot on the board.
          </p>
        </div>
        <ButtonLink to="/games" size="sm" variant="primary">
          Play today
        </ButtonLink>
      </div>
    )
  }

  const tierMeta = TIER_META[player.tier]

  if (compact) {
    return (
      <div
        className={cn(
          'flex items-center justify-between gap-3 rounded-[16px] border border-[var(--accent)] bg-[var(--accent)] px-4 py-3 text-[var(--accent-ink)]',
          className,
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="rounded-full bg-[#0B0B0B] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D4FF3A]">
            You
          </span>
          <span className="truncate text-sm font-semibold">{player.name}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs font-semibold tabular-nums">
          <span>{player.isUnrankedToday ? 'Unranked' : `#${player.rank}`}</span>
          <span>{formatPoints(player.points)} pts</span>
          <span>{formatAccuracyPercent(player.accuracyPercent)}</span>
        </div>
      </div>
    )
  }

  return (
    <section
      aria-label="Your leaderboard summary"
      className={cn(
        'rounded-[20px] border border-[var(--accent)] bg-[var(--accent)] p-4 text-[var(--accent-ink)] sm:p-5',
        className,
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 rounded-full bg-[#0B0B0B] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4FF3A]">
            You
          </span>
          <UserAvatar
            avatar={player.avatar}
            size="sm"
            className="shrink-0 border-[#0B0B0B]/20 bg-[#0B0B0B]/10"
            label={`${player.name} avatar`}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#0B0B0B]">{player.name}</p>
            <p className="font-mono text-[11px] text-[#0B0B0B]/70">
              {player.isUnrankedToday
                ? `Played today · ${player.gamesCompleted} ${player.gamesCompleted === 1 ? 'game' : 'games'}`
                : `Your rank #${player.rank}`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5 border-t border-[#0B0B0B]/15 pt-3 sm:gap-3 sm:border-t-0 sm:pt-0">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#0B0B0B]/70">
              Points
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#0B0B0B]">
              {formatPoints(player.points)}
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#0B0B0B]/70">
              Accuracy
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#0B0B0B]">
              {formatAccuracyPercent(player.accuracyPercent)}
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#0B0B0B]/70">
              Level
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-[#0B0B0B]">
              <span className="grid size-4 place-items-center rounded bg-[#0B0B0B] p-0.5">
                <TierBadgeIcon tier={player.tier} className={cn('size-3', tierMeta.colorClass)} />
              </span>
              <span>Lv.{player.level}</span>
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#0B0B0B]/70">
              {player.isUnrankedToday ? 'Status' : 'Position'}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-[#0B0B0B]">
              <Award className="size-3.5 text-[#0B0B0B]/80" aria-hidden="true" />
              <span>{player.isUnrankedToday ? 'Played' : `#${player.rank}`}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
