import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { GeoSudokuGame } from '@/features/games/engines/geo-sudoku/GeoSudokuGame'
import { GridChallengeGame } from '@/features/games/engines/grid-challenge/GridChallengeGame'
import { MotionChallengeGame } from '@/features/games/engines/motion-challenge/MotionChallengeGame'
import { QueensChallengeGame } from '@/features/games/engines/queens-challenge/QueensChallengeGame'
import { SwitchChallengeGame } from '@/features/games/engines/switch-challenge/SwitchChallengeGame'
import * as userGameStatsService from '@/features/games/services/userGameStatsService'
import { toStoredAvatarUrl } from '@/features/profile/avatars'
import { GameStreakCelebration } from '@/features/streaks/GameStreakCelebration'
import { buildStreakCelebration } from '@/features/streaks/streakUtils'
import type { Profile, RecordCompletedGameStatRow, UserGameStat } from '@/lib/database.types'

const hoisted = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  getMyGameStats: vi.fn(),
}))

vi.mock('@/features/profile/profileService', () => ({
  getMyProfile: hoisted.getMyProfile,
  updateMyProfile: hoisted.updateMyProfile,
}))

vi.mock('@/features/games/services/userGameStatsService', async (importOriginal) => {
  const actual = await importOriginal<typeof userGameStatsService>()
  return {
    ...actual,
    getMyGameStats: hoisted.getMyGameStats,
  }
})

function createTestUser(overrides: Partial<User> = {}): User {
  return {
    id: 'streak-user-1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'streak.tester@example.com',
    created_at: '2026-12-01T00:00:00Z',
    app_metadata: {},
    user_metadata: { display_name: 'Riya Patel' },
    ...overrides,
  }
}

function makeAuthValue(user: User | null): AuthContextValue {
  return {
    session: user ? ({ user } as Session) : null,
    user,
    loading: false,
    isRecoverySession: false,
    isConfigured: true,
    configError: null,
    signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
    signUpWithEmail: vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: false }),
    signInWithGoogle: vi.fn().mockResolvedValue({ error: null }),
    switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
    refreshUser: vi.fn().mockResolvedValue(user),
    sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
    updatePassword: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
}

function renderWithRoutes(initialEntry: string, user: User | null) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [initialEntry] })
  return render(
    <AuthContext.Provider value={makeAuthValue(user)}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
}

