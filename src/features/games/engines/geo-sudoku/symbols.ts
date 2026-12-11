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
    colorClass: 'text-sky-400',
    bgClass: 'bg-sky-500/15 border-sky-400/50',
    gradientTop: '#A8EDFF',
    gradientMid: '#2FB8FF',
    gradientBottom: '#0B63D6',
    rimColor: '#09459E',
    cardAccentClass:
      'border-[var(--az-border-strong)] hover:border-sky-400 hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-sky-400 bg-sky-500/10 scale-[1.02] motion-reduce:scale-100 ring-2 ring-sky-400/45',
  },
  {
    id: 'triangle',
    label: 'Triangle',
    colorClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500/15 border-emerald-400/50',
    gradientTop: '#A6FFD1',
    gradientMid: '#24D67B',
    gradientBottom: '#098749',
    rimColor: '#065E32',
    cardAccentClass:
      'border-[var(--az-border-strong)] hover:border-emerald-400 hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-emerald-400 bg-emerald-500/10 scale-[1.02] motion-reduce:scale-100 ring-2 ring-emerald-400/45',
  },
  {
    id: 'square',
    label: 'Square',
    colorClass: 'text-orange-400',
    bgClass: 'bg-orange-500/15 border-orange-400/50',
    gradientTop: '#FFD69B',
    gradientMid: '#FF8624',
    gradientBottom: '#CC4804',
    rimColor: '#963102',
    cardAccentClass:
      'border-[var(--az-border-strong)] hover:border-orange-400 hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-orange-400 bg-orange-500/10 scale-[1.02] motion-reduce:scale-100 ring-2 ring-orange-400/45',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    colorClass: 'text-purple-400',
    bgClass: 'bg-purple-500/15 border-purple-400/50',
    gradientTop: '#EAC4FF',
    gradientMid: '#A64DFF',
    gradientBottom: '#6219C7',
    rimColor: '#430D94',
    cardAccentClass:
      'border-[var(--az-border-strong)] hover:border-purple-400 hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-purple-400 bg-purple-500/10 scale-[1.02] motion-reduce:scale-100 ring-2 ring-purple-400/45',
  },
  {
    id: 'star',
    label: 'Star',
    colorClass: 'text-amber-400',
    bgClass: 'bg-amber-400/15 border-amber-400/50',
    gradientTop: '#FFF8B0',
    gradientMid: '#FFC51C',
    gradientBottom: '#D67500',
    rimColor: '#9C5200',
    cardAccentClass:
      'border-[var(--az-border-strong)] hover:border-amber-400 hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-amber-400 bg-amber-400/10 scale-[1.02] motion-reduce:scale-100 ring-2 ring-amber-400/45',
  },
  {
    id: 'hexagon',
    label: 'Hexagon',
    colorClass: 'text-pink-400',
    bgClass: 'bg-pink-500/15 border-pink-400/50',
    gradientTop: '#FFB5D0',
    gradientMid: '#FF4587',
    gradientBottom: '#C20E4F',
    rimColor: '#8C0838',
    cardAccentClass:
      'border-[var(--az-border-strong)] hover:border-pink-400 hover:scale-[1.02] motion-reduce:hover:scale-100',
    cardSelectedClass:
      'border-pink-400 bg-pink-500/10 scale-[1.02] motion-reduce:scale-100 ring-2 ring-pink-400/45',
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
