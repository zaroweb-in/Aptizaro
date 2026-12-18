import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: null,
    user: null,
    loading: false,
    isRecoverySession: false,
    isConfigured: true,
    configError: null,
    signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
    signUpWithEmail: vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: true }),
    signInWithGoogle: vi.fn().mockResolvedValue({ error: null }),
    switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
    refreshUser: vi.fn().mockResolvedValue(null),
    sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
    updatePassword: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  }
}

function renderWithAuth(initialEntry: string, authOverrides: Partial<AuthContextValue> = {}) {
  const authValue = createAuthValue(authOverrides)
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  })

  const result = render(
    <AuthContext.Provider value={authValue}>
      <RouterProvider router={memoryRouter} />
    </AuthContext.Provider>,
  )

  return { ...result, authValue, memoryRouter }
}

describe('Phase 3 authentication & route protection', () => {
  it('redirects unauthenticated /profile visits to /login while preserving intended destination', async () => {
    const { memoryRouter } = renderWithAuth('/profile')

    expect(
      await screen.findByRole('heading', { name: /welcome back to aptizaro/i }),
    ).toBeInTheDocument()
    expect(memoryRouter.state.location.pathname).toBe('/login')
    expect(memoryRouter.state.location.state).toEqual({ from: '/profile' })
  })

  it('redirects already authenticated users away from /login to their intended destination without loops', async () => {
    const fakeUser = { id: 'user-1', email: 'student@example.com', user_metadata: {} } as User
    const fakeSession = { user: fakeUser } as Session

    const { memoryRouter } = renderWithAuth('/login', {
      user: fakeUser,
      session: fakeSession,
    })

    expect(
      await screen.findByRole('heading', { name: /your aptizaro account/i }),
    ).toBeInTheDocument()
    expect(memoryRouter.state.location.pathname).toBe('/profile')
  })

  it('validates login form, toggles password visibility, and navigates to intended route after sign in', async () => {
    const user = userEvent.setup()
    const signInWithEmail = vi.fn().mockResolvedValue({ error: null })
    const { memoryRouter } = renderWithAuth('/profile', { signInWithEmail })

    expect(
      await screen.findByRole('heading', { name: /welcome back to aptizaro/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^sign in$/i }))
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument()
    expect(screen.getByText(/password is required/i)).toBeInTheDocument()

    const passwordInput = screen.getByLabelText(/^password$/i)
    expect(passwordInput).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: /show password/i }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    await user.type(screen.getByLabelText(/email address/i), 'student@example.com')
    await user.type(passwordInput, 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))

    expect(signInWithEmail).toHaveBeenCalledWith('student@example.com', 'StrongPass123')
    expect(memoryRouter.state.location.pathname).toBe('/profile')
  })

  it('validates registration and displays email confirmation instructions', async () => {
    const user = userEvent.setup()
    const signUpWithEmail = vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: true })

    renderWithAuth('/register', { signUpWithEmail })

    await user.type(screen.getByLabelText(/display name/i), 'Priya')
    await user.type(screen.getByLabelText(/email address/i), 'priya@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'Password123')
    await user.type(screen.getByLabelText(/^confirm password$/i), 'Different123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()
    expect(signUpWithEmail).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/^confirm password$/i))
    await user.type(screen.getByLabelText(/^confirm password$/i), 'Password123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(signUpWithEmail).toHaveBeenCalledWith({
      email: 'priya@example.com',
      password: 'Password123',
      displayName: 'Priya',
    })
    expect(await screen.findByText(/verify your email address/i)).toBeInTheDocument()
  })

  it('handles forgot-password, reset-password guard, and unconfigured Supabase warning cleanly', async () => {
    const user = userEvent.setup()
    const sendPasswordResetEmail = vi.fn().mockResolvedValue({ error: null })
    const { unmount } = renderWithAuth('/forgot-password', { sendPasswordResetEmail })

    await user.type(screen.getByLabelText(/email address/i), 'student@example.com')
    await user.click(screen.getByRole('button', { name: /send reset link/i }))

    expect(sendPasswordResetEmail).toHaveBeenCalledWith('student@example.com')
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument()
    unmount()

    const reset = renderWithAuth('/reset-password')
    expect(screen.getByText(/open this page from the password recovery link/i)).toBeInTheDocument()
    reset.unmount()

    renderWithAuth('/login', {
      isConfigured: false,
      configError:
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
    })
    expect(screen.getByRole('alert')).toHaveTextContent(/supabase is not configured/i)
    expect(screen.getByRole('button', { name: /^sign in$/i })).toBeDisabled()
  })

  it('allows browsing game descriptions signed out, requires auth on Start game, and returns to the selected game after sign in', async () => {
    const user = userEvent.setup()
    const signInWithEmail = vi.fn().mockResolvedValue({ error: null })
    const { memoryRouter } = renderWithAuth('/games/motion-challenge', { signInWithEmail })

    expect(
      await screen.findByRole('heading', { level: 1, name: /motion challenge/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/sign in required to start motion challenge/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /start game/i }))

    expect(memoryRouter.state.location.pathname).toBe('/login')
    expect(memoryRouter.state.location.state).toEqual({ from: '/games/motion-challenge' })
    expect(screen.getByText(/account required to play/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/email address/i), 'student@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))

    expect(signInWithEmail).toHaveBeenCalledWith('student@example.com', 'StrongPass123')
    expect(memoryRouter.state.location.pathname).toBe('/games/motion-challenge')
  })
})
