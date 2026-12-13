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
          'inline-flex cursor-not-allowed items-center gap-1.5 text-sm font-normal text-[var(--text-muted)]',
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
          'inline-flex h-10 items-center whitespace-nowrap rounded-[8px] px-3.5 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] max-[1179px]:px-[10px] max-[1179px]:tracking-[-0.02em]',
          isActive
            ? 'bg-[var(--surface-hover)] text-[var(--text)]'
            : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]',
          className,
        )
      }
    >
      {label}
    </NavLink>
  )
}
