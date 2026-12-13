import { buildOrganizationSchema, buildWebSiteSchema, getPublicRouteMeta } from '@/config/seo'
import { ClosingCtaSection } from '@/features/landing/components/ClosingCtaSection'
import { GamePreviewGrid } from '@/features/landing/components/GamePreviewGrid'
import { HeroSection } from '@/features/landing/components/HeroSection'
import { PlatformCapabilitiesSection } from '@/features/landing/components/PlatformCapabilitiesSection'
import { ProgressPreviewSection } from '@/features/landing/components/ProgressPreviewSection'
import { SeoHead } from '@/features/seo/SeoHead'

export function HomePage() {
  const meta = getPublicRouteMeta('/')

  return (
    <>
      <SeoHead
        title={meta?.title}
        description={meta?.description}
        canonicalPath="/"
        jsonLd={[buildWebSiteSchema(), buildOrganizationSchema()]}
      />
      <HeroSection />
      <GamePreviewGrid />
      <ProgressPreviewSection />
      <PlatformCapabilitiesSection />
      <ClosingCtaSection />
    </>
  )
}
