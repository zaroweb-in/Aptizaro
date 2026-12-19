export type DifficultyLevel = 'foundational' | 'intermediate' | 'advanced'

export type SkillGroup = 'reasoning' | 'quantitative' | 'verbal' | 'memory-strategy'

export type GameSlug =
  | 'motion-challenge'
  | 'geo-sudoku'
  | 'inductive-challenge'
  | 'grid-challenge'
  | 'switch-challenge'
  | 'tab-based-di'
  | 'tab-based-rc'
  | 'queens-challenge'

export interface GameDefinition {
  number: string
  slug: GameSlug
  name: string
  area: string
  skillGroup: SkillGroup
  difficulty: DifficultyLevel
  description: string
  overview: string
  focusSkills: readonly string[]
  sessionFormat: string
  playable?: boolean
}

export const GAMES_CATALOGUE: readonly GameDefinition[] = [
  {
    number: '01',
    slug: 'motion-challenge',
    name: 'Motion Challenge',
    area: 'Logical reasoning',
    skillGroup: 'reasoning',
    difficulty: 'intermediate',
    description: 'Think ahead, plan moves, and find the shortest path.',
    overview:
      'Navigate a target block across a constrained board by sliding obstacles out of the way in as few moves as possible.',
    focusSkills: ['Spatial planning', 'Look-ahead logic', 'Step minimization'],
    sessionFormat: '6-minute endless progression across 6×6 sliding-block puzzles',
    playable: true,
  },
  {
    number: '02',
    slug: 'geo-sudoku',
    name: 'Geo Sudoku',
    area: 'Quantitative aptitude',
    skillGroup: 'quantitative',
    difficulty: 'intermediate',
    description: 'Build pattern recognition through symbol placement.',
    overview:
      'Find the missing symbol in the highlighted cell by eliminating symbols already present in its intersecting row and column.',
    focusSkills: ['Deductive elimination', 'Row & column uniqueness', 'Pattern speed'],
    sessionFormat: '6-minute endless progression across 4×4, 5×5, and 6×6 Latin-square grids',
    playable: true,
  },
  {
    number: '03',
    slug: 'inductive-challenge',
    name: 'Inductive Challenge',
    area: 'Abstract reasoning',
    skillGroup: 'reasoning',
    difficulty: 'advanced',
    description: 'Find the shared rule and identify the two matching grids.',
    overview:
      'Study two example symbol grids and select the exact two answer grids among A, B, C, and D that obey the same underlying rule across 90 Easy (3×3), Medium (5×5), and Hard (6×6) puzzles.',
    focusSkills: ['Rule induction', 'Visual transformation', 'Hypothesis testing'],
    sessionFormat:
      '6-minute session across Easy (3×3), Medium (5×5), and Hard (6×6) modes · 1 hint per run',
    playable: true,
  },
  {
    number: '04',
    slug: 'grid-challenge',
    name: 'Grid Challenge',
    area: 'Memory & focus',
    skillGroup: 'memory-strategy',
    difficulty: 'foundational',
    description: 'Train your working memory with grid-based tasks.',
    overview:
      'Memorize target dots across 6×6 to 10×10 grids in 4 seconds, solve a 3-second vertical mirror-symmetry check, then recall the exact cell order in 10 seconds.',
    focusSkills: ['Working memory', 'Mirror symmetry judgment', 'Ordered spatial recall'],
    sessionFormat: 'Four-phase timed rounds (4s memorize, 3s symmetry, 10s recall, 3s result)',
    playable: true,
  },
  {
    number: '05',
    slug: 'switch-challenge',
    name: 'Switch Challenge',
    area: 'Problem solving',
    skillGroup: 'reasoning',
    difficulty: 'intermediate',
    description: 'Use sequence and state changes to reach a goal.',
    overview:
      'Trace how layered permutation operators reorder an input sequence of symbols to produce the target output order.',
    focusSkills: ['Symbolic mapping', 'Sequential decoding', 'Mental simulation'],
    sessionFormat: '6-minute endless progression across 1- to 3-layer permutation pipelines',
    playable: true,
  },
  {
    number: '06',
    slug: 'tab-based-di',
    name: 'Tab Based DI',
    area: 'Data interpretation',
    skillGroup: 'quantitative',
    difficulty: 'advanced',
    description: 'Read tables and turn data into decisions.',
    overview:
      'Switch between structured tables, charts, and notes to synthesize ratios, percentages, and trends accurately.',
    focusSkills: ['Numerical synthesis', 'Cross-tab comparison', 'Decision accuracy'],
    sessionFormat: 'Multi-tab case sets with analytical questions',
  },
  {
    number: '07',
    slug: 'tab-based-rc',
    name: 'Tab Based RC',
    area: 'Verbal ability',
    skillGroup: 'verbal',
    difficulty: 'foundational',
    description: 'Read carefully and answer from the evidence.',
    overview:
      'Evaluate multi-source passages and reference tabs to distinguish supported inferences from unsupported claims.',
    focusSkills: ['Evidence evaluation', 'Critical reading', 'Inference clarity'],
    sessionFormat: 'Passage-and-exhibit comprehension sets',
  },
  {
    number: '08',
    slug: 'queens-challenge',
    name: 'Queens Challenge',
    area: 'Strategic reasoning',
    skillGroup: 'memory-strategy',
    difficulty: 'advanced',
    description: 'Place one queen per row, column, and colored region with no diagonal attacks.',
    overview:
      'Solve irregular Region Queens puzzles on 4×4 to 10×10 boards across Easy, Medium, Hard, and Expert modes with Mark X notes, upward per-round timing, and 3-star accuracy ratings.',
    focusSkills: ['Region constraint deduction', 'Diagonal elimination', 'Backtracking pruning'],
    sessionFormat: 'Region Queens · Upward stopwatch',
    playable: true,
  },
] as const

export const SKILL_GROUP_LABELS: Record<SkillGroup, string> = {
  reasoning: 'Reasoning & Logic',
  quantitative: 'Quantitative & DI',
  verbal: 'Verbal Ability',
  'memory-strategy': 'Memory & Strategy',
}

export function getGameBySlug(slug: string | undefined): GameDefinition | undefined {
  if (!slug) return undefined
  return GAMES_CATALOGUE.find((game) => game.slug === slug)
}
