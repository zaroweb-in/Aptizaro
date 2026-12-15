import { useContext } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { AuthContext } from '@/features/auth/authContext'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GamePreview } from '@/features/games/components/GamePreview'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import type { GameDefinition } from '@/features/games/registry'
import { cn } from '@/lib/utils/cn'

export interface GameCardProps {
  game: GameDefinition
  isFirstChallenge?: boolean
  className?: string
}

export function GameCard({ game, isFirstChallenge = false, className }: GameCardProps) {
  const auth = useContext(AuthContext)
  const user = auth?.user ?? null
  const gameRoute = `/games/${game.slug}`
  const isComingSoon = !game.playable

  return (
    <Card
      interactive
      style={getGameAccentStyle(game.slug, isComingSoon)}
      className={cn(
        'group flex h-full flex-col p-4 xl:p-5',
        isFirstChallenge &&
          'border-[var(--accent-border)] bg-[var(--surface-hover)] ring-1 ring-[var(--accent-border)]',
        className,
      )}
    >
      <div className="flex flex-1 flex-col">
        {isFirstChallenge && (
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
              YOUR FIRST CHALLENGE
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium tabular-nums text-[var(--text-muted)]">
            {game.number}
          </span>
          <DifficultyIndicator
            level={game.difficulty}
            useGameColor
            className={isComingSoon ? 'opacity-75' : undefined}
          />
        </div>

        <GamePreview slug={game.slug} muted={isComingSoon} className="mt-4" />

        <div className="mt-4 flex items-center justify-between gap-2">
          <span
            className={cn(
              'inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider',
              isComingSoon && 'opacity-75',
            )}
            style={{
              color: 'var(--game-color)',
              backgroundColor: 'var(--game-color-soft)',
              borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
            }}
          >
            {game.area}
          </span>
        </div>

        <h3 className="mt-3 font-display text-[28px] font-semibold leading-[1.14] tracking-[-0.015em] text-[var(--text)] [font-synthesis-weight:auto] sm:text-[30px]">
          <Link
            to={gameRoute}
            className="rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {game.name}
          </Link>
        </h3>

        <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{game.description}</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
        {game.playable ? (
          <>
            <Link
              to={user ? gameRoute : '/login'}
              state={user ? undefined : { from: gameRoute }}
              style={
                isFirstChallenge
                  ? undefined
                  : {
                      backgroundColor: 'var(--game-color)',
                      borderColor: 'var(--game-color)',
                      color: '#0B0B0B',
                    }
              }
              className={cn(
                'inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-[8px] border px-3 text-xs font-semibold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]',
                isFirstChallenge
                  ? 'border-[var(--accent)] bg-[var(--accent)] px-2.5 text-[11px] tracking-[0.02em] text-[var(--accent-ink)]'
                  : 'whitespace-nowrap',
              )}
            >
              <span>{isFirstChallenge ? 'LAUNCH YOUR FIRST GAME' : 'Play now'}</span>
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to={gameRoute}
              className="inline-flex h-9 items-center whitespace-nowrap rounded-[8px] px-2 font-mono text-[11px] text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Overview
            </Link>
          </>
        ) : (
          <>
            <Link
              to={gameRoute}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span>View brief</span>
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
            </Link>
            <span className="inline-flex h-9 items-center whitespace-nowrap rounded-[8px] border border-[var(--border)] bg-[var(--surface-hover)] px-2.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
              Coming soon
            </span>
          </>
        )}
      </div>
    </Card>
  )
}
