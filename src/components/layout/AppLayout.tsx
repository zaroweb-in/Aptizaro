import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { ConsentBanner } from '@/features/analytics/ConsentBanner'
import { useGameFocusMode } from '@/features/games/context/gameFocusMode'
import { GameFocusModeProvider } from '@/features/games/context/GameFocusModeContext'

function AppLayoutShell() {
  const { pathname } = useLocation()
  const { isFocusMode } = useGameFocusMode()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div
      data-game-focus-mode={isFocusMode ? 'true' : undefined}
      className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--accent-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--text)]"
      >
        Skip to main content
      </a>

      <Navbar />

      <main
        id="main-content"
        className={
          isFocusMode
            ? 'flex flex-1 flex-col justify-center overflow-x-clip'
            : 'flex-1 overflow-x-clip'
        }
      >
        <Outlet />
      </main>

      {!isFocusMode && <Footer />}

      {!isFocusMode && <ConsentBanner />}
    </div>
  )
}

export function AppLayout() {
  return (
    <GameFocusModeProvider>
      <AppLayoutShell />
    </GameFocusModeProvider>
  )
}
