import { useMemo, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, getPublicRouteMeta } from '@/config/seo'
import { GameCard } from '@/features/games/components/GameCard'
import { GAMES_CATALOGUE, SKILL_GROUP_LABELS, type SkillGroup } from '@/features/games/registry'
import { SeoHead } from '@/features/seo/SeoHead'
import { cn } from '@/lib/utils/cn'

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Games' }] as const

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

  const meta = getPublicRouteMeta('/games')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/games"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs)]}
      />
      <section className="py-12 sm:py-16">
        <Container>
          <Breadcrumbs items={breadcrumbs} />
          <SectionHeading
            as="h1"
            eyebrow="Games arena"
            title="Cognitive challenges built for placement prep."
            description="Explore our four live interactive games — Motion Challenge, Geo Sudoku, Switch Challenge, and Grid Challenge — or preview the four upcoming formats currently in development."
          />

          <div className="mt-8 flex flex-col gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter games by skill category"
            >
              <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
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
                      'rounded border px-3 py-1.5 font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]',
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]',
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
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search challenges..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] py-2 pl-9 pr-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:bg-[var(--surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              />
            </label>
          </div>

          {filteredGames.length > 0 ? (
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
    </>
  )
}
