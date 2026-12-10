import type { GeoSymbolId, GeoSymbolMeta } from '@/features/games/engines/geo-sudoku/types'

export interface EnhancedGeoSymbolMeta extends GeoSymbolMeta {
  gradientTop: string
  gradientMid: string
  gradientBottom: string
  rimColor: string
  cardAccentClass: string
  cardSelectedClass: string
}

export const GEO_SYMBOLS: readonly EnhancedGeoSymbolMeta[] = [
  {
    id: 'circle',
    label: 'Circle',
    colorClass: 'text-lime-300',
    bgClass: 'bg-lime-400/15 border-lime-300/40',
    gradientTop: '#ecfccb',
    gradientMid: '#a3e635',
    gradientBottom: '#4d7c0f',
    rimColor: '#bef264',
    cardAccentClass:
      'border-lime-400/25 hover:border-lime-300/75 hover:shadow-[0_0_24px_rgba(163,230,53,0.28)] hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-lime-300 bg-lime-400/20 scale-[1.02] motion-reduce:scale-100 shadow-[0_0_28px_rgba(190,242,100,0.35)]',
  },
  {
    id: 'triangle',
    label: 'Triangle',
    colorClass: 'text-cyan-300',
    bgClass: 'bg-cyan-400/15 border-cyan-300/40',
    gradientTop: '#cffafe',
    gradientMid: '#22d3ee',
    gradientBottom: '#0369a1',
    rimColor: '#67e8f9',
    cardAccentClass:
      'border-cyan-400/25 hover:border-cyan-300/75 hover:shadow-[0_0_24px_rgba(34,211,238,0.28)] hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-cyan-300 bg-cyan-400/20 scale-[1.02] motion-reduce:scale-100 shadow-[0_0_28px_rgba(103,232,249,0.35)]',
  },
  {
    id: 'square',
    label: 'Square',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-400/15 border-amber-300/40',
    gradientTop: '#fef3c7',
    gradientMid: '#fbbf24',
    gradientBottom: '#b45309',
    rimColor: '#fcd34d',
    cardAccentClass:
      'border-amber-400/25 hover:border-amber-300/75 hover:shadow-[0_0_24px_rgba(251,191,36,0.28)] hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-amber-300 bg-amber-400/20 scale-[1.02] motion-reduce:scale-100 shadow-[0_0_28px_rgba(252,211,77,0.35)]',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    colorClass: 'text-violet-300',
    bgClass: 'bg-violet-400/15 border-violet-300/40',
    gradientTop: '#ede9fe',
    gradientMid: '#a78bfa',
    gradientBottom: '#5b21b6',
    rimColor: '#c4b5fd',
    cardAccentClass:
      'border-violet-400/25 hover:border-violet-300/75 hover:shadow-[0_0_24px_rgba(167,139,250,0.3)] hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-violet-300 bg-violet-400/20 scale-[1.02] motion-reduce:scale-100 shadow-[0_0_28px_rgba(196,181,253,0.38)]',
  },
  {
    id: 'star',
    label: 'Star',
    colorClass: 'text-emerald-300',
    bgClass: 'bg-emerald-400/15 border-emerald-300/40',
    gradientTop: '#d1fae5',
    gradientMid: '#34d399',
    gradientBottom: '#047857',
    rimColor: '#6ee7b7',
    cardAccentClass:
      'border-emerald-400/25 hover:border-emerald-300/75 hover:shadow-[0_0_24px_rgba(52,211,153,0.28)] hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-emerald-300 bg-emerald-400/20 scale-[1.02] motion-reduce:scale-100 shadow-[0_0_28px_rgba(110,231,183,0.35)]',
  },
  {
    id: 'hexagon',
    label: 'Hexagon',
    colorClass: 'text-rose-300',
    bgClass: 'bg-rose-400/15 border-rose-300/40',
    gradientTop: '#ffe4e6',
    gradientMid: '#fb7185',
    gradientBottom: '#be123c',
    rimColor: '#fda4af',
    cardAccentClass:
      'border-rose-400/25 hover:border-rose-300/75 hover:shadow-[0_0_24px_rgba(251,113,133,0.28)] hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-rose-300 bg-rose-400/20 scale-[1.02] motion-reduce:scale-100 shadow-[0_0_28px_rgba(253,164,175,0.35)]',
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
