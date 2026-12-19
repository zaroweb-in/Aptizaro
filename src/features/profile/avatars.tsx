export type AptiAvatarId =
  | 'az-avatar-01'
  | 'az-avatar-02'
  | 'az-avatar-03'
  | 'az-avatar-04'
  | 'az-avatar-05'
  | 'az-avatar-06'
  | 'az-avatar-07'
  | 'az-avatar-08'
  | 'az-avatar-09'
  | 'az-avatar-10'
  | 'az-avatar-11'
  | 'az-avatar-12'
  | 'az-avatar-13'
  | 'az-avatar-14'
  | 'az-avatar-15'
  | 'az-avatar-16'
  | 'az-avatar-17'
  | 'az-avatar-18'
  | 'az-avatar-19'
  | 'az-avatar-20'
  | 'az-avatar-21'
  | 'az-avatar-22'
  | 'az-avatar-23'
  | 'az-avatar-24'
  | 'az-avatar-25'
  | 'az-avatar-26'
  | 'az-avatar-27'
  | 'az-avatar-28'
  | 'az-avatar-29'
  | 'az-avatar-30'

export interface AptiAvatarDefinition {
  readonly id: AptiAvatarId
  readonly name: string
  readonly bg: string
  readonly primary: string
  readonly accent: string
  readonly detail: string
  readonly pattern: number
}

const AVATAR_SPECS: readonly (readonly [AptiAvatarId, string, string, string, string, string])[] = [
  ['az-avatar-01', 'Apex Prism', '#0B0B0B', '#CBB3E8', '#D4FF3F', '#FFFFFF'],
  ['az-avatar-02', 'Chartreuse Core', '#191919', '#D4FF3F', '#CBB3E8', '#FFFFFF'],
  ['az-avatar-03', 'Lavender Crown', '#0B0B0B', '#EDE5F6', '#CBB3E8', '#D4FF3F'],
  ['az-avatar-04', 'Dual Chevron', '#191919', '#FFFFFF', '#D4FF3F', '#CBB3E8'],
  ['az-avatar-05', 'Orbit Ring', '#0B0B0B', '#CBB3E8', '#FFFFFF', '#D4FF3F'],
  ['az-avatar-06', 'Matrix Cross', '#191919', '#D4FF3F', '#FFFFFF', '#CBB3E8'],
  ['az-avatar-07', 'Eclipse Arc', '#0B0B0B', '#EDE5F6', '#D4FF3F', '#CBB3E8'],
  ['az-avatar-08', 'Hex Beacon', '#191919', '#CBB3E8', '#D4FF3F', '#FFFFFF'],
  ['az-avatar-09', 'Diamond Cut', '#0B0B0B', '#FFFFFF', '#CBB3E8', '#D4FF3F'],
  ['az-avatar-10', 'Twin Monolith', '#191919', '#D4FF3F', '#EDE5F6', '#CBB3E8'],
  ['az-avatar-11', 'Vertex Delta', '#0B0B0B', '#CBB3E8', '#EDE5F6', '#D4FF3F'],
  ['az-avatar-12', 'Lattice Star', '#191919', '#FFFFFF', '#D4FF3F', '#EDE5F6'],
  ['az-avatar-13', 'Compass Spike', '#0B0B0B', '#D4FF3F', '#CBB3E8', '#FFFFFF'],
  ['az-avatar-14', 'Signal Step', '#191919', '#CBB3E8', '#FFFFFF', '#D4FF3F'],
  ['az-avatar-15', 'Shield Crest', '#0B0B0B', '#EDE5F6', '#D4FF3F', '#FFFFFF'],
  ['az-avatar-16', 'Isometric Cube', '#191919', '#CBB3E8', '#D4FF3F', '#EDE5F6'],
  ['az-avatar-17', 'Vortex Blade', '#0B0B0B', '#D4FF3F', '#FFFFFF', '#CBB3E8'],
  ['az-avatar-18', 'Grid Lock', '#191919', '#EDE5F6', '#CBB3E8', '#D4FF3F'],
  ['az-avatar-19', 'Hourglass Shift', '#0B0B0B', '#FFFFFF', '#D4FF3F', '#CBB3E8'],
  ['az-avatar-20', 'Kite Mirror', '#191919', '#CBB3E8', '#D4FF3F', '#FFFFFF'],
  ['az-avatar-21', 'Beacon Halo', '#0B0B0B', '#D4FF3F', '#EDE5F6', '#FFFFFF'],
  ['az-avatar-22', 'Zenith Pillar', '#191919', '#FFFFFF', '#CBB3E8', '#D4FF3F'],
  ['az-avatar-23', 'Horizon Cut', '#0B0B0B', '#CBB3E8', '#D4FF3F', '#FFFFFF'],
  ['az-avatar-24', 'Triad Forge', '#191919', '#D4FF3F', '#CBB3E8', '#EDE5F6'],
  ['az-avatar-25', 'Vector Wing', '#0B0B0B', '#EDE5F6', '#CBB3E8', '#D4FF3F'],
  ['az-avatar-26', 'Circuit Gate', '#191919', '#FFFFFF', '#D4FF3F', '#CBB3E8'],
  ['az-avatar-27', 'Portal Frame', '#0B0B0B', '#CBB3E8', '#FFFFFF', '#D4FF3F'],
  ['az-avatar-28', 'Starburst Nine', '#191919', '#D4FF3F', '#FFFFFF', '#EDE5F6'],
  ['az-avatar-29', 'Twin Helix', '#0B0B0B', '#FFFFFF', '#CBB3E8', '#D4FF3F'],
  ['az-avatar-30', 'Apex Key', '#191919', '#EDE5F6', '#D4FF3F', '#CBB3E8'],
] as const

