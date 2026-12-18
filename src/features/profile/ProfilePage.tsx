import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, LogOut, Pencil, ShieldCheck, X } from 'lucide-react'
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
import { APTI_AVATARS, toStoredAvatarUrl, type AptiAvatarId } from '@/features/profile/avatars'
import { updateMyProfile } from '@/features/profile/profileService'
import { notifyProfileUpdated, useProfileIdentity } from '@/features/profile/useProfileIdentity'
import { ProfileStreaksSection } from '@/features/streaks/ProfileStreaksSection'
import { SeoHead } from '@/features/seo/SeoHead'
import { cn } from '@/lib/utils/cn'

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const {
    profile,
    setProfile,
    loading: profileLoading,
    profileError,
    identity,
  } = useProfileIdentity()
  const navigate = useNavigate()

  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [draftNameState, setDraftNameState] = useState<{ userId: string; value: string } | null>(
    null,
  )
  const [draftAvatarId, setDraftAvatarId] = useState<AptiAvatarId | null>(null)
  const [draftUseGooglePhoto, setDraftUseGooglePhoto] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  if (!user || !identity) {
    return null
  }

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
        ...(avatarChanged
          ? { avatar_url: nextAvatarUrl, avatar_source: nextAvatarSource }
          : {}),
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
              <Button variant="outline" size="sm" onClick={handleSignOut} disabled={signingOut}>
                {signingOut ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="size-3.5" aria-hidden="true" />
                )}
                <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
              </Button>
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
                      photoUrl={effectiveUseGooglePhoto ? identity.googleAvatarUrl : null}
                      size="xl"
                      label={`${identity.displayName} avatar`}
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
                        {effectiveUseGooglePhoto ? 'Google profile photo' : displayedAvatar.name}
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

                      {identity.googleAvatarUrl && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3">
                          <div className="flex items-center gap-3">
                            <UserAvatar
                              avatar={identity.avatar}
                              photoUrl={identity.googleAvatarUrl}
                              size="sm"
                              label="Google profile photo"
                            />
                            <div>
                              <p className="text-xs font-medium text-[var(--text)]">
                                Google profile photo
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {effectiveUseGooglePhoto
                                  ? 'Currently active from your Google account.'
                                  : 'Switch back to your Google account picture.'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-pressed={effectiveUseGooglePhoto}
                            disabled={saving}
                            onClick={() => setDraftUseGooglePhoto(true)}
                            className={cn(
                              'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-55',
                              effectiveUseGooglePhoto
                                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent-text)]'
                                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
                            )}
                          >
                            {effectiveUseGooglePhoto ? 'Using Google photo' : 'Use Google photo'}
                          </button>
                        </div>
                      )}

                      <div
                        role="radiogroup"
                        aria-label="Choose profile avatar"
                        className="grid grid-cols-5 gap-2.5 sm:grid-cols-6 md:grid-cols-10"
                      >
                        {APTI_AVATARS.map((avatar) => {
                          const isSelected = !effectiveUseGooglePhoto && selectedAvatarId === avatar.id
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
