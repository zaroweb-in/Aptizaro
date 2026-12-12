import { useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { resolveAuthenticatedUserIdentity } from '@/features/profile/identity'
import { getMyProfile } from '@/features/profile/profileService'
import type { Profile } from '@/lib/database.types'

export const PROFILE_UPDATED_EVENT = 'aptizaro:profile-updated'

export function notifyProfileUpdated(profile: Profile) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<Profile>(PROFILE_UPDATED_EVENT, { detail: profile }))
}

export function useProfileIdentity() {
  const { user, isConfigured } = useAuth()
  const userId = user?.id
  const [profile, setProfile] = useState<Profile | null>(null)
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId || !isConfigured) {
      return
    }

    let active = true

    void getMyProfile(userId)
      .then((loaded) => {
        if (!active) return
        setProfile(loaded)
        setProfileError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setProfileError(
          error instanceof Error ? error.message : 'Unable to load your profile right now.',
        )
      })
      .finally(() => {
        if (active) setResolvedUserId(userId)
      })

    const handleUpdated = (event: Event) => {
      const custom = event as CustomEvent<Profile>
      if (custom.detail?.id === userId) {
        setProfile(custom.detail)
      }
    }

    window.addEventListener(PROFILE_UPDATED_EVENT, handleUpdated)
    return () => {
      active = false
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleUpdated)
    }
  }, [isConfigured, userId])

  const activeProfile = userId && profile?.id === userId ? profile : null
  const loading = Boolean(userId && isConfigured && resolvedUserId !== userId)
  const identity = user ? resolveAuthenticatedUserIdentity(user, activeProfile) : null

  return {
    profile: activeProfile,
    setProfile,
    loading,
    profileError,
    identity,
  }
}
