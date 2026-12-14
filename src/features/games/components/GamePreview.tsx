import { useEffect, useRef, useState } from 'react'
import { getGameAccentStyle, getGameVisualConfig } from '@/features/games/gameVisualConfig'
import type { GameSlug } from '@/features/games/registry'
import { cn } from '@/lib/utils/cn'

export interface GamePreviewProps {
  slug: GameSlug
  muted?: boolean
  className?: string
}

export function GamePreview({ slug, muted = false, className }: GamePreviewProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(true)
  const config = getGameVisualConfig(slug)

  useEffect(() => {
    const node = rootRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) {
          setIsVisible(entry.isIntersecting)
        }
      },
      { rootMargin: '64px', threshold: 0.05 },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  function setHoverSpeed(rate: number) {
    const node = rootRef.current
    if (!node || typeof node.getAnimations !== 'function') return
    try {
      for (const anim of node.getAnimations({ subtree: true })) {
        if (typeof anim.updatePlaybackRate === 'function') {
          anim.updatePlaybackRate(rate)
        } else {
          anim.playbackRate = rate
        }
      }
    } catch {
      // Ignore environments without full Web Animations support
    }
  }

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-game-preview={slug}
      data-paused={isVisible ? 'false' : 'true'}
      style={getGameAccentStyle(slug, muted)}
      onMouseEnter={() => setHoverSpeed(1.45)}
      onMouseLeave={() => setHoverSpeed(1)}
      className={cn(
        'az-preview-root relative aspect-video w-full overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--bg)] select-none',
        muted && 'opacity-80',
        className,
      )}
    >
      {/* Subtle monochrome corner tag synced strictly to the game accent */}
      <span
        className="pointer-events-none absolute right-2.5 top-2 z-10 rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.12em]"
        style={{
          color: 'var(--game-color)',
          backgroundColor: 'var(--game-color-soft)',
          borderColor: 'color-mix(in srgb, var(--game-color) 35%, transparent)',
        }}
      >
        {config.badgeLabel}
      </span>

      {slug === 'motion-challenge' && <MotionChallengePreview />}
      {slug === 'geo-sudoku' && <GeoSudokuPreview />}
      {slug === 'inductive-challenge' && <InductivePreview />}
      {slug === 'grid-challenge' && <GridPreview />}
      {slug === 'switch-challenge' && <SwitchPreview />}
      {slug === 'tab-based-di' && <TabBasedDiPreview />}
      {slug === 'tab-based-rc' && <TabBasedRcPreview />}
      {slug === 'queens-challenge' && <QueensPreview />}
    </div>
  )
}

function MotionChallengePreview() {
  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      {/* Subtle 6x6 board container */}
      <rect
        x="34"
        y="16"
        width="108"
        height="108"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      {Array.from({ length: 6 }).map((_, r) =>
        Array.from({ length: 6 }).map((__, c) => (
          <rect
            key={`${r}-${c}`}
            x={40 + c * 17}
            y={22 + r * 17}
            width="13"
            height="13"
            rx="2.5"
            fill="var(--bg)"
            stroke="var(--border)"
            strokeWidth="0.6"
          />
        )),
      )}

      {/* Horizontal blocker sliding left to open column 2 */}
      <g
        className="az-preview-reduced-static"
        style={{
          animation:
            'az-motion-block-h var(--game-preview-duration, 5.2s) cubic-bezier(0.4, 0, 0.2, 1) infinite',
        }}
      >
        <rect
          x="74"
          y="39"
          width="47"
          height="13"
          rx="3"
          fill="var(--surface-hover)"
          stroke="var(--border-strong)"
        />
      </g>

      {/* Vertical blocker sliding up to open row 2 */}
      <g
        className="az-preview-reduced-static"
        style={{
          animation:
            'az-motion-block-v var(--game-preview-duration, 5.2s) cubic-bezier(0.4, 0, 0.2, 1) infinite',
        }}
      >
        <rect
          x="108"
          y="56"
          width="13"
          height="47"
          rx="3"
          fill="var(--surface-hover)"
          stroke="var(--border-strong)"
        />
      </g>

      {/* Target socket at col 5, row 4 (cx=131.5, cy=96.5) */}
      <g
        style={{
          transformOrigin: '131.5px 96.5px',
          animation: 'az-motion-target var(--game-preview-duration, 5.2s) ease-in-out infinite',
        }}
      >
        <circle
          cx="131.5"
          cy="96.5"
          r="6"
          fill="var(--game-color-soft)"
          stroke="var(--game-color)"
          strokeWidth="1.5"
        />
        <circle cx="131.5" cy="96.5" r="2.2" fill="var(--game-color)" />
      </g>

      {/* Traveling node starting at col 0, row 0 (cx=46.5, cy=28.5) -> target */}
      <g
        style={{
          animation:
            'az-motion-ball var(--game-preview-duration, 5.2s) cubic-bezier(0.45, 0, 0.55, 1) infinite',
        }}
      >
        <circle cx="46.5" cy="28.5" r="7" fill="var(--game-color-soft)" />
        <circle cx="46.5" cy="28.5" r="4.5" fill="var(--game-color)" />
      </g>

      {/* Side annotation */}
      <rect
        x="160"
        y="56"
        width="72"
        height="38"
        rx="5"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      <circle cx="174" cy="70" r="3.5" fill="var(--game-color)" />
      <rect
        x="184"
        y="67.5"
        width="36"
        height="4.5"
        rx="2"
        fill="var(--text-muted)"
        opacity="0.7"
      />
      <rect x="170" y="81" width="50" height="4" rx="2" fill="var(--border-strong)" />
    </svg>
  )
}

