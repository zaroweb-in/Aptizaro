import { ChevronDown } from 'lucide-react'
import { GAMES_CATALOGUE } from '@/features/games/registry'
import type { LeaderboardTimeframe } from '@/features/leaderboard/leaderboardHelpers'
import { cn } from '@/lib/utils/cn'

export interface LeaderboardFiltersProps {
  readonly timeframe: LeaderboardTimeframe
  readonly onTimeframeChange: (timeframe: LeaderboardTimeframe) => void
  readonly selectedGame: string
  readonly onGameChange: (slug: string) => void
}

const TIMEFRAME_OPTIONS: readonly { readonly id: LeaderboardTimeframe; readonly label: string }[] =
  [
    { id: 'all-time', label: 'All time' },
    { id: 'this-week', label: 'This week' },
    { id: 'today', label: 'Today' },
  ]

const PLAYABLE_GAMES = GAMES_CATALOGUE.filter((game) => game.playable)

export function LeaderboardFilters({
  timeframe,
  onTimeframeChange,
  selectedGame,
  onGameChange,
}: LeaderboardFiltersProps) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div
        role="group"
        aria-label="Leaderboard timeframe"
        className="grid h-10 w-full grid-cols-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 sm:inline-flex sm:w-auto"
      >
        {TIMEFRAME_OPTIONS.map((opt) => {
          const isActive = timeframe === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onTimeframeChange(opt.id)}
              className={cn(
                'inline-flex h-full items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                isActive
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      <div className="relative w-full sm:w-auto">
        <label htmlFor="leaderboard-game-filter" className="sr-only">
          Filter by game
        </label>
        <select
          id="leaderboard-game-filter"
          value={selectedGame}
          onChange={(event) => onGameChange(event.target.value)}
          className="h-10 w-full appearance-none whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-3.5 pr-9 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:w-48"
        >
          <option value="all">All games</option>
          {PLAYABLE_GAMES.map((game) => (
            <option key={game.slug} value={game.slug}>
              {game.name}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
