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
    <Card interactive className={cn('group flex h-full flex-col justify-between', className)}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-lime-300">{game.number}</span>
          <DifficultyIndicator level={game.difficulty} />
        </div>

        <GamePreview slug={game.slug} className="mt-4" />

        <div className="mt-4 flex items-center justify-between gap-2">
          <Badge variant="neutral" size="sm" className="uppercase tracking-wider text-slate-400">
            {game.area}
          </Badge>
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-50">{game.name}</h3>
        <p className="mt-2 text-sm leading-6 text-slate-400">{game.description}</p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
        <Link
          to={`/games/${game.slug}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-lime-300/10 px-3.5 py-1.5 text-xs font-bold text-lime-200 transition hover:bg-lime-300 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
        >
          <span>Practice Now</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
        {game.playable ? (
          <Badge variant="brand" size="sm">
            Playable
          </Badge>
        ) : (
          <span className="text-[11px] font-medium text-slate-500">Overview</span>
        )}
      </div>
    </Card>
  )
}
