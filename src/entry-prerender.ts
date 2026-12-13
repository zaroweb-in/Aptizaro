import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { PUBLIC_ROUTES_META } from '@/config/seo'
import {
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  OG_IMAGE_PATH,
  PRODUCTION_SITE_URL,
  getAbsoluteAssetUrl,
  getCanonicalUrl,
} from '@/config/site'
import { GAMES_CATALOGUE } from '@/features/games/registry'
import { PrerenderShell } from '@/features/seo/PrerenderShell'
import type { ResolvedSeoMetadata } from '@/features/seo/seoContext'

export { PUBLIC_ROUTES_META, PRODUCTION_SITE_URL, GAMES_CATALOGUE }

export function renderPublicRoute(pathname: string): {
  html: string
  seo: ResolvedSeoMetadata
} {
  let capturedSeo: ResolvedSeoMetadata = {
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    canonicalUrl: getCanonicalUrl(pathname),
    robots: 'index, follow',
    ogTitle: DEFAULT_SEO_TITLE,
    ogDescription: DEFAULT_SEO_DESCRIPTION,
    ogType: 'website',
    ogUrl: getCanonicalUrl(pathname),
    ogImage: getAbsoluteAssetUrl(OG_IMAGE_PATH),
    twitterCard: 'summary_large_image',
    jsonLd: [],
  }

  const html = renderToString(
    createElement(PrerenderShell, {
      pathname,
      onCaptureSeo: (meta: ResolvedSeoMetadata) => {
        capturedSeo = meta
      },
    }),
  )

  return { html, seo: capturedSeo }
}
