import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session, User } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Navbar } from '@/components/layout/Navbar'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { APTI_AVATARS, sanitizeExternalAvatarUrl } from '@/features/profile/avatars'
import {
  extractGoogleAvatarUrl,
  resolveAuthenticatedUserIdentity,
} from '@/features/profile/identity'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ThemeProvider } from '@/features/theme/ThemeContext'
import type { Profile } from '@/lib/database.types'

type AuthListener = (event: string, session: Session | null) => void

const hoisted = vi.hoisted(() => {
  let currentSession: Session | null = null
  let latestServerUser: User | null = null
  let latestIdentities: unknown[] = []
  let authListeners: AuthListener[] = []
  let currentProfile: Profile | null = null

  const getSession = vi.fn(async () => ({
    data: { session: currentSession },
    error: null,
  }))

  const getUser = vi.fn(async () => ({
    data: { user: latestServerUser },
    error: latestServerUser ? null : new Error('No authenticated user'),
  }))

  const refreshSession = vi.fn(async () => ({
    data: { session: currentSession, user: latestServerUser },
    error: null,
  }))

  const getUserIdentities = vi.fn(async () => ({
    data: { identities: latestIdentities },
    error: null,
  }))

  const signInWithOAuth = vi.fn(async () => ({
    data: { url: 'https://accounts.google.com/o/oauth2' },
    error: null,
  }))
  const signOut = vi.fn(async () => {
    currentSession = null
    latestServerUser = null
    for (const listener of authListeners) {
      listener('SIGNED_OUT', null)
    }
    return { error: null }
  })

  const onAuthStateChange = vi.fn((cb: AuthListener) => {
    authListeners.push(cb)
    return {
      data: {
        subscription: {
          unsubscribe: () => {
            authListeners = authListeners.filter((item) => item !== cb)
          },
        },
      },
    }
  })

  const getMyProfile = vi.fn(async () => currentProfile)
  const updateMyProfile = vi.fn(
    async (
      _userId: string,
      updates: {
        display_name?: string | null
        avatar_url?: string | null
        avatar_source?: 'default' | 'custom' | 'google'
      },
    ) => {
      currentProfile = {
        ...(currentProfile ?? {
          id: latestServerUser?.id ?? 'unknown',
          display_name: null,
          avatar_url: null,
          avatar_source: 'default',
          current_streak: 0,
          longest_streak: 0,
          last_activity_date: null,
          streak_timezone: 'Asia/Kolkata',
          created_at: '2026-12-10T00:00:00.000Z',
          updated_at: '2026-12-10T00:00:00.000Z',
        }),
        ...(updates.display_name !== undefined ? { display_name: updates.display_name } : {}),
        ...(updates.avatar_url !== undefined ? { avatar_url: updates.avatar_url } : {}),
        ...(updates.avatar_source !== undefined ? { avatar_source: updates.avatar_source } : {}),
        updated_at: '2026-12-19T05:00:00.000Z',
      }
      return currentProfile
    },
  )

  return {
    setSessionState: (
      session: Session | null,
      serverUser: User | null,
      identities: unknown[] = [],
    ) => {
      currentSession = session
      latestServerUser = serverUser
      latestIdentities = identities
    },
    setServerUser: (serverUser: User | null, identities: unknown[] = []) => {
      latestServerUser = serverUser
      latestIdentities = identities
    },
    emitAuthEvent: (event: string, nextSession: Session | null) => {
      currentSession = nextSession
      for (const listener of authListeners) {
        listener(event, nextSession)
      }
    },
    setProfile: (profile: Profile | null) => {
      currentProfile = profile
    },
    mockSupabase: {
      auth: {
        getSession,
        getUser,
        refreshSession,
        getUserIdentities,
        signInWithOAuth,
        signOut,
        onAuthStateChange,
      },
    },
    getUser,
    getUserIdentities,
    signInWithOAuth,
    signOut,
    getMyProfile,
    updateMyProfile,
  }
})

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabaseConfigError: null,
  supabase: hoisted.mockSupabase,
  requireSupabase: () => hoisted.mockSupabase,
}))

vi.mock('@/features/profile/profileService', () => ({
  getMyProfile: () => hoisted.getMyProfile(),
  updateMyProfile: (
    userId: string,
    updates: {
      display_name?: string | null
      avatar_url?: string | null
      avatar_source?: 'default' | 'custom' | 'google'
    },
  ) => hoisted.updateMyProfile(userId, updates),
}))

