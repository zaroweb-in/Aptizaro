import type { GeoSymbolId, GeoSymbolMeta } from '@/features/games/engines/geo-sudoku/types'

export interface EnhancedGeoSymbolMeta extends GeoSymbolMeta {
  fillColor: string
  strokeColor: string
  cardAccentClass: string
  cardSelectedClass: string
}

export const GEO_SYMBOLS: readonly EnhancedGeoSymbolMeta[] = [
  {
    id: 'circle',
    label: 'Circle',
    colorClass: 'text-[#0369A1] dark:text-[#38BDF8]',
    bgClass: 'border-[var(--border)] bg-[var(--surface)]',
    fillColor: '#38BDF8',
    strokeColor: '#0369A1',
    cardAccentClass:
      'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    cardSelectedClass: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    id: 'triangle',
    label: 'Triangle',
    colorClass: 'text-[#047857] dark:text-[#34D399]',
    bgClass: 'border-[var(--border)] bg-[var(--surface)]',
    fillColor: '#34D399',
    strokeColor: '#047857',
    cardAccentClass:
      'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    cardSelectedClass: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    id: 'square',
    label: 'Square',
    colorClass: 'text-[#C2410C] dark:text-[#FB923C]',
    bgClass: 'border-[var(--border)] bg-[var(--surface)]',
    fillColor: '#FB923C',
    strokeColor: '#C2410C',
    cardAccentClass:
      'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    cardSelectedClass: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    colorClass: 'text-[#5B21B6] dark:text-[#A78BFA]',
    bgClass: 'border-[var(--border)] bg-[var(--surface)]',
    fillColor: '#A78BFA',
    strokeColor: '#5B21B6',
    cardAccentClass:
      'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    cardSelectedClass: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    id: 'star',
    label: 'Star',
    colorClass: 'text-[#A16207] dark:text-[#FACC15]',
    bgClass: 'border-[var(--border)] bg-[var(--surface)]',
    fillColor: '#FACC15',
    strokeColor: '#A16207',
    cardAccentClass:
      'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    cardSelectedClass: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    id: 'hexagon',
    label: 'Hexagon',
    colorClass: 'text-[#BE185D] dark:text-[#F472B6]',
    bgClass: 'border-[var(--border)] bg-[var(--surface)]',
    fillColor: '#F472B6',
    strokeColor: '#BE185D',
    cardAccentClass:
      'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    cardSelectedClass: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
] as const

export const GEO_SYMBOL_MAP: Record<GeoSymbolId, EnhancedGeoSymbolMeta> = {
  circle: GEO_SYMBOLS[0]!,
  triangle: GEO_SYMBOLS[1]!,
  square: GEO_SYMBOLS[2]!,
  diamond: GEO_SYMBOLS[3]!,
  star: GEO_SYMBOLS[4]!,
  hexagon: GEO_SYMBOLS[5]!,
}
