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
  photoRetryKey?: number
  size?: UserAvatarSize
  label?: string
  className?: string
  onPhotoLoad?: (url: string) => void
  onPhotoError?: (url: string) => void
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
  photoRetryKey = 0,
  size = 'md',
  label,
  className,
  onPhotoLoad,
  onPhotoError,
}: UserAvatarProps) {
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const resolvedPhotoUrl =
    photoUrl !== undefined
      ? photoUrl
      : 'photoUrl' in avatar
        ? (avatar.photoUrl ?? null)
        : null
  const currentPhotoKey = resolvedPhotoUrl ? `${resolvedPhotoUrl}::${photoRetryKey}` : null
  const showPhoto = Boolean(resolvedPhotoUrl && failedKey !== currentPhotoKey)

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
          key={currentPhotoKey ?? undefined}
          src={resolvedPhotoUrl!}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onLoad={() => {
            if (resolvedPhotoUrl) {
              onPhotoLoad?.(resolvedPhotoUrl)
            }
          }}
          onError={() => {
            setFailedKey(currentPhotoKey)
            if (resolvedPhotoUrl) {
              onPhotoError?.(resolvedPhotoUrl)
            }
          }}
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