function GeoSudokuPreview() {
  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      <rect
        x="34"
        y="18"
        width="104"
        height="104"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />

      {/* Row 1 & Col 1 intersection highlight */}
      <g
        className="az-preview-reduced-static"
        style={{
          animation: 'az-geo-crosshair var(--game-preview-duration, 4.8s) ease-in-out infinite',
        }}
      >
        <rect x="38" y="45" width="96" height="22" rx="3" fill="var(--game-color-soft)" />
        <rect x="63" y="22" width="22" height="96" rx="3" fill="var(--game-color-soft)" />
      </g>

      {/* 4x4 Cells */}
      {Array.from({ length: 4 }).map((_, r) =>
        Array.from({ length: 4 }).map((__, c) => {
          const isTarget = r === 1 && c === 1
          return (
            <rect
              key={`${r}-${c}`}
              x={40 + c * 24}
              y={24 + r * 24}
              width="20"
              height="20"
              rx="3"
              fill={isTarget ? 'var(--surface-hover)' : 'var(--bg)'}
              stroke={isTarget ? 'var(--game-color)' : 'var(--border)'}
              strokeWidth={isTarget ? 1.2 : 0.7}
            />
          )
        }),
      )}

      {/* Given geometric symbols */}
      <circle cx="50" cy="34" r="4.5" fill="var(--text)" opacity="0.75" />
      <rect x="70" y="30" width="8" height="8" rx="1" fill="var(--text-muted)" />
      <polygon points="98,29 103,38 93,38" fill="var(--game-color)" opacity="0.85" />
      <rect
        x="118.5"
        y="30.5"
        width="7"
        height="7"
        transform="rotate(45 122 34)"
        fill="var(--text-muted)"
      />

      <polygon points="50,53 55,62 45,62" fill="var(--text-muted)" />
      <rect
        x="94.5"
        y="54.5"
        width="7"
        height="7"
        transform="rotate(45 98 58)"
        fill="var(--text)"
        opacity="0.75"
      />
      <rect x="118" y="54" width="8" height="8" rx="1" fill="var(--game-color)" opacity="0.85" />

      <rect x="46" y="78" width="8" height="8" rx="1" fill="var(--text-muted)" />
      <polygon points="74,77 79,86 69,86" fill="var(--text)" opacity="0.7" />
      <circle cx="98" cy="82" r="4.5" fill="var(--text-muted)" />
      <circle cx="122" cy="82" r="4.5" fill="var(--text)" opacity="0.7" />

      <rect
        x="46.5"
        y="102.5"
        width="7"
        height="7"
        transform="rotate(45 50 106)"
        fill="var(--text-muted)"
      />
      <polygon points="74,101 79,110 69,110" fill="var(--text-muted)" />
      <rect x="94" y="102" width="8" height="8" rx="1" fill="var(--text)" opacity="0.7" />
      <polygon points="122,101 127,110 117,110" fill="var(--text-muted)" />

      {/* Target cell (74, 58): ? -> candidates -> winning circle */}
      <text
        x="74"
        y="62"
        textAnchor="middle"
        fill="var(--game-color)"
        fontSize="11"
        fontFamily="var(--font-mono)"
        className="az-preview-reduced-hide"
        style={{
          transformOrigin: '74px 58px',
          animation: 'az-geo-q var(--game-preview-duration, 4.8s) ease-in-out infinite',
        }}
      >
        ?
      </text>
      <polygon
        points="74,53 79,62 69,62"
        fill="var(--text-muted)"
        className="az-preview-reduced-hide"
        style={{
          animation: 'az-geo-alt-a var(--game-preview-duration, 4.8s) linear infinite',
        }}
      />
      <rect
        x="70.5"
        y="54.5"
        width="7"
        height="7"
        transform="rotate(45 74 58)"
        fill="var(--text-muted)"
        className="az-preview-reduced-hide"
        style={{
          animation: 'az-geo-alt-b var(--game-preview-duration, 4.8s) linear infinite',
        }}
      />
      <circle
        cx="74"
        cy="58"
        r="5"
        fill="var(--game-color)"
        className="az-preview-reduced-static"
        style={{
          transformOrigin: '74px 58px',
          animation:
            'az-geo-answer var(--game-preview-duration, 4.8s) cubic-bezier(0.22, 1, 0.36, 1) infinite',
        }}
      />

      {/* Side indicator */}
      <rect
        x="156"
        y="56"
        width="76"
        height="40"
        rx="5"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      <rect x="166" y="66" width="24" height="4" rx="2" fill="var(--game-color)" />
      <rect x="166" y="76" width="54" height="4" rx="2" fill="var(--text-muted)" opacity="0.6" />
      <rect x="166" y="84" width="42" height="4" rx="2" fill="var(--border-strong)" />
    </svg>
  )
}

