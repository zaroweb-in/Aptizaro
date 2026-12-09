import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils/cn'

export interface BrandLogoProps {
  className?: string
}

export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <Link
      to="/"
      className={cn(
        'inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#101827]',
        className,
      )}
      aria-label="AptiZaro home"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-lime-300 text-lg font-black text-slate-950">
        A
      </span>
      <span className="text-xl font-extrabold tracking-tight text-slate-50">
        Apti<span className="text-lime-300">Zaro</span>
      </span>
    </Link>
  )
}
