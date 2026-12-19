import { useCallback, useContext, useEffect, useState } from 'react'
import { ArrowRight, Crown, Sparkles, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { AuthContext } from '@/features/auth/authContext'
import {
  getDailyTopThreePlayers,
  type DailyTopPlayerSlot,
  type DailyTopThreeResult,
} from '@/features/leaderboard/dailyLeaderboardService'
import { formatPoints } from '@/features/leaderboard/leaderboardHelpers'
import { resolveUserAvatar } from '@/features/profile/avatars'
import { STREAK_UPDATED_EVENT } from '@/features/games/services/userGameStatsService'
import { cn } from '@/lib/utils/cn'

const RANK_ORDINAL: Record<1 | 2 | 3, string> = {
  1: '1st',
  2: '2nd',
  3: '3rd',
}

interface SlotStyleMeta {
  readonly orderClass: string
  readonly avatarSizeClass: string
  readonly ringClass: string
  readonly badgeClass: string
  readonly pedestalHeightClass: string
  readonly pedestalClass: string
  readonly delayMs: number
  readonly glowColor: string
  readonly glowRingColor: string
}

const SLOT_STYLE: Record<1 | 2 | 3, SlotStyleMeta> = {
  1: {
    orderClass: 'order-1 sm:order-2 col-span-2 sm:col-span-1',
    avatarSizeClass: 'size-24 sm:size-28 rounded-full',
    ringClass: 'ring-2 ring-[var(--lb-gold)] ring-offset-2 ring-offset-[var(--surface)]',
    badgeClass: 'border-[var(--lb-gold)] bg-[var(--surface)] text-[var(--lb-gold)]',
    pedestalHeightClass: 'min-h-[82px] sm:min-h-[118px]',
    pedestalClass:
      'border-[var(--accent)]/60 border-t-2 border-t-[var(--lb-gold)] bg-[var(--accent)]/12',
    delayMs: 140,
    glowColor: 'var(--lb-gold-glow, rgba(245, 158, 11, 0.38))',
    glowRingColor: 'color-mix(in srgb, var(--lb-gold) 72%, transparent)',
  },
  2: {
    orderClass: 'order-2 sm:order-1',
    avatarSizeClass: 'size-20 sm:size-[88px] rounded-full',
    ringClass: 'ring-2 ring-[var(--lb-silver)]/80 ring-offset-2 ring-offset-[var(--surface)]',
    badgeClass: 'border-[var(--lb-silver)] bg-[var(--surface)] text-[var(--lb-silver)]',
    pedestalHeightClass: 'min-h-[68px] sm:min-h-[92px]',
    pedestalClass: 'border-[var(--border)] border-t-2 border-t-[var(--lb-silver)] bg-[var(--bg)]',
    delayMs: 40,
    glowColor: 'var(--lb-silver-glow, rgba(203, 213, 225, 0.32))',
    glowRingColor: 'color-mix(in srgb, var(--lb-silver) 70%, transparent)',
  },
  3: {
    orderClass: 'order-3 sm:order-3',
    avatarSizeClass: 'size-20 sm:size-[88px] rounded-full',
    ringClass: 'ring-2 ring-[var(--lb-bronze)]/80 ring-offset-2 ring-offset-[var(--surface)]',
    badgeClass: 'border-[var(--lb-bronze)] bg-[var(--surface)] text-[var(--lb-bronze)]',
    pedestalHeightClass: 'min-h-[60px] sm:min-h-[76px]',
    pedestalClass: 'border-[var(--border)] border-t-2 border-t-[var(--lb-bronze)] bg-[var(--bg)]',
    delayMs: 240,
    glowColor: 'var(--lb-bronze-glow, rgba(217, 119, 6, 0.32))',
    glowRingColor: 'color-mix(in srgb, var(--lb-bronze) 70%, transparent)',
  },
}

const PODIUM_RANKS: readonly (1 | 2 | 3)[] = [1, 2, 3]

function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey
  const date = new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!))
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

