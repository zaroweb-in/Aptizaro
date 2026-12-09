import { NavLink } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils/cn'

export interface NavigationLinkProps {
  label: string
  to?: string
  status?: 'available' | 'soon'
  title?: string
  onClick?: () => void
  className?: string
}

export function NavigationLink({
  label,
  to,
  status = 'available',
  title,
  onClick,
  className,
}: NavigationLinkProps) {
  if (status === 'soon' || !to) {
    return (
      <span
        aria-disabled="true"
        title={title ?? `${label} arrives in a later phase`}
        className={cn(
          'inline-flex cursor-not-allowed items-center gap-1.5 text-sm font-medium text-slate-500',
          className,
        )}
      >
        <span>{label}</span>
        <Badge
          variant="neutral"
          size="sm"
          className="text-[10px] uppercase tracking-wider text-slate-400"
        >
          Soon
        </Badge>
      </span>
    )
  }

  return (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'rounded-md text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#101827]',
          isActive ? 'text-lime-300' : 'text-slate-300 hover:text-lime-300',
          className,
        )
      }
    >
      {label}
    </NavLink>
  )
}
