import {
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  PRODUCTION_SITE_URL,
  SITE_NAME,
  getAbsoluteAssetUrl,
  getCanonicalUrl,
} from '@/config/site'

export type JsonLdObject = Record<string, unknown>

export interface BreadcrumbItem {
  label: string
  to?: string
}

export interface PublicRouteMeta {
  path: string
  title: string
  description: string
  changefreq: 'daily' | 'weekly' | 'monthly'
  priority: string
  indexable: boolean
}

export const PUBLIC_ROUTES_META: readonly PublicRouteMeta[] = [
  {
    path: '/',
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    changefreq: 'weekly',
    priority: '1.0',
    indexable: true,
  },
  {
    path: '/games',
    title: 'Games Arena — AptiZaro',
    description:
      'Browse interactive cognitive aptitude games on AptiZaro, including Motion Challenge, Geo Sudoku, and Switch Challenge for placement test preparation.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/games/motion-challenge',
    title: 'Motion Challenge — AptiZaro',
    description:
      'Play Motion Challenge online on AptiZaro. Slide horizontal and vertical obstacles across 6×6 boards to reach the target hole in optimal moves.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/games/geo-sudoku',
    title: 'Geo Sudoku — AptiZaro',
    description:
      'Practice Geo Sudoku on AptiZaro. Eliminate row and column symbols in 4×4, 5×5, and 6×6 Latin-square grids during 6-minute endless progression.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/games/switch-challenge',
    title: 'Switch Challenge — AptiZaro',
    description:
      'Sharpen symbolic reasoning with Switch Challenge on AptiZaro. Decode 1- to 3-layer permutation operators to match target symbol sequences.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/games/grid-challenge',
    title: 'Grid Challenge — AptiZaro',
    description:
      'Practice Grid Challenge online on AptiZaro. Memorize target dot sequences on 6×6, 8×8, and 10×10 grids, judge vertical mirror symmetry, and recall exact order.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/games/queens-challenge',
    title: 'Queens Challenge — AptiZaro',
    description:
      'Play Region Queens Challenge online on AptiZaro. Place one queen per row, column, and colored region without diagonal conflicts across 4×4 to 10×10 boards.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/games/inductive-challenge',
    title: 'Inductive Challenge — AptiZaro',
    description:
      'Practice Inductive Challenge online on AptiZaro. Spot the shared visual pattern between two example grids and choose both matching answer grids across 90 levels.',
    changefreq: 'weekly',
    priority: '0.9',
    indexable: true,
  },
  {
    path: '/companies',
    title: 'Company Prep — AptiZaro',
    description:
      'Explore campus placement assessment tracks across logical reasoning, quantitative data interpretation, and verbal comprehension on AptiZaro.',
    changefreq: 'weekly',
    priority: '0.8',
    indexable: true,
  },
  {
    path: '/daily',
    title: 'Daily Challenge — AptiZaro',
    description:
      'Learn about AptiZaro Daily Challenge streaks and focused daily cognitive workouts planned for steady placement preparation.',
    changefreq: 'monthly',
    priority: '0.6',
    indexable: true,
  },
  {
    path: '/leaderboard',
    title: 'Leaderboard — AptiZaro',
    description:
      'Understand AptiZaro skill ranking criteria and upcoming verified leaderboard rankings backed by real session history.',
    changefreq: 'monthly',
    priority: '0.6',
    indexable: true,
  },
  {
    path: '/about',
    title: 'About — AptiZaro',
    description:
      'Learn about AptiZaro, our interactive cognitive games, timed placement practice approach, and genuine student progress tracking.',
    changefreq: 'monthly',
    priority: '0.7',
    indexable: true,
  },
  {
    path: '/contact',
    title: 'Contact — AptiZaro',
    description:
      'Reach the AptiZaro team for support, feedback, or accessibility inquiries regarding our independent aptitude practice platform.',
    changefreq: 'monthly',
    priority: '0.5',
    indexable: true,
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy — AptiZaro',
    description:
      'Read how AptiZaro handles account sign-in, personal practice history, local preferences, and opt-in analytics.',
    changefreq: 'monthly',
    priority: '0.4',
    indexable: true,
  },
  {
    path: '/terms-of-use',
    title: 'Terms of Use — AptiZaro',
    description:
      'Review AptiZaro Terms of Use, acceptable educational usage guidelines, and independent platform disclaimers.',
    changefreq: 'monthly',
    priority: '0.4',
    indexable: true,
  },
  {
    path: '/tcs-nqt-aptitude-practice',
    title: 'TCS NQT Aptitude Practice — Independent Cognitive Drills | AptiZaro',
    description:
      'Prepare for placement aptitude rounds with timed spatial reasoning, Latin-square elimination, and permutation operator drills on AptiZaro.',
    changefreq: 'weekly',
    priority: '0.85',
    indexable: true,
  },
  {
    path: '/infosys-reasoning-practice',
    title: 'Infosys Reasoning Practice — Timed Logic & Puzzle Training | AptiZaro',
    description:
      'Train deductive elimination, spatial path planning, and sequential rule transformation with free 6-minute cognitive puzzles on AptiZaro.',
    changefreq: 'weekly',
    priority: '0.85',
    indexable: true,
  },
  {
    path: '/logical-reasoning-practice-online',
    title: 'Logical Reasoning Practice Online — Interactive Timed Games | AptiZaro',
    description:
      'Practice logical reasoning online through interactive Motion Challenge, Geo Sudoku, and Switch Challenge drills built for placement readiness.',
    changefreq: 'weekly',
    priority: '0.85',
    indexable: true,
  },
  {
    path: '/free-aptitude-games-for-placements',
    title: 'Free Aptitude Games for Placements — Structured 6-Minute Prep | AptiZaro',
    description:
      'Play free timed aptitude games for campus placements. Build speed and accuracy across spatial pathfinding, symbol grids, and operator pipelines.',
    changefreq: 'weekly',
    priority: '0.85',
    indexable: true,
  },
] as const

export const INDEXABLE_PUBLIC_PATHS: readonly string[] = PUBLIC_ROUTES_META.filter(
  (route) => route.indexable,
).map((route) => route.path)

export const PRIVATE_DISALLOWED_PATHS: readonly string[] = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/profile',
  '/my-progress',
] as const

export function buildWebSiteSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: `${PRODUCTION_SITE_URL.replace(/\/+$/, '')}/`,
    description: DEFAULT_SEO_DESCRIPTION,
  }
}

export function buildOrganizationSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: `${PRODUCTION_SITE_URL.replace(/\/+$/, '')}/`,
    logo: getAbsoluteAssetUrl('/favicon.svg'),
  }
}

export function buildBreadcrumbSchema(items: readonly BreadcrumbItem[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      ...(item.to ? { item: getCanonicalUrl(item.to) } : {}),
    })),
  }
}

export function buildFaqSchema(
  faqs: readonly { readonly question: string; readonly answer: string }[],
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }
}

export function getPublicRouteMeta(pathname: string): PublicRouteMeta | undefined {
  return PUBLIC_ROUTES_META.find((route) => route.path === pathname)
}
