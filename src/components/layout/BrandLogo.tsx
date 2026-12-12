import type { LinkProps } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils/cn'

export interface BrandLogoProps {
  className?: string
  onClick?: LinkProps['onClick']
}

export function BrandLogo({ className, onClick }: BrandLogoProps) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className={cn(
        'group inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-bg)]',
        className,
      )}
      aria-label="AptiZaro home"
    >
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-xl border border-[#CBB3E8]/40 bg-[#0B0B0B] text-white shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:border-[#D4FF3F]/70"
      >
        <svg viewBox="0 0 32 32" fill="none" className="size-6" role="presentation">
          <path
            d="M5.5 23.5L12.5 8.5L17.5 19.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M8.5 18.2H15" stroke="#D4FF3F" strokeWidth="2.1" strokeLinecap="round" />
          <path
            d="M17 11.5H26.5L17.5 23.5H26.5"
            stroke="#CBB3E8"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="font-display text-xl font-bold tracking-[-0.025em] text-[var(--az-text)]">
        Apti<span className="text-[var(--az-lavender-ink)]">Zaro</span>
      </span>
    </Link>
  )
}
