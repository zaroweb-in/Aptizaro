import type { User } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, LogOut, Pencil, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { FormInput } from '@/components/ui/FormInput'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { useAuth } from '@/features/auth/useAuth'
import {
  APTI_AVATARS,
  sanitizeExternalAvatarUrl,
  toStoredAvatarUrl,
  type AptiAvatarId,
} from '@/features/profile/avatars'
import {
  extractGoogleAvatarUrl,
  isGoogleAccount,
  type ResolvedUserIdentity,
} from '@/features/profile/identity'
import { updateMyProfile } from '@/features/profile/profileService'
import {
  notifyProfilePhotoRetry,
  notifyProfileUpdated,
  useProfileIdentity,
} from '@/features/profile/useProfileIdentity'
import { ProfileStreaksSection } from '@/features/streaks/ProfileStreaksSection'
import { SeoHead } from '@/features/seo/SeoHead'
import type { Profile } from '@/lib/database.types'
import { cn } from '@/lib/utils/cn'

export function ProfilePage() {
  const { user } = useAuth()
  const {
    profile,
    setProfile,
    loading: profileLoading,
    profileError,
    identity,
    photoRetryKey,
  } = useProfileIdentity()

  if (!user || !identity) {
    return null
  }

  return (
    <ProfileAccountContent
      key={user.id}
      user={user}
      profile={profile}
      setProfile={setProfile}
      profileLoading={profileLoading}
      profileError={profileError}
      identity={identity}
      sharedPhotoRetryKey={photoRetryKey}
    />
  )
}

interface ProfileAccountContentProps {
  readonly user: User
  readonly profile: Profile | null
  readonly setProfile: (profile: Profile | null) => void
  readonly profileLoading: boolean
  readonly profileError: string | null
  readonly identity: ResolvedUserIdentity
  readonly sharedPhotoRetryKey: number
}