function InductivePreview() {
  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      {/* Sequence frames */}
      {[22, 74, 126].map((x, idx) => (
        <g key={x}>
          <rect
            x={x}
            y="48"
            width="42"
            height="48"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border)"
          />
          <g
            style={{
              transformOrigin: `${x + 21}px 72px`,
              animation:
                idx === 1
                  ? 'az-inductive-step-1 var(--game-preview-duration, 4.8s) ease-in-out infinite'
                  : idx === 2
                    ? 'az-inductive-step-2 var(--game-preview-duration, 4.8s) ease-in-out infinite'
                    : undefined,
            }}
          >
            <polygon
              points={`${x + 21},59 ${x + 31},72 ${x + 21},85 ${x + 11},72`}
              fill="none"
              stroke={idx === 2 ? 'var(--game-color)' : 'var(--text-muted)'}
              strokeWidth="2"
            />
            <circle cx={x + 21} cy="64" r="2.2" fill="var(--game-color)" />
          </g>
        </g>
      ))}

      {/* Arrows */}
      <path d="M66 72 H72 M118 72 H124 M170 72 H176" stroke="var(--text-muted)" strokeWidth="1.5" />

      {/* Target flip card */}
      <g style={{ transformOrigin: '201px 72px' }}>
        <rect
          x="180"
          y="48"
          width="42"
          height="48"
          rx="6"
          fill="var(--game-color-soft)"
          stroke="var(--game-color)"
          strokeWidth="1.2"
        />
        <text
          x="201"
          y="77"
          textAnchor="middle"
          fill="var(--game-color)"
          fontSize="14"
          fontFamily="var(--font-mono)"
          className="az-preview-reduced-hide"
          style={{
            transformOrigin: '201px 72px',
            animation:
              'az-inductive-flip-q var(--game-preview-duration, 4.8s) ease-in-out infinite',
          }}
        >
          ?
        </text>
        <g
          className="az-preview-reduced-static"
          style={{
            transformOrigin: '201px 72px',
            animation:
              'az-inductive-flip-ans var(--game-preview-duration, 4.8s) ease-in-out infinite',
          }}
        >
          <polygon
            points="201,58 213,72 201,86 189,72"
            transform="rotate(45 201 72)"
            fill="var(--game-color)"
            opacity="0.24"
            stroke="var(--game-color)"
            strokeWidth="2"
          />
          <circle cx="209" cy="64" r="2.4" fill="var(--game-color)" />
        </g>
      </g>
    </svg>
  )
}

