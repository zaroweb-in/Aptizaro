import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { buildBreadcrumbSchema, buildFaqSchema, getPublicRouteMeta } from '@/config/seo'
import { getGameBySlug } from '@/features/games/registry'
import { SeoHead } from '@/features/seo/SeoHead'
import { SEO_LANDING_PAGES, type SeoLandingConfig } from '@/features/seo/seoLandingPages'

export interface SeoLandingPageProps {
  routePath: SeoLandingConfig['path']
}

export function SeoLandingPage({ routePath }: SeoLandingPageProps) {
  const page = SEO_LANDING_PAGES[routePath]
  const meta = getPublicRouteMeta(routePath)
  const breadcrumbs = [{ label: 'Home', to: '/' }, { label: page.breadcrumbLabel }] as const

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath={page.path}
        ogType="article"
        jsonLd={[buildBreadcrumbSchema(breadcrumbs), buildFaqSchema(page.faqs)]}
      />

      <article className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-10">
          <div>
            <Breadcrumbs items={breadcrumbs} />
            <SectionHeading
              as="h1"
              eyebrow={page.eyebrow}
              title={page.h1}
              description={page.subtitle}
            />
          </div>

          <div className="space-y-4 text-base leading-7 text-[var(--text-muted)]">
            {page.introParagraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          <div className="space-y-6">
            {page.sections.map((section) => (
              <Card key={section.heading} padding="lg" className="space-y-3">
                <h2 className="font-display text-2xl font-normal text-[var(--text)] sm:text-3xl">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph, idx) => (
                  <p key={idx} className="text-sm leading-6 text-[var(--text-muted)]">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-1.5 pl-5 pt-1 text-sm leading-6 text-[var(--text)]">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>

          <section className="space-y-4">
            <h2 className="font-display text-3xl font-normal text-[var(--text)]">
              Recommended interactive games
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {page.recommendedGames.map((item) => {
                const game = getGameBySlug(item.slug)
                if (!game) return null
                return (
                  <Card
                    key={item.slug}
                    padding="md"
                    className="flex flex-col justify-between gap-4"
                  >
                    <div>
                      <Badge variant="brand" size="sm">
                        {game.area}
                      </Badge>
                      <h3 className="mt-3 font-display text-2xl font-normal text-[var(--text)]">
                        {game.name}
                      </h3>
                      <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">{item.note}</p>
                    </div>
                    <Link
                      to={`/games/${game.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <span>Open {game.name}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Card>
                )
              })}
            </div>
          </section>

          <section className="space-y-4 border-t border-[var(--border)] pt-8">
            <h2 className="font-display text-3xl font-normal text-[var(--text)]">
              Frequently asked questions
            </h2>
            <div className="space-y-3">
              {page.faqs.map((faq) => (
                <Card key={faq.question} padding="md" className="space-y-2">
                  <h3 className="font-sans text-base font-medium text-[var(--text)]">
                    {faq.question}
                  </h3>
                  <p className="text-sm leading-6 text-[var(--text-muted)]">{faq.answer}</p>
                </Card>
              ))}
            </div>
          </section>

          <Card surface="lavender" padding="lg" className="space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                  Ready to practise in the Arena?
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                  Browse the full eight-game catalogue or inspect company preparation tracks for
                  structured practice without fabricated scores.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to="/games" variant="primary" size="md">
                Explore all games
              </ButtonLink>
              <ButtonLink to="/companies" variant="outline" size="md">
                Company prep overview
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </article>
    </>
  )
}
