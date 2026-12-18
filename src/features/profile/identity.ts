import type { User } from '@supabase/supabase-js'
import {
  getDefaultAvatarForUser,
  parseStoredAvatarId,
  resolveUserAvatar,
  sanitizeExternalAvatarUrl,
  type ResolvedUserAvatar,
} from '@/features/profile/avatars'
import type { Profile } from '@/lib/database.types'

export type UserAvatarSource = 'google' | 'custom' | 'default'

export interface ResolvedUserIdentity {
  displayName: string
  email: string | null
  avatar: ResolvedUserAvatar
  avatarSource: UserAvatarSource
  googleAvatarUrl: string | null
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

export function isGoogleAccount(user: User): boolean {
  if (user.app_metadata?.provider === 'google') return true
  if (
    Array.isArray(user.app_metadata?.providers) &&
    user.app_metadata.providers.includes('google')
  ) {
    return true
  }
  return Boolean(user.identities?.some((identity) => identity?.provider === 'google'))
}

export function extractGoogleAvatarUrl(user: User): string | null {
  const meta = user.user_metadata
  if (meta && typeof meta === 'object') {
    for (const key of ['avatar_url', 'picture'] as const) {
      const valid = sanitizeExternalAvatarUrl(meta[key] as string | null | undefined)
      if (valid) return valid
    }
  }

  if (Array.isArray(user.identities)) {
    for (const identity of user.identities) {
      if (identity?.provider === 'google' && identity.identity_data) {
        const data = identity.identity_data as Record<string, unknown>
        for (const key of ['avatar_url', 'picture'] as const) {
          const valid = sanitizeExternalAvatarUrl(data[key] as string | null | undefined)
          if (valid) return valid
        }
      }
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

export function isCustomAvatarSelection(
  userId: string,
  profile: Pick<Profile, 'avatar_url' | 'avatar_source'> | null | undefined,
): boolean {
  if (!profile) return false
  if (profile.avatar_source === 'custom') return true
  if (profile.avatar_source === 'google' || profile.avatar_source === 'default') return false
  const storedId = parseStoredAvatarId(profile.avatar_url)
  return storedId !== null && storedId !== getDefaultAvatarForUser(userId).id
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

  const googleAvatarUrl = extractGoogleAvatarUrl(user)
  const storedCustomId = parseStoredAvatarId(profile?.avatar_url)
  const isCustom = isCustomAvatarSelection(user.id, profile)
  const effectiveProfileAvatarUrl = !isCustom && storedCustomId !== null ? null : profile?.avatar_url
  const avatar = resolveUserAvatar(
    user.id,
    effectiveProfileAvatarUrl,
    isCustom ? null : googleAvatarUrl,
  )

  const avatarSource: UserAvatarSource = isCustom
    ? 'custom'
    : avatar.photoUrl
      ? 'google'
      : 'default'

  return {
    displayName,
    email: user.email ?? null,
    avatar,
    avatarSource,
    googleAvatarUrl,
    initials: computeInitials(displayName),
  }
}