function GridPreview() {
  const activeMap = new Map<number, string>([
    [2, 'az-grid-cell-1'],
    [9, 'az-grid-cell-2'],
    [13, 'az-grid-cell-3'],
  ])

  const symCells = [
    [false, true, false, false, true, false],
    [true, true, false, false, true, true],
    [false, true, true, true, true, false],
    [false, false, true, true, false, false],
  ]

  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      {/* Left: 4x4 segment representing 6x6–10x10 sequence board */}
      <rect
        x="24"
        y="24"
        width="96"
        height="96"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      {Array.from({ length: 16 }).map((_, idx) => {
        const r = Math.floor(idx / 4)
        const c = idx % 4
        const x = 31 + c * 21
        const y = 31 + r * 21
        const animName = activeMap.get(idx)
        return (
          <g key={idx}>
            <rect
              x={x}
              y={y}
              width="18"
              height="18"
              rx="3"
              fill="var(--bg)"
              stroke="var(--border)"
            />
            {animName && (
              <rect
                x={x + 2}
                y={y + 2}
                width="14"
                height="14"
                rx="2.5"
                fill="var(--game-color)"
                className="az-preview-reduced-static"
                style={{
                  transformOrigin: `${x + 9}px ${y + 9}px`,
                  animation: `${animName} var(--game-preview-duration, 4.8s) ease-in-out infinite`,
                }}
              />
            )}
          </g>
        )
      })}

      {/* Right: Vertical mirror-symmetry check card */}
      <rect
        x="136"
        y="34"
        width="96"
        height="76"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      {symCells.map((row, r) =>
        row.map((filled, c) => (
          <rect
            key={`sym-${r}-${c}`}
            x={148 + c * 12}
            y={46 + r * 12}
            width="10"
            height="10"
            rx="2"
            fill={filled ? 'var(--game-color)' : 'var(--bg)'}
            opacity={filled ? '0.88' : '1'}
            stroke={filled ? 'var(--game-color)' : 'var(--border)'}
            strokeWidth="0.6"
          />
        )),
      )}
      <line
        x1="183"
        y1="40"
        x2="183"
        y2="98"
        stroke="var(--game-color)"
        strokeWidth="1.2"
        strokeDasharray="3 2"
      />
    </svg>
  )
}

function SwitchPreview() {
  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      {/* Top input container */}
      <rect
        x="46"
        y="24"
        width="140"
        height="28"
        rx="5"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      {/* Static reference outlines in input row */}
      <circle cx="72" cy="38" r="6" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
      <rect
        x="110"
        y="32"
        width="12"
        height="12"
        rx="2"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.2"
      />
      <polygon
        points="160,31 167,44 153,44"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="1.2"
      />

      {/* Operator bar: 3 - 1 - 2 */}
      <rect
        x="46"
        y="59"
        width="140"
        height="22"
        rx="5"
        fill="var(--game-color-soft)"
        stroke="var(--game-color)"
        strokeWidth="1"
      />
      <text
        x="72"
        y="74"
        textAnchor="middle"
        fill="var(--game-color)"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-mono)"
      >
        3
      </text>
      <text
        x="116"
        y="74"
        textAnchor="middle"
        fill="var(--text)"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-mono)"
      >
        1
      </text>
      <text
        x="160"
        y="74"
        textAnchor="middle"
        fill="var(--text)"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-mono)"
      >
        2
      </text>

      {/* Bottom output container */}
      <rect
        x="46"
        y="88"
        width="140"
        height="28"
        rx="5"
        fill="var(--surface)"
        stroke="var(--border)"
      />

      {/* Moving Token 1 (Circle: 72,38 -> 116,82 step delta +44,+44) */}
      <g
        style={{
          animation:
            'az-switch-tok-1 var(--game-preview-duration, 5.2s) cubic-bezier(0.22, 1, 0.36, 1) infinite',
        }}
      >
        <circle cx="72" cy="38" r="6" fill="var(--text)" opacity="0.88" />
      </g>

      {/* Moving Token 2 (Square: 116,38 -> 160,82 step delta +44,+44) */}
      <g
        style={{
          animation:
            'az-switch-tok-2 var(--game-preview-duration, 5.2s) cubic-bezier(0.22, 1, 0.36, 1) infinite',
        }}
      >
        <rect x="110" y="32" width="12" height="12" rx="2" fill="var(--text-muted)" />
      </g>

      {/* Moving Token 3 (Triangle: 160,38 -> 72,82 step delta -88,+44) */}
      <g
        style={{
          animation:
            'az-switch-tok-3 var(--game-preview-duration, 5.2s) cubic-bezier(0.22, 1, 0.36, 1) infinite',
        }}
      >
        <polygon points="160,31 167,44 153,44" fill="var(--game-color)" />
      </g>
    </svg>
  )
}

