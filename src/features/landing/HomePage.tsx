import { BenefitsSection } from '@/features/landing/components/BenefitsSection'
import { GamePreviewGrid } from '@/features/landing/components/GamePreviewGrid'
import { HeroSection } from '@/features/landing/components/HeroSection'
import { HowItWorksSection } from '@/features/landing/components/HowItWorksSection'

export function HomePage() {
  return (
    <>
      <HeroSection />
      <GamePreviewGrid />
      <BenefitsSection />
      <HowItWorksSection />
    </>
  )
}
