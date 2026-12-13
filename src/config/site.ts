/**
 * Centralized production site URL and publishing configuration.
 *
 * Provisional deployment URL: https://aptizaro.pages.dev
 * Update PRODUCTION_SITE_URL once the final custom domain is configured on Cloudflare Pages.
 */
export const PRODUCTION_SITE_URL = 'https://aptizaro.pages.dev'

export const SITE_NAME = 'AptiZaro'
export const DEFAULT_SEO_TITLE = 'AptiZaro | Aptitude and Placement Practice Games'
export const DEFAULT_SEO_DESCRIPTION =
  'Practice free timed cognitive games for aptitude tests, logical reasoning, spatial planning, and placement prep on AptiZaro. Start your 6-minute challenge.'

export const OG_IMAGE_PATH = '/og-image.png'
export const APPLE_TOUCH_ICON_PATH = '/apple-touch-icon.png'
export const FAVICON_SVG_PATH = '/favicon.svg'

/**
 * Placeholder measurement IDs — replace with real values before production analytics or Search Console verification.
 */
export const GA4_MEASUREMENT_ID = 'G-XXXXXXXXXX'
export const GOOGLE_SITE_VERIFICATION_PLACEHOLDER = 'REPLACE_WITH_GOOGLE_SEARCH_CONSOLE_TOKEN'

export const OWNER_CONTACT_EMAIL = 'zaroweb.in@gmail.com'
export const OWNER_LINKEDIN_URL = 'https://www.linkedin.com/in/zaro-webdevelopment-a609273b6/'
export const OWNER_ENTITY_NAME = 'Zaro Web Development'

export function getCanonicalUrl(pathname: string): string {
  const base = PRODUCTION_SITE_URL.replace(/\/+$/, '')
  if (!pathname || pathname === '/') {
    return `${base}/`
  }
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`
  return `${base}${normalized.replace(/\/+$/, '')}`
}

export function getAbsoluteAssetUrl(assetPath: string): string {
  const base = PRODUCTION_SITE_URL.replace(/\/+$/, '')
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`
  return `${base}${normalized}`
}
