import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { cn } from '@/lib/utils/cn'

export interface GeoSymbolIconProps {
  symbol: GeoSymbolId
  className?: string
  animated?: boolean
}

export function GeoSymbolIcon({ symbol, className, animated = false }: GeoSymbolIconProps) {
  const meta = GEO_SYMBOL_MAP[symbol]

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      data-symbol={symbol}
      className={cn(
        'size-12 shrink-0',
        animated && 'animate-symbol-pop motion-reduce:animate-none',
        className,
      )}
    >
      {symbol === 'circle' && (
        <circle
          cx="32"
          cy="32"
          r="21"
          fill={meta.fillColor}
          stroke={meta.strokeColor}
          strokeWidth="2.5"
        />
      )}

      {symbol === 'triangle' && (
        <polygon
          points="32,10 54,50 10,50"
          fill={meta.fillColor}
          stroke={meta.strokeColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}

      {symbol === 'square' && (
        <rect
          x="12"
          y="12"
          width="40"
          height="40"
          rx="4"
          fill={meta.fillColor}
          stroke={meta.strokeColor}
          strokeWidth="2.5"
        />
      )}

      {symbol === 'diamond' && (
        <polygon
          points="32,8 56,32 32,56 8,32"
          fill={meta.fillColor}
          stroke={meta.strokeColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}

      {symbol === 'star' && (
        <polygon
          points="32,8 38.9,22 54.4,24.3 43.2,35.2 45.8,50.6 32,43.3 18.2,50.6 20.8,35.2 9.6,24.3 25.1,22"
          fill={meta.fillColor}
          stroke={meta.strokeColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}

      {symbol === 'hexagon' && (
        <polygon
          points="32,9 52,20.5 52,43.5 32,55 12,43.5 12,20.5"
          fill={meta.fillColor}
          stroke={meta.strokeColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}
