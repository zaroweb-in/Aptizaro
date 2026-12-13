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
        'inline-flex items-center gap-2.5 max-[1179px]:gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]',
        className,
      )}
      aria-label="AptiZaro home"
    >
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
      >
        <svg viewBox="0 0 32 32" fill="none" className="size-5" role="presentation">
          <path
            d="M5.5 23.5L12.5 8.5L17.5 19.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M8.5 18.2H15" stroke="var(--accent)" strokeWidth="2.1" strokeLinecap="round" />
          <path
            d="M17 11.5H26.5L17.5 23.5H26.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="font-display text-2xl font-normal tracking-[-0.02em] text-[var(--text)]">
        Apti<em className="italic">Zaro</em>
      </span>
    </Link>
  )
}
