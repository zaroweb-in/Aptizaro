import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { FormInput } from '@/components/ui/FormInput'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { useAuth } from '@/features/auth/useAuth'
import { getMyProfile, updateMyProfile } from '@/features/profile/profileService'
import type { Profile } from '@/lib/database.types'

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (!user) return

    let active = true

    void getMyProfile(user.id)
      .then((loadedProfile) => {
        if (!active) return
        setProfile(loadedProfile)
        const fallbackName =
          typeof user.user_metadata?.display_name === 'string'
            ? user.user_metadata.display_name
            : ''
        setDisplayName(loadedProfile?.display_name ?? fallbackName)
        setProfileLoading(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setProfileError(
          error instanceof Error ? error.message : 'Unable to load your profile right now.',
        )
        setProfileLoading(false)
      })

    return () => {
      active = false
    }
  }, [user])

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return

    setSaveError(null)
    setSaveSuccess(false)

    const trimmed = displayName.trim()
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
      setDisplayName(updated.display_name ?? '')
      setSaveSuccess(true)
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

  if (!user) {
    return null
  }

  return (
    <section className="py-14 sm:py-20">
      <Container size="narrow" className="space-y-8">
        <SectionHeading
          as="h1"
          eyebrow="Student Profile"
          title="Your AptiZaro account"
          description="Manage your account details and review your recorded practice sessions on the My Progress page."
          action={
            <Button variant="outline" size="sm" onClick={handleSignOut} disabled={signingOut}>
              {signingOut ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="size-3.5" aria-hidden="true" />
              )}
              <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
            </Button>
          }
        />

        {profileLoading ? (
          <LoadingState label="Loading your profile..." />
        ) : (
          <div className="grid gap-6">
            <Card padding="lg" className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex items-center gap-3.5">
                  <span className="grid size-12 place-items-center rounded-2xl border border-lime-300/25 bg-lime-300/10 text-lime-300">
                    <UserIcon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-slate-50">
                      {profile?.display_name || user.email || 'Authenticated Student'}
                    </h2>
                    <p className="text-xs text-slate-400">{user.email}</p>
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
                  className="rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-xs leading-5 text-amber-200"
                >
                  {profileError}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                {saveError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-xs text-rose-200"
                  >
                    {saveError}
                  </div>
                )}

                {saveSuccess && (
                  <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-xs font-medium text-emerald-200"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <span>Profile updated successfully.</span>
                  </div>
                )}

                <FormInput
                  label="Display name"
                  type="text"
                  name="displayName"
                  placeholder="Add your display name"
                  value={displayName}
                  onChange={(event) => {
                    setDisplayName(event.target.value)
                    if (saveSuccess) setSaveSuccess(false)
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Button type="submit" variant="primary" size="md" disabled={saving}>
                    {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                    <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink to="/my-progress" variant="outline" size="sm">
                      View My Progress
                    </ButtonLink>
                    <ButtonLink to="/games" variant="outline" size="sm">
                      Browse Practice Games
                    </ButtonLink>
                  </div>
                </div>
              </form>
            </Card>

            <Card padding="lg" className="border-white/10 bg-slate-900/60">
              <h3 className="text-base font-bold text-slate-50">Practice Progress</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                No game sessions or scores are recorded yet. Playable aptitude challenges and real
                PostgreSQL progress tracking will connect here in Phases 4–5.
              </p>
            </Card>
          </div>
        )}
      </Container>
    </section>
  )
}
