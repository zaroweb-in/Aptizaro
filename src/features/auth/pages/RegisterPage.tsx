import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, Lock } from 'lucide-react'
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
import { getGameBySlug } from '@/features/games/registry'
import { SeoHead } from '@/features/seo/SeoHead'

export function RegisterPage() {
  const { user, loading, isConfigured, signUpWithEmail, signInWithGoogle } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const redirectTo = getSafeRedirectPath(location.state, '/profile')

  const pendingGame = redirectTo.startsWith('/games/')
    ? getGameBySlug(redirectTo.slice('/games/'.length))
    : undefined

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
      <section className="py-12">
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
    <>
      <SeoHead
        title="Create Account — AptiZaro"
        description="Create a free AptiZaro account to play timed cognitive games and record your scores."
        canonicalPath="/register"
        robots="noindex, nofollow"
      />
      <AuthCardLayout
        eyebrow="Create account"
        title="Start your AptiZaro account"
        description={
          pendingGame
            ? `Register to unlock ${pendingGame.name} and track your practice runs.`
            : 'Create an account to play challenges and track your student progress.'
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-muted)]">
            <span>Already have an account?</span>
            <Link
              to="/login"
              state={location.state}
              className="font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Sign in
            </Link>
          </div>
        }
      >
        {pendingGame && !confirmationEmail && (
          <div className="mb-4 flex items-center gap-2.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-xs text-[var(--text)]">
            <Lock className="size-3.5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <span>
              Create an account to start <strong>{pendingGame.name}</strong> right away.
            </span>
          </div>
        )}

        {confirmationEmail ? (
          <div
            role="status"
            className="space-y-4 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] p-5 text-sm text-[var(--success)]"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-sans font-medium text-[var(--text)]">
                  Verify your email address
                </h2>
                <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                  We sent a confirmation link to <strong>{confirmationEmail}</strong>. Confirm your
                  email, then sign in to continue.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              state={location.state}
              className="inline-flex text-xs font-medium text-[var(--text)] underline underline-offset-4 hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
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
                  className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs leading-5 text-[var(--danger)]"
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
                className="w-full py-2.5"
                disabled={submitting || googleSubmitting || !isConfigured}
              >
                {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Creating account...' : 'Create account'}</span>
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border)]" />
              <span>or</span>
              <span className="h-px flex-1 bg-[var(--border)]" />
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
    </>
  )
}
