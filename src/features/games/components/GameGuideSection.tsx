import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { GAME_GUIDES } from '@/features/games/data/gameGuides'
import { getGameBySlug, type GameDefinition } from '@/features/games/registry'

export interface GameGuideSectionProps {
  game: GameDefinition
}

export function GameGuideSection({ game }: GameGuideSectionProps) {
  const guide = GAME_GUIDES[game.slug]
  if (!guide) return null

  return (
    <article
      aria-label={`${game.name} practice guide`}
      className="mt-10 space-y-6 border-t border-[var(--border)] pt-8"
    >
      <div className="space-y-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-text)]">
          Preparation guide
        </p>
        <h2 className="font-display text-3xl font-normal text-[var(--text)]">
          About {game.name} &amp; how to improve
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="lg" className="space-y-3">
          <h3 className="font-display text-2xl font-normal text-[var(--text)]">
            What this game trains
          </h3>
          <p className="text-sm leading-6 text-[var(--text-muted)]">{guide.whatItTrains}</p>

          <h4 className="pt-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text)]">
            Skills you practise
          </h4>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-[var(--text-muted)]">
            {guide.skillsPracticed.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </Card>

        <Card padding="lg" className="space-y-3">
          <h3 className="font-display text-2xl font-normal text-[var(--text)]">How to play</h3>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-[var(--text-muted)]">
            {guide.howToPlaySteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <h4 className="pt-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text)]">
            How the 6-minute session works
          </h4>
          <p className="text-sm leading-6 text-[var(--text-muted)]">
            {guide.timedSessionExplanation}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card padding="lg" className="space-y-3">
          <h3 className="font-display text-2xl font-normal text-[var(--text)]">
            Practical tips for improving
          </h3>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--text-muted)]">
            {guide.improvementTips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </Card>

        <Card padding="lg" className="flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="font-display text-2xl font-normal text-[var(--text)]">
              Explore other games
            </h3>
            <ul className="space-y-2.5">
              {guide.relatedGames.map((rel) => {
                const relatedGame = getGameBySlug(rel.slug)
                if (!relatedGame) return null
                return (
                  <li key={rel.slug} className="text-sm">
                    <Link
                      to={`/games/${rel.slug}`}
                      className="font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {relatedGame.name}
                    </Link>
                    <p className="mt-0.5 text-xs leading-5 text-[var(--text-muted)]">
                      {rel.reason}
                    </p>
                  </li>
                )
              })}
            </ul>
          </div>

          <Link
            to={guide.relatedGuidePath.to}
            className="inline-flex items-center gap-1.5 border-t border-[var(--border)] pt-3 text-xs font-medium text-[var(--text)] transition-colors hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <span>{guide.relatedGuidePath.label}</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Card>
      </div>
    </article>
  )
}
