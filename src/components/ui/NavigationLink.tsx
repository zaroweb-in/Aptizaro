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
          'inline-flex cursor-not-allowed items-center gap-1.5 text-sm font-medium text-[var(--az-text-muted)]',
          className,
        )}
      >
        <span>{label}</span>
        <Badge variant="neutral" size="sm" className="text-[10px] uppercase tracking-wider">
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
          'relative rounded-full px-3 py-1.5 text-sm font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--az-chartreuse)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-bg)]',
          isActive
            ? 'bg-[var(--az-lavender-tint)] font-semibold text-[var(--az-text)] ring-1 ring-[var(--az-lavender-border)]'
            : 'text-[var(--az-text-muted)] hover:bg-[var(--az-lavender-tint)] hover:text-[var(--az-text)]',
          className,
        )
      }
    >
      {label}
    </NavLink>
  )
}
