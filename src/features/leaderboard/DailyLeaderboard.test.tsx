import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import {
  notifyStreakUpdated,
  recordCompletedGameStat,
  resetUserGameStatsQueueForTests,
} from '@/features/games/services/userGameStatsService'
import { getDailyLeaderboard } from '@/features/leaderboard/dailyLeaderboardService'
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage'
import type { DailyLeaderboardEntry, Profile } from '@/lib/database.types'

interface StoredDailyAggregate {
  userId: string
  displayName: string
  avatarUrl: string | null
  activityDate: string
  gamesCompleted: number
  totalPoints: number
  lastCompletedAt: string
}

const hoisted = vi.hoisted(() => {
  const dailyRows: StoredDailyAggregate[] = []
  let activeUserId: string | null = 'player-me'
  let activeTimezone = 'Asia/Kolkata'
  let serverNowIso = '2026-12-16T09:00:00.000Z'
  let simulatePreMigration = false

  function getTodayKey(tz: string): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(serverNowIso))
  }

  const rpc = vi.fn(async (fnName: string, args: Record<string, unknown> = {}) => {
    if (!activeUserId) {
      return { data: null, error: new Error('Authentication required') }
    }

    if (fnName === 'get_daily_leaderboard') {
      if (simulatePreMigration) {
        return {
          data: null,
          error: {
            code: 'PGRST202',
            message:
              'Could not find the function public.get_daily_leaderboard(p_limit) in the schema cache',
          },
        }
      }

      // Shared daily leaderboard always evaluates against Asia/Kolkata
      const today = getTodayKey('Asia/Kolkata')
      const limit = typeof args.p_limit === 'number' ? args.p_limit : 50
      const sorted = dailyRows
        .filter((row) => row.activityDate === today && row.gamesCompleted > 0)
        .sort((a, b) => {
          if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
          const timeDiff = Date.parse(a.lastCompletedAt) - Date.parse(b.lastCompletedAt)
          if (timeDiff !== 0) return timeDiff
          return a.userId.localeCompare(b.userId)
        })
        .slice(0, limit)

      const entries: DailyLeaderboardEntry[] = sorted.map((row, index) => ({
        rank: index + 1,
        user_id: row.userId,
        display_name: row.displayName,
        avatar_url: row.avatarUrl,
        games_completed: row.gamesCompleted,
        total_points: row.totalPoints,
        last_completed_at: row.lastCompletedAt,
        activity_date: today,
        streak_timezone: 'Asia/Kolkata',
        is_current_user: row.userId === activeUserId,
      }))

      return { data: entries, error: null }
    }

    if (fnName === 'record_completed_game_stat') {
      if (simulatePreMigration && 'p_points_earned' in args) {
        return {
          data: null,
          error: {
            code: 'PGRST202',
            message:
              'Could not find the function public.record_completed_game_stat(p_completion_time_seconds, p_game_id, p_points_earned, p_round_token) in the schema cache',
          },
        }
      }

      const personalDate = getTodayKey(activeTimezone)
      const sharedLeaderboardDate = getTodayKey('Asia/Kolkata')
      const pts = typeof args.p_points_earned === 'number' ? args.p_points_earned : 0
      const maxPtsByGame: Record<string, number> = {
        'queens-challenge': 10,
        'grid-challenge': 500,
        'motion-challenge': 7710,
        'geo-sudoku': 5140,
        'switch-challenge': 4500,
      }
      const maxPts = maxPtsByGame[String(args.p_game_id)] ?? 1000
      if (pts < 0 || pts > maxPts) {
        return { data: null, error: { code: 'P0001', message: 'Points out of valid bounds' } }
      }

      const existing = dailyRows.find(
        (row) => row.userId === activeUserId && row.activityDate === sharedLeaderboardDate,
      )
      if (existing) {
        existing.gamesCompleted += 1
        existing.totalPoints += pts
        existing.lastCompletedAt = serverNowIso
      } else {
        dailyRows.push({
          userId: activeUserId,
          displayName: 'Me',
          avatarUrl: 'aptizaro:avatar:03',
          activityDate: sharedLeaderboardDate,
          gamesCompleted: 1,
          totalPoints: pts,
          lastCompletedAt: serverNowIso,
        })
      }

      return {
        data: [
          {
            id: 'stat-1',
            user_id: activeUserId,
            game_id: String(args.p_game_id),
            games_played: 1,
            last_completion_time_seconds:
              typeof args.p_completion_time_seconds === 'number'
                ? args.p_completion_time_seconds
                : null,
            last_played_at: serverNowIso,
            updated_at: serverNowIso,
            current_streak: 1,
            longest_streak: 1,
            last_activity_date: personalDate,
            overall_current_streak: 1,
            overall_longest_streak: 1,
            overall_last_activity_date: personalDate,
            overall_streak_extended: true,
            game_streak_extended: true,
            streak_activity_date: personalDate,
          },
        ],
        error: null,
      }
    }

    throw new Error(`Unexpected RPC: ${fnName}`)
  })

  const getUser = vi.fn(async () => ({
    data: {
      user: activeUserId ? ({ id: activeUserId } as User) : null,
    },
    error: null,
  }))

  return {
    dailyRows,
    rpc,
    getUser,
    setActiveUserId: (uid: string | null) => {
      activeUserId = uid
    },
    setActiveTimezone: (tz: string) => {
      activeTimezone = tz
    },
    setServerNowIso: (iso: string) => {
      serverNowIso = iso
    },
    setSimulatePreMigration: (val: boolean) => {
      simulatePreMigration = val
    },
    mockSupabase: {
      auth: { getUser },
      rpc,
      from: vi.fn(),
    },
  }
})

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: hoisted.mockSupabase,
  requireSupabase: () => hoisted.mockSupabase,
}))

