import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Navbar } from '@/components/layout/Navbar'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { APTI_AVATARS, sanitizeExternalAvatarUrl } from '@/features/profile/avatars'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ThemeProvider } from '@/features/theme/ThemeContext'
import { THEME_STORAGE_KEY } from '@/features/theme/themeState'
import type { Profile } from '@/lib/database.types'

const hoisted = vi.hoisted(() => ({
  profile: {
    id: 'user-profile-1',
    display_name: 'Aarav Rao',
    avatar_url: 'aptizaro:avatar:az-avatar-02',
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-10T10:00:00.000Z',
    current_streak: 4,
    longest_streak: 6,
    last_activity_date: '2026-12-16',
    streak_timezone: 'Asia/Kolkata',
  } as Profile,
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  getMyGameStats: vi.fn(),
}))

vi.mock('@/features/profile/profileService', () => ({
  getMyProfile: (...args: unknown[]) => hoisted.getMyProfile(...args),
  updateMyProfile: (...args: unknown[]) => hoisted.updateMyProfile(...args),
}))

vi.mock('@/features/games/services/userGameStatsService', () => ({
  STREAK_UPDATED_EVENT: 'aptizaro:streak-updated',
  getMyGameStats: (...args: unknown[]) => hoisted.getMyGameStats(...args),
}))

const mockUser = {
  id: 'user-profile-1',
  email: 'aarav@aptizaro.test',
  app_metadata: {},
  user_metadata: { display_name: 'Aarav Rao', avatar_url: 'aptizaro:avatar:az-avatar-02' },
  aud: 'authenticated',
  created_at: '2026-12-01T10:00:00.000Z',
} as unknown as User

