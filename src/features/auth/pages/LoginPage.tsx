import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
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

export function LoginPage() {
  const { user, loading, isConfigured, signInWithEmail, signInWithGoogle } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const redirectTo = getSafeRedirectPath(location.state, '/profile')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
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
    <AuthCardLayout
      eyebrow="Student Sign In"
      title="Welcome back to AptiZaro"
      description="Sign in to access your AptiZaro profile and keep your placement prep organized."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--az-text-muted)]">
          <span>New to AptiZaro?</span>
          <Link
            to="/register"
            state={location.state}
            className="font-semibold text-[var(--az-lavender-ink)] transition hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
          >
            Create an account
          </Link>
        </div>
      }
    >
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
              className="text-xs font-semibold text-[var(--az-text-muted)] transition hover:text-[var(--az-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F]"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          className="w-full rounded-xl py-3"
          disabled={submitting || googleSubmitting || !isConfigured}
        >
          {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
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
      />
    </AuthCardLayout>
  )
}
