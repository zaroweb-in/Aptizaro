import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { NotFoundPage } from '@/components/feedback/NotFoundPage'
import { AppLayout } from '@/components/layout/AppLayout'
import { AboutPage } from '@/features/about/AboutPage'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { CompaniesPage } from '@/features/companies/CompaniesPage'
import { DailyChallengePage } from '@/features/daily/DailyChallengePage'
import { GameDetailPage } from '@/features/games/GameDetailPage'
import { GamesCataloguePage } from '@/features/games/GamesCataloguePage'
import { HomePage } from '@/features/landing/HomePage'
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage'
import { ContactPage } from '@/features/legal/ContactPage'
import { PrivacyPolicyPage } from '@/features/legal/PrivacyPolicyPage'
import { TermsOfUsePage } from '@/features/legal/TermsOfUsePage'
import { SeoLandingPage } from '@/features/seo/SeoLandingPage'
import { SeoCollectorContext, type ResolvedSeoMetadata } from '@/features/seo/seoContext'
import { ThemeProvider } from '@/features/theme/ThemeContext'

const signedOutSsrAuth: AuthContextValue = {
  session: null,
  user: null,
  loading: false,
  isRecoverySession: false,
  isConfigured: true,
  configError: null,
  signInWithEmail: async () => ({ error: null }),
  signUpWithEmail: async () => ({ error: null, needsEmailConfirmation: false }),
  signInWithGoogle: async () => ({ error: null }),
  switchGoogleAccount: async () => ({ error: null }),
  refreshUser: async () => null,
  sendPasswordResetEmail: async () => ({ error: null }),
  updatePassword: async () => ({ error: null }),
  signOut: async () => ({ error: null }),
}

export interface PrerenderShellProps {
  pathname: string
  onCaptureSeo: (meta: ResolvedSeoMetadata) => void
}

export function PrerenderShell({ pathname, onCaptureSeo }: PrerenderShellProps) {
  return (
    <ThemeProvider>
      <AuthContext.Provider value={signedOutSsrAuth}>
        <SeoCollectorContext.Provider value={{ capture: onCaptureSeo }}>
          <MemoryRouter initialEntries={[pathname]}>
            <Routes>
              <Route path="/" element={<AppLayout />}>
                <Route index element={<HomePage />} />
                <Route path="games" element={<GamesCataloguePage />} />
                <Route path="games/:slug" element={<GameDetailPage />} />
                <Route path="companies" element={<CompaniesPage />} />
                <Route path="daily" element={<DailyChallengePage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="contact" element={<ContactPage />} />
                <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
                <Route path="terms-of-use" element={<TermsOfUsePage />} />
                <Route
                  path="tcs-nqt-aptitude-practice"
                  element={<SeoLandingPage routePath="/tcs-nqt-aptitude-practice" />}
                />
                <Route
                  path="infosys-reasoning-practice"
                  element={<SeoLandingPage routePath="/infosys-reasoning-practice" />}
                />
                <Route
                  path="logical-reasoning-practice-online"
                  element={<SeoLandingPage routePath="/logical-reasoning-practice-online" />}
                />
                <Route
                  path="free-aptitude-games-for-placements"
                  element={<SeoLandingPage routePath="/free-aptitude-games-for-placements" />}
                />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </SeoCollectorContext.Provider>
      </AuthContext.Provider>
    </ThemeProvider>
  )
}