function ProfileAccountContent({
  user,
  profile,
  setProfile,
  profileLoading,
  profileError,
  identity,
  sharedPhotoRetryKey,
}: ProfileAccountContentProps) {
  const { signOut, switchGoogleAccount, refreshUser } = useAuth()
  const navigate = useNavigate()

  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [draftNameState, setDraftNameState] = useState<{ userId: string; value: string } | null>(
    null,
  )
  const [draftAvatarId, setDraftAvatarId] = useState<AptiAvatarId | null>(null)
  const [draftUseGooglePhoto, setDraftUseGooglePhoto] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [refreshingGooglePhoto, setRefreshingGooglePhoto] = useState(false)
  const [switchingAccount, setSwitchingAccount] = useState(false)
  const [photoLoadedUrl, setPhotoLoadedUrl] = useState<string | null>(null)
  const [photoErrorUrl, setPhotoErrorUrl] = useState<string | null>(null)
  const [localPhotoRetryKey, setLocalPhotoRetryKey] = useState(0)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const photoRetryKey = sharedPhotoRetryKey + localPhotoRetryKey

  const isGoogleUser = isGoogleAccount(user)
  const displayNameInput =
    draftNameState && draftNameState.userId === user.id
      ? draftNameState.value
      : (profile?.display_name ?? identity.displayName)

  const selectedAvatarId = draftAvatarId ?? identity.avatar.id
  const displayedAvatar =
    APTI_AVATARS.find((item) => item.id === selectedAvatarId) ?? identity.avatar
  const effectiveUseGooglePhoto = isEditingProfile
    ? Boolean(draftUseGooglePhoto && identity.googleAvatarUrl)
    : identity.avatarSource === 'google'
  const activeGooglePhotoUrl = effectiveUseGooglePhoto
    ? (identity.googleAvatarUrl ?? identity.avatar.photoUrl ?? null)
    : null
  const isPhotoLoadFailed = Boolean(activeGooglePhotoUrl && photoErrorUrl === activeGooglePhotoUrl)
  const isPhotoLoaded = Boolean(
    activeGooglePhotoUrl && photoLoadedUrl === activeGooglePhotoUrl && !isPhotoLoadFailed,
  )

  function handleStartEdit() {
    if (!user || !identity) return
    setSaveError(null)
    setSaveSuccess(null)
    setDraftNameState({
      userId: user.id,
      value: profile?.display_name ?? identity.displayName,
    })
    setDraftAvatarId(identity.avatar.id)
    setDraftUseGooglePhoto(identity.avatarSource === 'google')
    setIsEditingProfile(true)
  }

  function handleCancelEdit() {
    setSaveError(null)
    setDraftNameState(null)
    setDraftAvatarId(null)
    setDraftUseGooglePhoto(null)
    setIsEditingProfile(false)
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !identity) return

    setSaveError(null)
    setSaveSuccess(null)

    const trimmed = displayNameInput.trim()
    if (trimmed.length > 0 && trimmed.length < 2) {
      setSaveError('Display name must be at least 2 characters.')
      return
    }

    const nextAvatarUrl =
      draftUseGooglePhoto && identity.googleAvatarUrl
        ? identity.googleAvatarUrl
        : toStoredAvatarUrl(selectedAvatarId)
    const nextAvatarSource =
      draftUseGooglePhoto && identity.googleAvatarUrl ? ('google' as const) : ('custom' as const)

    const avatarChanged = draftUseGooglePhoto
      ? identity.avatarSource !== 'google' || profile?.avatar_url !== identity.googleAvatarUrl
      : identity.avatarSource === 'google' || selectedAvatarId !== identity.avatar.id

    setSaving(true)
    try {
      const updated = await updateMyProfile(user.id, {
        display_name: trimmed.length > 0 ? trimmed : null,
        ...(avatarChanged ? { avatar_url: nextAvatarUrl, avatar_source: nextAvatarSource } : {}),
      })
      setProfile(updated)
      notifyProfileUpdated(updated)
      setDraftNameState(null)
      setDraftAvatarId(null)
      setDraftUseGooglePhoto(null)
      setIsEditingProfile(false)
      setSaveSuccess('Profile updated successfully.')
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : 'Could not update your profile right now.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
    navigate('/login', { replace: true })
  }

  async function handleSwitchGoogleAccount() {
    setSaveError(null)
    setSaveSuccess(null)
    setSwitchingAccount(true)
    try {
      const result = await switchGoogleAccount('/profile')
      if (result.error) {
        setSaveError(result.error)
        setSwitchingAccount(false)
      }
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : 'Unable to switch Google account right now.',
      )
      setSwitchingAccount(false)
    }
  }

  async function handleUseOrRefreshGooglePhoto() {
    if (!user || !identity) return
    setSaveError(null)
    setSaveSuccess(null)
    setRefreshingGooglePhoto(true)
    try {
      const latestUser = await refreshUser()
      if (!latestUser) {
        setSaveError('Unable to refresh your Google account right now. Please try again.')
        return
      }

      const refreshedGoogleUrl = sanitizeExternalAvatarUrl(extractGoogleAvatarUrl(latestUser))
      const hasMissingIdentities =
        !Array.isArray(latestUser.identities) || latestUser.identities.length === 0
      const latestGoogleUrl =
        refreshedGoogleUrl ??
        (hasMissingIdentities && latestUser.id === user.id ? identity.googleAvatarUrl : null)

      if (!latestGoogleUrl) {
        setSaveError(
          'No valid HTTPS Google profile photo URL is available for this Google account.',
        )
        return
      }

      const alreadyPersisted =
        profile?.avatar_url === latestGoogleUrl && profile?.avatar_source === 'google'

      if (!alreadyPersisted) {
        const updated = await updateMyProfile(user.id, {
          avatar_url: latestGoogleUrl,
          avatar_source: 'google',
        })
        setProfile(updated)
        notifyProfileUpdated(updated)
      }

      setDraftUseGooglePhoto(true)
      setPhotoErrorUrl(null)
      setPhotoLoadedUrl(null)
      setLocalPhotoRetryKey((prev) => prev + 1)
      notifyProfilePhotoRetry()
      setSaveSuccess('Google profile photo refreshed.')
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : 'Could not refresh your Google profile photo.',
      )
    } finally {
      setRefreshingGooglePhoto(false)
    }
  }

  return (
    <>
      <SeoHead
        title="Profile — AptiZaro"
        description="Manage your AptiZaro profile identity, avatar selection, and daily streaks."
        canonicalPath="/profile"
        robots="noindex, nofollow"
      />
      <section className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-8">
          <SectionHeading
            as="h1"
            eyebrow="Student profile"
            title="Your AptiZaro account"
            description="View your account identity, daily streaks, and edit your display name or geometric emblem."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {isGoogleUser && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSwitchGoogleAccount}
                    disabled={switchingAccount || signingOut}
                  >
                    {switchingAccount ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {switchingAccount ? 'Switching account...' : 'Switch Google account'}
                    </span>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSignOut}
                  disabled={signingOut || switchingAccount}
                >
                  {signingOut ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                </Button>
              </div>
            }
          />

          {profileLoading ? (
            <LoadingState label="Loading your profile..." />
          ) : (
            <div className="grid gap-6 animate-hero-reveal">
              {/* User Identity & Conditional Edit Profile Mode */}
              <Card padding="lg" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
                  <div className="flex items-center gap-4">
                    <UserAvatar
                      avatar={displayedAvatar}
                      photoUrl={activeGooglePhotoUrl}
                      photoRetryKey={photoRetryKey}
                      size="xl"
                      label={`${identity.displayName} avatar`}
                      onPhotoLoad={(url) => {
                        setPhotoErrorUrl((prev) => (prev === url ? null : prev))
                        setPhotoLoadedUrl(url)
                      }}
                      onPhotoError={(url) => {
                        setPhotoLoadedUrl((prev) => (prev === url ? null : prev))
                        setPhotoErrorUrl(url)
                      }}
                    />
                    <div>
                      <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                        {identity.displayName}
                      </h2>
                      {identity.email && (
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          {identity.email}
                        </p>
                      )}
                      <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                        Avatar:{' '}
                        {effectiveUseGooglePhoto
                          ? isPhotoLoadFailed
                            ? `${displayedAvatar.name} (Google photo unavailable — using fallback)`
                            : 'Google profile photo'
                          : displayedAvatar.name}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success" size="sm">
                      <ShieldCheck className="size-3.5" aria-hidden="true" />
                      <span>Authenticated</span>
                    </Badge>
                    {!isEditingProfile && (
                      <Button type="button" variant="outline" size="sm" onClick={handleStartEdit}>
                        <Pencil className="size-3.5" aria-hidden="true" />
                        <span>Edit profile</span>
                      </Button>
                    )}
                  </div>
                </div>

                {profileError && (
                  <div
                    role="alert"
                    className="rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-xs leading-5 text-[var(--warning)]"
                  >
                    {profileError}
                  </div>
                )}

                {saveError && (
                  <div
                    role="alert"
                    className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger)]"
                  >
                    {saveError}
                  </div>
                )}

                {saveSuccess && (
                  <div
                    role="status"
                    className="flex items-center gap-2 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-4 py-3 text-xs font-medium text-[var(--success)]"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                {isEditingProfile ? (
                  <form onSubmit={handleSaveProfile} className="space-y-6">
                    <FormInput
                      label="Display name"
                      type="text"
                      name="displayName"
                      placeholder="Add your display name"
                      value={displayNameInput}
                      onChange={(event) => {
                        setDraftNameState({ userId: user.id, value: event.target.value })
                        if (saveSuccess) setSaveSuccess(null)
                      }}
                    />

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-xl font-normal text-[var(--text)]">
                            Avatar collection
                          </h3>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            Select any of the 30 geometric emblems, then save your profile changes.
                          </p>
                        </div>
                        <Badge variant="neutral" size="sm">
                          30 avatars
                        </Badge>
                      </div>

                      {(isGoogleUser || identity.googleAvatarUrl) && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3">
                          <div className="flex items-center gap-3">
                            <UserAvatar
                              avatar={identity.avatar}
                              photoUrl={identity.googleAvatarUrl}
                              photoRetryKey={photoRetryKey}
                              size="sm"
                              label="Google profile photo"
                            />
                            <div>
                              <p className="text-xs font-medium text-[var(--text)]">
                                Google profile photo
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {!identity.googleAvatarUrl
                                  ? 'No Google profile photo URL is currently available from your Google account.'
                                  : isPhotoLoadFailed
                                    ? 'Google photo could not be loaded. Showing your geometric fallback avatar.'
                                    : effectiveUseGooglePhoto && isPhotoLoaded
                                      ? 'Currently active from your Google account.'
                                      : effectiveUseGooglePhoto
                                        ? 'Selected from your Google account. Click refresh to reload.'
                                        : 'Switch back to your Google account picture.'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-pressed={effectiveUseGooglePhoto && !isPhotoLoadFailed}
                            disabled={saving || refreshingGooglePhoto}
                            onClick={handleUseOrRefreshGooglePhoto}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-55',
                              effectiveUseGooglePhoto && !isPhotoLoadFailed
                                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent-text)] hover:opacity-90'
                                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
                            )}
                          >
                            {refreshingGooglePhoto && (
                              <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                            )}
                            <span>
                              {refreshingGooglePhoto
                                ? 'Refreshing Google photo...'
                                : isPhotoLoadFailed
                                  ? 'Retry Google photo'
                                  : effectiveUseGooglePhoto
                                    ? 'Refresh Google photo'
                                    : 'Use Google photo'}
                            </span>
                          </button>
                        </div>
                      )}

                      <div
                        role="radiogroup"
                        aria-label="Choose profile avatar"
                        className="grid grid-cols-5 gap-2.5 sm:grid-cols-6 md:grid-cols-10"
                      >
                        {APTI_AVATARS.map((avatar) => {
                          const isSelected =
                            !effectiveUseGooglePhoto && selectedAvatarId === avatar.id
                          return (
                            <button
                              key={avatar.id}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              aria-label={`Select avatar ${avatar.name}`}
                              title={avatar.name}
                              disabled={saving}
                              onClick={() => {
                                setDraftUseGooglePhoto(false)
                                setDraftAvatarId(avatar.id)
                              }}
                              className={cn(
                                'relative grid place-items-center rounded-md border p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-55',
                                isSelected
                                  ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                                  : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-hover)]',
                              )}
                            >
                              <UserAvatar avatar={avatar} size="md" />
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Button type="submit" variant="primary" size="md" disabled={saving}>
                        {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                        <span>{saving ? 'Saving...' : 'Save profile'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={handleCancelEdit}
                        disabled={saving}
                      >
                        <X className="size-4" aria-hidden="true" />
                        <span>Cancel</span>
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <ButtonLink to="/my-progress" variant="outline" size="sm">
                        View My Progress
                      </ButtonLink>
                      <ButtonLink to="/games" variant="outline" size="sm">
                        Browse games
                      </ButtonLink>
                    </div>
                  </div>
                )}
              </Card>

              {/* Daily Streaks Overview & Per-Game Breakdown */}
              <ProfileStreaksSection profile={profile} />
            </div>
          )}
        </Container>
      </section>
    </>
  )
}