vi.mock('@/features/games/services/userGameStatsService', () => ({
  STREAK_UPDATED_EVENT: 'aptizaro:streak-updated',
  getMyGameStats: vi.fn().mockResolvedValue([]),
}))

describe('Google OAuth profile photo detection, refresh synchronization & account switching', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hoisted.setSessionState(null, null, [])
    hoisted.setProfile(null)
  })

  it('extracts valid HTTPS Google photos across avatar_url, picture, identities, and multi-identity accounts while rejecting unsafe or email values', () => {
    const validAvatarUrl = 'https://lh3.googleusercontent.com/a/avatar-user-1=s96-c'
    const validPictureUrl = 'https://lh5.googleusercontent.com/a-/picture-user-2=s128-c'
    const validIdentityOnlyUrl = 'https://lh4.googleusercontent.com/a/identity-only-3=s96-c'

    // 1. Google account with user_metadata.avatar_url
    const withAvatarUrl = {
      id: 'g-1',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { avatar_url: validAvatarUrl },
    } as unknown as User
    expect(extractGoogleAvatarUrl(withAvatarUrl)).toBe(validAvatarUrl)

    // 2. Google account with user_metadata.picture
    const withPicture = {
      id: 'g-2',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { picture: validPictureUrl },
    } as unknown as User
    expect(extractGoogleAvatarUrl(withPicture)).toBe(validPictureUrl)

    // 3. Google photo available only in identities[].identity_data
    const identityOnly = {
      id: 'g-3',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { full_name: 'Identity Only User' },
      identities: [
        {
          id: 'id-google-3',
          user_id: 'g-3',
          provider: 'google',
          identity_data: { picture: validIdentityOnlyUrl, email: 'user@gmail.com' },
        },
      ],
    } as unknown as User
    expect(extractGoogleAvatarUrl(identityOnly)).toBe(validIdentityOnlyUrl)

    // 4. Multiple linked identities: select Google identity instead of unrelated provider photo
    const githubPhoto = 'https://avatars.githubusercontent.com/u/99999?v=4'
    const multiIdentity = {
      id: 'g-4',
      app_metadata: { provider: 'github', providers: ['github', 'google'] },
      user_metadata: { avatar_url: githubPhoto },
      identities: [
        {
          id: 'id-github',
          user_id: 'g-4',
          provider: 'github',
          identity_data: { avatar_url: githubPhoto },
        },
        {
          id: 'id-google',
          user_id: 'g-4',
          provider: 'google',
          identity_data: { avatar_url: validAvatarUrl },
        },
      ],
    } as unknown as User
    expect(extractGoogleAvatarUrl(multiIdentity)).toBe(validAvatarUrl)

    // Multiple linked identities where Google identity has no photo must NOT steal GitHub photo
    const multiNoGooglePhoto = {
      id: 'g-4b',
      app_metadata: { provider: 'github', providers: ['github', 'google'] },
      user_metadata: { avatar_url: githubPhoto },
      identities: [
        {
          id: 'id-github',
          user_id: 'g-4b',
          provider: 'github',
          identity_data: { avatar_url: githubPhoto },
        },
        {
          id: 'id-google',
          user_id: 'g-4b',
          provider: 'google',
          identity_data: { email: 'nogphoto@gmail.com' },
        },
      ],
    } as unknown as User
    expect(extractGoogleAvatarUrl(multiNoGooglePhoto)).toBeNull()

    // 5 & 6. Missing Google photo, email/display name confusion, HTTP, malformed, or credentials rejected
    const invalidFieldsUser = {
      id: 'g-5',
      email: 'student@gmail.com',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: {
        avatar_url: 'http://lh3.googleusercontent.com/a/insecure=s96-c',
        picture: 'student@gmail.com',
        photo_url: 'not a valid url',
      },
      identities: [
        {
          id: 'id-g-5',
          user_id: 'g-5',
          provider: 'google',
          identity_data: {
            avatar_url: 'javascript:alert(1)',
            picture: 'https://user:pass@lh3.googleusercontent.com/a/bad',
            image: 'https://lh3.googleusercontent.com/',
          },
        },
      ],
    } as unknown as User
    expect(extractGoogleAvatarUrl(invalidFieldsUser)).toBeNull()

    // Email/password user never extracts Google photo
    const emailUser = {
      id: 'e-1',
      email: 'email@example.com',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: { display_name: 'Email User' },
    } as unknown as User
    expect(extractGoogleAvatarUrl(emailUser)).toBeNull()
    const emailIdentity = resolveAuthenticatedUserIdentity(emailUser, null)
    expect(emailIdentity.avatarSource).toBe('default')
    expect(emailIdentity.avatar.photoUrl).toBeNull()

    // Sanitizer checks
    expect(sanitizeExternalAvatarUrl('http://lh3.googleusercontent.com/a/x')).toBeNull()
    expect(sanitizeExternalAvatarUrl('data:image/png;base64,AAAA')).toBeNull()
    expect(sanitizeExternalAvatarUrl('https://lh6.ggpht.com/a/valid=s96-c')).toBe(
      'https://lh6.ggpht.com/a/valid=s96-c',
    )
  })

  it('renders loading-safe geometric fallback before photo loads, handles load failure without retry loops, and retries cleanly', () => {
    const validPhoto = 'https://lh3.googleusercontent.com/a/load-test=s96-c'
    const onLoad = vi.fn()
    const onError = vi.fn()

    const { rerender } = render(
      <UserAvatar
        avatar={APTI_AVATARS[0]!}
        photoUrl={validPhoto}
        photoRetryKey={0}
        label="Test Avatar"
        onPhotoLoad={onLoad}
        onPhotoError={onError}
      />,
    )

    const wrapper = screen.getByRole('img', { name: 'Test Avatar' })
    const svg = wrapper.querySelector('svg')!
    const img = wrapper.querySelector('img')!

    // While image is loading: geometric SVG underlay is visible (not opacity-0) and <img> is hidden (opacity-0)
    expect(wrapper).toHaveAttribute('data-avatar-source', 'photo')
    expect(svg.getAttribute('class')).toContain('opacity-100')
    expect(img.getAttribute('class')).toContain('opacity-0')

    // On successful load: <img> fades in and underlay hides cleanly
    fireEvent.load(img)
    expect(onLoad).toHaveBeenCalledWith(validPhoto)
    expect(img.getAttribute('class')).toContain('opacity-100')
    expect(svg.getAttribute('class')).toContain('opacity-0')

    // On image error: switches cleanly to built-in SVG without further image requests
    fireEvent.error(img)
    expect(onError).toHaveBeenCalledWith(validPhoto)
    expect(wrapper).toHaveAttribute('data-avatar-source', 'builtin')
    expect(wrapper.querySelector('img')).toBeNull()

    // Incrementing photoRetryKey retries once without infinite loops
    rerender(
      <UserAvatar
        avatar={APTI_AVATARS[0]!}
        photoUrl={validPhoto}
        photoRetryKey={1}
        label="Test Avatar"
        onPhotoLoad={onLoad}
        onPhotoError={onError}
      />,
    )
    const retriedImg = screen.getByRole('img', { name: 'Test Avatar' }).querySelector('img')
    expect(retriedImg?.getAttribute('src')).toBe(validPhoto)
  })

  it('refreshes updated Google photo from getUser/getUserIdentities, syncs Navbar and ProfilePage, and isolates switched accounts', async () => {
    const user = userEvent.setup()
    const oldPhoto = 'https://lh3.googleusercontent.com/a/old-photo=s96-c'
    const newPhoto = 'https://lh3.googleusercontent.com/a/new-updated-photo=s96-c'
    const secondAccountPhoto = 'https://lh3.googleusercontent.com/a/second-account=s96-c'

    const initialGoogleUser = {
      id: 'google-sync-user-1',
      email: 'sync-user@gmail.com',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { full_name: 'Sync Student', avatar_url: oldPhoto },
    } as unknown as User

    const updatedGoogleUserWithIdentities = {
      id: 'google-sync-user-1',
      email: 'sync-user@gmail.com',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { full_name: 'Sync Student' },
      identities: [],
    } as unknown as User

    const freshIdentities = [
      {
        id: 'ident-google-1',
        user_id: 'google-sync-user-1',
        provider: 'google',
        identity_data: { picture: newPhoto },
      },
    ]

    hoisted.setSessionState(
      { user: initialGoogleUser, access_token: 'tok-1' } as unknown as Session,
      initialGoogleUser,
      [],
    )
    hoisted.setProfile({
      id: initialGoogleUser.id,
      display_name: 'Sync Student',
      avatar_url: oldPhoto,
      avatar_source: 'google',
      current_streak: 2,
      longest_streak: 5,
      last_activity_date: '2026-12-18',
      streak_timezone: 'Asia/Kolkata',
      created_at: '2026-12-10T00:00:00.000Z',
      updated_at: '2026-12-10T00:00:00.000Z',
    })

    render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthProvider>
            <Navbar />
            <ProfilePage />
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>,
    )

    // Both Navbar and ProfilePage initially display oldPhoto consistently
    await waitFor(() => {
      const imgs = screen
        .getAllByRole('img', { name: /sync student avatar/i })
        .map((node) => node.querySelector('img')?.getAttribute('src'))
      expect(imgs.length).toBeGreaterThanOrEqual(1)
      expect(imgs.every((src) => src === oldPhoto)).toBe(true)
    })

    // Simulate user updating Google photo on Google and clicking Refresh Google photo
    hoisted.setServerUser(updatedGoogleUserWithIdentities, freshIdentities)

    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    await user.click(screen.getByRole('button', { name: /refresh google photo/i }))

    expect(await screen.findByText(/google profile photo refreshed\./i)).toBeInTheDocument()
    expect(hoisted.getUserIdentities).toHaveBeenCalled()
    expect(hoisted.signInWithOAuth).not.toHaveBeenCalled()

    // Navbar and ProfilePage both synchronize to newPhoto without sign-out/re-auth
    await waitFor(() => {
      const srcs = screen
        .getAllByRole('img', { name: /sync student avatar/i })
        .map((node) => node.querySelector('img')?.getAttribute('src'))
      expect(srcs.length).toBeGreaterThanOrEqual(1)
      expect(srcs.every((src) => src === newPhoto)).toBe(true)
    })

    // Simulate Google image CDN failure on ProfilePage + Navbar, then verify Retry retries BOTH cleanly
    const allImgs = screen
      .getAllByRole('img', { name: /sync student avatar/i })
      .map((node) => node.querySelector('img')!)
    for (const imgEl of allImgs) {
      fireEvent.error(imgEl)
    }

    await user.click(screen.getByRole('button', { name: /retry google photo/i }))
    await waitFor(() => {
      const retried = screen
        .getAllByRole('img', { name: /sync student avatar/i })
        .map((node) => node.querySelector('img')?.getAttribute('src'))
      expect(retried.every((src) => src === newPhoto)).toBe(true)
    })

    // Account switch: replace session & profile with a different Google account -> previous photo/edit state cleared
    const secondUser = {
      id: 'google-sync-user-2',
      email: 'other-student@gmail.com',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { full_name: 'Other Student', picture: secondAccountPhoto },
      identities: [
        {
          id: 'ident-google-2',
          user_id: 'google-sync-user-2',
          provider: 'google',
          identity_data: { picture: secondAccountPhoto },
        },
      ],
    } as unknown as User

    hoisted.setServerUser(secondUser, secondUser.identities as unknown[])
    hoisted.setProfile({
      id: secondUser.id,
      display_name: 'Other Student',
      avatar_url: secondAccountPhoto,
      avatar_source: 'google',
      current_streak: 0,
      longest_streak: 0,
      last_activity_date: null,
      streak_timezone: 'Asia/Kolkata',
      created_at: '2026-12-19T00:00:00.000Z',
      updated_at: '2026-12-19T00:00:00.000Z',
    })

    hoisted.emitAuthEvent('SIGNED_IN', {
      user: secondUser,
      access_token: 'tok-2',
    } as unknown as Session)

    await waitFor(() => {
      expect(screen.getByText('other-student@gmail.com')).toBeInTheDocument()
      const imgs = screen
        .getAllByRole('img', { name: /other student avatar/i })
        .map((node) => node.querySelector('img')?.getAttribute('src'))
      expect(imgs.length).toBeGreaterThanOrEqual(1)
      expect(imgs.every((src) => src === secondAccountPhoto)).toBe(true)
    })

    // Previous account's edit form and photo URL must NOT remain mounted
    expect(screen.queryByRole('button', { name: /save profile/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/sync-user@gmail\.com/i)).not.toBeInTheDocument()
  })
})
