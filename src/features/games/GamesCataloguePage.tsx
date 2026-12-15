import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  GitBranch,
  Layers,
  Search,
  SlidersHorizontal,
  Timer,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/buttonVariants'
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

const INTRO_HIGHLIGHTS: readonly string[] = [
  'Interactive aptitude and cognitive challenges',
  'Practice logical and analytical reasoning',
  'Improve pattern recognition and spatial thinking',
  'Build concentration and problem-solving speed',
  'Track completed games and personal progress',
  'Develop consistent practice habits for placement preparation',
]

const COGNITIVE_BENEFITS = [
  {
    title: 'Logical Thinking',
    description: 'Strengthen analytical reasoning.',
    icon: GitBranch,
  },
  {
    title: 'Spatial Intelligence',
    description: 'Develop visualisation and navigation skills.',
    icon: Compass,
  },
  {
    title: 'Memory & Focus',
    description: 'Train recall and concentration.',
    icon: Layers,
  },
  {
    title: 'Speed & Accuracy',
    description: 'Practice making better decisions under time pressure.',
    icon: Timer,
  },
] as const

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose a challenge.',
    description:
      'Pick from live reasoning, pattern, memory, or constraint puzzles based on the skill you want to practice.',
  },
  {
    step: '02',
    title: 'Play and solve the puzzles.',
    description:
      'Work through structured rounds with clear rules, visual boards, and timed or untimed focus.',
  },
  {
    step: '03',
    title: 'Track your completed games in My Progress.',
    description:
      'Keep a clean record of completed rounds, latest completion times, and consistent practice sessions.',
  },
] as const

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

  const firstPlayableSlug = useMemo(
    () => GAMES_CATALOGUE.find((game) => game.playable)?.slug ?? GAMES_CATALOGUE[0]?.slug,
    [],
  )

  const playableCount = useMemo(
    () => GAMES_CATALOGUE.filter((game) => Boolean(game.playable)).length,
    [],
  )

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

      {/* 1. Editorial Introduction Section */}
      <section className="border-b border-[var(--border)] py-12 sm:py-16">
        <Container>
          <Breadcrumbs items={breadcrumbs} />

          <div className="mt-2 grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
                Aptitude &amp; placement arena
              </p>
              <h1 className="mt-3 font-display text-4xl font-medium leading-[1.06] tracking-[-0.02em] text-[var(--text)] [font-synthesis-weight:auto] sm:text-5xl">
                Think sharper. Play smarter. Get placement ready.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--text-muted)]">
                AptiZaro turns aptitude preparation into interactive challenges. Train your
                reasoning, memory, spatial awareness and problem-solving skills through focused
                games designed to make practice engaging.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#games-catalogue"
                  className={buttonVariants({ variant: 'primary', size: 'md' })}
                >
                  <span>Browse all challenges</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
                <Link
                  to="/my-progress"
                  className={buttonVariants({ variant: 'outline', size: 'md' })}
                >
                  <span>View My Progress</span>
                </Link>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                What you practice here
              </p>
              <ul className="mt-4 space-y-3">
                {INTRO_HIGHLIGHTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm leading-6">
                    <CheckCircle2
                      className="mt-1 size-4 shrink-0 text-[var(--accent-text)]"
                      aria-hidden="true"
                    />
                    <span className="text-[var(--text)]">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Cognitive Benefits Section */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)]/40 py-10 sm:py-12">
        <Container>
          <SectionHeading
            eyebrow="Cognitive focus"
            title="Skills sharpened across every game"
            description="Focused formats built around the core reasoning, memory, and decision habits used in aptitude assessments."
          />

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COGNITIVE_BENEFITS.map((benefit) => {
              const Icon = benefit.icon
              return (
                <div
                  key={benefit.title}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
                >
                  <span className="grid size-9 place-items-center rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--accent-text)]">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-2xl font-medium leading-tight tracking-[-0.01em] text-[var(--text)] [font-synthesis-weight:auto]">
                    {benefit.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                    {benefit.description}
                  </p>
                </div>
              )
            })}
          </div>
        </Container>
      </section>

      {/* 3. Games Catalogue Grid */}
      <section id="games-catalogue" className="scroll-mt-20 py-12 sm:py-16">
        <Container>
          <SectionHeading
            eyebrow="Games catalogue"
            title="Cognitive challenges built for placement prep."
            description={`Explore ${playableCount} live interactive games ready to play now, or preview the ${GAMES_CATALOGUE.length - playableCount} upcoming formats currently in development.`}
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
                <GameCard
                  key={game.slug}
                  game={game}
                  isFirstChallenge={game.slug === firstPlayableSlug}
                />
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

      {/* 4. How It Works Section */}
      <section className="border-t border-[var(--border)] py-12 sm:py-14">
        <Container>
          <SectionHeading
            eyebrow="How it works"
            title="Three steps from practice to progress"
            description="Every challenge opens directly—no locked tiers or artificial barriers."
          />

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
              >
                <p className="font-mono text-xs font-medium tracking-[0.12em] text-[var(--accent-text)]">
                  {item.step}
                </p>
                <h3 className="mt-3 font-display text-2xl font-medium leading-tight text-[var(--text)] [font-synthesis-weight:auto]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 5. Final Call to Action Section */}
      <section className="border-t border-[var(--border)] py-12 sm:py-16">
        <Container>
          <div className="flex flex-col items-start justify-between gap-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 sm:flex-row sm:items-center sm:p-10">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-medium leading-[1.1] tracking-[-0.02em] text-[var(--text)] [font-synthesis-weight:auto] sm:text-4xl">
                Your next improvement starts with one challenge.
              </h2>
              <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
                Pick a game, test your thinking and build a consistent practice routine.
              </p>
            </div>
            <a
              href="#games-catalogue"
              className={buttonVariants({
                variant: 'primary',
                size: 'lg',
                className: 'shrink-0 font-mono text-xs uppercase tracking-[0.06em]',
              })}
            >
              <span>EXPLORE GAMES</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </Container>
      </section>
    </>
  )
}
