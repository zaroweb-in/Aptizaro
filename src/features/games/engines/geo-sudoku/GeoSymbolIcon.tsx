import { useId } from 'react'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { cn } from '@/lib/utils/cn'

export interface GeoSymbolIconProps {
  symbol: GeoSymbolId
  className?: string
  animated?: boolean
}

export function GeoSymbolIcon({ symbol, className, animated = false }: GeoSymbolIconProps) {
  const uid = useId().replace(/:/g, '')
  const gradId = `geo-grad-${symbol}-${uid}`
  const glossId = `geo-gloss-${symbol}-${uid}`
  const meta = GEO_SYMBOL_MAP[symbol]

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn(
        'size-12 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]',
        animated && 'animate-symbol-pop motion-reduce:animate-none',
        className,
      )}
    >
      <defs>
        <linearGradient id={gradId} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.gradientTop} />
          <stop offset="42%" stopColor={meta.gradientMid} />
          <stop offset="100%" stopColor={meta.gradientBottom} />
        </linearGradient>
        <linearGradient id={glossId} x1="16" y1="8" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {symbol === 'circle' && (
        <>
          <circle
            cx="32"
            cy="32"
            r="22"
            fill={`url(#${gradId})`}
            stroke={meta.rimColor}
            strokeWidth="2.5"
          />
          <ellipse
            cx="26"
            cy="21"
            rx="10"
            ry="5.5"
            transform="rotate(-22 26 21)"
            fill={`url(#${glossId})`}
          />
        </>
      )}

      {symbol === 'triangle' && (
        <>
          <path
            d="M32 9L54 49C55 50.8 53.7 53 51.6 53H12.4C10.3 53 9 50.8 10 49L32 9Z"
            fill={`url(#${gradId})`}
            stroke={meta.rimColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M32 14L43 34H21L32 14Z" fill={`url(#${glossId})`} />
        </>
      )}

      {symbol === 'square' && (
        <>
          <rect
            x="11"
            y="11"
            width="42"
            height="42"
            rx="10"
            fill={`url(#${gradId})`}
            stroke={meta.rimColor}
            strokeWidth="2.5"
          />
          <rect x="15" y="14" width="34" height="16" rx="6" fill={`url(#${glossId})`} />
        </>
      )}

      {symbol === 'diamond' && (
        <>
          <path
            d="M32 7L56 32L32 57L8 32L32 7Z"
            fill={`url(#${gradId})`}
            stroke={meta.rimColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M32 11L46 27L32 32L18 27L32 11Z" fill={`url(#${glossId})`} />
        </>
      )}

      {symbol === 'star' && (
        <>
          <path
            d="M32 8L38.9 22L54.4 24.3L43.2 35.2L45.8 50.6L32 43.3L18.2 50.6L20.8 35.2L9.6 24.3L25.1 22L32 8Z"
            fill={`url(#${gradId})`}
            stroke={meta.rimColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M32 12L36.8 22.8L46.5 24.4L34 31L23 26.5L32 12Z" fill={`url(#${glossId})`} />
        </>
      )}

      {symbol === 'hexagon' && (
        <>
          <path
            d="M32 8L52.8 20V44L32 56L11.2 44V20L32 8Z"
            fill={`url(#${gradId})`}
            stroke={meta.rimColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M32 12L49 21.8V31L32 25L15 31V21.8L32 12Z" fill={`url(#${glossId})`} />
        </>
      )}
    </svg>
  )
}