vi.mock('@/features/profile/profileService', () => ({
  getMyProfile: vi.fn(async (userId: string): Promise<Profile | null> => ({
    id: userId,
    display_name: 'Ananya Sen',
    avatar_url: 'aptizaro:avatar:03',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-16T00:00:00.000Z',
    current_streak: 2,
    longest_streak: 4,
    last_activity_date: '2026-12-16',
    streak_timezone: 'Asia/Kolkata',
  })),
}))

function makeAuthValue(userId: string | null): AuthContextValue {
  const user = userId
    ? ({
        id: userId,
        email: `${userId}@aptizaro.test`,
        app_metadata: {},
        user_metadata: { display_name: 'Ananya Sen', avatar_url: 'aptizaro:avatar:03' },
        aud: 'authenticated',
        created_at: '2026-12-01T00:00:00.000Z',
      } as unknown as User)
    : null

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
    switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
    refreshUser: vi.fn().mockResolvedValue(user),
    sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
    updatePassword: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
}

describe('Daily Leaderboard (Today only) & Storage Optimization', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetUserGameStatsQueueForTests()
    hoisted.dailyRows.length = 0
    hoisted.setActiveUserId('player-me')
    hoisted.setActiveTimezone('Asia/Kolkata')
    hoisted.setServerNowIso('2026-12-16T09:00:00.000Z')
    hoisted.setSimulatePreMigration(false)
  })

  it('ranks today entries by total points DESC, earlier completion ASC, then user_id ASC without letting games completed affect rank, and resets on local day rollover', async () => {
    // Yesterday's entries must NOT appear in today's leaderboard
    hoisted.dailyRows.push({
      userId: 'yesterday-leader',
      displayName: 'Yesterday Leader',
      avatarUrl: 'aptizaro:avatar:01',
      activityDate: '2026-12-15',
      gamesCompleted: 12,
      totalPoints: 9999,
      lastCompletedAt: '2026-12-15T18:00:00.000Z',
    })

    // Today's players (Asia/Kolkata = 2026-12-16)
    hoisted.dailyRows.push(
      {
        userId: 'player-more-games-less-points',
        displayName: 'Player A',
        avatarUrl: 'aptizaro:avatar:02',
        activityDate: '2026-12-16',
        gamesCompleted: 13,
        totalPoints: 628,
        lastCompletedAt: '2026-12-16T07:30:00.000Z',
      },
      {
        userId: 'player-fewer-games-top-points',
        displayName: 'Player B',
        avatarUrl: 'aptizaro:avatar:06',
        activityDate: '2026-12-16',
        gamesCompleted: 5,
        totalPoints: 1129,
        lastCompletedAt: '2026-12-16T08:45:00.000Z',
      },
      {
        userId: 'player-me',
        displayName: 'Ananya Sen',
        avatarUrl: 'aptizaro:avatar:03',
        activityDate: '2026-12-16',
        gamesCompleted: 25,
        totalPoints: 999,
        lastCompletedAt: '2026-12-16T07:00:00.000Z',
      },
      {
        userId: 'player-1000-pts',
        displayName: 'Rohan Das',
        avatarUrl: 'aptizaro:avatar:04',
        activityDate: '2026-12-16',
        gamesCompleted: 1,
        totalPoints: 1000,
        lastCompletedAt: '2026-12-16T08:55:00.000Z',
      },
      {
        userId: 'player-tie-later',
        displayName: 'Kabir Mehta',
        avatarUrl: 'aptizaro:avatar:09',
        activityDate: '2026-12-16',
        gamesCompleted: 9,
        totalPoints: 900,
        lastCompletedAt: '2026-12-16T08:50:00.000Z',
      },
      {
        userId: 'player-tie-earlier-b',
        displayName: 'Neha Verma',
        avatarUrl: 'aptizaro:avatar:11',
        activityDate: '2026-12-16',
        gamesCompleted: 2,
        totalPoints: 900,
        lastCompletedAt: '2026-12-16T08:15:00.000Z',
      },
      {
        userId: 'player-tie-earlier-a',
        displayName: 'Aarav Rao',
        avatarUrl: 'aptizaro:avatar:10',
        activityDate: '2026-12-16',
        gamesCompleted: 1,
        totalPoints: 900,
        lastCompletedAt: '2026-12-16T08:15:00.000Z',
      },
      {
        userId: 'zero-completed',
        displayName: 'Incomplete User',
        avatarUrl: null,
        activityDate: '2026-12-16',
        gamesCompleted: 0,
        totalPoints: 500,
        lastCompletedAt: '2026-12-16T08:00:00.000Z',
      },
    )

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect((await screen.findAllByText('Ananya Sen')).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/daily · today only/i)).toBeInTheDocument()
    expect(screen.getByText(/today · wed, 16 dec 2026/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        (_content, node) =>
          node?.tagName === 'P' &&
          /ranked by 1\. total points, with earlier completion breaking exact ties\. games completed are displayed for information only and do not affect ranking\./i.test(
            node.textContent ?? '',
          ),
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(/client-reported \(unverified\)/i)).toBeInTheDocument()
    expect(screen.queryByText(/server-verified/i)).not.toBeInTheDocument()

    const podium = screen.getByRole('region', { name: /top 3 podium/i })
    const podiumCols = podium.querySelectorAll('[data-podium-rank]')
    expect(Array.from(podiumCols).map((el) => el.getAttribute('data-podium-rank'))).toEqual([
      '1',
      '2',
      '3',
    ])

    // Under podium avatars, only names are visible by default; points appear in PlayerPopover on hover/tap
    expect(within(podium).getByText('Player B')).toBeInTheDocument()
    expect(within(podium).getByText('Rohan Das')).toBeInTheDocument()
    expect(within(podium).getByText('Ananya Sen')).toBeInTheDocument()
    expect(within(podium).queryByText('1,129 pts')).not.toBeInTheDocument()

    // Hover/tap 1st place avatar shows PlayerPopover with points, level, rank, and games
    fireEvent.click(within(podium).getByRole('button', { name: /player b, rank #1/i }))
    expect(within(podium).getByText('1,129 pts')).toBeInTheDocument()
    expect(within(podium).getByText('5 games')).toBeInTheDocument()

    // FilterIconPopover replaces always-visible tabs
    const filterBtn = screen.getByRole('button', { name: /change time range/i })
    expect(filterBtn).toBeInTheDocument()
    fireEvent.click(filterBtn)
    expect(screen.getByRole('menu', { name: /time range options/i })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })

    const youCard = screen.getByRole('region', { name: /your leaderboard summary/i })
    expect(within(youCard).getByText('You')).toBeInTheDocument()
    expect(within(youCard).getByText('Your rank #3')).toBeInTheDocument()

    const list = screen.getByRole('list', { name: /today's rankings/i })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(4)

    // #4 & #5: 900 pts @ 08:15 tied on points & time -> user_id ASC ('player-tie-earlier-a' before 'player-tie-earlier-b')
    expect(within(items[0]!).getByText('#4')).toBeInTheDocument()
    expect(within(items[0]!).getByText('Aarav Rao')).toBeInTheDocument()
    expect(within(items[1]!).getByText('#5')).toBeInTheDocument()
    expect(within(items[1]!).getByText('Neha Verma')).toBeInTheDocument()

    // #6: Kabir Mehta (9 games, 900 pts @ 08:50 later than 08:15)
    expect(within(items[2]!).getByText('#6')).toBeInTheDocument()
    expect(within(items[2]!).getByText('Kabir Mehta')).toBeInTheDocument()

    // #7: Player A (13 games, 628 pts)
    expect(within(items[3]!).getByText('#7')).toBeInTheDocument()
    expect(within(items[3]!).getByText('Player A')).toBeInTheDocument()
    expect(within(items[3]!).getByText(/628 pts · 13 games/i)).toBeInTheDocument()

    // Yesterday & 0-completed entries are excluded
    expect(screen.queryByText('Yesterday Leader')).not.toBeInTheDocument()
    expect(screen.queryByText('Incomplete User')).not.toBeInTheDocument()

    // Advance UTC time past Asia/Kolkata midnight (18:35Z on Dec 16 == 00:05 IST on Dec 17)
    hoisted.setServerNowIso('2026-12-16T18:35:00.000Z')
    await act(async () => {
      notifyStreakUpdated({
        id: 'stat-1',
        user_id: 'player-me',
        game_id: 'motion-challenge',
        games_played: 1,
        last_completion_time_seconds: 360,
        last_played_at: '2026-12-16T18:35:00.000Z',
        updated_at: '2026-12-16T18:35:00.000Z',
        current_streak: 1,
        longest_streak: 1,
        last_activity_date: '2026-12-17',
        overall_current_streak: 1,
        overall_longest_streak: 1,
        overall_last_activity_date: '2026-12-17',
        overall_streak_extended: true,
        game_streak_extended: true,
        streak_activity_date: '2026-12-17',
      })
    })

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /no leaderboard entries yet/i }),
      ).toBeInTheDocument()
    })
  })

  it('passes earned points cleanly and preserves backward-compatible PGRST202 fallbacks', async () => {
    // 4-arg success passes p_points_earned
    const saved = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 450,
      playToken: 'token-4arg-1',
      userId: 'player-me',
    })
    expect(saved.saved).toBe(true)
    expect(hoisted.rpc).toHaveBeenCalledWith('record_completed_game_stat', {
      p_game_id: 'motion-challenge',
      p_round_token: 'token-4arg-1',
      p_completion_time_seconds: 360,
      p_points_earned: 450,
    })

    // Non-completed (abandoned/interrupted) plays never record stats or leaderboard entries
    const abandoned = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: false,
      completionTimeSeconds: 45,
      pointsEarned: 120,
      playToken: 'token-abandoned-1',
      userId: 'player-me',
    })
    expect(abandoned).toEqual({ saved: false, reason: 'non-completed-play' })

    // Enforces per-game score boundaries compatible with Migration 2 SQL limits
    const queensMax = await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 95,
      pointsEarned: 10,
      playToken: 'token-queens-10',
      userId: 'player-me',
    })
    expect(queensMax.saved).toBe(true)

    await expect(
      recordCompletedGameStat({
        gameId: 'queens-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 95,
        pointsEarned: 11,
        playToken: 'token-queens-11',
        userId: 'player-me',
      }),
    ).rejects.toThrow(/out of valid bounds/i)

    const gridMax = await recordCompletedGameStat({
      gameId: 'grid-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 500,
      playToken: 'token-grid-500',
      userId: 'player-me',
    })
    expect(gridMax.saved).toBe(true)

    await expect(
      recordCompletedGameStat({
        gameId: 'grid-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        pointsEarned: 501,
        playToken: 'token-grid-501',
        userId: 'player-me',
      }),
    ).rejects.toThrow(/out of valid bounds/i)

    const switchMax = await recordCompletedGameStat({
      gameId: 'switch-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 4500,
      playToken: 'token-switch-4500',
      userId: 'player-me',
    })
    expect(switchMax.saved).toBe(true)

    await expect(
      recordCompletedGameStat({
        gameId: 'switch-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        pointsEarned: 4501,
        playToken: 'token-switch-4501',
        userId: 'player-me',
      }),
    ).rejects.toThrow(/out of valid bounds/i)

    const geoMax = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 5140,
      playToken: 'token-geo-5140',
      userId: 'player-me',
    })
    expect(geoMax.saved).toBe(true)

    const motionMax = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 7710,
      playToken: 'token-motion-7710',
      userId: 'player-me',
    })
    expect(motionMax.saved).toBe(true)

    // Rejects invalid point bounds rather than submitting or clamping bad scores silently
    await expect(
      recordCompletedGameStat({
        gameId: 'motion-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        pointsEarned: -15,
        playToken: 'token-neg-pts',
        userId: 'player-me',
      }),
    ).rejects.toThrow(/out of valid bounds/i)

    await expect(
      recordCompletedGameStat({
        gameId: 'motion-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        pointsEarned: 99999,
        playToken: 'token-huge-pts',
        userId: 'player-me',
      }),
    ).rejects.toThrow(/out of valid bounds/i)

    // Personal streak timezone differs from Asia/Kolkata without shifting the shared leaderboard date:
    // At 2026-12-16T20:00:00Z -> UTC-5 (America/New_York) is Dec 16, whereas Asia/Kolkata is Dec 17
    hoisted.setActiveTimezone('America/New_York')
    hoisted.setServerNowIso('2026-12-16T20:00:00.000Z')
    const crossTz = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 210,
      playToken: 'token-cross-tz-1',
      userId: 'player-me',
    })
    expect(crossTz.stat?.streak_activity_date).toBe('2026-12-16')
    const sharedBoard = await getDailyLeaderboard(25)
    expect(sharedBoard.activityDate).toBe('2026-12-17')
    expect(sharedBoard.streakTimezone).toBe('Asia/Kolkata')
    expect(sharedBoard.entries[0]?.activity_date).toBe('2026-12-17')

    // Pre-migration PGRST202 fallback for both record_completed_game_stat and get_daily_leaderboard
    hoisted.setSimulatePreMigration(true)
    const fallbackSaved = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      pointsEarned: 320,
      playToken: 'token-legacy-3arg',
      userId: 'player-me',
    })
    expect(fallbackSaved.saved).toBe(true)
    expect(hoisted.rpc).toHaveBeenLastCalledWith('record_completed_game_stat', {
      p_game_id: 'geo-sudoku',
      p_round_token: 'token-legacy-3arg',
      p_completion_time_seconds: 360,
    })

    const leaderboardFallback = await getDailyLeaderboard(25)
    expect(leaderboardFallback.schemaReady).toBe(false)
    expect(leaderboardFallback.entries).toEqual([])

    // Genuine RPC errors must propagate cleanly without triggering fallbacks or false success
    hoisted.setSimulatePreMigration(false)
    hoisted.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'Timed round completion time exceeds 360 seconds' },
    })
    await expect(
      recordCompletedGameStat({
        gameId: 'motion-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        pointsEarned: 150,
        playToken: 'token-genuine-err',
        userId: 'player-me',
      }),
    ).rejects.toMatchObject({ message: 'Timed round completion time exceeds 360 seconds' })
  })

  it('renders empty and error states gracefully when signed in without swallowing DB failures', async () => {
    hoisted.rpc.mockResolvedValueOnce({ data: [], error: null })
    const { unmount } = render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: /no leaderboard entries yet/i }),
    ).toBeInTheDocument()
    unmount()

    hoisted.rpc.mockResolvedValueOnce({
      data: null,
      error: new Error('connection terminated unexpectedly'),
    })
    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: /unable to load today’s leaderboard/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/connection terminated unexpectedly/i)).toBeInTheDocument()
  })

  it('displays backend ranking order verbatim without client-side re-sorting by games completed', async () => {
    hoisted.rpc.mockResolvedValueOnce({
      data: [
        {
          rank: 1,
          user_id: 'backend-first',
          display_name: 'Backend Top Points',
          avatar_url: 'aptizaro:avatar:05',
          games_completed: 2,
          total_points: 1400,
          last_completed_at: '2026-12-16T08:55:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
        },
        {
          rank: 2,
          user_id: 'player-me',
          display_name: 'Ananya Sen',
          avatar_url: 'aptizaro:avatar:03',
          games_completed: 14,
          total_points: 600,
          last_completed_at: '2026-12-16T07:10:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: true,
        },
      ],
      error: null,
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    const podium = await screen.findByRole('region', { name: /top 3 podium/i })
    expect(within(podium).getByText('Backend Top Points')).toBeInTheDocument()
    expect(within(podium).getByText('Ananya Sen')).toBeInTheDocument()
    expect(within(podium).getByText('Be the first')).toBeInTheDocument()
    fireEvent.click(within(podium).getByRole('button', { name: /backend top points, rank #1/i }))
    expect(within(podium).getByText('1,400 pts')).toBeInTheDocument()
    expect(screen.getByText(/your rank #2/i)).toBeInTheDocument()
  })

  it('audits both daily streak and daily leaderboard migrations for data preservation, separate timezones, points-first ranking, and RPC safety', () => {
    const migration1Sql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261216000001_add_daily_streak_system.sql'),
      'utf8',
    ).replace(/\r\n/g, '\n')
    const migration2Sql = readFileSync(
      path.resolve(
        process.cwd(),
        'supabase/migrations/20261216000002_add_daily_leaderboard_and_storage_cleanup.sql',
      ),
      'utf8',
    ).replace(/\r\n/g, '\n')
    const migration3Sql = readFileSync(
      path.resolve(
        process.cwd(),
        'supabase/migrations/20261217000001_update_daily_leaderboard_ranking_priority.sql',
      ),
      'utf8',
    ).replace(/\r\n/g, '\n')
    const normalizedMigration3Sql = migration3Sql.replace(/\s+/g, ' ')

    // Executable SQL in all three migrations must NEVER delete/truncate user data, tokens, game_attempts, or attempt_answers
    for (const sql of [migration1Sql, migration2Sql, migration3Sql]) {
      const executableSql = sql
        .split(/\r?\n/)
        .filter((line) => !line.trimStart().startsWith('--'))
        .join('\n')
      expect(executableSql).not.toMatch(/DELETE\s+FROM/i)
      expect(executableSql).not.toMatch(/\bTRUNCATE\b/i)
      expect(executableSql).not.toMatch(/cron\.schedule/i)
      expect(executableSql).not.toMatch(/prune_expired_storage_records/i)
      expect(executableSql).not.toMatch(/EXCEPTION\s+WHEN\s+OTHERS\s+THEN\s+NULL/i)
    }

    expect(migration2Sql).toContain('CREATE TABLE IF NOT EXISTS public.daily_leaderboard_entries')
    expect(migration2Sql).toContain('ENABLE ROW LEVEL SECURITY')
    expect(migration2Sql).toContain(
      'REVOKE ALL ON TABLE public.daily_leaderboard_entries FROM PUBLIC, anon, authenticated',
    )
    expect(migration2Sql).toContain(
      'DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, TEXT, INTEGER)',
    )
    expect(migration2Sql).toContain(
      'DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, TEXT, INTEGER, INTEGER)',
    )
    expect(migration2Sql).toContain(
      'v_activity_date := (v_recorded_at AT TIME ZONE v_effective_tz)::DATE;',
    )
    expect(migration2Sql).toContain(
      "v_leaderboard_date := (v_recorded_at AT TIME ZONE 'Asia/Kolkata')::DATE;",
    )
    expect(migration2Sql).toContain('client-reported (unverified)')

    // Forward-only Migration 3 sets ranking to total_points DESC, last_completed_at ASC, user_id ASC
    expect(migration3Sql).toContain(
      "v_leaderboard_date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::DATE;",
    )
    expect(normalizedMigration3Sql).toMatch(
      /ROW_NUMBER\(\)\s+OVER\s+\(\s*ORDER BY\s+d\.total_points DESC,\s+d\.last_completed_at ASC,\s+d\.user_id ASC\s*\)/i,
    )
    expect(normalizedMigration3Sql).toMatch(
      /ORDER BY\s+d\.total_points DESC,\s+d\.last_completed_at ASC,\s+d\.user_id ASC\s+LIMIT/i,
    )
    expect(migration3Sql).not.toMatch(/ORDER BY[^;)]*games_completed/i)
    expect(normalizedMigration3Sql).toContain(
      'CREATE INDEX IF NOT EXISTS daily_leaderboard_date_rank_idx ON public.daily_leaderboard_entries ( activity_date, total_points DESC, last_completed_at ASC, user_id ASC );',
    )
    expect(migration3Sql).toContain('d.games_completed,')
    expect(migration3Sql).toContain(
      'REVOKE ALL ON FUNCTION public.get_daily_leaderboard(INTEGER) FROM PUBLIC, anon;',
    )
    expect(migration3Sql).toContain(
      'GRANT EXECUTE ON FUNCTION public.get_daily_leaderboard(INTEGER) TO authenticated;',
    )
  })
})
