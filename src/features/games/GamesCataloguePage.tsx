import { useMemo, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { GameCard } from '@/features/games/components/GameCard'
import { GAMES_CATALOGUE, SKILL_GROUP_LABELS, type SkillGroup } from '@/features/games/registry'
import { cn } from '@/lib/utils/cn'

type FilterOption = 'all' | SkillGroup

const filterOptions: readonly { value: FilterOption; label: string }[] = [
  { value: 'all', label: 'All (08)' },
  { value: 'reasoning', label: SKILL_GROUP_LABELS.reasoning },
  { value: 'quantitative', label: SKILL_GROUP_LABELS.quantitative },
  { value: 'verbal', label: SKILL_GROUP_LABELS.verbal },
  { value: 'memory-strategy', label: SKILL_GROUP_LABELS['memory-strategy'] },
]

function isSkillGroup(value: string | null): value is SkillGroup {
  return (
    value === 'reasoning' ||
    value === 'quantitative' ||
    value === 'verbal' ||
    value === 'memory-strategy'
  )
}

export function GamesCataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawGroup = searchParams.get('group')
  const activeGroup: FilterOption = isSkillGroup(rawGroup) ? rawGroup : 'all'
  const [query, setQuery] = useState('')

  const filteredGames = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return GAMES_CATALOGUE.filter((game) => {
      const matchesGroup = activeGroup === 'all' || game.skillGroup === activeGroup
      const matchesQuery =
        normalized.length === 0 ||
        game.name.toLowerCase().includes(normalized) ||
        game.area.toLowerCase().includes(normalized) ||
        game.description.toLowerCase().includes(normalized)
      return matchesGroup && matchesQuery
    })
  }, [activeGroup, query])

  function handleSelectGroup(group: FilterOption) {
    if (group === 'all') {
      setSearchParams({})
    } else {
      setSearchParams({ group })
    }
  }

  return (
    <section className="py-14 sm:py-20">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow="Games arena"
          title="Cognitive challenges built for placement prep."
          description="Play our three live interactive games now — Motion Challenge, Geo Sudoku, and Switch Challenge — or preview the five upcoming formats currently in development."
        />

        <div className="az-glass mt-10 flex flex-col gap-4 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter games by skill category"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--az-text-muted)]">
              <SlidersHorizontal
                className="size-3.5 text-[var(--az-lavender-ink)]"
                aria-hidden="true"
              />
              <span>Category</span>
            </span>
            {filterOptions.map((option) => {
              const selected = activeGroup === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectGroup(option.value)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]',
                    selected
                      ? 'border-[#D4FF3F] bg-[#D4FF3F] text-[#0B0B0B]'
                      : 'border-[var(--az-border-strong)] bg-[var(--az-surface)] text-[var(--az-text-muted)] hover:border-[var(--az-lavender)] hover:text-[var(--az-text)]',
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          <label className="relative block w-full lg:max-w-xs">
            <span className="sr-only">Search games</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--az-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search challenges..."
              className="w-full rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] py-2 pl-10 pr-4 text-sm text-[var(--az-text)] placeholder:text-[var(--az-text-muted)] focus:border-[var(--az-lavender)] focus:bg-[var(--az-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--az-lavender-tint)]"
            />
          </label>
        </div>

        {filteredGames.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredGames.map((game) => (
              <GameCard key={game.slug} game={game} />
            ))}
          </div>
        ) : (
          <EmptyState
            className="mt-8"
            title="No matching challenges found"
            description="Try clearing your search term or switching back to all skill categories."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery('')
                  handleSelectGroup('all')
                }}
              >
                Reset filters
              </Button>
            }
          />
        )}
      </Container>
    </section>
  )
}
