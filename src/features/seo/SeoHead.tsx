import { useEffect } from 'react'
import type { JsonLdObject } from '@/config/seo'
import {
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  OG_IMAGE_PATH,
  getAbsoluteAssetUrl,
  getCanonicalUrl,
} from '@/config/site'
import { useSeoCollector, type ResolvedSeoMetadata } from '@/features/seo/seoContext'

export interface SeoHeadProps {
  title?: string
  description?: string
  canonicalPath: string
  robots?: string
  ogType?: 'website' | 'article'
  ogTitle?: string
  ogDescription?: string
  jsonLd?: readonly JsonLdObject[]
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  if (typeof document === 'undefined') return
  let element = document.head.querySelector(`meta[${attrName}="${attrValue}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attrName, attrValue)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function upsertCanonicalLink(href: string) {
  if (typeof document === 'undefined') return
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

interface TrustedScriptValue {
  readonly __brand?: 'TrustedScript'
}

interface TrustedTypesJsonLdPolicy {
  createScript(input: string): TrustedScriptValue
}

interface TrustedTypesFactoryLike {
  createPolicy(
    name: string,
    rules: { createScript: (input: string) => string },
  ): TrustedTypesJsonLdPolicy
}

let cachedJsonLdPolicy: TrustedTypesJsonLdPolicy | null | undefined

function getJsonLdPolicy(): TrustedTypesJsonLdPolicy | null {
  if (cachedJsonLdPolicy !== undefined) return cachedJsonLdPolicy
  if (typeof window === 'undefined') {
    cachedJsonLdPolicy = null
    return null
  }

  const factory = (window as Window & { trustedTypes?: TrustedTypesFactoryLike }).trustedTypes
  if (!factory || typeof factory.createPolicy !== 'function') {
    cachedJsonLdPolicy = null
    return null
  }

  try {
    cachedJsonLdPolicy = factory.createPolicy('aptizaro-jsonld', {
      createScript(rawJson: string) {
        // Validate JSON syntax before wrapping as TrustedScript and escape '<' to prevent </script> breakout.
        JSON.parse(rawJson)
        return rawJson.replace(/</g, '\\u003c')
      },
    })
  } catch {
    cachedJsonLdPolicy = null
  }

  return cachedJsonLdPolicy
}

function serializeJsonLd(schema: JsonLdObject): string | TrustedScriptValue {
  const safeJson = JSON.stringify(schema).replace(/</g, '\\u003c')
  const policy = getJsonLdPolicy()
  return policy ? policy.createScript(safeJson) : safeJson
}

function syncRouteJsonLd(schemas: readonly JsonLdObject[]) {
  if (typeof document === 'undefined') return
  document.head.querySelectorAll('script[data-az-route-schema="true"]').forEach((node) => {
    node.remove()
  })

  for (const schema of schemas) {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute('data-az-route-schema', 'true')
    script.textContent = serializeJsonLd(schema) as string
    document.head.appendChild(script)
  }
}

export function SeoHead({
  title = DEFAULT_SEO_TITLE,
  description = DEFAULT_SEO_DESCRIPTION,
  canonicalPath,
  robots = 'index, follow',
  ogType = 'website',
  ogTitle,
  ogDescription,
  jsonLd = [],
}: SeoHeadProps) {
  const collector = useSeoCollector()
  const canonicalUrl = getCanonicalUrl(canonicalPath)

  const resolved: ResolvedSeoMetadata = {
    title,
    description,
    canonicalUrl,
    robots,
    ogTitle: ogTitle ?? title,
    ogDescription: ogDescription ?? description,
    ogType,
    ogUrl: canonicalUrl,
    ogImage: getAbsoluteAssetUrl(OG_IMAGE_PATH),
    twitterCard: 'summary_large_image',
    jsonLd,
  }

  if (collector) {
    collector.capture(resolved)
  }

  const serializedSchemas = JSON.stringify(jsonLd)

  useEffect(() => {
    if (typeof document === 'undefined') return
    document.title = resolved.title
    upsertCanonicalLink(resolved.canonicalUrl)
    upsertMetaTag('name', 'description', resolved.description)
    upsertMetaTag('name', 'robots', resolved.robots)
    upsertMetaTag('property', 'og:title', resolved.ogTitle)
    upsertMetaTag('property', 'og:description', resolved.ogDescription)
    upsertMetaTag('property', 'og:type', resolved.ogType)
    upsertMetaTag('property', 'og:url', resolved.ogUrl)
    upsertMetaTag('property', 'og:image', resolved.ogImage)
    upsertMetaTag('name', 'twitter:card', resolved.twitterCard)
    upsertMetaTag('name', 'twitter:title', resolved.ogTitle)
    upsertMetaTag('name', 'twitter:description', resolved.ogDescription)
    upsertMetaTag('name', 'twitter:image', resolved.ogImage)

    const parsedSchemas = JSON.parse(serializedSchemas) as JsonLdObject[]
    syncRouteJsonLd(parsedSchemas)
  }, [
    resolved.canonicalUrl,
    resolved.description,
    resolved.ogDescription,
    resolved.ogImage,
    resolved.ogTitle,
    resolved.ogType,
    resolved.ogUrl,
    resolved.robots,
    resolved.title,
    resolved.twitterCard,
    serializedSchemas,
  ])

  return null
}
