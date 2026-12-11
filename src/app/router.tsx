import { createBrowserRouter } from 'react-router-dom'
import { NotFoundPage } from '@/components/feedback/NotFoundPage'
import { AppLayout } from '@/components/layout/AppLayout'
import { AboutPage } from '@/features/about/AboutPage'
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage'
import { CompaniesPage } from '@/features/companies/CompaniesPage'
import { DailyChallengePage } from '@/features/daily/DailyChallengePage'
import { GameDetailPage } from '@/features/games/GameDetailPage'
import { GamesCataloguePage } from '@/features/games/GamesCataloguePage'
import { HomePage } from '@/features/landing/HomePage'
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { MyProgressPage } from '@/features/progress/MyProgressPage'

export const appRoutes = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'games', element: <GamesCataloguePage /> },
      { path: 'games/:slug', element: <GameDetailPage /> },
      { path: 'companies', element: <CompaniesPage /> },
      { path: 'daily', element: <DailyChallengePage /> },
      { path: 'leaderboard', element: <LeaderboardPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'profile', element: <ProfilePage /> },
          { path: 'my-progress', element: <MyProgressPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(appRoutes)
