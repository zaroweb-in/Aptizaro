import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import {
  APTI_AVATARS,
  getDefaultAvatarForUser,
  resolveUserAvatar,
  toStoredAvatarUrl,
} from '@/features/profile/avatars'
import { resolveAuthenticatedUserIdentity } from '@/features/profile/identity'
import { ThemeProvider } from '@/features/theme/ThemeContext'
import { THEME_STORAGE_KEY } from '@/features/theme/themeState'
import type { Profile } from '@/lib/database.types'

const hoisted = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
}))

vi.mock('@/features/profile/profileService', () => ({
  getMyProfile: hoisted.getMyProfile,
  updateMyProfile: hoisted.updateMyProfile,
}))

function createFakeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-uuid-1234',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'ananya.sharma@example.com',
    created_at: '2026-12-10T00:00:00Z',
    app_metadata: {},
    user_metadata: { display_name: 'Ananya Sharma' },
    ...overrides,
  }
}

function renderAppWithAuth(initialEntry: string, user: User | null = null) {
  const authValue: AuthContextValue = {
    session: user ? ({ user } as Session) : null,
    user,
    loading: false,
    isRecoverySession: false,
    isConfigured: true,
    configError: null,
    signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
    signUpWithEmail: vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: false }),
    signInWithGoogle: vi.fn().mockResolvedValue({ error: null }),
    sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
    updatePassword: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }

  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  })

  return render(
    <ThemeProvider>
      <AuthContext.Provider value={authValue}>
        <RouterProvider router={memoryRouter} />
      </AuthContext.Provider>
    </ThemeProvider>,
  )
}

describe('Brand theme system, profile-only theme switch, identity, and 30 avatars', () => {
  beforeEach(() => {
    window.localStorage.removeItem(THEME_STORAGE_KEY)
    document.documentElement.dataset.theme = 'dark'
    hoisted.getMyProfile.mockReset()
    hoisted.updateMyProfile.mockReset()
  })

  it('provides exactly 30 unique geometric avatars with deterministic user-ID assignment', () => {
    expect(APTI_AVATARS).toHaveLength(30)
    const ids = new Set(APTI_AVATARS.map((a) => a.id))
    const names = new Set(APTI_AVATARS.map((a) => a.name))
    expect(ids.size).toBe(30)
    expect(names.size).toBe(30)

    const first = getDefaultAvatarForUser('student-alpha-101')
    const second = getDefaultAvatarForUser('student-alpha-101')
    expect(first.id).toBe(second.id)

    const assignedAcrossSample = new Set(
      Array.from({ length: 40 }, (_, i) => getDefaultAvatarForUser(`user-sample-${i}`).id),
    )
    expect(assignedAcrossSample.size).toBeGreaterThan(10)

    const stored = resolveUserAvatar('student-alpha-101', toStoredAvatarUrl('az-avatar-19'))
    expect(stored.id).toBe('az-avatar-19')
  })

  it('defaults to dark theme and hides theme toggles from signed-out navigation and footer', async () => {
    renderAppWithAuth('/', null)

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.queryByRole('group', { name: /theme appearance/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^dark$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^light$/i })).not.toBeInTheDocument()
  })

  it('resolves authenticated user name with clean fallbacks', () => {
    const withMeta = createFakeUser({ user_metadata: { full_name: 'Rohan Verma' } })
    expect(resolveAuthenticatedUserIdentity(withMeta, null).displayName).toBe('Rohan Verma')

    const emailOnly = createFakeUser({
      email: 'priya.k@college.edu',
      user_metadata: {},
    })
    expect(resolveAuthenticatedUserIdentity(emailOnly, null).displayName).toBe('priya.k')
  })

  it('opens authenticated profile menu with real name, avatar, account actions, and zero duplicate theme controls', async () => {
    const user = userEvent.setup()
    const fakeUser = createFakeUser()
    const fakeProfile: Profile = {
      id: fakeUser.id,
      display_name: 'Ananya S.',
      avatar_url: toStoredAvatarUrl('az-avatar-07'),
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    }
    hoisted.getMyProfile.mockResolvedValue(fakeProfile)

    renderAppWithAuth('/', fakeUser)

    const profileTrigger = await screen.findByRole('button', { name: /open profile menu/i })
    expect(profileTrigger).toHaveTextContent('Ananya S.')
    expect(profileTrigger.querySelector('[data-avatar-id="az-avatar-07"]')).not.toBeNull()

    await user.click(profileTrigger)

    const menu = screen.getByRole('region', { name: /profile menu/i })
    expect(within(menu).getByText('Ananya S.')).toBeInTheDocument()
    expect(within(menu).getByText('ananya.sharma@example.com')).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: /profile & avatars/i })).toHaveAttribute(
      'href',
      '/profile',
    )
    expect(within(menu).getByRole('link', { name: /my progress/i })).toHaveAttribute(
      'href',
      '/my-progress',
    )
    expect(within(menu).getByRole('button', { name: /sign out/i })).toBeInTheDocument()
    expect(within(menu).queryByText(/appearance/i)).not.toBeInTheDocument()
    expect(within(menu).queryByRole('button', { name: /^dark$/i })).not.toBeInTheDocument()
    expect(within(menu).queryByRole('button', { name: /^light$/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /switch to light theme/i })).toHaveLength(1)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: /profile menu/i })).not.toBeInTheDocument()
  })

  it('allows authenticated users to change theme and avatar from ProfilePage and persists avatar_url', async () => {
    const user = userEvent.setup()
    const fakeUser = createFakeUser()
    const initialProfile: Profile = {
      id: fakeUser.id,
      display_name: 'Ananya Sharma',
      avatar_url: null,
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    }
    const updatedProfile: Profile = {
      ...initialProfile,
      avatar_url: toStoredAvatarUrl('az-avatar-12'),
    }

    hoisted.getMyProfile.mockResolvedValue(initialProfile)
    hoisted.updateMyProfile.mockResolvedValue(updatedProfile)

    renderAppWithAuth('/profile', fakeUser)

    const avatarButtons = await screen.findAllByRole('radio')
    expect(avatarButtons).toHaveLength(30)

    await user.click(screen.getByRole('radio', { name: /select avatar lattice star/i }))
    expect(hoisted.updateMyProfile).toHaveBeenCalledWith(fakeUser.id, {
      avatar_url: toStoredAvatarUrl('az-avatar-12'),
    })
    expect(await screen.findByText(/avatar updated successfully/i)).toBeInTheDocument()

    const appearanceGroup = screen.getByRole('group', { name: /appearance theme/i })
    await user.click(within(appearanceGroup).getByRole('button', { name: /light theme/i }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('toggles dark and light theme via the accessible navbar theme toggle button', async () => {
    const user = userEvent.setup()
    renderAppWithAuth('/', null)

    expect(document.documentElement.dataset.theme).toBe('dark')
    const [toggleButton] = screen.getAllByRole('button', { name: /switch to light theme/i })
    expect(toggleButton).toBeDefined()
    await user.click(toggleButton!)

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })
})
