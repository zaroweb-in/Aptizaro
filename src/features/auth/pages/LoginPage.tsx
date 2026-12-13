import { useState, type FormEvent } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { FormInput } from '@/components/ui/FormInput'
import { getSafeRedirectPath } from '@/features/auth/authContext'
import { validateEmail } from '@/features/auth/authValidation'
import { AuthCardLayout } from '@/features/auth/components/AuthCardLayout'
import { GoogleSignInButton } from '@/features/auth/components/GoogleSignInButton'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { useAuth } from '@/features/auth/useAuth'
import { getGameBySlug } from '@/features/games/registry'
import { SeoHead } from '@/features/seo/SeoHead'

export function LoginPage() {
  const { user, loading, isConfigured, signInWithEmail, signInWithGoogle } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const redirectTo = getSafeRedirectPath(location.state, '/profile')

  const pendingGame = redirectTo.startsWith('/games/')
    ? getGameBySlug(redirectTo.slice('/games/'.length))
    : undefined

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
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

    const nextEmailError = validateEmail(email)
    const nextPasswordError = password ? null : 'Password is required.'
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    if (nextEmailError || nextPasswordError) {
      return
    }

    setSubmitting(true)
    const { error } = await signInWithEmail(email, password)
    setSubmitting(false)

    if (error) {
      setFormError(error)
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
        title="Sign In — AptiZaro"
        description="Sign in to your AptiZaro account to play timed aptitude games and track session progress."
        canonicalPath="/login"
        robots="noindex, nofollow"
      />
      <AuthCardLayout
        eyebrow="Student sign in"
        title="Welcome back to AptiZaro"
        description={
          pendingGame
            ? `Sign in to launch ${pendingGame.name} and record your timed session.`
            : 'Sign in to play cognitive games, track scores, and manage your profile.'
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-muted)]">
            <span>New to AptiZaro?</span>
            <Link
              to="/register"
              state={location.state}
              className="font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Create an account
            </Link>
          </div>
        }
      >
        {pendingGame && (
          <div className="mb-4 flex items-center gap-2.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-xs text-[var(--text)]">
            <Lock className="size-3.5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <span>
              Account required to play <strong>{pendingGame.name}</strong>. You will return directly
              after signing in.
            </span>
          </div>
        )}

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

          <div className="space-y-1.5">
            <PasswordField
              label="Password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (passwordError) setPasswordError(null)
              }}
              error={passwordError}
            />
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            className="w-full py-2.5"
            disabled={submitting || googleSubmitting || !isConfigured}
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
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
        />
      </AuthCardLayout>
    </>
  )
}
