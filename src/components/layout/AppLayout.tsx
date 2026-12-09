import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'

export function AppLayout() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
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
