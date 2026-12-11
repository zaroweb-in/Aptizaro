import { useId } from 'react'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { cn } from '@/lib/utils/cn'

export interface GeoSymbolIconProps {
  symbol: GeoSymbolId
  className?: string
  animated?: boolean
}

const SOFT_TRIANGLE_PATH =
  'M 29.2 11.4 Q 32 6.8 34.8 11.4 L 53.2 44.8 Q 56 50.4 49.6 50.8 L 14.4 50.8 Q 8 50.4 10.8 44.8 Z'

const SOFT_DIAMOND_PATH =
  'M 29.1 9.6 Q 32 6.2 34.9 9.6 L 54.4 29.1 Q 57.8 32 54.4 34.9 L 34.9 54.4 Q 32 57.8 29.1 54.4 L 9.6 34.9 Q 6.2 32 9.6 29.1 Z'

const SOFT_STAR_PATH =
  'M 29.9 10.6 Q 32 6.4 34.1 10.6 L 38.6 19.8 Q 39.7 21.8 41.9 22.1 L 52 23.6 Q 56.6 24.3 53.3 27.6 L 46 34.7 Q 44.3 36.4 44.7 38.7 L 46.4 48.7 Q 47.2 53.3 43 51.1 L 34 46.4 Q 32 45.3 30 46.4 L 21 51.1 Q 16.8 53.3 17.6 48.7 L 19.3 38.7 Q 19.7 36.4 18 34.7 L 10.7 27.6 Q 7.4 24.3 12 23.6 L 22.1 22.1 Q 24.3 21.8 25.4 19.8 Z'

const SOFT_HEXAGON_PATH =
  'M 28.8 10.1 Q 32 8.2 35.2 10.1 L 49.6 18.4 Q 52.8 20.3 52.8 24 L 52.8 40 Q 52.8 43.7 49.6 45.6 L 35.2 53.9 Q 32 55.8 28.8 53.9 L 14.4 45.6 Q 11.2 43.7 11.2 40 L 11.2 24 Q 11.2 20.3 14.4 18.4 Z'

export function GeoSymbolIcon({ symbol, className, animated = false }: GeoSymbolIconProps) {
  const uid = useId().replace(/:/g, '')
  const bodyGradId = `geo-body-${symbol}-${uid}`
  const depthGradId = `geo-depth-${symbol}-${uid}`
  const glossGradId = `geo-gloss-${symbol}-${uid}`
  const meta = GEO_SYMBOL_MAP[symbol]

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn(
        'size-12 shrink-0 drop-shadow-[0_6px_10px_rgba(12,16,28,0.28)]',
        animated && 'animate-symbol-pop motion-reduce:animate-none',
        className,
      )}
    >
      <defs>
        <radialGradient
          id={bodyGradId}
          cx="33%"
          cy="26%"
          r="76%"
          fx="31%"
          fy="24%"
          gradientUnits="objectBoundingBox"
        >
          <stop offset="0%" stopColor={meta.gradientTop} />
          <stop offset="46%" stopColor={meta.gradientMid} />
          <stop offset="92%" stopColor={meta.gradientBottom} />
          <stop offset="100%" stopColor={meta.gradientMid} stopOpacity="0.92" />
        </radialGradient>

        <linearGradient
          id={depthGradId}
          x1="32"
          y1="8"
          x2="32"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor={meta.rimColor} stopOpacity="0.45" />
        </linearGradient>

        <linearGradient
          id={glossGradId}
          x1="18"
          y1="10"
          x2="36"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {symbol === 'circle' && (
        <>
          <circle cx="32" cy="33" r="21.5" fill={meta.rimColor} fillOpacity="0.35" />
          <circle
            cx="32"
            cy="31.5"
            r="21.5"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${depthGradId})`}
            strokeWidth="2"
          />
          <ellipse
            cx="24.5"
            cy="20.5"
            rx="9.5"
            ry="4.8"
            transform="rotate(-26 24.5 20.5)"
            fill={`url(#${glossGradId})`}
          />
        </>
      )}

      {symbol === 'triangle' && (
        <>
          <path
            d={SOFT_TRIANGLE_PATH}
            transform="translate(0 2)"
            fill={meta.rimColor}
            fillOpacity="0.34"
          />
          <path
            d={SOFT_TRIANGLE_PATH}
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${depthGradId})`}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 28 16.5 Q 32 11.5 35.2 17 L 39.2 26 Q 31 28 22.5 26 Z"
            fill={`url(#${glossGradId})`}
          />
        </>
      )}

      {symbol === 'square' && (
        <>
          <rect
            x="10.5"
            y="12.5"
            width="43"
            height="43"
            rx="13.5"
            fill={meta.rimColor}
            fillOpacity="0.34"
          />
          <rect
            x="10.5"
            y="10"
            width="43"
            height="43"
            rx="13.5"
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${depthGradId})`}
            strokeWidth="2"
          />
          <rect x="15" y="13.5" width="34" height="14" rx="7" fill={`url(#${glossGradId})`} />
        </>
      )}

      {symbol === 'diamond' && (
        <>
          <path
            d={SOFT_DIAMOND_PATH}
            transform="translate(0 2)"
            fill={meta.rimColor}
            fillOpacity="0.34"
          />
          <path
            d={SOFT_DIAMOND_PATH}
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${depthGradId})`}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 29.5 13 Q 32 10.2 34.5 13 L 44.5 24 Q 32 28.5 19.5 24 Z"
            fill={`url(#${glossGradId})`}
          />
        </>
      )}

      {symbol === 'star' && (
        <>
          <path
            d={SOFT_STAR_PATH}
            transform="translate(0 2)"
            fill={meta.rimColor}
            fillOpacity="0.34"
          />
          <path
            d={SOFT_STAR_PATH}
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${depthGradId})`}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 30.2 13.4 Q 32 10.4 33.8 13.4 L 37.5 21.8 L 45.2 24.4 Q 32 30.2 20.8 25.5 L 26.8 21.8 Z"
            fill={`url(#${glossGradId})`}
          />
        </>
      )}

      {symbol === 'hexagon' && (
        <>
          <path
            d={SOFT_HEXAGON_PATH}
            transform="translate(0 2)"
            fill={meta.rimColor}
            fillOpacity="0.34"
          />
          <path
            d={SOFT_HEXAGON_PATH}
            fill={`url(#${bodyGradId})`}
            stroke={`url(#${depthGradId})`}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 29 13 Q 32 11.2 35 13 L 47 20 L 47 27 Q 32 23 17 27 L 17 20 Z"
            fill={`url(#${glossGradId})`}
          />
        </>
      )}
    </svg>
  )
}
