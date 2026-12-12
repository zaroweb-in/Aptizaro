import type { User } from '@supabase/supabase-js'
import { resolveUserAvatar, type AptiAvatarDefinition } from '@/features/profile/avatars'
import type { Profile } from '@/lib/database.types'

export interface ResolvedUserIdentity {
  displayName: string
  email: string | null
  avatar: AptiAvatarDefinition
  initials: string
}

function getMetadataDisplayName(user: User): string | null {
  const meta = user.user_metadata
  if (!meta || typeof meta !== 'object') return null

  for (const key of ['display_name', 'full_name', 'name'] as const) {
    const candidate = meta[key]
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim()
    }
  }
  return null
}

function getEmailLocalPart(email: string | undefined): string | null {
  if (!email) return null
  const prefix = email.split('@')[0]?.trim()
  return prefix && prefix.length > 0 ? prefix : null
}

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'AZ'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}

export function resolveAuthenticatedUserIdentity(
  user: User,
  profile: Profile | null | undefined,
): ResolvedUserIdentity {
  const profileName =
    typeof profile?.display_name === 'string' && profile.display_name.trim().length > 0
      ? profile.display_name.trim()
      : null

  const displayName =
    profileName ??
    getMetadataDisplayName(user) ??
    getEmailLocalPart(user.email) ??
    'AptiZaro Player'

  const metadataAvatar =
    typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null

  const avatar = resolveUserAvatar(user.id, profile?.avatar_url ?? metadataAvatar)

  return {
    displayName,
    email: user.email ?? null,
    avatar,
    initials: computeInitials(displayName),
  }
}
