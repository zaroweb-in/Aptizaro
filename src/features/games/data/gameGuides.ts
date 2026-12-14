import type { GameSlug } from '@/features/games/registry'

export interface GameGuideContent {
  readonly slug: GameSlug
  readonly whatItTrains: string
  readonly skillsPracticed: readonly string[]
  readonly howToPlaySteps: readonly string[]
  readonly improvementTips: readonly string[]
  readonly timedSessionExplanation: string
  readonly relatedGames: readonly { readonly slug: GameSlug; readonly reason: string }[]
  readonly relatedGuidePath: { readonly to: string; readonly label: string }
}

export const GAME_GUIDES: Partial<Record<GameSlug, GameGuideContent>> = {
  'motion-challenge': {
    slug: 'motion-challenge',
    whatItTrains:
      'Motion Challenge trains spatial planning, forward look-ahead, and obstacle decomposition on constrained 6×6 boards. Rather than relying on trial-and-error swipes, each puzzle asks you to clear intersecting corridors in as few distinct moves as possible.',
    skillsPracticed: [
      'Visualizing two- and three-step block dependencies before sliding an obstacle',
      'Counting shortest paths under movement restrictions (horizontal blocks only slide left/right; vertical blocks only slide up/down)',
      'Separating critical bottleneck blocks from secondary blockers on tight corridors',
      'Using targeted Undo resets instead of restarting an entire board unnecessarily',
    ],
    howToPlaySteps: [
      'Inspect the board for the active red ball, fixed walls, horizontal/vertical sliding blocks, and the target hole.',
      'Drag horizontal blocks along their row or vertical blocks along their column to open an unobstructed path.',
      'Each continuous drag or directional move counts as one move toward the puzzle’s optimal target count.',
      'Slide the active ball horizontally or vertically into the target hole to score points and unlock the next board.',
    ],
    improvementTips: [
      'Work backward from the target hole: identify which single block is sealing the entry square, then check which perpendicular block stops that gatekeeper from moving.',
      'Compare your current move count against the target indicator above the board before finishing a sequence.',
      'When you hit a dead end after two or three exploratory slides, undo back to the branching point cleanly.',
    ],
    timedSessionExplanation:
      'Every ranked run runs on one continuous 06:00 countdown clock starting at Level 1 (Easy) and advancing automatically through Medium (L6+), Hard (L11+), and Expert (L16+). Reaching higher levels awards up to 15 points per optimal solution, while using the BFS Solve demonstration demonstrates the shortest path for 0 points.',
    relatedGames: [
      {
        slug: 'switch-challenge',
        reason: 'Pair spatial look-ahead with multi-layer sequential permutation decoding.',
      },
      {
        slug: 'geo-sudoku',
        reason: 'Balance pathfinding with fast row-and-column deductive elimination.',
      },
    ],
    relatedGuidePath: {
      to: '/logical-reasoning-practice-online',
      label: 'Read our logical reasoning practice guide',
    },
  },
  'geo-sudoku': {
    slug: 'geo-sudoku',
    whatItTrains:
      'Geo Sudoku trains rapid deductive elimination and visual scanning across Latin-square constraint grids. Instead of numeric arithmetic, every round asks you to isolate the unique symbol missing from a single highlighted cell.',
    skillsPracticed: [
      'Scanning intersecting rows and columns simultaneously without losing your anchor cell',
      'Recognizing Latin-square uniqueness cleanly without confusing classic 3×3 subgrid assumptions',
      'Maintaining accuracy as grids expand from 4×4 symbol sets to 5×5 and 6×6 boards',
      'Composing quick mental checklists when multiple distractor choices appear side by side',
    ],
    howToPlaySteps: [
      'Locate the lime-highlighted target cell containing the question mark (?) inside the puzzle grid.',
      'Scan every symbol already present in the target cell’s row and intersecting column.',
      'Eliminate those seen symbols from the round’s symbol pool listed below the board.',
      'Click the one remaining missing symbol (or press keys 1–4) for immediate verification and auto-advance.',
    ],
    improvementTips: [
      'Count from the smallest available list first: if the target column holds three symbols in a 4×4 grid, check the column before reading the row.',
      'Avoid double-checking after you spot a definitive elimination; trust the one-click feedback cycle and reset focus immediately.',
      'In 5×5 and 6×6 rounds, verbally name excluded shapes (for example: circle, star, diamond) to prevent visual slips under clock pressure.',
    ],
    timedSessionExplanation:
      'A single 06:00 continuous timer governs the whole session from Level 1 (Very Easy) upward through Easy, Medium, Hard, Very Hard, Expert, Advanced Expert, and Master. Every solved board grants 10 points and automatically loads a fresh uniquely verified Latin-square grid.',
    relatedGames: [
      {
        slug: 'motion-challenge',
        reason: 'Follow symbol elimination with spatial path-clearing challenges.',
      },
      {
        slug: 'switch-challenge',
        reason: 'Test how quickly you track symbol positions across permutation pipelines.',
      },
    ],
    relatedGuidePath: {
      to: '/tcs-nqt-aptitude-practice',
      label: 'See quantitative and aptitude prep strategies',
    },
  },
  'switch-challenge': {
    slug: 'switch-challenge',
    whatItTrains:
      'Switch Challenge trains abstract rule tracing, position indexing, and multi-stage mental simulation. Players inspect a starting four-shape order, a final target order, and positional operator codes that permute shapes downward layer by layer.',
    skillsPracticed: [
      'Reading four-digit positional operators accurately (each output slot digit indicates which input slot supplies that shape)',
      'Working both top-down from the input sequence and bottom-up via inverse permutations from the target',
      'Evaluating fixed transformation layers alongside one or two selectable layers without losing state',
      'Filtering plausible distractors (including inverse codes) through fast mental spot-checks',
    ],
    howToPlaySteps: [
      'Read the Top Input Sequence shapes from Position 1 to Position 4 and inspect the Bottom Target Output.',
      'Remember the exact permutation rule: operator 1 4 2 3 sends input slot 1 to slot 1, slot 4 to slot 2, slot 2 to slot 3, and slot 3 to slot 4.',
      'On 1-layer Easy puzzles, click the matching operator option (or press A/B/C or 1/2/3).',
      'On Medium, Hard, and Expert pipelines, trace through fixed and selectable layers in sequence until every layer slot is selected.',
    ],
    improvementTips: [
      'Anchor on a single distinct shape first—track where the input Position 1 symbol lands in the output before checking all four positions.',
      'On two-selectable-layer Hard puzzles, test Layer 1 candidate slot-by-slot to narrow down Layer 2 immediately.',
      'Watch out for inverse permutations included as intentional distractors—always verify direction from top input to bottom output.',
    ],
    timedSessionExplanation:
      'Each session starts at Level 1 (Easy, 1 selectable layer) on a continuous 06:00 timer, scaling smoothly to Medium (1 fixed + 1 selectable), Hard (2 selectable layers), and Expert (3-layer networks). Correct pipeline solutions earn 10 points and automatically advance.',
    relatedGames: [
      {
        slug: 'geo-sudoku',
        reason: 'Keep working with the same geometric symbol set in rapid row/column deduction.',
      },
      {
        slug: 'motion-challenge',
        reason: 'Combine sequence planning with 2D spatial corridor puzzles.',
      },
    ],
    relatedGuidePath: {
      to: '/infosys-reasoning-practice',
      label: 'Explore reasoning preparation workflows',
    },
  },
  'grid-challenge': {
    slug: 'grid-challenge',
    whatItTrains:
      'Grid Challenge trains visuospatial working memory and rapid mirror-symmetry judgment under strict time windows across 6×6, 8×8, and 10×10 boards. Every round combines a 4-second target dot observation phase, a 3-second vertical symmetry check, a 10-second ordered recall phase, and a 3-second result review.',
    skillsPracticed: [
      'Retaining ordered spatial dot coordinates across 6×6 (Levels 1–10), 8×8 (Levels 11–20), and 10×10 (Levels 21+) grids',
      'Judging left-to-right vertical mirror symmetry accurately in 3 seconds without losing your mental path',
      'Holding focus across back-to-back phases as target dot counts progressively increase',
      'Executing clean ordered cell taps (or keyboard selections) inside the 10-second recall window',
    ],
    howToPlaySteps: [
      'Memorize (4s): Watch the target dots illuminate one by one on the 6×6, 8×8, or 10×10 grid and remember both positions and exact order.',
      'Mirror symmetry (3s): Inspect the separate geometric shape around its vertical dashed line and answer YES or NO before the 3-second countdown ends.',
      'Ordered recall (10s): Return to the empty grid and select every memorized cell in the exact original sequence (use Undo or Restart board before finishing if needed).',
      'Result (3s): Both the mirror-symmetry check and the full ordered sequence must be correct to earn 10 points and advance to the next level.',
    ],
    improvementTips: [
      'Chunk the dot positions mentally as a quick geometric trace during the 4-second Memorize window so it survives the 3-second symmetry check.',
      'During the symmetry check, scan one half from outer edge inward toward the center dashed axis to spot any single-cell mismatch instantly.',
      'Do not guess blindly on Recall: any wrong coordinate, swapped order, wrong symmetry answer, or phase timeout scores 0 points for that round.',
    ],
    timedSessionExplanation:
      'One continuous 06:00 session timer governs the run while each round cycles through 4s Memorize, 3s Mirror Symmetry, 10s Ordered Recall, and 3s Result feedback. Levels 1–10 use 6×6 grids, Levels 11–20 expand to 8×8, and Levels 21+ challenge you on 10×10 grids with increasing target dot counts.',
    relatedGames: [
      {
        slug: 'motion-challenge',
        reason: 'Apply spatial visualization to obstacle-clearing corridor puzzles.',
      },
      {
        slug: 'geo-sudoku',
        reason: 'Keep sharpening grid scanning speed with intersecting row/column elimination.',
      },
    ],
    relatedGuidePath: {
      to: '/aptitude-games-for-placements',
      label: 'Read our guide on placement game drills',
    },
  },
  'queens-challenge': {
    slug: 'queens-challenge',
    whatItTrains:
      'Queens Challenge (Region Queens) builds multi-constraint deduction by combining row, column, irregular colored-region, and full diagonal rules on 4×4 to 10×10 boards starting completely open.',
    skillsPracticed: [
      'Enforcing one queen per row, column, and irregular colored region simultaneously',
      'Eliminating full diagonal attack lines alongside regional boundary pruning',
      'Using Mark X elimination notes to narrow valid candidates before placing queens',
      'Maintaining clean accuracy—conflicting placements record permanent mismatches',
    ],
    howToPlaySteps: [
      'Select Easy, Medium, Hard, or Expert before starting your run.',
      'Place exactly one queen in every row, column, and colored region so no two queens share any diagonal.',
      'Use Mark X mode (or right-click) to rule out squares, and click any placed queen to remove it if needed.',
      'Solve all constraints to earn points and a 3-star completion rating, then choose Next Level, Next Difficulty, or Replay Level.',
    ],
    improvementTips: [
      'Inspect small or narrow colored regions first—every region must contain exactly one queen, which often eliminates rows or columns immediately.',
      'Rule out attacked cells with Mark X notes before placing a queen so you avoid accidental diagonal or region mismatches.',
      'Remember that removing or undoing a misplaced queen frees the tile without erasing recorded mismatches.',
    ],
    timedSessionExplanation:
      'Queens Challenge runs a per-puzzle upward stopwatch starting at 00:00 with no countdown limit. Solving a board opens the completion summary with your 3-star rating, solving time, accuracy, mismatches, and score before advancing.',
    relatedGames: [
      {
        slug: 'geo-sudoku',
        reason: 'Cross-train row and column uniqueness elimination on constraint grids.',
      },
      {
        slug: 'motion-challenge',
        reason: 'Practise multi-step spatial planning and pathfinding lookahead.',
      },
    ],
    relatedGuidePath: {
      to: '/aptitude-games-for-placements',
      label: 'Explore placement logic game strategies',
    },
  },
}
