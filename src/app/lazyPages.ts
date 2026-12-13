import { lazy } from 'react'

export const CompaniesPage = lazy(() =>
  import('@/features/companies/CompaniesPage').then((m) => ({ default: m.CompaniesPage })),
)
export const DailyChallengePage = lazy(() =>
  import('@/features/daily/DailyChallengePage').then((m) => ({ default: m.DailyChallengePage })),
)
export const LeaderboardPage = lazy(() =>
  import('@/features/leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })),
)
export const AboutPage = lazy(() =>
  import('@/features/about/AboutPage').then((m) => ({ default: m.AboutPage })),
)
export const ContactPage = lazy(() =>
  import('@/features/legal/ContactPage').then((m) => ({ default: m.ContactPage })),
)
export const PrivacyPolicyPage = lazy(() =>
  import('@/features/legal/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
)
export const TermsOfUsePage = lazy(() =>
  import('@/features/legal/TermsOfUsePage').then((m) => ({ default: m.TermsOfUsePage })),
)
export const SeoLandingPage = lazy(() =>
  import('@/features/seo/SeoLandingPage').then((m) => ({ default: m.SeoLandingPage })),
)
export const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
export const MyProgressPage = lazy(() =>
  import('@/features/progress/MyProgressPage').then((m) => ({ default: m.MyProgressPage })),
)
