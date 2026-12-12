import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GamePreview } from '@/features/games/components/GamePreview'
import type { GameDefinition } from '@/features/games/registry'
import { cn } from '@/lib/utils/cn'

export interface GameCardProps {
  game: GameDefinition
  className?: string
}

export function GameCard({ game, className }: GameCardProps) {
  return (
    <Card
      interactive
      surface="glass"
      className={cn('group flex h-full flex-col justify-between', className)}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tabular-nums text-[var(--az-lavender-ink)]">
            {game.number}
          </span>
          <DifficultyIndicator level={game.difficulty} />
        </div>

        <GamePreview slug={game.slug} className="mt-4" />

        <div className="mt-4 flex items-center justify-between gap-2">
          <Badge variant="neutral" size="sm" className="uppercase tracking-wider">
            {game.area}
          </Badge>
        </div>

        <h3 className="mt-3 font-display text-xl font-bold text-[var(--az-text)]">{game.name}</h3>
        <p className="mt-2 font-editorial text-base leading-6 text-[var(--az-text-muted)]">
          {game.description}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-[var(--az-border)] pt-4">
        {game.playable ? (
          <>
            <Link
              to={`/games/${game.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D4FF3F] px-4 py-1.5 text-xs font-bold text-[#0B0B0B] transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-bg)]"
            >
              <span>Play Now</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
            <Badge variant="brand" size="sm">
              Playable
            </Badge>
          </>
        ) : (
          <>
            <Link
              to={`/games/${game.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--az-text-muted)] transition hover:border-[var(--az-lavender)] hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
            >
              <span>View Brief</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
            <Badge variant="neutral" size="sm">
              Coming Soon
            </Badge>
          </>
        )}
      </div>
    </Card>
  )
}
