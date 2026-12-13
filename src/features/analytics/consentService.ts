import { GA4_MEASUREMENT_ID } from '@/config/site'

export type AnalyticsConsentState = 'accepted' | 'declined' | 'unset'

export const ANALYTICS_CONSENT_STORAGE_KEY = 'aptizaro:analytics-consent'

let gaScriptInjected = false

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function isGa4Configured(measurementId: string = GA4_MEASUREMENT_ID): boolean {
  const trimmed = measurementId.trim()
  return trimmed.startsWith('G-') && trimmed !== 'G-XXXXXXXXXX' && trimmed.length >= 6
}

export function readAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === 'undefined') return 'unset'
  try {
    const raw = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)
    if (raw === 'accepted' || raw === 'declined') {
      return raw
    }
  } catch {
    // Ignore storage read restrictions
  }
  return 'unset'
}

export function saveAnalyticsConsent(choice: 'accepted' | 'declined'): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, choice)
    } catch {
      // Ignore storage write restrictions
    }
  }

  if (choice === 'accepted') {
    loadGoogleAnalyticsIfConsented()
  }
}

export function loadGoogleAnalyticsIfConsented(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  if (readAnalyticsConsent() !== 'accepted') return false
  if (!isGa4Configured(GA4_MEASUREMENT_ID)) return false

  if (!gaScriptInjected) {
    window.dataLayer = window.dataLayer ?? []
    window.gtag =
      window.gtag ??
      function gtag(...args: unknown[]) {
        window.dataLayer?.push(args)
      }

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`
    document.head.appendChild(script)

    window.gtag('js', new Date())
    window.gtag('config', GA4_MEASUREMENT_ID, {
      anonymize_ip: true,
    })

    gaScriptInjected = true
  }

  return true
}
