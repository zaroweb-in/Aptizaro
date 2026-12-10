import { ArrowLeft, CheckCircle2, Clock3, Layers } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { DifficultyIndicator } from '@/features/games/components/DifficultyIndicator'
import { GamePreview } from '@/features/games/components/GamePreview'
import { GeoSudokuGame } from '@/features/games/engines/geo-sudoku/GeoSudokuGame'
import { MotionChallengeGame } from '@/features/games/engines/motion-challenge/MotionChallengeGame'
import { SwitchChallengeGame } from '@/features/games/engines/switch-challenge/SwitchChallengeGame'
import { getGameBySlug } from '@/features/games/registry'

export function GameDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const game = getGameBySlug(slug)

  if (!game) {
    return (
      <section className="py-20">
        <Container size="narrow">
          <EmptyState
            title="Challenge not found"
            description="We could not find a challenge matching that route. Explore the eight planned AptiZaro challenges below."
            action={
              <ButtonLink to="/games" variant="primary">
                Back to Games Catalogue
              </ButtonLink>
            }
          />
        </Container>
      </section>
    )
  }

  if (
    game.slug === 'geo-sudoku' ||
    game.slug === 'switch-challenge' ||
    game.slug === 'motion-challenge'
  ) {
    return (
      <section className="py-2 sm:py-3">
        <Container className="max-w-5xl">
          <ButtonLink to="/games" variant="ghost" size="sm" className="-ml-3 mb-1.5">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Games Catalogue</span>
          </ButtonLink>
          {game.slug === 'geo-sudoku' ? (
            <GeoSudokuGame />
          ) : game.slug === 'switch-challenge' ? (
            <SwitchChallengeGame />
          ) : (
            <MotionChallengeGame />
          )}
        </Container>
      </section>
    )
  }

  return (
    <section className="py-14 sm:py-20">
      <Container size="narrow">
        <ButtonLink to="/games" variant="ghost" size="sm" className="-ml-3 mb-6">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Games Catalogue</span>
        </ButtonLink>

        <Card padding="lg" className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand" size="md">
                Challenge {game.number}
              </Badge>
              <Badge variant="neutral" size="md">
                {game.area}
              </Badge>
            </div>
            <DifficultyIndicator level={game.difficulty} />
          </div>

          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-50 sm:text-4xl">
              {game.name}
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-300">{game.overview}</p>
          </div>

          <GamePreview slug={game.slug} className="h-32" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-slate-950/50 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-lime-300">
                <Layers className="size-4" aria-hidden="true" />
                <span>Target Skills</span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {game.focusSkills.map((skill) => (
                  <li key={skill} className="flex items-center gap-2.5 text-sm text-slate-200">
                    <CheckCircle2 className="size-4 shrink-0 text-lime-300" aria-hidden="true" />
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/50 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                <Clock3 className="size-4" aria-hidden="true" />
                <span>Planned Format</span>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-300">{game.sessionFormat}</p>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Interactive gameplay, scoring, and session persistence will be implemented in later
                phases.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-lime-300/20 bg-lime-300/5 px-5 py-4">
            <div>
              <p className="text-sm font-bold text-lime-200">Engine scheduled for a future phase</p>
              <p className="mt-1 text-xs text-slate-400">
                This overview page previews the challenge structure without mock gameplay or fake
                scores.
              </p>
            </div>
            <ButtonLink to="/companies" variant="outline" size="sm">
              View Company Prep
            </ButtonLink>
          </div>
        </Card>
      </Container>
    </section>
  )
}
