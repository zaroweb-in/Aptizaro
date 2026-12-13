import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { validateConfirmPassword, validatePassword } from '@/features/auth/authValidation'
import { AuthCardLayout } from '@/features/auth/components/AuthCardLayout'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { useAuth } from '@/features/auth/useAuth'
import { SeoHead } from '@/features/seo/SeoHead'

export function ResetPasswordPage() {
  const { user, loading, isConfigured, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [updated, setUpdated] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <section className="py-12">
        <Container size="narrow">
          <LoadingState label="Verifying recovery session..." />
        </Container>
      </section>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const nextPasswordError = validatePassword(password, 8)
    const nextConfirmError = validateConfirmPassword(password, confirmPassword)
    setPasswordError(nextPasswordError)
    setConfirmError(nextConfirmError)

    if (nextPasswordError || nextConfirmError) return

    setSubmitting(true)
    const { error } = await updatePassword(password)
    setSubmitting(false)

    if (error) {
      setFormError(error)
      return
    }

    setUpdated(true)
  }

  return (
    <>
      <SeoHead
        title="Reset Password — AptiZaro"
        description="Choose a new password for your AptiZaro account."
        canonicalPath="/reset-password"
        robots="noindex, nofollow"
      />
      <AuthCardLayout
        eyebrow="Password update"
        title="Choose a new password"
        description="Set a strong new password for your AptiZaro account."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-muted)]">
            <span>Need a new link?</span>
            <Link
              to="/forgot-password"
              className="font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Request password reset
            </Link>
          </div>
        }
      >
        {updated ? (
          <div
            role="status"
            className="space-y-4 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] p-5 text-sm text-[var(--success)]"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-sans font-medium text-[var(--text)]">Password updated</h2>
                <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                  Your password has been updated successfully. You can now continue to your profile.
                </p>
              </div>
            </div>
            <ButtonLink to="/profile" variant="primary" size="sm">
              Go to profile
            </ButtonLink>
          </div>
        ) : !user ? (
          <div className="space-y-4 rounded-md border border-[var(--border)] bg-[var(--bg)] p-5 text-sm text-[var(--text-muted)]">
            <p className="leading-6">
              Open this page from the password recovery link sent to your email address so Supabase
              can verify your recovery session.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to="/forgot-password" variant="primary" size="sm">
                Request reset link
              </ButtonLink>
              <ButtonLink to="/login" variant="outline" size="sm">
                Back to sign in
              </ButtonLink>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs leading-5 text-[var(--danger)]"
              >
                {formError}
              </div>
            )}

            <PasswordField
              label="New password"
              name="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hint="Use at least 8 characters."
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (passwordError) setPasswordError(null)
              }}
              error={passwordError}
            />

            <PasswordField
              label="Confirm new password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                if (confirmError) setConfirmError(null)
              }}
              error={confirmError}
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full py-2.5"
              disabled={submitting || !isConfigured}
            >
              {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Updating password...' : 'Update password'}</span>
            </Button>
          </form>
        )}
      </AuthCardLayout>
    </>
  )
}