function TabBasedDiPreview() {
  const bars = [
    { x: 46, y: 78, h: 30, anim: 'az-di-bar-1', accent: false },
    { x: 74, y: 62, h: 46, anim: 'az-di-bar-2', accent: false },
    { x: 102, y: 42, h: 66, anim: 'az-di-bar-3', accent: true },
    { x: 130, y: 70, h: 38, anim: 'az-di-bar-4', accent: false },
  ] as const

  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      <rect
        x="30"
        y="24"
        width="138"
        height="96"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      <line x1="40" y1="108" x2="158" y2="108" stroke="var(--border-strong)" strokeWidth="1" />

      {bars.map((bar) => (
        <rect
          key={bar.x}
          x={bar.x}
          y={bar.y}
          width="18"
          height={bar.h}
          rx="3"
          fill={bar.accent ? 'var(--game-color)' : 'var(--text-muted)'}
          opacity={bar.accent ? 1 : 0.45}
          className="az-preview-reduced-static"
          style={{
            transformOrigin: `${bar.x + 9}px 108px`,
            animation: `${bar.anim} var(--game-preview-duration, 4.8s) cubic-bezier(0.22, 1, 0.36, 1) infinite`,
          }}
        />
      ))}

      {/* Marker dot + ring above peak bar */}
      <g
        className="az-preview-reduced-static"
        style={{
          animation: 'az-di-marker var(--game-preview-duration, 4.8s) ease-out infinite',
        }}
      >
        <line
          x1="111"
          y1="36"
          x2="111"
          y2="108"
          stroke="var(--game-color)"
          strokeDasharray="3 2"
          strokeWidth="1"
        />
        <circle cx="111" cy="36" r="4" fill="var(--game-color)" />
      </g>

      {/* Value label card */}
      <g
        className="az-preview-reduced-static"
        style={{
          animation: 'az-di-chip var(--game-preview-duration, 4.8s) ease-out infinite',
        }}
      >
        <rect
          x="178"
          y="58"
          width="52"
          height="28"
          rx="5"
          fill="var(--game-color-soft)"
          stroke="var(--game-color)"
          strokeWidth="1"
        />
        <text
          x="204"
          y="76"
          textAnchor="middle"
          fill="var(--game-color)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          +34%
        </text>
      </g>
    </svg>
  )
}

