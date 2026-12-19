import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { useGameFocusModeState } from '@/features/games/context/gameFocusMode'
import { ThemeProvider } from '@/features/theme/ThemeContext'

vi.mock('@/features/streaks/NavbarStreakControl', () => ({
  NavbarStreakControl: ({ onBeforeNavigate }: { onBeforeNavigate?: (to: string) => boolean }) => (
    <div>
      <button type="button" aria-label="Daily streak">
        3 days
      </button>
      <a
        href="/profile#daily-streaks"
        onClick={(event) => {
          if (onBeforeNavigate && !onBeforeNavigate('/profile#daily-streaks')) {
            event.preventDefault()
          }
        }}
      >
        All streaks
      </a>
    </div>
  ),
}))

function MockGameRoute({
  focusMode,
  runActive,
  title = 'Motion Challenge',
}: {
  focusMode: boolean
  runActive: boolean
  title?: string
}) {
  useGameFocusModeState(focusMode, runActive, title)
  return (
    <div>
      <h1>{title}</h1>
      <p>Game board area</p>
    </div>
  )
}

function renderWithLayout(element: React.ReactNode, initialPath = '/games/motion-challenge') {
  const authValue: AuthContextValue = {
    user: {
      id: 'user-1',
      email: 'student@aptizaro.test',
      app_metadata: { provider: 'email' },
      user_metadata: { display_name: 'Alex', avatar_id: 'avatar-1' },
      aud: 'authenticated',
      created_at: '2026-01-01T00:00:00Z',
    } as AuthContextValue['user'],
    session: null,
    loading: false,
    isRecoverySession: false,
    isConfigured: true,
    configError: null,
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    signInWithGoogle: vi.fn(),
    switchGoogleAccount: vi.fn(),
    refreshUser: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
    updatePassword: vi.fn(),
    signOut: vi.fn(),
  }

  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <div>Home page</div> },
          { path: '/profile', element: <div>Profile page</div> },
          { path: '/my-progress', element: <div>Progress page</div> },
          { path: '/games/motion-challenge', element: element },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  )

  return render(
    <ThemeProvider>
      <AuthContext.Provider value={authValue}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </ThemeProvider>,
  )
}

describe('Game Focus Mode', () => {
  it('shows normal navigation and footer before a game starts', () => {
    renderWithLayout(<MockGameRoute focusMode={false} runActive={false} />)

    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /start playing/i })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /daily streak/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open profile menu/i })).toBeInTheDocument()
  })

  it('hides nav links, start playing, and footer while keeping brand, streak, and profile menu during active gameplay', () => {
    renderWithLayout(<MockGameRoute focusMode={true} runActive={true} />)

    expect(
      screen.queryByRole('navigation', { name: /primary navigation/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /start playing/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /open navigation menu/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    expect(screen.getByRole('link', { name: /aptizaro home/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /daily streak/i })).toBeInTheDocument()
    const profileBtn = screen.getByRole('button', { name: /open profile menu/i })
    expect(profileBtn).toBeInTheDocument()

    // Profile dropdown opens; Theme toggles immediately with NO confirmation popup
    fireEvent.click(profileBtn)
    expect(screen.getByRole('region', { name: /profile menu/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /theme:/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText(/game board area/i)).toBeInTheDocument()

    // Clicking Profile, My Progress, or Sign out during an active run shows leave confirmation
    fireEvent.click(screen.getByRole('link', { name: /^profile$/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/leave motion challenge\?/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /stay in game/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(profileBtn)
    fireEvent.click(screen.getByRole('link', { name: /^my progress$/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /stay in game/i }))

    fireEvent.click(profileBtn)
    fireEvent.click(screen.getByRole('button', { name: /^sign out$/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign out & leave/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /stay in game/i }))

    // Clicking All streaks in streak control also prompts leave confirmation
    fireEvent.click(screen.getByRole('link', { name: /all streaks/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /stay in game/i }))

    // Clicking the logo during an active run prompts safe confirmation
    fireEvent.click(screen.getByRole('link', { name: /aptizaro home/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/leave motion challenge\?/i)).toBeInTheDocument()

    // Staying keeps player in game
    fireEvent.click(screen.getByRole('button', { name: /stay in game/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText(/game board area/i)).toBeInTheDocument()

    // Confirming leave navigates home and restores normal website layout
    fireEvent.click(screen.getByRole('link', { name: /aptizaro home/i }))
    const leaveDialog = screen.getByRole('dialog')
    expect(leaveDialog.parentElement).toBe(document.body)
    expect(screen.getByRole('button', { name: /stay in game/i })).toHaveClass('bg-[var(--accent)]')
    expect(screen.getByRole('button', { name: /^leave game$/i })).toHaveClass(
      'border-[var(--danger-border)]',
      'bg-[var(--danger-bg)]',
      'text-[var(--danger)]',
    )
    fireEvent.click(screen.getByRole('button', { name: /^leave game$/i }))
    expect(screen.getByText('Home page')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('keeps focus mode on the result screen and allows direct exit via the brand logo without confirmation', () => {
    renderWithLayout(
      <MockGameRoute focusMode={true} runActive={false} title="Inductive Challenge" />,
    )

    expect(
      screen.queryByRole('navigation', { name: /primary navigation/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: /aptizaro home/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Home page')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument()
  })
})
