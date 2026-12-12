import { ClosingCtaSection } from '@/features/landing/components/ClosingCtaSection'
import { GamePreviewGrid } from '@/features/landing/components/GamePreviewGrid'
import { HeroSection } from '@/features/landing/components/HeroSection'
import { PlatformCapabilitiesSection } from '@/features/landing/components/PlatformCapabilitiesSection'
import { ProgressPreviewSection } from '@/features/landing/components/ProgressPreviewSection'

export function HomePage() {
  return (
    <>
      <HeroSection />
      <GamePreviewGrid />
      <ProgressPreviewSection />
      <PlatformCapabilitiesSection />
      <ClosingCtaSection />
    </>
  )
}
