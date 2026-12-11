import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { getGameBySlug } from '@/features/games/registry'

const ROUTE_TITLES: Record<string, string> = {
  '/': 'AptiZaro — Practice. Progress. Get Placed.',
  '/games': 'Games Catalogue — AptiZaro',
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

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = getDocumentTitle(pathname)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-lime-300 focus:px-4 focus:py-2 focus:text-xs focus:font-extrabold focus:text-slate-950"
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
