import { useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { FormInput } from '@/components/ui/FormInput'
import { validateEmail } from '@/features/auth/authValidation'
import { AuthCardLayout } from '@/features/auth/components/AuthCardLayout'
import { useAuth } from '@/features/auth/useAuth'
import { SeoHead } from '@/features/seo/SeoHead'

export function ForgotPasswordPage() {
  const { isConfigured, sendPasswordResetEmail } = useAuth()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [sentToEmail, setSentToEmail] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const nextEmailError = validateEmail(email)
    setEmailError(nextEmailError)
    if (nextEmailError) return

    setSubmitting(true)
    const { error } = await sendPasswordResetEmail(email)
    setSubmitting(false)

    if (error) {
      setFormError(error)
      return
    }

    setSentToEmail(email.trim())
  }

  return (
    <>
      <SeoHead
        title="Forgot Password — AptiZaro"
        description="Request a password reset link for your AptiZaro account."
        canonicalPath="/forgot-password"
        robots="noindex, nofollow"
      />
      <AuthCardLayout
        eyebrow="Password recovery"
        title="Reset your password"
        description="Enter the email address associated with your AptiZaro account and we will send a recovery link."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-muted)]">
            <span>Remembered your password?</span>
            <Link
              to="/login"
              className="font-medium text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Back to sign in
            </Link>
          </div>
        }
      >
        {sentToEmail ? (
          <div
            role="status"
            className="space-y-3 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] p-5 text-sm text-[var(--success)]"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-sans font-medium text-[var(--text)]">Check your inbox</h2>
                <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                  If an account exists for <strong>{sentToEmail}</strong>, a password reset link has
                  been sent. Open that link to set a new password.
                </p>
              </div>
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

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full py-2.5"
              disabled={submitting || !isConfigured}
            >
              {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Sending reset link...' : 'Send reset link'}</span>
            </Button>
          </form>
        )}
      </AuthCardLayout>
    </>
  )
}