function PodiumSlotCard({ rank, player }: { rank: 1 | 2 | 3; player: DailyTopPlayerSlot | null }) {
  const meta = SLOT_STYLE[rank]
  const isFirst = rank === 1

  return (
    <div
      data-hero-rank={rank}
      data-source-period={player?.sourcePeriod ?? 'empty'}
      style={{
        ['--hero-delay' as string]: `${meta.delayMs}ms`,
        ['--hero-glow' as string]: meta.glowColor,
        ['--hero-glow-ring' as string]: meta.glowRingColor,
      }}
      className={cn(
        'az-hero-podium-slot group flex min-w-0 flex-col items-center justify-end text-center',
        meta.orderClass,
      )}
    >
      {/* Profile photo & identity */}
      <div className="az-hero-podium-avatar-wrap mb-3 flex w-full flex-col items-center">
        {isFirst && (
          <div className="mb-2 flex justify-center" aria-hidden="true">
            <Crown className="az-hero-crown-float block size-9 fill-[var(--lb-gold)]/20 text-[var(--lb-gold)] drop-shadow-[0_2px_10px_rgba(245,158,11,0.4)] sm:size-10" />
          </div>
        )}
        <div className="relative mb-2.5 flex items-center justify-center">
          {player ? (
            <UserAvatar
              avatar={resolveUserAvatar(player.user_id, player.avatar_url)}
              label={`${player.display_name}, rank ${RANK_ORDINAL[rank]}`}
              className={cn(
                'az-hero-podium-avatar',
                meta.avatarSizeClass,
                'border-[var(--border-strong)]',
                meta.ringClass,
              )}
            />
          ) : (
            <div
              aria-hidden="true"
              className={cn(
                'az-hero-podium-avatar grid place-items-center border border-dashed border-[var(--border-strong)] bg-[var(--bg)] text-[var(--text-muted)]/60',
                meta.avatarSizeClass,
              )}
            >
              <Trophy className="size-6" />
            </div>
          )}
          <span
            className={cn(
              'absolute bottom-0 left-1/2 z-10 inline-flex -translate-x-1/2 translate-y-1/2 items-center justify-center whitespace-nowrap rounded-full border-2 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-wider ring-2 ring-[var(--surface)]',
              player
                ? meta.badgeClass
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)]',
            )}
          >
            {RANK_ORDINAL[rank]}
          </span>
        </div>

        <p
          className={cn(
            'mt-3 line-clamp-2 w-full break-words font-display leading-snug text-[var(--text)]',
            isFirst ? 'text-lg sm:text-xl' : 'text-base',
            !player && 'text-[var(--text-muted)]',
          )}
        >
          {player ? player.display_name : 'Open spot'}
        </p>

        {player?.isYesterdayFallback && (
          <span className="mt-1 inline-flex items-center rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Yesterday
          </span>
        )}
      </div>

      {/* Editorial pedestal */}
      <div
        className={cn(
          'az-hero-podium-pedestal flex w-full flex-col items-center justify-center rounded-t-xl border border-b-0 px-2 py-3',
          meta.pedestalHeightClass,
          meta.pedestalClass,
        )}
      >
        {player ? (
          <>
            <p
              className={cn(
                'font-mono font-semibold tabular-nums text-[var(--text)]',
                isFirst ? 'text-xl sm:text-2xl text-[var(--accent-text)]' : 'text-lg',
              )}
            >
              {formatPoints(player.total_points)}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
              pts
            </p>
          </>
        ) : (
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            —
          </p>
        )}
      </div>
    </div>
  )
}

