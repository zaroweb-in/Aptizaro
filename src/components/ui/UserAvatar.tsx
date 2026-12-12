import { renderAvatarGeometry, type AptiAvatarDefinition } from '@/features/profile/avatars'
import { cn } from '@/lib/utils/cn'

export type UserAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export interface UserAvatarProps {
  avatar: AptiAvatarDefinition
  size?: UserAvatarSize
  label?: string
  className?: string
}

const sizeClasses: Record<UserAvatarSize, string> = {
  xs: 'size-6 rounded-lg',
  sm: 'size-8 rounded-xl',
  md: 'size-10 rounded-xl',
  lg: 'size-12 rounded-2xl',
  xl: 'size-16 rounded-2xl',
}

export function UserAvatar({ avatar, size = 'md', label, className }: UserAvatarProps) {
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center overflow-hidden border border-[var(--az-border-strong)] bg-[#0B0B0B] shadow-sm',
        sizeClasses[size],
        className,
      )}
      role={label ? 'img' : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
      data-avatar-id={avatar.id}
    >
      <svg viewBox="0 0 64 64" className="size-full" aria-hidden="true">
        {renderAvatarGeometry(avatar)}
      </svg>
    </span>
  )
}