function TabBasedRcPreview() {
  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      <rect
        x="24"
        y="26"
        width="136"
        height="92"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />

      {/* Scanning highlight band settling onto line 4 */}
      <rect
        x="32"
        y="40"
        width="120"
        height="13"
        rx="3"
        fill="var(--game-color-soft)"
        stroke="var(--game-color)"
        strokeWidth="0.9"
        className="az-preview-reduced-static"
        style={{
          animation: 'az-rc-scan var(--game-preview-duration, 4.8s) ease-in-out infinite',
        }}
      />

      <rect x="38" y="44" width="96" height="4" rx="2" fill="var(--text-muted)" opacity="0.55" />
      <rect x="38" y="57" width="108" height="4" rx="2" fill="var(--text-muted)" opacity="0.45" />
      <rect x="38" y="71" width="88" height="4" rx="2" fill="var(--text)" opacity="0.88" />
      <rect x="38" y="85" width="102" height="4" rx="2" fill="var(--text-muted)" opacity="0.45" />
      <rect x="38" y="99" width="76" height="4" rx="2" fill="var(--text-muted)" opacity="0.4" />

      {/* Answer chip */}
      <g
        className="az-preview-reduced-static"
        style={{
          animation: 'az-rc-answer var(--game-preview-duration, 4.8s) ease-out infinite',
        }}
      >
        <rect
          x="170"
          y="58"
          width="62"
          height="30"
          rx="5"
          fill="var(--game-color-soft)"
          stroke="var(--game-color)"
          strokeWidth="1"
        />
        <text
          x="201"
          y="77"
          textAnchor="middle"
          fill="var(--game-color)"
          fontSize="10"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          VALID ✓
        </text>
      </g>
    </svg>
  )
}

function QueensPreview() {
  const validQueens = [
    { cx: 66, cy: 36, anim: 'az-queen-1' },
    { cx: 114, cy: 60, anim: 'az-queen-2' },
    { cx: 42, cy: 84, anim: 'az-queen-3' },
    { cx: 90, cy: 108, anim: 'az-queen-4' },
  ] as const

  return (
    <svg viewBox="0 0 256 144" className="h-full w-full" role="presentation">
      <rect
        x="26"
        y="20"
        width="104"
        height="104"
        rx="6"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      {Array.from({ length: 4 }).map((_, r) =>
        Array.from({ length: 4 }).map((__, c) => {
          const regionFills = [
            ['#FEF08A', '#FEF08A', '#BFDBFE', '#BFDBFE'],
            ['#FEF08A', '#BBF7D0', '#BFDBFE', '#FBCFE8'],
            ['#BBF7D0', '#BBF7D0', '#FBCFE8', '#FBCFE8'],
            ['#BBF7D0', '#E9D5FF', '#E9D5FF', '#FBCFE8'],
          ]
          return (
            <rect
              key={`${r}-${c}`}
              x={32 + c * 24}
              y={26 + r * 24}
              width="20"
              height="20"
              rx="3"
              fill={regionFills[r]?.[c] ?? '#FEF08A'}
              stroke="var(--border)"
              strokeWidth="0.9"
            />
          )
        }),
      )}

      {/* Brief conflict flash on diagonal cell (col 2, row 1 -> x=80, y=50) */}
      <rect
        x="80"
        y="50"
        width="20"
        height="20"
        rx="3"
        fill="var(--danger-bg)"
        stroke="var(--danger)"
        strokeWidth="1.2"
        className="az-preview-reduced-hide"
        style={{
          animation: 'az-queen-conflict var(--game-preview-duration, 5.2s) ease-in-out infinite',
        }}
      />

      {validQueens.map((q) => (
        <g
          key={q.anim}
          className="az-preview-reduced-static"
          style={{
            transformOrigin: `${q.cx}px ${q.cy}px`,
            animation: `${q.anim} var(--game-preview-duration, 5.2s) ease-out infinite`,
          }}
        >
          <circle cx={q.cx} cy={q.cy} r="7.5" fill="rgba(17, 24, 39, 0.14)" />
          <path
            d={`M${q.cx - 5} ${q.cy + 3.5} L${q.cx - 6} ${q.cy - 2.5} L${q.cx - 2.5} ${q.cy} L${q.cx} ${q.cy - 4.5} L${q.cx + 2.5} ${q.cy} L${q.cx + 6} ${q.cy - 2.5} L${q.cx + 5} ${q.cy + 3.5} Z`}
            fill="#111827"
          />
        </g>
      ))}

      <rect
        x="150"
        y="56"
        width="80"
        height="34"
        rx="5"
        fill="var(--surface)"
        stroke="var(--border)"
      />
      <rect x="160" y="66" width="38" height="4" rx="2" fill="var(--game-color)" />
      <rect x="160" y="76" width="58" height="4" rx="2" fill="var(--text-muted)" opacity="0.55" />
    </svg>
  )
}
