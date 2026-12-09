import { createBrowserRouter } from 'react-router-dom'
import { NotFoundPage } from '@/components/feedback/NotFoundPage'
import { AppLayout } from '@/components/layout/AppLayout'
import { AboutPage } from '@/features/about/AboutPage'
import { CompaniesPage } from '@/features/companies/CompaniesPage'
import { DailyChallengePage } from '@/features/daily/DailyChallengePage'
import { GameDetailPage } from '@/features/games/GameDetailPage'
import { GamesCataloguePage } from '@/features/games/GamesCataloguePage'
import { HomePage } from '@/features/landing/HomePage'
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage'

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
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(appRoutes)
