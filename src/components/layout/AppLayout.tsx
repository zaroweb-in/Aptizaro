import { useContext, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { ConsentBanner } from '@/features/analytics/ConsentBanner'
import { AuthContext } from '@/features/auth/authContext'
import { flushPendingAttemptSaves } from '@/features/games/services/gameAttemptHistoryService'

export function AppLayout() {
  const { pathname } = useLocation()
  const authContext = useContext(AuthContext)
  const userId = authContext?.user?.id ?? null

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!userId) return
    void flushPendingAttemptSaves(userId)
  }, [userId])

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--accent-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--text)]"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content" className="flex-1 overflow-x-clip">
        <Outlet />
      </main>

      <Footer />

      <ConsentBanner />
    </div>
  )
}