function makeAuthValue(user: User | null): AuthContextValue {
  return {
    session: null,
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
}

describe('Dark/Light theme dropdown toggle & Profile avatar edit mode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.removeItem(THEME_STORAGE_KEY)
    delete document.documentElement.dataset.theme
    document.documentElement.style.colorScheme = ''

    hoisted.profile = {
      id: 'user-profile-1',
      display_name: 'Aarav Rao',
      avatar_url: 'aptizaro:avatar:az-avatar-02',
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-10T10:00:00.000Z',
      current_streak: 4,
      longest_streak: 6,
      last_activity_date: '2026-12-16',
      streak_timezone: 'Asia/Kolkata',
    }
    hoisted.getMyProfile.mockImplementation(async () => hoisted.profile)
    hoisted.updateMyProfile.mockImplementation(
      async (
        _userId: string,
        updates: { display_name?: string | null; avatar_url?: string | null },
      ) => {
        hoisted.profile = {
          ...hoisted.profile,
          display_name: updates.display_name ?? hoisted.profile.display_name,
          avatar_url:
            updates.avatar_url !== undefined ? updates.avatar_url : hoisted.profile.avatar_url,
          updated_at: '2026-12-16T11:00:00.000Z',
        }
        return hoisted.profile
      },
    )
    hoisted.getMyGameStats.mockResolvedValue([])
  })

  it('provides a compact Dark/Light toggle inside the profile dropdown, persists across reloads, and omits Profile Appearance cards', async () => {
    const user = userEvent.setup()
    const htmlSource = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
    const cssSource = readFileSync(path.resolve(process.cwd(), 'src/styles.css'), 'utf8')
    const cssLower = cssSource.toLowerCase()

    expect(htmlSource).toContain('aptizaro:theme')
    expect(cssLower).toContain(":root[data-theme='light']")
    expect(cssLower).toContain('#0b0b0b')
    expect(cssLower).toContain('#141414')
    expect(cssLower).toContain('#1a1a1a')
    expect(cssLower).toContain('#262626')
    expect(cssLower).toContain('#f4f1ea')
    expect(cssLower).toContain('#8a8a85')
    expect(cssLower).toContain('#d4ff3a')
    expect(cssLower).toContain('#f7f5ef')
    expect(cssLower).toContain('#ffffff')

    const { unmount } = render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthContext.Provider value={makeAuthValue(mockUser)}>
            <Navbar />
            <ProfilePage />
          </AuthContext.Provider>
        </MemoryRouter>
      </ThemeProvider>,
    )

    await screen.findByRole('heading', { name: /your aptizaro account/i })

    // Defaults to Dark when no saved preference exists, without large Appearance settings cards
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.queryByRole('heading', { name: /appearance/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/light theme/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/dark active/i)).not.toBeInTheDocument()

    // Open profile dropdown
    await user.click(screen.getByRole('button', { name: /open profile menu/i }))
    const profileMenu = screen.getByRole('region', { name: /profile menu/i })

    // Compact Profile nav link (no separate Avatar menu item)
    expect(within(profileMenu).getByRole('link', { name: /^profile$/i })).toHaveAttribute(
      'href',
      '/profile',
    )
    expect(within(profileMenu).queryByText(/avatars/i)).not.toBeInTheDocument()

    // Single compact Dark/Light toggle inside profile dropdown
    const themeToggle = within(profileMenu).getByRole('button', { name: /theme: dark/i })
    expect(themeToggle).toHaveTextContent('Theme')
    expect(themeToggle).toHaveTextContent('Dark')

    await user.click(themeToggle)

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(within(profileMenu).getByRole('button', { name: /theme: light/i })).toHaveTextContent(
      'Light',
    )

    // Simulate reload / re-mount -> persists Light theme across navigation & reloads
    unmount()
    delete document.documentElement.dataset.theme
    render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthContext.Provider value={makeAuthValue(mockUser)}>
            <Navbar />
            <ProfilePage />
          </AuthContext.Provider>
        </MemoryRouter>
      </ThemeProvider>,
    )

    await screen.findByRole('heading', { name: /your aptizaro account/i })
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(screen.getByRole('button', { name: /open profile menu/i }))
    const reloadedMenu = screen.getByRole('region', { name: /profile menu/i })
    const reloadToggle = within(reloadedMenu).getByRole('button', { name: /theme: light/i })
    await user.click(reloadToggle)

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('keeps the avatar visible while hiding avatar/name edit controls until Edit profile mode', async () => {
    const user = userEvent.setup()

    const { container } = render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthContext.Provider value={makeAuthValue(mockUser)}>
            <ProfilePage />
          </AuthContext.Provider>
        </MemoryRouter>
      </ThemeProvider>,
    )

    await screen.findByRole('heading', { name: /your aptizaro account/i })

    // Current avatar stays visible in normal view
    const visibleAvatar = container.querySelector('[data-avatar-id="az-avatar-02"]')
    expect(visibleAvatar).not.toBeNull()

    // Editing controls are hidden by default
    expect(
      screen.queryByRole('radiogroup', { name: /choose profile avatar/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save profile/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/display name/i)).not.toBeInTheDocument()

    // Enter Edit profile mode
    await user.click(screen.getByRole('button', { name: /edit profile/i }))

    const avatarGroup = screen.getByRole('radiogroup', { name: /choose profile avatar/i })
    const avatarOptions = within(avatarGroup).getAllByRole('radio')
    expect(avatarOptions).toHaveLength(30)
    expect(screen.getByLabelText(/display name/i)).toHaveValue('Aarav Rao')

    // Pick another avatar and cancel -> discards draft & hides controls
    await user.click(avatarOptions[4]!)
    await user.click(screen.getByRole('button', { name: /cancel/i }))

    expect(hoisted.updateMyProfile).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('radiogroup', { name: /choose profile avatar/i }),
    ).not.toBeInTheDocument()
    expect(container.querySelector('[data-avatar-id="az-avatar-02"]')).not.toBeNull()

    // Enter Edit profile mode again, update avatar + name, and Save profile
    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    const freshGroup = screen.getByRole('radiogroup', { name: /choose profile avatar/i })
    const fifthAvatar = within(freshGroup).getAllByRole('radio')[4]!
    await user.click(fifthAvatar)
    const nameInput = screen.getByLabelText(/display name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'AaravUpdated')

    await user.click(screen.getByRole('button', { name: /save profile/i }))

    await waitFor(() => {
      expect(hoisted.updateMyProfile).toHaveBeenCalledWith('user-profile-1', {
        display_name: 'AaravUpdated',
        avatar_url: 'aptizaro:avatar:az-avatar-05',
      })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('radiogroup', { name: /choose profile avatar/i }),
      ).not.toBeInTheDocument()
    })
    expect(container.querySelector('[data-avatar-id="az-avatar-05"]')).not.toBeNull()
  })

  it('syncs Google profile photo by default, respects manual built-in selection, allows restoring Google photo, and falls back on broken images', async () => {
    const user = userEvent.setup()
    const googlePhotoUrl = 'https://lh3.googleusercontent.com/a/default-user=s96-c'
    const googleUser = {
      id: 'user-google-1',
      email: 'google-player@example.com',
      user_metadata: {
        full_name: 'Google Player',
        picture: googlePhotoUrl,
      },
      app_metadata: { provider: 'google', providers: ['google'] },
    } as unknown as User

    hoisted.profile = {
      id: 'user-google-1',
      display_name: 'Google Player',
      avatar_url: null,
      created_at: '2026-12-10T10:00:00.000Z',
      updated_at: '2026-12-10T10:00:00.000Z',
      current_streak: 0,
      longest_streak: 0,
      last_activity_date: null,
      streak_timezone: 'Asia/Kolkata',
    }

    const { unmount } = render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthContext.Provider value={makeAuthValue(googleUser)}>
            <Navbar />
            <ProfilePage />
          </AuthContext.Provider>
        </MemoryRouter>
      </ThemeProvider>,
    )

    await screen.findByText(/avatar: google profile photo/i)

    // Automatically synced Google photo URL to profiles.avatar_url
    await waitFor(() => {
      expect(hoisted.updateMyProfile).toHaveBeenCalledWith('user-google-1', {
        avatar_url: googlePhotoUrl,
      })
    })

    // Both Navbar and ProfilePage render the Google photo <img>
    const imgs = screen.getAllByRole('img', { name: /google player avatar/i })
    expect(imgs.some((el) => el.querySelector('img')?.getAttribute('src') === googlePhotoUrl)).toBe(
      true,
    )

    // Broken image falls back cleanly to built-in SVG
    const profileImg = screen
      .getByRole('img', { name: /google player avatar/i })
      .querySelector('img')!
    fireEvent.error(profileImg)
    expect(
      screen.getByRole('img', { name: /google player avatar/i }).getAttribute('data-avatar-source'),
    ).toBe('builtin')

    // Switch manually to a built-in avatar
    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    expect(screen.getByRole('button', { name: /using google photo/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const avatarGroup = screen.getByRole('radiogroup', { name: /choose profile avatar/i })
    await user.click(within(avatarGroup).getAllByRole('radio')[0]!)
    await user.click(screen.getByRole('button', { name: /save profile/i }))

    await waitFor(() => {
      expect(hoisted.updateMyProfile).toHaveBeenCalledWith('user-google-1', {
        display_name: 'Google Player',
        avatar_url: 'aptizaro:avatar:az-avatar-01',
      })
    })
    unmount()

    // Re-mounting after login must NOT overwrite the manually selected built-in avatar
    hoisted.updateMyProfile.mockClear()
    render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthContext.Provider value={makeAuthValue(googleUser)}>
            <ProfilePage />
          </AuthContext.Provider>
        </MemoryRouter>
      </ThemeProvider>,
    )

    await screen.findByText(/avatar: apex prism/i)
    expect(hoisted.updateMyProfile).not.toHaveBeenCalled()

    // User can restore Google photo anytime from Edit profile
    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    await user.click(screen.getByRole('button', { name: /use google photo/i }))
    await user.click(screen.getByRole('button', { name: /save profile/i }))

    await waitFor(() => {
      expect(hoisted.updateMyProfile).toHaveBeenCalledWith('user-google-1', {
        display_name: 'Google Player',
        avatar_url: googlePhotoUrl,
      })
    })

    // URL sanitization rejects non-HTTPS URLs
    expect(sanitizeExternalAvatarUrl('javascript:alert(1)')).toBeNull()
    expect(sanitizeExternalAvatarUrl('http://example.com/photo.jpg')).toBeNull()
    expect(sanitizeExternalAvatarUrl(googlePhotoUrl)).toBe(googlePhotoUrl)

    // Direct UserAvatar fallback check
    render(<UserAvatar avatar={APTI_AVATARS[0]!} photoUrl={null} label="Fallback check" />)
    expect(screen.getByRole('img', { name: 'Fallback check' })).toHaveAttribute(
      'data-avatar-source',
      'builtin',
    )
  })
})
