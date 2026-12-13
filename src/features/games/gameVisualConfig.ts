import type { CSSProperties } from 'react'
import type { GameSlug } from '@/features/games/registry'

export interface GameVisualConfig {
  slug: GameSlug
  accent: string
  soft: string
  cycleDurationSeconds: number
  badgeLabel: string
}

export const GAME_VISUAL_CONFIG: Record<GameSlug, GameVisualConfig> = {
  'motion-challenge': {
    slug: 'motion-challenge',
    accent: '#38BDF8',
    soft: 'rgba(56, 189, 248, 0.14)',
    cycleDurationSeconds: 5.2,
    badgeLabel: '6×6 Path',
  },
  'geo-sudoku': {
    slug: 'geo-sudoku',
    accent: '#F59E0B',
    soft: 'rgba(245, 158, 11, 0.14)',
    cycleDurationSeconds: 4.8,
    badgeLabel: 'Latin Grid',
  },
  'inductive-challenge': {
    slug: 'inductive-challenge',
    accent: '#A78BFA',
    soft: 'rgba(167, 139, 250, 0.14)',
    cycleDurationSeconds: 4.8,
    badgeLabel: 'Rule Shift',
  },
  'grid-challenge': {
    slug: 'grid-challenge',
    accent: '#34D399',
    soft: 'rgba(52, 211, 153, 0.14)',
    cycleDurationSeconds: 4.8,
    badgeLabel: 'Recall Seq',
  },
  'switch-challenge': {
    slug: 'switch-challenge',
    accent: '#FB7185',
    soft: 'rgba(251, 113, 133, 0.14)',
    cycleDurationSeconds: 5.2,
    badgeLabel: 'Order 3-1-2',
  },
  'tab-based-di': {
    slug: 'tab-based-di',
    accent: '#22D3EE',
    soft: 'rgba(34, 211, 238, 0.14)',
    cycleDurationSeconds: 4.8,
    badgeLabel: 'Data Peak',
  },
  'tab-based-rc': {
    slug: 'tab-based-rc',
    accent: '#FB923C',
    soft: 'rgba(251, 146, 60, 0.14)',
    cycleDurationSeconds: 4.8,
    badgeLabel: 'Key Line',
  },
  'queens-challenge': {
    slug: 'queens-challenge',
    accent: '#E879F9',
    soft: 'rgba(232, 121, 249, 0.14)',
    cycleDurationSeconds: 5.2,
    badgeLabel: 'N-Queens',
  },
} as const

export function getGameVisualConfig(slug: GameSlug): GameVisualConfig {
  return GAME_VISUAL_CONFIG[slug]
}

export function getGameAccentStyle(slug: GameSlug, dimmed = false): CSSProperties {
  const { accent, soft, cycleDurationSeconds } = GAME_VISUAL_CONFIG[slug]
  return {
    '--game-color': accent,
    '--game-color-soft': soft,
    '--game-preview-duration': `${cycleDurationSeconds}s`,
    ...(dimmed ? { '--game-color-opacity': '0.78' } : {}),
  } as CSSProperties
}
