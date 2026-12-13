import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { NotFoundPage } from '@/components/feedback/NotFoundPage'
import { AppLayout } from '@/components/layout/AppLayout'
import { Container } from '@/components/ui/Container'
import {
  AboutPage,
  CompaniesPage,
  ContactPage,
  DailyChallengePage,
  LeaderboardPage,
  MyProgressPage,
  PrivacyPolicyPage,
  ProfilePage,
  SeoLandingPage,
  TermsOfUsePage,
} from '@/app/lazyPages'
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage'
import { GameDetailPage } from '@/features/games/GameDetailPage'
import { GamesCataloguePage } from '@/features/games/GamesCataloguePage'
import { HomePage } from '@/features/landing/HomePage'

function withSuspense(node: ReactNode) {
  return (
    <Suspense
      fallback={
        <section className="py-12">
          <Container size="narrow">
            <LoadingState label="Loading page..." />
          </Container>
        </section>
      }
    >
      {node}
    </Suspense>
  )
}

export const appRoutes = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'games', element: <GamesCataloguePage /> },
      { path: 'games/:slug', element: <GameDetailPage /> },
      { path: 'companies', element: withSuspense(<CompaniesPage />) },
      { path: 'daily', element: withSuspense(<DailyChallengePage />) },
      { path: 'leaderboard', element: withSuspense(<LeaderboardPage />) },
      { path: 'about', element: withSuspense(<AboutPage />) },
      { path: 'contact', element: withSuspense(<ContactPage />) },
      { path: 'privacy-policy', element: withSuspense(<PrivacyPolicyPage />) },
      { path: 'terms-of-use', element: withSuspense(<TermsOfUsePage />) },
      {
        path: 'tcs-nqt-aptitude-practice',
        element: withSuspense(<SeoLandingPage routePath="/tcs-nqt-aptitude-practice" />),
      },
      {
        path: 'infosys-reasoning-practice',
        element: withSuspense(<SeoLandingPage routePath="/infosys-reasoning-practice" />),
      },
      {
        path: 'logical-reasoning-practice-online',
        element: withSuspense(<SeoLandingPage routePath="/logical-reasoning-practice-online" />),
      },
      {
        path: 'free-aptitude-games-for-placements',
        element: withSuspense(<SeoLandingPage routePath="/free-aptitude-games-for-placements" />),
      },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'profile', element: withSuspense(<ProfilePage />) },
          { path: 'my-progress', element: withSuspense(<MyProgressPage />) },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(appRoutes)
