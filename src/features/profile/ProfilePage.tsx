import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react'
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
import { useTheme } from '@/features/theme/themeState'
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
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()

  const [draftNameState, setDraftNameState] = useState<{ userId: string; value: string } | null>(
    null,
  )
  const [saving, setSaving] = useState(false)
  const [savingAvatarId, setSavingAvatarId] = useState<AptiAvatarId | null>(null)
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

  async function handleSaveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return

    setSaveError(null)
    setSaveSuccess(null)

    const trimmed = displayNameInput.trim()
    if (trimmed.length > 0 && trimmed.length < 2) {
      setSaveError('Display name must be at least 2 characters.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateMyProfile(user.id, {
        display_name: trimmed.length > 0 ? trimmed : null,
      })
      setProfile(updated)
      notifyProfileUpdated(updated)
      setDraftNameState({ userId: user.id, value: updated.display_name ?? '' })
      setSaveSuccess('Display name updated successfully.')
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : 'Could not update your profile right now.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleSelectAvatar(avatarId: AptiAvatarId) {
    if (!user) return

    setSaveError(null)
    setSaveSuccess(null)
    setSavingAvatarId(avatarId)

    try {
      const updated = await updateMyProfile(user.id, {
        avatar_url: toStoredAvatarUrl(avatarId),
      })
      setProfile(updated)
      notifyProfileUpdated(updated)
      setSaveSuccess('Avatar updated successfully.')
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : 'Could not update your avatar right now.',
      )
    } finally {
      setSavingAvatarId(null)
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
        description="Manage your AptiZaro profile identity, avatar selection, and theme appearance."
        canonicalPath="/profile"
        robots="noindex, nofollow"
      />
      <section className="py-12 sm:py-16">
        <Container size="narrow" className="space-y-8">
          <SectionHeading
            as="h1"
            eyebrow="Student profile"
            title="Your AptiZaro account"
            description="Manage your identity, choose one of 30 geometric avatars, and switch between Dark and Light appearance."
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
            <div className="grid gap-6">
              {/* User Identity & Name Form */}
              <Card padding="lg" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
                  <div className="flex items-center gap-4">
                    <UserAvatar
                      avatar={identity.avatar}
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
                        Avatar: {identity.avatar.name}
                      </p>
                    </div>
                  </div>
                  <Badge variant="success" size="sm">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    <span>Authenticated</span>
                  </Badge>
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

                <form onSubmit={handleSaveName} className="space-y-4">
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

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <Button type="submit" variant="primary" size="md" disabled={saving}>
                      {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                      <span>{saving ? 'Saving...' : 'Save profile'}</span>
                    </Button>
                    <div className="flex flex-wrap gap-2">
                      <ButtonLink to="/my-progress" variant="outline" size="sm">
                        View My Progress
                      </ButtonLink>
                      <ButtonLink to="/games" variant="outline" size="sm">
                        Browse games
                      </ButtonLink>
                    </div>
                  </div>
                </form>
              </Card>

              {/* Theme / Appearance Setting */}
              <Card padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                      Appearance
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">
                      Choose Dark (default) or Light mode. Your preference applies across all pages
                      and games and persists on this device.
                    </p>
                  </div>
                  <Badge variant="info" size="sm">
                    {theme === 'dark' ? 'Dark active' : 'Light active'}
                  </Badge>
                </div>

                <div
                  role="group"
                  aria-label="Appearance theme"
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <button
                    type="button"
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                    className={cn(
                      'flex items-center justify-between rounded-md border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]',
                      theme === 'dark'
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-hover)]',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 place-items-center rounded border border-[#262626] bg-[#0B0B0B] text-[#D4FF3A]">
                        <Moon className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[var(--text)]">Dark theme</p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)]">
                          #0B0B0B &amp; #141414
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-medium text-[var(--accent-text)]">
                      {theme === 'dark' ? 'Active' : 'Use'}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                    className={cn(
                      'flex items-center justify-between rounded-md border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]',
                      theme === 'light'
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-hover)]',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 place-items-center rounded border border-[#E4E1D8] bg-[#F7F5EF] text-[#141414]">
                        <Sun className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[var(--text)]">Light theme</p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)]">
                          #F7F5EF &amp; #FFFFFF
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-medium text-[var(--text)]">
                      {theme === 'light' ? 'Active' : 'Use'}
                    </span>
                  </button>
                </div>
              </Card>

              {/* 30 Unique Geometric Avatars Picker */}
              <Card padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-normal text-[var(--text)]">
                      Avatar collection
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">
                      Assigned deterministically to your account by default. Select any of the 30
                      geometric emblems to personalize your profile.
                    </p>
                  </div>
                  <Badge variant="neutral" size="sm">
                    30 avatars
                  </Badge>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Choose profile avatar"
                  className="grid grid-cols-5 gap-2.5 sm:grid-cols-6 md:grid-cols-10"
                >
                  {APTI_AVATARS.map((avatar) => {
                    const isSelected = identity.avatar.id === avatar.id
                    const isBusy = savingAvatarId === avatar.id
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={`Select avatar ${avatar.name}`}
                        title={avatar.name}
                        disabled={Boolean(savingAvatarId)}
                        onClick={() => void handleSelectAvatar(avatar.id)}
                        className={cn(
                          'relative grid place-items-center rounded-md border p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-55',
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                            : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-hover)]',
                        )}
                      >
                        <UserAvatar avatar={avatar} size="md" />
                        {isBusy && (
                          <span className="absolute inset-0 grid place-items-center rounded-md bg-black/55">
                            <Loader2
                              className="size-4 animate-spin text-[var(--accent)]"
                              aria-hidden="true"
                            />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </Card>
            </div>
          )}
        </Container>
      </section>
    </>
  )
}
