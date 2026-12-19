import { useState } from 'react'
import {
  renderAvatarGeometry,
  sanitizeExternalAvatarUrl,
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
  const [loadedKey, setLoadedKey] = useState<string | null>(null)

  const rawPhotoUrl =
    photoUrl !== undefined ? photoUrl : 'photoUrl' in avatar ? (avatar.photoUrl ?? null) : null
  const resolvedPhotoUrl = sanitizeExternalAvatarUrl(rawPhotoUrl)
  const currentPhotoKey = resolvedPhotoUrl ? `${resolvedPhotoUrl}::${photoRetryKey}` : null
  const showPhoto = Boolean(resolvedPhotoUrl && failedKey !== currentPhotoKey)
  const isPhotoLoaded = Boolean(showPhoto && loadedKey === currentPhotoKey)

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
      <svg
        viewBox="0 0 64 64"
        className={cn(
          'col-start-1 row-start-1 size-full transition-opacity duration-150',
          isPhotoLoaded ? 'opacity-0' : 'opacity-100',
        )}
        aria-hidden="true"
      >
        {renderAvatarGeometry(avatar)}
      </svg>

      {showPhoto && (
        <img
          key={currentPhotoKey ?? undefined}
          src={resolvedPhotoUrl!}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onLoad={() => {
            setLoadedKey(currentPhotoKey)
            if (resolvedPhotoUrl) {
              onPhotoLoad?.(resolvedPhotoUrl)
            }
          }}
          onError={() => {
            setLoadedKey((prev) => (prev === currentPhotoKey ? null : prev))
            setFailedKey(currentPhotoKey)
            if (resolvedPhotoUrl) {
              onPhotoError?.(resolvedPhotoUrl)
            }
          }}
          className={cn(
            'col-start-1 row-start-1 size-full object-cover transition-opacity duration-150',
            isPhotoLoaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </span>
  )
}
