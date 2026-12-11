import { useContext, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { AuthContext } from '@/features/auth/authContext'
import { getGameBySlug } from '@/features/games/registry'
import { flushPendingAttemptSaves } from '@/features/games/services/gameAttemptHistoryService'

const ROUTE_TITLES: Record<string, string> = {
  '/': 'AptiZaro — Master Your Aptitude. Ace Your Placement.',
  '/games': 'Games Arena — AptiZaro',
  '/companies': 'Company Prep — AptiZaro',
  '/daily': 'Daily Challenge — AptiZaro',
  '/leaderboard': 'Leaderboard — AptiZaro',
  '/about': 'About — AptiZaro',
  '/login': 'Sign In — AptiZaro',
  '/register': 'Create Account — AptiZaro',
  '/forgot-password': 'Forgot Password — AptiZaro',
  '/reset-password': 'Reset Password — AptiZaro',
  '/profile': 'Profile — AptiZaro',
  '/my-progress': 'My Progress — AptiZaro',
}

function getDocumentTitle(pathname: string): string {
  const staticTitle = ROUTE_TITLES[pathname]
  if (staticTitle) return staticTitle

  if (pathname.startsWith('/games/')) {
    const slug = pathname.slice('/games/'.length)
    const game = getGameBySlug(slug)
    return game ? `${game.name} — AptiZaro` : 'Challenge Not Found — AptiZaro'
  }

  return 'Page Not Found — AptiZaro'
}

export function AppLayout() {
  const { pathname } = useLocation()
  const authContext = useContext(AuthContext)
  const userId = authContext?.user?.id ?? null

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = getDocumentTitle(pathname)
  }, [pathname])

  useEffect(() => {
    if (!userId) return
    void flushPendingAttemptSaves(userId)
  }, [userId])

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#D4FF3F] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#0B0B0B]"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content" className="flex-1 overflow-x-clip">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
