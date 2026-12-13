import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { GAMES_CATALOGUE } from '@/features/games/registry'
import App from '@/App'

function renderAt(initialEntry: string) {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  })
  return render(
    <AuthProvider>
      <RouterProvider router={memoryRouter} />
    </AuthProvider>,
  )
}

describe('App & routing', () => {
  it('renders the AptiZaro landing headline, nav items, and Arena game sections', async () => {
    render(<App />)

    expect(
      await screen.findByRole('heading', {
        name: /master your aptitude\.\s*ace your placement\./i,
      }),
    ).toBeInTheDocument()

    const primaryNav = within(screen.getByRole('navigation', { name: /primary navigation/i }))
    expect(primaryNav.getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Games' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Company Prep' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Daily Challenge' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Leaderboard' })).toBeInTheDocument()
    expect(primaryNav.getByText('My Progress')).toBeInTheDocument()
    const banner = screen.getByRole('banner')
    expect(await within(banner).findByRole('link', { name: /^sign in$/i })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(screen.getAllByRole('link', { name: /start playing/i }).length).toBeGreaterThanOrEqual(1)

    for (const game of GAMES_CATALOGUE) {
      expect(screen.getAllByText(game.name).length).toBeGreaterThanOrEqual(1)
    }

    expect(screen.getByText(/independent educational preparation platform/i)).toBeInTheDocument()
  })

  it('renders detail overview pages for all eight game slugs and handles unknown slugs', async () => {
    for (const game of GAMES_CATALOGUE) {
      const { unmount } = renderAt(`/games/${game.slug}`)
      expect(
        await screen.findByRole('heading', { level: 1, name: new RegExp(game.name, 'i') }),
      ).toBeInTheDocument()
      if (game.playable) {
        expect(
          screen.getAllByRole('button', { name: /start game/i }).length,
        ).toBeGreaterThanOrEqual(1)
        expect(screen.queryByText(/choose difficulty/i)).not.toBeInTheDocument()
      } else {
        expect(screen.getByText(/challenge coming soon/i)).toBeInTheDocument()
      }
      expect(document.title).toBe(`${game.name} — AptiZaro`)
      unmount()
    }

    renderAt('/games/unknown-game-slug')
    expect(await screen.findByRole('heading', { name: /challenge not found/i })).toBeInTheDocument()
    expect(document.title).toBe('Challenge Not Found — AptiZaro')
  })

  it('renders Company Prep, Daily Challenge, Leaderboard, and About routes honestly', async () => {
    const { unmount } = renderAt('/companies')
    expect(
      await screen.findByRole('heading', { name: /prepare by assessment pattern/i }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Company Prep — AptiZaro')
    unmount()

    const daily = renderAt('/daily')
    expect(
      await screen.findByRole('heading', { name: /one focused challenge every day/i }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Daily Challenge — AptiZaro')
    daily.unmount()

    const leaderboard = renderAt('/leaderboard')
    expect(
      await screen.findByRole('heading', { name: /no leaderboard entries yet/i }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Leaderboard — AptiZaro')
    leaderboard.unmount()

    renderAt('/about')
    expect(
      await screen.findByRole('heading', { name: /independent platform notice/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /who aptizaro is built for/i })).toBeInTheDocument()
    expect(screen.queryByText(/development roadmap|phase 1/i)).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /who aptizaro is built for/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/development roadmap|phase 1/i)).not.toBeInTheDocument()
    expect(document.title).toBe('About — AptiZaro')
  })

  it('renders NotFoundPage for unknown routes and handles mobile drawer keyboard Escape', async () => {
    const user = userEvent.setup()
    renderAt('/non-existent-route')

    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(document.title).toBe('Page Not Found — AptiZaro')

    const menuButton = screen.getByRole('button', { name: /open navigation menu/i })
    await user.click(menuButton)
    expect(screen.getByRole('navigation', { name: /mobile navigation/i })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: /mobile navigation/i })).not.toBeInTheDocument()
    expect(menuButton).toHaveFocus()
  })

  it('renders AptiZaro Arena playable games, signed-out progress prompt, closing CTA, and footer copyright', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { name: /the aptizaro arena/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /launch first game/i })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(screen.getAllByRole('link', { name: /play now/i })).toHaveLength(4)
    expect(
      screen.getByRole('heading', { name: /your progress\. your growth\./i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /sign in to record and review every 6-minute run\./i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /your next breakthrough starts here\./i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /start playing free/i })).toHaveAttribute(
      'href',
      '/games',
    )
    expect(screen.getByText(/© 2026 AptiZaro\. All rights reserved\./i)).toBeInTheDocument()
  })
})