export function DailyTopPlayersHero() {
  const auth = useContext(AuthContext)
  const userId = auth?.user?.id ?? null

  const [result, setResult] = useState<DailyTopThreeResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  const loadTopThree = useCallback(async (signal?: { cancelled: boolean }) => {
    try {
      const next = await getDailyTopThreePlayers()
      if (signal?.cancelled) return
      setResult(next)
      setHasError(false)
    } catch {
      if (signal?.cancelled) return
      setHasError(true)
    } finally {
      if (!signal?.cancelled) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    getDailyTopThreePlayers()
      .then((next) => {
        if (cancelled) return
        setResult(next)
        setHasError(false)
      })
      .catch(() => {
        if (cancelled) return
        setHasError(true)
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  useEffect(() => {
    const handleRefresh = () => {
      void loadTopThree()
    }
    window.addEventListener(STREAK_UPDATED_EVENT, handleRefresh)
    return () => {
      window.removeEventListener(STREAK_UPDATED_EVENT, handleRefresh)
    }
  }, [loadTopThree])

  const slotByRank = new Map<1 | 2 | 3, DailyTopPlayerSlot>()
  if (result) {
    for (const slot of result.slots) {
      slotByRank.set(slot.displayRank, slot)
    }
  }

  const displayDateLabel =
    result?.mode === 'yesterday'
      ? formatShortDate(result.yesterdayDate)
      : result
        ? formatShortDate(result.todayDate)
        : null

  return (
    <section
      aria-label="Daily top three players"
      className="mx-auto w-full max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 pt-5 sm:px-6 sm:pt-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--accent-text)]">
            Daily Top Players
          </p>
          <h2 className="mt-1 font-display text-2xl font-normal tracking-[-0.01em] text-[var(--text)]">
            {result?.mode === 'yesterday' ? "Yesterday's Podium" : 'Live Daily Standings'}
          </h2>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            <Sparkles className="size-3 text-[var(--accent-text)]" aria-hidden="true" />
            <span>{loading ? 'Loading...' : (result?.badgeLabel ?? "Today's Top 3")}</span>
          </span>
          {displayDateLabel && !loading && !hasError && (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              {displayDateLabel} · IST
            </span>
          )}
        </div>
      </div>

      {/* Podium area with stable min-height to avoid layout shift */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="Loading daily top players"
          className="grid min-h-[280px] grid-cols-2 items-end gap-3 pt-10 sm:min-h-[310px] sm:grid-cols-3 sm:gap-4"
        >
          {([1, 2, 3] as const).map((rank) => {
            const meta = SLOT_STYLE[rank]
            return (
              <div
                key={rank}
                className={cn('flex flex-col items-center justify-end', meta.orderClass)}
              >
                <div
                  className={cn(
                    'mb-3 animate-pulse bg-[var(--border)]/50 motion-reduce:animate-none',
                    meta.avatarSizeClass,
                  )}
                />
                <div className="mb-3 h-4 w-20 animate-pulse rounded bg-[var(--border)]/45 motion-reduce:animate-none" />
                <div
                  className={cn(
                    'w-full animate-pulse rounded-t-xl bg-[var(--border)]/35 motion-reduce:animate-none',
                    meta.pedestalHeightClass,
                  )}
                />
              </div>
            )
          })}
        </div>
      ) : hasError ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 py-10 text-center">
          <Trophy className="size-8 text-[var(--text-muted)]" aria-hidden="true" />
          <p className="max-w-xs text-sm text-[var(--text-muted)]">
            Unable to load today&apos;s standings right now. Play a round or check the full
            leaderboard.
          </p>
          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--accent-text)] hover:underline"
          >
            <span>Open leaderboard</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="pt-6 sm:pt-7">
          <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3 sm:gap-4">
            {PODIUM_RANKS.map((rank) => (
              <PodiumSlotCard key={rank} rank={rank} player={slotByRank.get(rank) ?? null} />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] py-3 text-xs">
            <span className="text-[var(--text-muted)]">
              {result?.mode === 'empty'
                ? 'Be the first to set today’s benchmark.'
                : result?.mode === 'yesterday'
                  ? 'No scores logged today yet — showing yesterday’s leaders.'
                  : result?.mode === 'mixed'
                    ? 'Open spots filled from yesterday’s standings.'
                    : 'Ranked by daily points (IST).'}
            </span>
            <Link
              to="/leaderboard"
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span>Full leaderboard</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
