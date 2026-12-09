import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { appRoutes } from '@/app/router'
import App from '@/App'

function renderAt(initialEntry: string) {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('App & Phase 2 routing', () => {
  it('renders the AptiZaro landing headline, nav items, and all eight planned games', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /turn practice into progress\./i }),
    ).toBeInTheDocument()

    const primaryNav = within(screen.getByRole('navigation', { name: /primary navigation/i }))
    expect(primaryNav.getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Practice' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Company Prep' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Daily Challenge' })).toBeInTheDocument()
    expect(primaryNav.getByRole('link', { name: 'Leaderboard' })).toBeInTheDocument()
    expect(primaryNav.getByText('Progress')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeDisabled()

    const expectedGames = [
      'Motion Challenge',
      'Geo Sudoku',
      'Inductive Challenge',
      'Grid Challenge',
      'Switch Challenge',
      'Tab Based DI',
      'Tab Based RC',
      'Queens Challenge',
    ]

    for (const game of expectedGames) {
      expect(screen.getByRole('heading', { name: game })).toBeInTheDocument()
    }

    expect(screen.getByText(/independent educational preparation platform/i)).toBeInTheDocument()
  })

  it('renders the game detail overview page for a valid slug', () => {
    renderAt('/games/motion-challenge')

    expect(screen.getByRole('heading', { name: 'Motion Challenge' })).toBeInTheDocument()
    expect(screen.getByText(/engine scheduled for a future phase/i)).toBeInTheDocument()
  })

  it('renders Company Prep, Daily Challenge, Leaderboard, and About routes honestly', () => {
    const { unmount } = renderAt('/companies')
    expect(
      screen.getByRole('heading', { name: /prepare by assessment pattern/i }),
    ).toBeInTheDocument()
    unmount()

    const daily = renderAt('/daily')
    expect(
      screen.getByRole('heading', { name: /one focused challenge every day/i }),
    ).toBeInTheDocument()
    daily.unmount()

    const leaderboard = renderAt('/leaderboard')
    expect(screen.getByRole('heading', { name: /no leaderboard entries yet/i })).toBeInTheDocument()
    leaderboard.unmount()

    renderAt('/about')
    expect(
      screen.getByRole('heading', { name: /independent platform notice/i }),
    ).toBeInTheDocument()
  })

  it('renders NotFoundPage for unknown routes and toggles mobile navigation', async () => {
    const user = userEvent.setup()
    renderAt('/non-existent-route')

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument()

    const menuButton = screen.getByRole('button', { name: /open navigation menu/i })
    await user.click(menuButton)
    expect(screen.getByRole('navigation', { name: /mobile navigation/i })).toBeInTheDocument()
  })
})
