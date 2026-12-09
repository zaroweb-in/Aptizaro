import { ArrowRight } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { GameCard } from '@/features/games/components/GameCard'
import { GAMES_CATALOGUE } from '@/features/games/registry'

export function GamePreviewGrid() {
  return (
    <section id="games" className="border-y border-white/10 bg-slate-900/50 py-20">
      <Container>
        <SectionHeading
          eyebrow="The challenge library"
          title="Eight ways to sharpen your edge."
          description="Explore the eight AptiZaro practice formats. Interactive game engines and progress tracking will arrive in upcoming phases."
          action={
            <ButtonLink to="/games" variant="outline" size="sm">
              <span>Browse catalogue</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GAMES_CATALOGUE.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </div>
      </Container>
    </section>
  )
}
