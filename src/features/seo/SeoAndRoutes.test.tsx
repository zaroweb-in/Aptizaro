import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { appRoutes } from '@/app/router'
import {
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  PRODUCTION_SITE_URL,
  getCanonicalUrl,
} from '@/config/site'
import { INDEXABLE_PUBLIC_PATHS, PRIVATE_DISALLOWED_PATHS, PUBLIC_ROUTES_META } from '@/config/seo'
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  isGa4Configured,
  loadGoogleAnalyticsIfConsented,
  readAnalyticsConsent,
  saveAnalyticsConsent,
} from '@/features/analytics/consentService'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { SEO_LANDING_PAGES } from '@/features/seo/seoLandingPages'

function renderRoute(path: string) {
  const memoryRouter = createMemoryRouter(appRoutes, { initialEntries: [path] })
  return render(
    <AuthProvider>
      <RouterProvider router={memoryRouter} />
    </AuthProvider>,
  )
}

describe('SEO configuration, trust pages, landing pages & publishing files', () => {
  beforeEach(() => {
    window.localStorage.removeItem(ANALYTICS_CONSENT_STORAGE_KEY)
    document.head.innerHTML = ''
    document.title = ''
  })

  it('uses https://aptizaro.pages.dev provisionally with zero placeholder YOUR-DOMAIN URLs', () => {
    expect(PRODUCTION_SITE_URL).toBe('https://aptizaro.pages.dev')
    expect(PRODUCTION_SITE_URL).not.toContain('YOUR-DOMAIN')
    expect(getCanonicalUrl('/')).toBe('https://aptizaro.pages.dev/')
    expect(getCanonicalUrl('/games/motion-challenge/')).toBe(
      'https://aptizaro.pages.dev/games/motion-challenge',
    )
    expect(DEFAULT_SEO_TITLE).toBe('AptiZaro | Aptitude and Placement Practice Games')
    expect(DEFAULT_SEO_DESCRIPTION.length).toBeGreaterThanOrEqual(145)
    expect(DEFAULT_SEO_DESCRIPTION.length).toBeLessThanOrEqual(165)

    // Ensure every indexable public route has unique title and description
    const titles = new Set(PUBLIC_ROUTES_META.map((r) => r.title))
    const descriptions = new Set(PUBLIC_ROUTES_META.map((r) => r.description))
    expect(titles.size).toBe(PUBLIC_ROUTES_META.length)
    expect(descriptions.size).toBe(PUBLIC_ROUTES_META.length)
  })

  it('renders trust pages (Contact, Privacy Policy, Terms of Use) with single H1 and verified contact channels', async () => {
    const contact = renderRoute('/contact')
    expect(
      await screen.findByRole('heading', { level: 1, name: /reach the aptizaro team\./i }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByText(/PLACEHOLDER\]/i)).not.toBeInTheDocument()

    const directMail = screen.getByRole('link', {
      name: /send an email to zaroweb\.in@gmail\.com/i,
    })
    expect(directMail).toHaveAttribute('href', 'mailto:zaroweb.in@gmail.com')

    const bugLink = screen.getByRole('link', { name: /send bug report/i })
    expect(bugLink.getAttribute('href')).toContain(
      'mailto:zaroweb.in@gmail.com?subject=AptiZaro%20Bug%20Report',
    )

    const feedbackLink = screen.getByRole('link', { name: /send feedback/i })
    expect(feedbackLink.getAttribute('href')).toContain(
      'mailto:zaroweb.in@gmail.com?subject=AptiZaro%20Feedback',
    )

    const linkedinLink = screen.getByRole('link', { name: /zaro web development on linkedin/i })
    expect(linkedinLink).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/zaro-webdevelopment-a609273b6/',
    )
    expect(linkedinLink).toHaveAttribute('target', '_blank')

    await waitFor(() => {
      expect(document.title).toBe('Contact — AptiZaro')
    })
    contact.unmount()

    const privacy = renderRoute('/privacy-policy')
    expect(
      await screen.findByRole('heading', { level: 1, name: /^privacy policy$/i }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByText(/PLACEHOLDER\]/i)).not.toBeInTheDocument()
    privacy.unmount()

    const terms = renderRoute('/terms-of-use')
    expect(
      await screen.findByRole('heading', { level: 1, name: /^terms of use$/i }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByText(/PLACEHOLDER\]/i)).not.toBeInTheDocument()
    terms.unmount()
  })

  it('renders all 4 original SEO landing pages with unique H1, FAQPage schema, and 400+ words', async () => {
    const paths = Object.keys(SEO_LANDING_PAGES) as Array<keyof typeof SEO_LANDING_PAGES>
    expect(paths).toHaveLength(4)

    for (const path of paths) {
      const config = SEO_LANDING_PAGES[path]
      const { container, unmount } = renderRoute(path)

      const h1 = await screen.findByRole('heading', { level: 1 })
      expect(h1).toHaveTextContent(config.h1)
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

      const articleText = container.querySelector('article')?.textContent ?? ''
      const wordCount = articleText.trim().split(/\s+/).length
      expect(wordCount).toBeGreaterThanOrEqual(400)

      await waitFor(() => {
        const schemaNodes = Array.from(
          document.head.querySelectorAll('script[type="application/ld+json"]'),
        )
        const types = schemaNodes.map((n) => JSON.parse(n.textContent || '{}')['@type'])
        expect(types).toContain('BreadcrumbList')
        expect(types).toContain('FAQPage')
      })

      unmount()
    }
  })

  it('renders crawlable preparation guides on all 5 playable game detail pages even when signed out', async () => {
    for (const slug of [
      'motion-challenge',
      'geo-sudoku',
      'switch-challenge',
      'grid-challenge',
      'queens-challenge',
    ]) {
      const { unmount } = renderRoute(`/games/${slug}`)
      expect(
        await screen.findByRole('heading', { level: 3, name: /what this game trains/i }),
      ).toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 3, name: /how to play/i })).toBeInTheDocument()
      expect(
        screen.getByRole('heading', { level: 3, name: /practical tips for improving/i }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('heading', { level: 3, name: /explore other games/i }),
      ).toBeInTheDocument()
      unmount()
    }
  })

  it('governs analytics script loading strictly by consent and live GA4 ID configuration', async () => {
    expect(isGa4Configured('G-XXXXXXXXXX')).toBe(false)
    expect(isGa4Configured('G-REAL123456')).toBe(true)
    expect(readAnalyticsConsent()).toBe('unset')
    expect(loadGoogleAnalyticsIfConsented()).toBe(false)

    const user = userEvent.setup()
    const rendered = renderRoute('/privacy-policy')
    await screen.findByRole('heading', { level: 1, name: /^privacy policy$/i })

    await user.click(screen.getByRole('button', { name: /decline analytics/i }))
    expect(readAnalyticsConsent()).toBe('declined')
    expect(loadGoogleAnalyticsIfConsented()).toBe(false)

    saveAnalyticsConsent('accepted')
    expect(readAnalyticsConsent()).toBe('accepted')
    // Remains false while placeholder G-XXXXXXXXXX is in place
    expect(loadGoogleAnalyticsIfConsented()).toBe(false)
    rendered.unmount()
  })

  it('configures public/_headers, public/_redirects, and public/robots.txt accurately', () => {
    const rootDir = process.cwd()
    const robots = readFileSync(resolve(rootDir, 'public/robots.txt'), 'utf8')
    expect(robots).toContain('User-agent: *')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain('Sitemap: https://aptizaro.pages.dev/sitemap.xml')
    for (const privateRoute of PRIVATE_DISALLOWED_PATHS) {
      expect(robots).not.toContain(`Disallow: ${privateRoute}`)
    }

    const headers = readFileSync(resolve(rootDir, 'public/_headers'), 'utf8')
    expect(headers).toContain('Strict-Transport-Security: max-age=31536000')
    expect(headers).not.toContain('includeSubDomains')
    expect(headers).not.toContain('preload')
    expect(headers).toContain('Cross-Origin-Opener-Policy: same-origin-allow-popups')
    expect(headers).toContain('Content-Security-Policy:')
    expect(headers).toContain("default-src 'self'")
    expect(headers).toContain("script-src 'self' 'sha256-")
    expect(headers).toContain("object-src 'none'")
    expect(headers).toContain("frame-ancestors 'none'")
    expect(headers).toContain('trusted-types aptizaro-jsonld')
    expect(headers).toContain("require-trusted-types-for 'script'")
    expect(headers).toContain('upgrade-insecure-requests')
    expect(headers).not.toContain("'unsafe-eval'")
    expect(headers).toContain('X-Frame-Options: DENY')
    expect(headers).toContain('X-Content-Type-Options: nosniff')
    expect(headers).toContain('Referrer-Policy: strict-origin-when-cross-origin')
    expect(headers).toContain('Cache-Control: public, max-age=0, must-revalidate')
    expect(headers).toContain('Cache-Control: public, max-age=31536000, immutable')

    const globalBlockEnd = headers.indexOf('/assets/*')
    const globalSection = headers.slice(0, globalBlockEnd)
    expect(globalSection).not.toContain('X-Robots-Tag')

    for (const privateRoute of PRIVATE_DISALLOWED_PATHS) {
      const rulePattern = new RegExp(
        `^${privateRoute}\\r?\\n\\s+X-Robots-Tag: noindex, nofollow$`,
        'm',
      )
      expect(headers).toMatch(rulePattern)
    }

    const redirects = readFileSync(resolve(rootDir, 'public/_redirects'), 'utf8')
    expect(redirects).not.toContain('/* /index.html 200')
    expect(redirects).not.toContain('/* / 200')
    for (const privRoute of PRIVATE_DISALLOWED_PATHS) {
      expect(redirects).toContain(`${privRoute} / 200`)
      expect(redirects).not.toContain(`${privRoute} /index.html 200`)
    }
    expect(INDEXABLE_PUBLIC_PATHS).toHaveLength(18)
    expect(INDEXABLE_PUBLIC_PATHS).toContain('/games/queens-challenge')

    // Ensure CSP inline script hash matches LF-normalized index.html inline script
    const indexHtml = readFileSync(resolve(rootDir, 'index.html'), 'utf8')
    const inlineMatch = indexHtml.match(/<script>([\s\S]*?)<\/script>/)
    expect(inlineMatch).not.toBeNull()
    const normalizedScript = (inlineMatch?.[1] ?? '').replace(/\r\n/g, '\n')
    const expectedHash = `sha256-${createHash('sha256').update(normalizedScript).digest('base64')}`
    expect(headers).toContain(expectedHash)
  })
})
