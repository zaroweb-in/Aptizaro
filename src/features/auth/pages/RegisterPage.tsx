import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { FormInput } from '@/components/ui/FormInput'
import { getSafeRedirectPath } from '@/features/auth/authContext'
import {
  validateConfirmPassword,
  validateEmail,
  validatePassword,
} from '@/features/auth/authValidation'
import { AuthCardLayout } from '@/features/auth/components/AuthCardLayout'
import { GoogleSignInButton } from '@/features/auth/components/GoogleSignInButton'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { useAuth } from '@/features/auth/useAuth'

export function RegisterPage() {
  const { user, loading, isConfigured, signUpWithEmail, signInWithGoogle } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const redirectTo = getSafeRedirectPath(location.state, '/profile')

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [googleSubmitting, setGoogleSubmitting] = useState(false)

  if (loading) {
    return (
      <section className="py-16">
        <Container size="narrow">
          <LoadingState label="Checking your session..." />
        </Container>
      </section>
    )
  }

  if (user) {
    return <Navigate to={redirectTo} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const trimmedName = displayName.trim()
    const nextNameError =
      trimmedName.length === 0
        ? 'Display name is required.'
        : trimmedName.length < 2
          ? 'Display name must be at least 2 characters.'
          : null
    const nextEmailError = validateEmail(email)
    const nextPasswordError = validatePassword(password, 8)
    const nextConfirmError = validateConfirmPassword(password, confirmPassword)

    setNameError(nextNameError)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setConfirmError(nextConfirmError)

    if (nextNameError || nextEmailError || nextPasswordError || nextConfirmError) {
      return
    }

    setSubmitting(true)
    const { error, needsEmailConfirmation } = await signUpWithEmail({
      email,
      password,
      displayName: trimmedName,
    })
    setSubmitting(false)

    if (error) {
      setFormError(error)
      return
    }

    if (needsEmailConfirmation) {
      setConfirmationEmail(email.trim())
      return
    }

    navigate(redirectTo, { replace: true })
  }

  async function handleGoogleSignIn() {
    setFormError(null)
    setGoogleSubmitting(true)
    const { error } = await signInWithGoogle(redirectTo)
    setGoogleSubmitting(false)
    if (error) {
      setFormError(error)
    }
  }

  return (
    <AuthCardLayout
      eyebrow="Create Account"
      title="Start your AptiZaro account"
      description="Create an account to manage your student profile and prepare for upcoming practice features."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--az-text-muted)]">
          <span>Already have an account?</span>
          <Link
            to="/login"
            state={location.state}
            className="font-semibold text-[var(--az-lavender-ink)] transition hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
          >
            Sign in
          </Link>
        </div>
      }
    >
      {confirmationEmail ? (
        <div
          role="status"
          className="space-y-4 rounded-xl border border-[var(--az-success-border)] bg-[var(--az-success-bg)] p-5 text-sm text-[var(--az-success-ink)]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-bold">Verify your email address</h2>
              <p className="mt-1 text-xs leading-5 opacity-90">
                We sent a confirmation link to <strong>{confirmationEmail}</strong>. Confirm your
                email, then sign in to continue.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex text-xs font-bold text-[var(--az-text)] underline hover:text-[var(--az-lavender-ink)]"
          >
            Return to Sign In →
          </Link>
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--az-danger-border)] bg-[var(--az-danger-bg)] px-4 py-3 text-xs leading-5 text-[var(--az-danger-ink)]"
              >
                {formError}
              </div>
            )}

            <FormInput
              label="Display name"
              type="text"
              name="displayName"
              autoComplete="name"
              placeholder="Alex Rivera"
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value)
                if (nameError) setNameError(null)
              }}
              error={nameError}
            />

            <FormInput
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (emailError) setEmailError(null)
              }}
              error={emailError}
            />

            <PasswordField
              label="Password"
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
              label="Confirm password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter your password"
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
              className="w-full rounded-xl py-3"
              disabled={submitting || googleSubmitting || !isConfigured}
            >
              {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-[var(--az-text-muted)]">
            <span className="h-px flex-1 bg-[var(--az-border)]" />
            <span>or</span>
            <span className="h-px flex-1 bg-[var(--az-border)]" />
          </div>

          <GoogleSignInButton
            onClick={handleGoogleSignIn}
            loading={googleSubmitting}
            disabled={submitting || !isConfigured}
            label="Sign up with Google"
          />
        </>
      )}
    </AuthCardLayout>
  )
}
