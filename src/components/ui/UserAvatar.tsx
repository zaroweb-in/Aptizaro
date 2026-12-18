import { useState } from 'react'
import {
  renderAvatarGeometry,
  type AptiAvatarDefinition,
  type ResolvedUserAvatar,
} from '@/features/profile/avatars'
import { cn } from '@/lib/utils/cn'

export type UserAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export interface UserAvatarProps {
  avatar: AptiAvatarDefinition | ResolvedUserAvatar
  photoUrl?: string | null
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

export function UserAvatar({
  avatar,
  photoUrl,
  size = 'md',
  label,
  className,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const resolvedPhotoUrl =
    photoUrl !== undefined
      ? photoUrl
      : 'photoUrl' in avatar
        ? (avatar.photoUrl ?? null)
        : null
  const showPhoto = Boolean(resolvedPhotoUrl && failedUrl !== resolvedPhotoUrl)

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
      data-avatar-source={showPhoto ? 'photo' : 'builtin'}
    >
      {showPhoto ? (
        <img
          src={resolvedPhotoUrl!}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(resolvedPhotoUrl)}
          className="size-full object-cover"
        />
      ) : (
        <svg viewBox="0 0 64 64" className="size-full" aria-hidden="true">
          {renderAvatarGeometry(avatar)}
        </svg>
      )}
    </span>
  )
}