export const APTI_AVATARS: readonly AptiAvatarDefinition[] = AVATAR_SPECS.map(
  ([id, name, bg, primary, accent, detail], index) => ({
    id,
    name,
    bg,
    primary,
    accent,
    detail,
    pattern: index,
  }),
)

export const AVATAR_STORAGE_PREFIX = 'aptizaro:avatar:'

export function toStoredAvatarUrl(avatarId: AptiAvatarId): string {
  return `${AVATAR_STORAGE_PREFIX}${avatarId}`
}

export function parseStoredAvatarId(value: string | null | undefined): AptiAvatarId | null {
  if (!value) return null
  const normalized = value.startsWith(AVATAR_STORAGE_PREFIX)
    ? value.slice(AVATAR_STORAGE_PREFIX.length)
    : value
  const found = APTI_AVATARS.find((item) => item.id === normalized)
  return found ? found.id : null
}

/** Deterministic FNV-1a 32-bit hash mapping a Supabase user ID stably to 1 of 30 avatars. */
export function hashUserIdToAvatarIndex(userId: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < userId.length; i += 1) {
    hash ^= userId.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) % APTI_AVATARS.length
}

export function getDefaultAvatarForUser(userId: string): AptiAvatarDefinition {
  const index = hashUserIdToAvatarIndex(userId)
  return APTI_AVATARS[index] ?? APTI_AVATARS[0]!
}

export interface ResolvedUserAvatar extends AptiAvatarDefinition {
  readonly photoUrl?: string | null
}

export function isGoogleImageHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase()
  return (
    normalized === 'googleusercontent.com' ||
    normalized.endsWith('.googleusercontent.com') ||
    normalized === 'ggpht.com' ||
    normalized.endsWith('.ggpht.com')
  )
}

export function sanitizeExternalAvatarUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed || /[\r\n\t\0]/.test(trimmed)) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.password) {
      return null
    }
    const host = parsed.hostname.toLowerCase()
    if (!host || host === 'localhost' || host.endsWith('.local') || !host.includes('.')) {
      return null
    }
    if (parsed.pathname === '/' && !parsed.search) {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function resolveUserAvatar(
  userId: string,
  profileAvatarUrl: string | null | undefined,
  fallbackPhotoUrl?: string | null,
): ResolvedUserAvatar {
  const storedId = parseStoredAvatarId(profileAvatarUrl)
  if (storedId) {
    const builtIn =
      APTI_AVATARS.find((item) => item.id === storedId) ?? getDefaultAvatarForUser(userId)
    return { ...builtIn, photoUrl: null }
  }

  const fallbackBuiltIn = getDefaultAvatarForUser(userId)
  const validPhotoUrl =
    sanitizeExternalAvatarUrl(profileAvatarUrl) ?? sanitizeExternalAvatarUrl(fallbackPhotoUrl)

  return {
    ...fallbackBuiltIn,
    photoUrl: validPhotoUrl,
  }
}

export function renderAvatarGeometry(avatar: AptiAvatarDefinition) {
  const { bg, primary, accent, detail, pattern } = avatar

  switch (pattern) {
    case 0:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="32,10 52,48 12,48" fill={primary} />
          <polygon points="32,20 44,44 20,44" fill={bg} />
          <circle cx="32" cy="36" r="6" fill={accent} />
        </>
      )
    case 1:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <circle cx="32" cy="32" r="18" stroke={primary} strokeWidth="5" fill="none" />
          <rect x="26" y="26" width="12" height="12" transform="rotate(45 32 32)" fill={accent} />
          <circle cx="48" cy="16" r="4" fill={detail} />
        </>
      )
    case 2:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path d="M12 44 L22 20 L32 34 L42 20 L52 44 Z" fill={primary} />
          <rect x="14" y="47" width="36" height="5" rx="2.5" fill={detail} />
          <circle cx="32" cy="15" r="4" fill={accent} />
        </>
      )
    case 3:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path
            d="M16 20 L32 34 L48 20"
            stroke={primary}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M16 34 L32 48 L48 34"
            stroke={accent}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="32" cy="14" r="3.5" fill={detail} />
        </>
      )
    case 4:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <ellipse
            cx="32"
            cy="32"
            rx="22"
            ry="11"
            transform="rotate(-28 32 32)"
            stroke={primary}
            strokeWidth="4"
            fill="none"
          />
          <circle cx="32" cy="32" r="9" fill={accent} />
          <circle cx="48" cy="22" r="4" fill={detail} />
        </>
      )
    case 5:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <rect x="14" y="14" width="14" height="14" rx="4" fill={primary} />
          <rect x="36" y="14" width="14" height="14" rx="4" fill={detail} />
          <rect x="14" y="36" width="14" height="14" rx="4" fill={detail} />
          <rect x="36" y="36" width="14" height="14" rx="7" fill={accent} />
        </>
      )
    case 6:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path d="M38 14 A18 18 0 1 0 50 44 A14 14 0 1 1 38 14 Z" fill={primary} />
          <circle cx="43" cy="24" r="6" fill={accent} />
        </>
      )
    case 7:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon
            points="32,10 51,21 51,43 32,54 13,43 13,21"
            stroke={primary}
            strokeWidth="4.5"
            fill="none"
          />
          <polygon points="32,20 42,26 42,38 32,44 22,38 22,26" fill={accent} />
        </>
      )
    case 8:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="32,10 54,32 32,54 10,32" fill={primary} />
          <polygon points="32,10 54,32 32,32" fill={accent} />
          <circle cx="32" cy="32" r="6" fill={bg} />
        </>
      )
    case 9:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <rect x="16" y="14" width="12" height="36" rx="6" fill={primary} />
          <rect x="36" y="14" width="12" height="36" rx="6" fill={accent} />
          <rect x="24" y="28" width="16" height="8" rx="4" fill={detail} />
        </>
      )
    case 10:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="14,48 32,12 50,48 40,48 32,30 24,48" fill={primary} />
          <circle cx="32" cy="45" r="5" fill={detail} />
        </>
      )
    case 11:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="32,10 38,26 54,32 38,38 32,54 26,38 10,32 26,26" fill={primary} />
          <circle cx="32" cy="32" r="7" fill={accent} />
        </>
      )
    case 12:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <circle cx="32" cy="32" r="19" stroke={accent} strokeWidth="3.5" fill="none" />
          <polygon points="32,15 39,32 32,49 25,32" fill={primary} />
          <circle cx="32" cy="32" r="4" fill={bg} />
        </>
      )
    case 13:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <rect x="14" y="38" width="10" height="14" rx="3" fill={primary} />
          <rect x="27" y="27" width="10" height="25" rx="3" fill={accent} />
          <rect x="40" y="14" width="10" height="38" rx="3" fill={detail} />
        </>
      )
    case 14:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path d="M16 14 H48 V30 C48 42 32 52 32 52 C32 52 16 42 16 30 Z" fill={primary} />
          <polygon points="32,21 41,31 32,41 23,31" fill={accent} />
        </>
      )
    case 15:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="32,11 50,21 32,31 14,21" fill={accent} />
          <polygon points="14,21 32,31 32,52 14,42" fill={primary} />
          <polygon points="50,21 32,31 32,52 50,42" fill={detail} />
        </>
      )
    case 16:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path d="M32 12 L48 28 L32 32 Z" fill={primary} />
          <path d="M52 32 L36 48 L32 32 Z" fill={accent} />
          <path d="M32 52 L16 36 L32 32 Z" fill={detail} />
          <path d="M12 32 L28 16 L32 32 Z" fill={primary} />
          <circle cx="32" cy="32" r="5" fill={bg} />
        </>
      )
    case 17:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path
            d="M22 14 V50 M42 14 V50 M14 22 H50 M14 42 H50"
            stroke={primary}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect x="25" y="25" width="14" height="14" rx="3" fill={detail} />
        </>
      )
    case 18:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="16,14 48,14 32,32" fill={primary} />
          <polygon points="16,50 48,50 32,32" fill={accent} />
          <circle cx="32" cy="32" r="4" fill={detail} />
        </>
      )
    case 19:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <polygon points="32,10 50,26 32,54 14,26" fill={primary} />
          <polygon points="32,10 50,26 32,34" fill={accent} />
          <line x1="14" y1="26" x2="50" y2="26" stroke={bg} strokeWidth="2.5" />
        </>
      )
    case 20:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <circle
            cx="32"
            cy="32"
            r="18"
            stroke={accent}
            strokeWidth="3"
            strokeDasharray="8 6"
            fill="none"
          />
          <circle cx="32" cy="32" r="10" fill={primary} />
          <circle cx="32" cy="32" r="4" fill={bg} />
        </>
      )
    case 21:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <rect x="26" y="12" width="12" height="40" rx="6" fill={primary} />
          <circle cx="17" cy="24" r="5" fill={accent} />
          <circle cx="47" cy="40" r="5" fill={detail} />
        </>
      )
    case 22:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path d="M12 36 A20 20 0 0 1 52 36 Z" fill={primary} />
          <rect x="12" y="42" width="40" height="5" rx="2.5" fill={accent} />
          <circle cx="32" cy="22" r="5" fill={detail} />
        </>
      )
    case 23:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <circle cx="32" cy="19" r="7" fill={primary} />
          <circle cx="20" cy="41" r="7" fill={accent} />
          <circle cx="44" cy="41" r="7" fill={detail} />
          <path d="M32 19 L20 41 L44 41 Z" stroke={primary} strokeWidth="2.5" fill="none" />
        </>
      )
    case 24:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path d="M12 18 L32 30 L52 18 L46 38 L32 32 L18 38 Z" fill={primary} />
          <polygon points="32,33 41,50 23,50" fill={detail} />
        </>
      )
    case 25:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path
            d="M14 22 H26 L32 32 L26 42 H14"
            stroke={primary}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M50 22 H38 L32 32 L38 42 H50"
            stroke={accent}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="32" cy="32" r="4.5" fill={detail} />
        </>
      )
    case 26:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <rect
            x="14"
            y="14"
            width="36"
            height="36"
            rx="10"
            stroke={primary}
            strokeWidth="5"
            fill="none"
          />
          <rect x="24" y="24" width="16" height="16" rx="4" fill={detail} />
          <circle cx="32" cy="32" r="3.5" fill={bg} />
        </>
      )
    case 27:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <circle cx="32" cy="32" r="7" fill={primary} />
          <circle cx="32" cy="14" r="4" fill={accent} />
          <circle cx="32" cy="50" r="4" fill={accent} />
          <circle cx="14" cy="32" r="4" fill={detail} />
          <circle cx="50" cy="32" r="4" fill={detail} />
          <circle cx="19" cy="19" r="3" fill={primary} />
          <circle cx="45" cy="45" r="3" fill={primary} />
          <circle cx="45" cy="19" r="3" fill={detail} />
          <circle cx="19" cy="45" r="3" fill={detail} />
        </>
      )
    case 28:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <path
            d="M18 14 C36 22 28 42 46 50"
            stroke={primary}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M46 14 C28 22 36 42 18 50"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="32" cy="32" r="5" fill={detail} />
        </>
      )
    default:
      return (
        <>
          <rect width="64" height="64" rx="18" fill={bg} />
          <circle cx="26" cy="28" r="11" stroke={primary} strokeWidth="5" fill="none" />
          <path
            d="M35 34 L50 49 M44 43 L49 38"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="26" cy="28" r="4" fill={detail} />
        </>
      )
  }
}
