import type { User, UserIdentity } from '@supabase/supabase-js'
import {
  getDefaultAvatarForUser,
  isGoogleImageHost,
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

const GOOGLE_AVATAR_METADATA_KEYS = [
  'avatar_url',
  'picture',
  'photo_url',
  'photoUrl',
  'image',
  'profile_image_url',
  'photo',
] as const

function extractUrlFromMetadataRecord(
  record: Record<string, unknown> | null | undefined,
): string | null {
  if (!record || typeof record !== 'object') return null

  for (const key of GOOGLE_AVATAR_METADATA_KEYS) {
    const candidate = record[key]
    if (typeof candidate === 'string') {
      const valid = sanitizeExternalAvatarUrl(candidate)
      if (valid) return valid
    }
  }

  const customClaims = record.custom_claims
  if (customClaims && typeof customClaims === 'object' && !Array.isArray(customClaims)) {
    const claims = customClaims as Record<string, unknown>
    for (const key of ['avatar_url', 'picture', 'photo_url'] as const) {
      const candidate = claims[key]
      if (typeof candidate === 'string') {
        const valid = sanitizeExternalAvatarUrl(candidate)
        if (valid) return valid
      }
    }
  }

  return null
}

function getIdentityTimestamp(identity: UserIdentity): number {
  const candidates = [identity.updated_at, identity.last_sign_in_at, identity.created_at]
  for (const raw of candidates) {
    if (typeof raw === 'string') {
      const parsed = Date.parse(raw)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return 0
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
  if (!isGoogleAccount(user)) {
    return null
  }

  const identities = Array.isArray(user.identities) ? user.identities : []
  const googleIdentities = identities
    .filter((identity) => identity?.provider === 'google')
    .sort((a, b) => getIdentityTimestamp(b) - getIdentityTimestamp(a))

  // 1. Prefer Google-linked identity_data so multi-provider users never pick another provider's photo.
  for (const identity of googleIdentities) {
    if (identity?.identity_data) {
      const valid = extractUrlFromMetadataRecord(identity.identity_data as Record<string, unknown>)
      if (valid) return valid
    }
  }

  // 2. Fall back to user_metadata while avoiding unrelated providers' photos on linked accounts.
  const meta = user.user_metadata
  if (meta && typeof meta === 'object') {
    const nonGoogleIdentities = identities.filter(
      (identity) => identity?.provider && identity.provider !== 'google',
    )
    const hasNonGoogleProviders =
      nonGoogleIdentities.length > 0 ||
      (Array.isArray(user.app_metadata?.providers) &&
        user.app_metadata.providers.some((p) => p !== 'google'))

    const otherProviderUrls = new Set<string>()
    for (const identity of nonGoogleIdentities) {
      if (identity?.identity_data) {
        const otherUrl = extractUrlFromMetadataRecord(
          identity.identity_data as Record<string, unknown>,
        )
        if (otherUrl) otherProviderUrls.add(otherUrl)
      }
    }

    const candidate = extractUrlFromMetadataRecord(meta as Record<string, unknown>)
    if (candidate && !otherProviderUrls.has(candidate)) {
      if (hasNonGoogleProviders && user.app_metadata?.provider !== 'google') {
        try {
          if (isGoogleImageHost(new URL(candidate).hostname)) {
            return candidate
          }
        } catch {
          return null
        }
      } else {
        return candidate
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

  const isCustom = isCustomAvatarSelection(user.id, profile)
  const storedCustomId = parseStoredAvatarId(profile?.avatar_url)
  const extractedGoogleAvatarUrl = extractGoogleAvatarUrl(user)
  const persistedGoogleAvatarUrl =
    storedCustomId === null && (profile?.avatar_source === 'google' || isGoogleAccount(user))
      ? sanitizeExternalAvatarUrl(profile?.avatar_url)
      : null

  const googleAvatarUrl = extractedGoogleAvatarUrl ?? persistedGoogleAvatarUrl
  const preferredGooglePhotoUrl = isCustom ? null : googleAvatarUrl
  const avatar = isCustom
    ? resolveUserAvatar(user.id, profile?.avatar_url, null)
    : resolveUserAvatar(user.id, preferredGooglePhotoUrl, null)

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