describe('Daily Streak System UI & Integration', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T07:00:00.000Z'))
    hoisted.getMyProfile.mockReset()
    hoisted.updateMyProfile.mockReset()
    hoisted.getMyGameStats.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders Navbar flame pill & popover cleanly, updates from server-confirmed streak events, and handles Escape', async () => {
    const user = userEvent.setup()
    const fakeUser = createTestUser()
    const profile: Profile = {
      id: fakeUser.id,
      display_name: 'Riya Patel',
      avatar_url: toStoredAvatarUrl('az-avatar-04'),
      current_streak: 4,
      longest_streak: 9,
      last_activity_date: '2026-12-15',
      streak_timezone: 'Asia/Kolkata',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-15T18:00:00Z',
    }
    hoisted.getMyProfile.mockResolvedValue(profile)
    hoisted.getMyGameStats.mockResolvedValue([])

    renderWithRoutes('/', fakeUser)

    const streakTrigger = await screen.findByRole('button', { name: /daily streak: 4 days/i })
    expect(within(streakTrigger).getByTestId('navbar-streak-count')).toHaveTextContent('4')

    await user.click(streakTrigger)
    const popover = screen.getByRole('region', { name: /daily streak summary/i })
    expect(within(popover).getAllByText('4 days').length).toBeGreaterThanOrEqual(1)
    expect(within(popover).getByText('9 days')).toBeInTheDocument()
    expect(within(popover).getByText(/play today to extend/i)).toBeInTheDocument()

    // Server-confirmed completion updates Navbar immediately
    const confirmedRow: RecordCompletedGameStatRow = {
      id: 'stat-1',
      user_id: fakeUser.id,
      game_id: 'motion-challenge',
      games_played: 3,
      last_completion_time_seconds: 360,
      last_played_at: '2026-12-16T07:05:00.000Z',
      updated_at: '2026-12-16T07:05:00.000Z',
      current_streak: 2,
      longest_streak: 2,
      last_activity_date: '2026-12-16',
      overall_current_streak: 5,
      overall_longest_streak: 9,
      overall_last_activity_date: '2026-12-16',
      overall_streak_extended: true,
      game_streak_extended: true,
      streak_activity_date: '2026-12-16',
    }

    act(() => {
      userGameStatsService.notifyStreakUpdated(confirmedRow)
    })

    expect(screen.getByTestId('navbar-streak-count')).toHaveTextContent('5')
    expect(within(popover).getByText('Done today')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: /daily streak summary/i })).not.toBeInTheDocument()
  })

  it('shows Daily Streaks section on ProfilePage with overall metrics and all five playable games independently', async () => {
    const fakeUser = createTestUser()
    const profile: Profile = {
      id: fakeUser.id,
      display_name: 'Riya Patel',
      avatar_url: null,
      current_streak: 6,
      longest_streak: 10,
      last_activity_date: '2026-12-16',
      streak_timezone: 'Asia/Kolkata',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-16T07:00:00Z',
    }
    const gameStats: UserGameStat[] = [
      {
        id: 'st-m',
        user_id: fakeUser.id,
        game_id: 'motion-challenge',
        games_played: 4,
        last_completion_time_seconds: 360,
        last_played_at: '2026-12-16T06:00:00.000Z',
        updated_at: '2026-12-16T06:00:00.000Z',
        current_streak: 2,
        longest_streak: 5,
        last_activity_date: '2026-12-16',
      },
      {
        id: 'st-q',
        user_id: fakeUser.id,
        game_id: 'queens-challenge',
        games_played: 9,
        last_completion_time_seconds: 88,
        last_played_at: '2026-12-12T10:00:00.000Z',
        updated_at: '2026-12-12T10:00:00.000Z',
        current_streak: 4,
        longest_streak: 4,
        last_activity_date: '2026-12-12',
      },
    ]

    hoisted.getMyProfile.mockResolvedValue(profile)
    hoisted.getMyGameStats.mockResolvedValue(gameStats)

    renderWithRoutes('/profile', fakeUser)

    expect(
      await screen.findByRole('heading', { level: 2, name: /daily streaks/i }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByTestId('profile-overall-current-streak')).toHaveTextContent('6 days')
    })
    expect(screen.getByTestId('profile-overall-longest-streak')).toHaveTextContent('10 days')
    expect(screen.getByTestId('profile-overall-last-activity')).toHaveTextContent('Today')

    const motionRow = screen.getByTestId('profile-game-streak-motion-challenge')
    expect(motionRow).toHaveAttribute('href', '/games/motion-challenge')
    await waitFor(() => {
      expect(motionRow).toHaveTextContent('Current: 2 days')
    })
    expect(motionRow).toHaveTextContent('Longest: 5 days')
    expect(motionRow).toHaveTextContent('Last activity: Today')

    // Queens last played Dec 12 (4 days ago on Dec 16) -> effective current streak displays 0 while longest preserves 4 days
    const queensRow = screen.getByTestId('profile-game-streak-queens-challenge')
    expect(queensRow).toHaveAttribute('href', '/games/queens-challenge')
    expect(queensRow).toHaveTextContent('Current: 0 days')
    expect(queensRow).toHaveTextContent('Longest: 4 days')
    expect(queensRow).toHaveTextContent('12 Dec 2026')

    // Never-played playable games show cleanly and link directly to each game
    for (const slug of ['geo-sudoku', 'switch-challenge', 'grid-challenge']) {
      const row = screen.getByTestId(`profile-game-streak-${slug}`)
      expect(row).toHaveAttribute('href', `/games/${slug}`)
      expect(row).toHaveTextContent('Current: 0 days')
      expect(row).toHaveTextContent('Not played yet')
    }
  })

  it('displays game-specific streaks (never substituting overall streak) on all five playable game start sections', async () => {
    const fakeUser = createTestUser()
    const profile: Profile = {
      id: fakeUser.id,
      display_name: 'Riya Patel',
      avatar_url: null,
      current_streak: 12,
      longest_streak: 15,
      last_activity_date: '2026-12-16',
      streak_timezone: 'Asia/Kolkata',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-16T07:00:00Z',
    }
    const gameStats: UserGameStat[] = [
      {
        id: 'st-geo',
        user_id: fakeUser.id,
        game_id: 'geo-sudoku',
        games_played: 3,
        last_completion_time_seconds: 360,
        last_played_at: '2026-12-15T10:00:00.000Z',
        updated_at: '2026-12-15T10:00:00.000Z',
        current_streak: 2,
        longest_streak: 3,
        last_activity_date: '2026-12-15',
      },
    ]

    hoisted.getMyProfile.mockResolvedValue(profile)
    hoisted.getMyGameStats.mockResolvedValue(gameStats)

    const authVal = makeAuthValue(fakeUser)
    const components = [
      { slug: 'motion-challenge', el: <MotionChallengeGame />, expectedCurrent: '0 days' },
      { slug: 'geo-sudoku', el: <GeoSudokuGame />, expectedCurrent: '2 days' },
      { slug: 'switch-challenge', el: <SwitchChallengeGame />, expectedCurrent: '0 days' },
      { slug: 'grid-challenge', el: <GridChallengeGame />, expectedCurrent: '0 days' },
      { slug: 'queens-challenge', el: <QueensChallengeGame />, expectedCurrent: '0 days' },
    ] as const

    for (const item of components) {
      const { unmount } = render(
        <MemoryRouter>
          <AuthContext.Provider value={authVal}>{item.el}</AuthContext.Provider>
        </MemoryRouter>,
      )

      const banner = await screen.findByTestId(`game-start-streak-${item.slug}`)
      await waitFor(() => {
        expect(banner).toHaveTextContent(item.expectedCurrent)
      })
      // Overall streak (12 days / 15 days) must NEVER leak onto a game's own start streak card
      expect(banner).not.toHaveTextContent('12 days')
      expect(banner).not.toHaveTextContent('15 days')
      unmount()
    }
  })

  it('shows completion streak celebration only when server confirms streak extension and suppresses same-day repeats', () => {
    const milestoneDayRow: RecordCompletedGameStatRow = {
      id: 'st-1',
      user_id: 'u-1',
      game_id: 'grid-challenge',
      games_played: 7,
      last_completion_time_seconds: 360,
      last_played_at: '2026-12-16T09:00:00.000Z',
      updated_at: '2026-12-16T09:00:00.000Z',
      current_streak: 3,
      longest_streak: 3,
      last_activity_date: '2026-12-16',
      overall_current_streak: 7,
      overall_longest_streak: 7,
      overall_last_activity_date: '2026-12-16',
      overall_streak_extended: true,
      game_streak_extended: true,
      streak_activity_date: '2026-12-16',
    }

    const firstCelebration = buildStreakCelebration(milestoneDayRow, 'Grid Challenge')
    const { rerender } = render(<GameStreakCelebration celebration={firstCelebration} />)

    const celebrationEl = screen.getByTestId('game-streak-celebration')
    expect(celebrationEl).toHaveTextContent('Overall Streak: 7 days')
    expect(celebrationEl).toHaveTextContent('7-day milestone')

    // Replaying the same game later the same day: neither streak extended -> no repeated celebration
    const sameDayRepeat = buildStreakCelebration(
      {
        ...milestoneDayRow,
        overall_streak_extended: false,
        game_streak_extended: false,
      },
      'Grid Challenge',
    )
    expect(sameDayRepeat).toBeNull()
    rerender(<GameStreakCelebration celebration={sameDayRepeat} />)
    expect(screen.queryByTestId('game-streak-celebration')).not.toBeInTheDocument()
  })

  it('keeps mobile navbar compact with streak control usable at narrow viewport widths', async () => {
    const originalInnerWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 375 })
    fireEvent(window, new Event('resize'))

    const fakeUser = createTestUser()
    hoisted.getMyProfile.mockResolvedValue({
      id: fakeUser.id,
      display_name: 'Riya',
      avatar_url: null,
      current_streak: 2,
      longest_streak: 2,
      last_activity_date: '2026-12-16',
      streak_timezone: 'Asia/Kolkata',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-16T07:00:00Z',
    } satisfies Profile)
    hoisted.getMyGameStats.mockResolvedValue([])

    renderWithRoutes('/', fakeUser)

    const streakTrigger = await screen.findByRole('button', { name: /daily streak: 2 days/i })
    expect(streakTrigger).toBeVisible()

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    })
  })

  it('waits for server confirmation before showing celebration after completion and does not celebrate while RPC is pending', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T07:00:00.000Z'))

    let resolveRpc!: (val: userGameStatsService.RecordCompletedGameStatResult) => void
    const pendingRpc = new Promise<userGameStatsService.RecordCompletedGameStatResult>(
      (resolve) => {
        resolveRpc = resolve
      },
    )
    vi.spyOn(userGameStatsService, 'recordCompletedGameStat').mockReturnValue(pendingRpc)

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue(createTestUser())}>
          <GeoSudokuGame />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.queryByTestId('game-streak-celebration')).not.toBeInTheDocument()

    // Expire the 6-minute run timer (STANDARD_RUN_DURATION_SECONDS = 360)
    act(() => {
      vi.advanceTimersByTime(360_000)
    })

    // While server RPC is still in flight, summary opens WITHOUT fake celebration
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByTestId('game-streak-celebration')).not.toBeInTheDocument()

    // Resolve server RPC with newly earned day
    await act(async () => {
      resolveRpc({
        saved: true,
        stat: {
          id: 'stat-geo-live',
          user_id: 'streak-user-1',
          game_id: 'geo-sudoku',
          games_played: 1,
          last_completion_time_seconds: 360,
          last_played_at: '2026-12-16T07:06:00.000Z',
          updated_at: '2026-12-16T07:06:00.000Z',
          current_streak: 1,
          longest_streak: 1,
          last_activity_date: '2026-12-16',
          overall_current_streak: 3,
          overall_longest_streak: 3,
          overall_last_activity_date: '2026-12-16',
          overall_streak_extended: true,
          game_streak_extended: true,
          streak_activity_date: '2026-12-16',
        },
      })
      await Promise.resolve()
    })

    const celebration = screen.getByTestId('game-streak-celebration')
    expect(celebration).toHaveTextContent('Overall Streak: 3 days')
    expect(celebration).toHaveTextContent('3-day milestone')
  })
})
