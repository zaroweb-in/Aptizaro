import { ArrowRight, ArrowUpRight, Briefcase } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'

const focusAreas = [
  { label: 'Reasoning', to: '/games?group=reasoning' },
  { label: 'Quantitative aptitude', to: '/games?group=quantitative' },
  { label: 'Verbal ability', to: '/games?group=verbal' },
] as const

export function HeroSection() {
  return (
    <section className="relative py-14 sm:py-20 lg:py-24">
      <Container className="relative grid items-center gap-14 lg:grid-cols-[1.1fr_.9fr]">
        <div className="pointer-events-none absolute -left-40 top-6 size-96 rounded-full bg-lime-300/10 blur-3xl" />

        <div className="relative">
          <Badge variant="brand" size="md" className="mb-7 uppercase tracking-[0.18em]">
            <span className="size-2 rounded-full bg-lime-300" aria-hidden="true" />
            <span>Your placement prep starts here</span>
          </Badge>

          <h1 className="max-w-3xl text-5xl font-black leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
            Turn practice into <span className="text-lime-300">progress.</span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">
            Build the skills that move you forward. Sharpen aptitude, reasoning, and problem-solving
            with focused interactive challenges.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <ButtonLink to="/games" variant="primary" size="lg">
              <span>Start Practice</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
            <ButtonLink to="/companies" variant="outline" size="lg">
              <Briefcase className="size-4" aria-hidden="true" />
              <span>Company Prep</span>
            </ButtonLink>
          </div>

          <div className="mt-14 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/10 pt-7 text-sm text-slate-400">
            <span>
              <strong className="mr-2 text-white">08</strong> interactive game concepts
            </span>
            <span>
              <strong className="mr-2 text-white">01</strong> goal — your growth
            </span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-lime-300/20 via-cyan-300/10 to-transparent blur-2xl" />
          <div className="relative rounded-[2rem] border border-white/10 bg-slate-900/90 p-6 shadow-2xl shadow-black/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Your practice space
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-50">Ready to level up?</h2>
              </div>
              <span className="rounded-xl bg-lime-300/10 px-3 py-2 text-xs font-bold text-lime-200">
                APTIZARO
              </span>
            </div>

            <div className="my-7 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-800 p-5">
                <p className="text-xs text-slate-400">Skill areas</p>
                <p className="mt-2 text-3xl font-black text-slate-50">08</p>
                <p className="mt-1 text-xs text-slate-500">Explore and practise</p>
              </div>
              <div className="rounded-2xl bg-slate-800 p-5">
                <p className="text-xs text-slate-400">Your next step</p>
                <p className="mt-2 text-3xl font-black text-lime-300">01</p>
                <p className="mt-1 text-xs text-slate-500">Start with one challenge</p>
              </div>
            </div>

            <div className="space-y-3">
              {focusAreas.map((item, index) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="flex items-center gap-3 rounded-xl border border-white/5 bg-slate-800/60 p-3 transition hover:border-lime-300/40 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-lime-300/10 text-sm font-bold text-lime-200">
                    0{index + 1}
                  </span>
                  <span className="flex-1 text-sm font-semibold text-slate-100">{item.label}</span>
                  <ArrowUpRight className="size-4 text-slate-500" aria-hidden="true" />
                </Link>
              ))}
            </div>

            <p className="mt-5 text-center text-xs text-slate-500">
              Small steps. Stronger skills. Better opportunities.
            </p>
          </div>
        </div>
      </Container>
    </section>
  )
}
