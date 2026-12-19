import { useEffect, useId, useRef, useState } from 'react'
import { Crown } from 'lucide-react'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { PlayerPopover } from '@/features/leaderboard/components/PlayerPopover'
import {
  DEFAULT_PODIUM_ORDER,
  formatPoints,
  type LeaderboardPlayer,
  type PodiumRankKey,
} from '@/features/leaderboard/leaderboardHelpers'
import { cn } from '@/lib/utils/cn'

export interface PodiumProps {
  readonly players: readonly LeaderboardPlayer[]
  readonly podiumOrder?: readonly PodiumRankKey[]
}

interface PodiumRankMeta {
  readonly targetRank: 1 | 2 | 3
  readonly barHeightClass: string
  readonly barStyle: string
  readonly glowColor: string
}

const PODIUM_META_BY_RANK: Record<PodiumRankKey, PodiumRankMeta> = {
  '1': {
    targetRank: 1,
    barHeightClass: 'h-[200px] lg:h-[260px]',
    barStyle:
      'border border-[var(--accent)] border-t-2 border-t-[var(--lb-gold)] bg-[var(--accent)] text-[var(--accent-ink)]',
    glowColor: 'var(--lb-gold-glow)',
  },
  '2': {
    targetRank: 2,
    barHeightClass: 'h-[156px] lg:h-[203px]',
    barStyle:
      'border border-[var(--lb-silver)] border-t-2 border-t-[var(--lb-silver)] bg-[var(--lb-silver-bg)] text-[var(--lb-silver)]',
    glowColor: 'var(--lb-silver-glow)',
  },
  '3': {
    targetRank: 3,
    barHeightClass: 'h-[124px] lg:h-[161px]',
    barStyle:
      'border border-[var(--lb-bronze)] border-t-2 border-t-[var(--lb-bronze)] bg-[var(--lb-bronze-bg)] text-[var(--lb-bronze)]',
    glowColor: 'var(--lb-bronze-glow)',
  },
}

export function Podium({ players, podiumOrder = DEFAULT_PODIUM_ORDER }: PodiumProps) {
  const [activeRank, setActiveRank] = useState<number | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const popoverBaseId = useId()

  const topThreeByRank = new Map<number, LeaderboardPlayer>()
  for (const player of players) {
    if (player.rank >= 1 && player.rank <= 3 && !topThreeByRank.has(player.rank)) {
      topThreeByRank.set(player.rank, player)
    }
  }

  useEffect(() => {
    if (activeRank === null) return

    const handlePointerDown = (event: PointerEvent) => {
      if (sectionRef.current && !sectionRef.current.contains(event.target as Node)) {
        setActiveRank(null)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveRank(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeRank])

  return (
    <section
      ref={sectionRef}
      aria-label="Top 3 podium"
      className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] px-3 pb-0 pt-7 sm:px-6"
    >
      <div className="mx-auto grid max-w-[420px] grid-cols-3 items-end gap-4">
        {podiumOrder.map((rankKey, colIdx) => {
          const meta = PODIUM_META_BY_RANK[rankKey]
          const player = topThreeByRank.get(meta.targetRank) ?? null
          const isFirst = meta.targetRank === 1
          const isPopoverOpen = Boolean(player && activeRank === meta.targetRank)
          const popoverId = `${popoverBaseId}-${meta.targetRank}`
          const align = colIdx === 0 ? 'left' : colIdx === 2 ? 'right' : 'center'
          const barDelayMs = colIdx * 120
          const avatarDelayMs = 340 + colIdx * 80

          return (
            <div
              key={meta.targetRank}
              data-podium-rank={meta.targetRank}
              className="flex min-w-0 flex-col items-center"
            >
              {/* Avatar + Name (points & stats on hover/focus/tap) */}
              <div
                style={{ ['--lb-avatar-delay' as string]: `${avatarDelayMs}ms` }}
                className="lb-avatar-animate relative mb-3 flex w-full flex-col items-center text-center"
              >
                {isFirst && (
                  <Crown className="mb-1.5 size-4 text-[var(--lb-gold)]" aria-hidden="true" />
                )}

                {player ? (
                  <div
                    className="relative flex flex-col items-center"
                    onMouseEnter={() => setActiveRank(meta.targetRank)}
                    onMouseLeave={() =>
                      setActiveRank((prev) => (prev === meta.targetRank ? null : prev))
                    }
                  >
                    <button
                      type="button"
                      aria-describedby={isPopoverOpen ? popoverId : undefined}
                      aria-label={`${player.name}, rank #${player.rank}. Show player stats`}
                      onFocus={() => setActiveRank(meta.targetRank)}
                      onBlur={() =>
                        setActiveRank((prev) => (prev === meta.targetRank ? null : prev))
                      }
                      onClick={() =>
                        setActiveRank((prev) => (prev === meta.targetRank ? null : meta.targetRank))
                      }
                      style={{ ['--lb-glow-color' as string]: meta.glowColor }}
                      className={cn(
                        'lb-avatar-glow relative grid place-items-center rounded-full p-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]',
                        isFirst ? 'size-12 sm:size-16' : 'size-12 sm:size-14',
                      )}
                    >
                      <UserAvatar
                        avatar={player.avatar}
                        size={isFirst ? 'lg' : 'md'}
                        className={cn(
                          'relative z-10 h-full w-full rounded-full border-0 object-cover',
                        )}
                        label={`${player.name} avatar`}
                      />
                    </button>

                    {isPopoverOpen && (
                      <PlayerPopover id={popoverId} player={player} align={align} />
                    )}
                  </div>
                ) : (
                  <div
                    className={cn(
                      'grid place-items-center rounded-full border border-dashed border-[var(--border-strong)] bg-[var(--bg)] font-mono text-xs text-[var(--text-muted)]',
                      isFirst ? 'size-12 sm:size-16' : 'size-12 sm:size-14',
                    )}
                    aria-hidden="true"
                  >
                    #{meta.targetRank}
                  </div>
                )}

                <p className="mt-2 w-full truncate px-1 text-[14px] font-medium text-[var(--text)]">
                  {player ? player.name : 'Be the first'}
                </p>
                {player && (
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                    {formatPoints(player.points)} pts
                  </p>
                )}
              </div>

              {/* Podium Bar */}
              <div
                style={{ ['--lb-delay' as string]: `${barDelayMs}ms` }}
                className={cn(
                  'lb-bar-animate flex w-full items-center justify-center rounded-t-[20px]',
                  meta.barHeightClass,
                  meta.barStyle,
                  !player && 'opacity-45',
                )}
              >
                <span className="font-mono text-2xl font-semibold tabular-nums sm:text-3xl">
                  {meta.targetRank}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
