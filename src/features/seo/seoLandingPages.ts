import type { GameSlug } from '@/features/games/registry'

export interface SeoLandingSection {
  readonly heading: string
  readonly paragraphs: readonly string[]
  readonly bullets?: readonly string[]
}

export interface SeoLandingFaq {
  readonly question: string
  readonly answer: string
}

export interface SeoLandingConfig {
  readonly path:
    | '/tcs-nqt-aptitude-practice'
    | '/infosys-reasoning-practice'
    | '/logical-reasoning-practice-online'
    | '/free-aptitude-games-for-placements'
  readonly breadcrumbLabel: string
  readonly eyebrow: string
  readonly h1: string
  readonly subtitle: string
  readonly introParagraphs: readonly string[]
  readonly sections: readonly SeoLandingSection[]
  readonly recommendedGames: readonly {
    readonly slug: GameSlug
    readonly note: string
  }[]
  readonly faqs: readonly SeoLandingFaq[]
}

export const SEO_LANDING_PAGES: Record<SeoLandingConfig['path'], SeoLandingConfig> = {
  '/tcs-nqt-aptitude-practice': {
    path: '/tcs-nqt-aptitude-practice',
    breadcrumbLabel: 'TCS NQT Aptitude Practice',
    eyebrow: 'Independent placement guide',
    h1: 'TCS NQT aptitude practice with timed cognitive drills',
    subtitle:
      'Build quantitative constraint fluency, spatial look-ahead, and steady time management for campus aptitude screening without rote guesswork.',
    introParagraphs: [
      'Students preparing for campus hiring drives such as the National Qualifier Test often focus heavily on static formula sheets while overlooking speed under an active countdown timer. In multi-section screening tests, losing two or three minutes on a stubborn elimination grid or sequence puzzle quickly compresses the remaining questions.',
      'AptiZaro offers independent interactive practice built around six-minute timed runs. Instead of memorizing isolated textbook shortcuts, you practice recognizing structure rapidly, checking row-and-column uniqueness accurately, and committing to clean answers without second-guessing. AptiZaro is an independent educational resource and is neither affiliated with Tata Consultancy Services nor designed to copy official exam items.',
    ],
    sections: [
      {
        heading: 'How cognitive speed complements numerical foundation',
        paragraphs: [
          'Foundation aptitude sections measure two distinct habits: how reliably you interpret constraints, and how calmly you pace yourself when every round has a fixed countdown. Even strong problem solvers lose accuracy when switching rapidly between percentage comparisons, seating puzzles, and symbolic sequences.',
          'Running deliberate six-minute sprints exposes subtle friction points early. During your session, every puzzle generates a fresh layout rather than repeating a fixed question bank, forcing your eyes to verify rules from scratch instead of relying on spatial memory.',
        ],
        bullets: [
          'Focus on zero-penalty elimination in Geo Sudoku before checking answer options.',
          'Practice minimal look-ahead chains in Motion Challenge to curb wasted backtracking moves.',
          'Review missed rounds in My Progress after signing in so mistakes become concrete habits to fix.',
        ],
      },
      {
        heading: 'Weekly preparation structure for final-year applicants',
        paragraphs: [
          'Divide your preparation week into short focused blocks rather than marathon weekend cramming. Three daily six-minute sessions across different puzzle formats build durable pattern recognition while leaving plenty of time for core quantitative arithmetic and coding rounds.',
          'In the first week, prioritize finishing complete six-minute runs with above eighty-five percent accuracy rather than rushing through early easy levels. During weeks two and three, push into Medium and Hard automatic tiers inside Switch Challenge and Motion Challenge while avoiding hint buttons so your sessions remain eligible for personal-best tracking.',
        ],
      },
      {
        heading: 'Important independence disclosure for TCS NQT aspirants',
        paragraphs: [
          'Please verify current exam blueprints, topic weights, and eligibility guidelines directly on official recruitment portals. AptiZaro never reproduces proprietary employer test questions, never claims official endorsement, and focuses exclusively on transferable logical, quantitative, and sequence reasoning skills.',
        ],
      },
    ],
    recommendedGames: [
      {
        slug: 'geo-sudoku',
        note: 'Sharpens constraint elimination and scanning discipline across 4×4 to 6×6 grids.',
      },
      {
        slug: 'switch-challenge',
        note: 'Trains accurate symbol-slot tracking and rule verification under time pressure.',
      },
      {
        slug: 'motion-challenge',
        note: 'Develops step minimization and corridor planning when direct paths are blocked.',
      },
    ],
    faqs: [
      {
        question: 'Does AptiZaro contain official TCS NQT test questions?',
        answer:
          'No. AptiZaro is an independent aptitude practice platform. Our puzzles are deterministically generated original cognitive challenges designed to build general reasoning speed rather than copy proprietary employer assessments.',
      },
      {
        question: 'How long should each aptitude practice session last?',
        answer:
          'Every playable game on AptiZaro runs on a focused 06:00 continuous timer. Completing two or three timed runs a day gives steady repetition without fatigue.',
      },
      {
        question: 'Do I need an account to read guides or start a timed game?',
        answer:
          'You can browse all guides and game descriptions without an account. Creating a free account is required before launching a timed game so your scores, accuracy, and answer reviews save reliably.',
      },
    ],
  },

  '/infosys-reasoning-practice': {
    path: '/infosys-reasoning-practice',
    breadcrumbLabel: 'Infosys Reasoning Practice',
    eyebrow: 'Independent placement guide',
    h1: 'Infosys reasoning practice through interactive puzzle solving',
    subtitle:
      'Strengthen multi-step deduction, permutation tracing, and obstacle planning with self-paced six-minute reasoning workouts.',
    introParagraphs: [
      'Graduate recruitment assessments frequently include logical puzzle rounds that reward structured mental simulation over memorized formulas. Candidates who pause for three seconds to map dependencies accurately almost always outperform candidates who click impulsively and spend the rest of the round undoing errors.',
      'On AptiZaro, four live puzzle engines target complementary sides of reasoning clarity: sequential operator pipelines in Switch Challenge, intersecting grid constraints in Geo Sudoku, multi-block corridor planning in Motion Challenge, and sequence recall in Grid Challenge. AptiZaro operates independently and is not affiliated with Infosys or any assessment provider.',
    ],
    sections: [
      {
        heading: 'Three reasoning habits that lift timed puzzle scores',
        paragraphs: [
          'First, learn to isolate anchor constraints before simulating an entire board. In multi-layer operator pipelines, following just Position 1 through Layer 1 eliminates impossible options within seconds. In sliding-block puzzles, starting at the destination hole reveals which single obstacle actually gates progress.',
          'Second, alternate between forward and backward verification. Working top-down verifies an operator sequence mechanically, while inspecting bottom-up from the final arrangement quickly catches tricky inverse permutations placed as intentional distractors.',
        ],
        bullets: [
          'Check one anchor position carefully instead of guessing whole permutations at a glance.',
          'Use Undo cleanly when an experimental block slide closes off a parallel lane.',
          'Inspect round-by-round explanations in My Progress to see where errors occurred.',
        ],
      },
      {
        heading: 'Progressing smoothly from Easy to Expert puzzles',
        paragraphs: [
          'Each AptiZaro challenge begins at Level 1 without manual difficulty dropdowns, escalating complexity automatically inside the same six-minute window as you solve rounds accurately. This mirrors real online assessments where earlier items warm up your focus before multi-layer or dense boards arrive.',
          'Rather than optimizing strictly for raw level count in your earliest sessions, track accuracy percentage alongside optimal move comparisons. Consistent accuracy indicates your rule-reading pipeline is reliable under pressure.',
        ],
      },
      {
        heading: 'Clarifying scope and non-affiliation',
        paragraphs: [
          'Infosys hiring formats, section durations, and syllabus requirements evolve across recruitment cycles. Always consult official placement announcements for exact test logistics. AptiZaro provides independent cognitive drills meant to complement your broader reasoning, verbal, and technical study plan.',
        ],
      },
    ],
    recommendedGames: [
      {
        slug: 'switch-challenge',
        note: 'Progresses from single permutations to 3-layer fixed-and-selectable operator pipelines.',
      },
      {
        slug: 'motion-challenge',
        note: 'Builds multi-move strategic foresight across dense 6×6 sliding obstacle layouts.',
      },
      {
        slug: 'geo-sudoku',
        note: 'Sharpens rapid exclusion logic across expanding square constraint boards.',
      },
    ],
    faqs: [
      {
        question: 'Are these official Infosys reasoning rounds?',
        answer:
          'No. AptiZaro is an independent educational website with no affiliation to Infosys. All levels are algorithmically verified original practice puzzles.',
      },
      {
        question: 'Which AptiZaro game best builds multi-step reasoning?',
        answer:
          'Switch Challenge specifically ramps into two- and three-layer transformation pipelines, while Motion Challenge demands multi-block look-ahead planning on narrow corridors.',
      },
      {
        question: 'How is difficulty adjusted during a run?',
        answer:
          'Complexity increases automatically by level within every 06:00 run—adding layers, tighter corridors, larger grid sizes, or stricter distractor choices without manual difficulty switching.',
      },
    ],
  },

  '/logical-reasoning-practice-online': {
    path: '/logical-reasoning-practice-online',
    breadcrumbLabel: 'Logical Reasoning Practice Online',
    eyebrow: 'Interactive reasoning training',
    h1: 'Logical reasoning practice online built around fresh puzzles',
    subtitle:
      'Practice spatial pathfinding, rule transformation, and deductive elimination in your browser with zero repeated static answer sheets.',
    introParagraphs: [
      'Most online reasoning practice consists of static multiple-choice PDFs whose answers students quickly memorize after one review. Real problem-solving fluency requires encountering unfamiliar constraint combinations while a live countdown timer encourages clean, structured thinking.',
      'AptiZaro replaces passive question dumps with deterministic puzzle engines validated right inside your browser before each round begins. Every replay generates new configurations checked against recent session fingerprints so your reasoning muscles stay genuinely engaged.',
    ],
    sections: [
      {
        heading: 'Three pillars of online logical reasoning training',
        paragraphs: [
          'Effective logical reasoning splits cleanly into three trainable workflows: spatial planning (visualizing movement through tight geometry), deductive elimination (ruling out candidates from explicit constraints), and sequential transformation (applying ordered rules accurately without reversal mistakes).',
          'By practicing all three workflows inside unified six-minute timed sprints, you learn how quickly your attention transfers between visual, symbolic, and structural constraints.',
        ],
        bullets: [
          'Spatial planning: clear sliding obstacles in optimal moves inside Motion Challenge.',
          'Deductive elimination: isolate missing Latin-square tokens in Geo Sudoku.',
          'Sequential transformation: compose layered four-digit permutation codes in Switch Challenge.',
        ],
      },
      {
        heading: 'Avoiding careless rushing mistakes under countdown pressure',
        paragraphs: [
          'Countdown clocks often tempt students into clicking fast before confirming the final constraint. When an answer is graded immediately, each incorrect click breaks momentum and drops session accuracy. Developing a half-second verification pause—checking one intersecting row, one anchor position, or one lane clearance—turns erratic bursts into calm, repeatable runs.',
          'Whenever you sign in and complete or leave a session, AptiZaro preserves round breakdowns inside My Progress so you can verify whether errors happened on early speed rounds or complex higher tiers.',
        ],
      },
      {
        heading: 'Honest expectations for cognitive game practice',
        paragraphs: [
          'Timed cognitive games improve familiarity with interactive constraint formats and help calibrate personal pacing. They work best alongside traditional numerical problem solving, data interpretation reading, and structured reading comprehension practice.',
        ],
      },
    ],
    recommendedGames: [
      {
        slug: 'motion-challenge',
        note: 'BFS-verified 6×6 sliding block boards with real optimal target move counts.',
      },
      {
        slug: 'geo-sudoku',
        note: 'Fast row-and-column exclusion boards across 4×4, 5×5, and 6×6 sizes.',
      },
      {
        slug: 'switch-challenge',
        note: 'Top-down and bottom-up symbolic sequencing across multi-stage operators.',
      },
    ],
    faqs: [
      {
        question: 'Do puzzles repeat every time I restart a game?',
        answer:
          'No. Each puzzle engine assigns fingerprints to generated levels and filters out recently seen layouts so replays remain fresh.',
      },
      {
        question: 'Can I practise with keyboard controls instead of a mouse?',
        answer:
          'Yes. Geo Sudoku supports keys 1–4, Switch Challenge supports 1–3 and A–C shortcuts, and Motion Challenge supports arrow-key movement on focused objects.',
      },
      {
        question: 'Are hints allowed on every round?',
        answer:
          'Motion Challenge retains hints across all difficulty levels, while Geo Sudoku and Switch Challenge phase out hints at advanced tiers. Using a hint marks the local session as unranked practice.',
      },
    ],
  },

  '/free-aptitude-games-for-placements': {
    path: '/free-aptitude-games-for-placements',
    breadcrumbLabel: 'Free Aptitude Games for Placements',
    eyebrow: 'Placement readiness arena',
    h1: 'Free aptitude games for placements with real progress tracking',
    subtitle:
      'Train cognitive speed, accuracy, and decision discipline using browser-based timed games designed specifically for college placement preparation.',
    introParagraphs: [
      'Game-based assessments have become a standard stage in campus hiring because short interactive puzzles surface how applicants reason in real time without pre-rehearsed scripts. Yet students often lack structured, distraction-free places to warm up on interactive puzzle mechanics before test day.',
      'AptiZaro gives students free browser-based access to four playable cognitive games—Motion Challenge, Geo Sudoku, Switch Challenge, and Grid Challenge—alongside transparent roadmaps for four upcoming modules spanning abstract reasoning, multi-tab data interpretation, reading comprehension, and constraint queens.',
    ],
    sections: [
      {
        heading: 'What makes AptiZaro practical for student schedules',
        paragraphs: [
          'You do not need hour-long mock setups just to sharpen puzzle reflexes. Each AptiZaro session fits cleanly into six minutes with zero bloated clutter, responsive desktop and mobile controls, dark and light themes, and automatic level scaling that adapts as you solve consecutive rounds.',
          'Public game descriptions, rules, and company prep tracks stay open without an account, while signing in with a free email or Google account unlocks playable runs and stores genuine session scores and round-by-round answer reviews inside your private dashboard.',
        ],
        bullets: [
          'Four live playable games calibrated to six-minute timed sprints.',
          'Deterministic puzzle validation ensuring every question has a verified exact solution.',
          'No fabricated demo statistics, synthetic leaderboards, or paywall gates on core drills.',
        ],
      },
      {
        heading: 'Combining interactive games with full placement prep',
        paragraphs: [
          'Use interactive aptitude games as ten-to-fifteen minute warmups ahead of quantitative worksheets, tabular data interpretation practice, or mock interviews. Tracking your score and accuracy trends across weeks reveals whether spatial pathfinding, symbol exclusion, or multi-step operator logic needs extra repetition.',
        ],
      },
      {
        heading: 'Transparent status of live and upcoming challenges',
        paragraphs: [
          'We clearly distinguish the four currently playable engines from the four upcoming assessment formats labeled Coming soon in the catalogue. You can preview the focus skills and expected format for all eight modules while practising live on Motion Challenge, Geo Sudoku, Switch Challenge, and Grid Challenge today.',
        ],
      },
    ],
    recommendedGames: [
      {
        slug: 'motion-challenge',
        note: 'Free 6-minute spatial block-sliding arena with BFS optimal move benchmarks.',
      },
      {
        slug: 'geo-sudoku',
        note: 'Free geometric Latin-square elimination sprints from 4×4 to 6×6.',
      },
      {
        slug: 'switch-challenge',
        note: 'Free sequential permutation decoding across 1- to 3-layer operator pipelines.',
      },
      {
        slug: 'grid-challenge',
        note: 'Free 6-minute 4-phase memory and vertical symmetry training on 6×6 to 10×10 grids.',
      },
    ],
    faqs: [
      {
        question: 'Are the playable placement games free to use?',
        answer:
          'Yes. Motion Challenge, Geo Sudoku, Switch Challenge, and Grid Challenge are free to play for signed-in students with session history included.',
      },
      {
        question: 'Which aptitude games are live right now?',
        answer:
          'Motion Challenge, Geo Sudoku, Switch Challenge, and Grid Challenge are live and playable today. Four additional modules (Inductive Challenge, Tab Based DI, Tab Based RC, and Queens Challenge) are marked Coming soon.',
      },
      {
        question: 'Can other students see my practice scores?',
        answer:
          'No. Account profiles and saved game attempts are protected by strict user-level access controls so only you can view your personal progress dashboard.',
      },
    ],
  },
}
