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
  it('renders the AptiZaro landing headline, nav items, and all eight planned games', async () => {
    render(<App />)

    expect(
      await screen.findByRole('heading', { name: /turn practice into progress\./i }),
    ).toBeInTheDocument()

    const primaryNav = within(screen.getByRole('navigation', { name: /primary navigation/i }))
    expect(primaryNav.getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Practice' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Company Prep' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Daily Challenge' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Leaderboard' })).toBeInTheDocument()
    expect(primaryNav.getByText('Progress')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login')

    for (const game of GAMES_CATALOGUE) {
      expect(screen.getByRole('heading', { name: game.name })).toBeInTheDocument()
    }

    expect(screen.getByText(/independent educational preparation platform/i)).toBeInTheDocument()
  })

  it('renders detail overview pages for all eight game slugs and handles unknown slugs', async () => {
    for (const game of GAMES_CATALOGUE) {
      const { unmount } = renderAt(`/games/${game.slug}`)
      expect(
        await screen.findByRole('heading', { name: new RegExp(game.name, 'i') }),
      ).toBeInTheDocument()
      if (game.playable) {
        expect(
          screen.getAllByRole('button', { name: /start game/i }).length,
        ).toBeGreaterThanOrEqual(1)
        expect(screen.queryByText(/choose difficulty/i)).not.toBeInTheDocument()
      } else {
        expect(screen.getByText(/engine scheduled for a future phase/i)).toBeInTheDocument()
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
})
