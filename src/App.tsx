const games = [
  {
    number: '01',
    name: 'Motion Challenge',
    area: 'Logical reasoning',
    description: 'Think ahead, plan moves, and find the shortest path.',
  },
  {
    number: '02',
    name: 'Geo Sudoku',
    area: 'Quantitative aptitude',
    description: 'Build pattern recognition through number placement.',
  },
  {
    number: '03',
    name: 'Inductive Challenge',
    area: 'Abstract reasoning',
    description: 'Discover the rule behind visual patterns.',
  },
  {
    number: '04',
    name: 'Grid Challenge',
    area: 'Memory & focus',
    description: 'Train your working memory with grid-based tasks.',
  },
  {
    number: '05',
    name: 'Switch Challenge',
    area: 'Problem solving',
    description: 'Use sequence and state changes to reach a goal.',
  },
  {
    number: '06',
    name: 'Tab Based DI',
    area: 'Data interpretation',
    description: 'Read tables and turn data into decisions.',
  },
  {
    number: '07',
    name: 'Tab Based RC',
    area: 'Verbal ability',
    description: 'Read carefully and answer from the evidence.',
  },
  {
    number: '08',
    name: 'Queens Challenge',
    area: 'Strategic reasoning',
    description: 'Apply constraints to solve the queens puzzle.',
  },
]

function App() {
  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <a href="/" className="flex items-center gap-3" aria-label="AptiZaro home">
          <span className="grid size-10 place-items-center rounded-xl bg-lime-300 text-lg font-black text-slate-950">
            A
          </span>
          <span className="text-xl font-extrabold tracking-tight">
            Apti<span className="text-lime-300">Zaro</span>
          </span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
          <a className="transition hover:text-lime-300" href="#games">
            Challenges
          </a>
          <a className="transition hover:text-lime-300" href="#approach">
            How it works
          </a>
        </nav>
        <a
          href="#games"
          className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold transition hover:border-lime-300 hover:text-lime-300"
        >
          Explore games <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.1fr_.9fr] lg:px-10 lg:pb-32 lg:pt-24">
        <div className="pointer-events-none absolute -left-40 top-12 size-96 rounded-full bg-lime-300/10 blur-3xl" />
        <div className="relative">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-lime-300/25 bg-lime-300/10 px-4 py-2 text-xs font-bold uppercase tracking-[.18em] text-lime-200">
            <span className="size-2 rounded-full bg-lime-300" /> Your placement prep starts here
          </div>
          <h1 className="max-w-3xl text-5xl font-black leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
            Turn practice into <span className="text-lime-300">progress.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">
            Build the skills that move you forward. Sharpen aptitude, reasoning, and problem-solving
            with focused interactive challenges.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <a
              href="#games"
              className="rounded-full bg-lime-300 px-7 py-4 text-sm font-extrabold text-slate-950 shadow-lg shadow-lime-300/10 transition hover:-translate-y-0.5 hover:bg-lime-200"
            >
              Explore challenges <span aria-hidden="true">→</span>
            </a>
            <a
              href="#approach"
              className="rounded-full border border-white/15 px-7 py-4 text-sm font-bold text-white transition hover:border-white/40"
            >
              Our approach
            </a>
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
                <p className="text-xs font-semibold uppercase tracking-[.2em] text-slate-500">
                  Your practice space
                </p>
                <h2 className="mt-1 text-xl font-bold">Ready to level up?</h2>
              </div>
              <span className="rounded-xl bg-lime-300/10 px-3 py-2 text-xs font-bold text-lime-200">
                APTIZARO
              </span>
            </div>
            <div className="my-7 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-800 p-5">
                <p className="text-xs text-slate-400">Skill areas</p>
                <p className="mt-2 text-3xl font-black">08</p>
                <p className="mt-1 text-xs text-slate-500">Explore and practise</p>
              </div>
              <div className="rounded-2xl bg-slate-800 p-5">
                <p className="text-xs text-slate-400">Your next step</p>
                <p className="mt-2 text-3xl font-black text-lime-300">01</p>
                <p className="mt-1 text-xs text-slate-500">Start with one challenge</p>
              </div>
            </div>
            <div className="space-y-3">
              {['Reasoning', 'Quantitative aptitude', 'Verbal ability'].map((item, index) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-xl border border-white/5 bg-slate-800/60 p-3"
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-lime-300/10 text-sm font-bold text-lime-200">
                    0{index + 1}
                  </span>
                  <span className="flex-1 text-sm font-semibold">{item}</span>
                  <span className="text-slate-500" aria-hidden="true">
                    ↗
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-center text-xs text-slate-500">
              Small steps. Stronger skills. Better opportunities.
            </p>
          </div>
        </div>
      </section>

      <section id="games" className="border-y border-white/10 bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.2em] text-lime-300">
                The challenge library
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                Eight ways to sharpen your edge.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-slate-400">
              A first look at the AptiZaro practice areas. Interactive gameplay and progress
              tracking will be built in the next phases.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {games.map((game) => (
              <article
                key={game.number}
                className="group rounded-2xl border border-white/10 bg-slate-900 p-5 transition hover:-translate-y-1 hover:border-lime-300/50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-lime-300">{game.number}</span>
                  <span
                    className="text-slate-600 transition group-hover:text-lime-300"
                    aria-hidden="true"
                  >
                    ↗
                  </span>
                </div>
                <p className="mt-7 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {game.area}
                </p>
                <h3 className="mt-2 text-lg font-bold">{game.name}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-400">{game.description}</p>
                <span className="mt-6 inline-flex rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400">
                  Coming in a future phase
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="approach" className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-lime-300">
              01 / Practise
            </p>
            <h3 className="mt-3 text-2xl font-bold">Learn by doing.</h3>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Work through focused challenges designed around important placement skills.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-lime-300">
              02 / Improve
            </p>
            <h3 className="mt-3 text-2xl font-bold">Build consistency.</h3>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Use structured practice to develop accuracy, speed, and confidence.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-lime-300">
              03 / Progress
            </p>
            <h3 className="mt-3 text-2xl font-bold">Move toward your goal.</h3>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Grow your skills one session at a time and prepare for what comes next.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} AptiZaro. Practice. Progress. Get placed.
      </footer>
    </main>
  )
}

export default App
