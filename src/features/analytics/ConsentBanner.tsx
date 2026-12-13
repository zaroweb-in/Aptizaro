import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import {
  loadGoogleAnalyticsIfConsented,
  readAnalyticsConsent,
  saveAnalyticsConsent,
  type AnalyticsConsentState,
} from '@/features/analytics/consentService'

export function ConsentBanner() {
  const [consent, setConsent] = useState<AnalyticsConsentState>(() =>
    typeof window === 'undefined' ? 'declined' : readAnalyticsConsent(),
  )

  useEffect(() => {
    if (consent === 'accepted') {
      loadGoogleAnalyticsIfConsented()
    }
  }, [consent])

  if (consent !== 'unset') {
    return null
  }

  return (
    <aside
      aria-label="Analytics consent notice"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[var(--text)]"
    >
      <div className="mx-auto flex max-w-[1100px] flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <p className="max-w-2xl text-xs leading-5 text-[var(--text-muted)]">
          AptiZaro uses essential storage for session authentication and theme preferences. Optional
          Google Analytics loads only if you accept. Read our{' '}
          <Link
            to="/privacy-policy"
            className="font-medium text-[var(--text)] underline underline-offset-4 hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              saveAnalyticsConsent('declined')
              setConsent('declined')
            }}
          >
            Decline
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              saveAnalyticsConsent('accepted')
              setConsent('accepted')
            }}
          >
            Accept analytics
          </Button>
        </div>
      </div>
    </aside>
  )
}
