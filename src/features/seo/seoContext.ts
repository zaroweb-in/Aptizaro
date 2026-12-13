import { createContext, useContext } from 'react'
import type { JsonLdObject } from '@/config/seo'

export interface ResolvedSeoMetadata {
  title: string
  description: string
  canonicalUrl: string
  robots: string
  ogTitle: string
  ogDescription: string
  ogType: 'website' | 'article'
  ogUrl: string
  ogImage: string
  twitterCard: 'summary_large_image'
  jsonLd: readonly JsonLdObject[]
}

export interface SeoCollectorContextValue {
  capture: (meta: ResolvedSeoMetadata) => void
}

export const SeoCollectorContext = createContext<SeoCollectorContextValue | null>(null)

export function useSeoCollector() {
  return useContext(SeoCollectorContext)
}
