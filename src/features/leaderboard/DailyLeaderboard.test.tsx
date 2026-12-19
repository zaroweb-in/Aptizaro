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
      const offset = typeof args.p_offset === 'number' ? args.p_offset : 0
      const fullSorted = dailyRows
        .filter((row) => row.activityDate === today && row.gamesCompleted > 0)
        .sort((a, b) => {
          if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
          const timeDiff = Date.parse(a.lastCompletedAt) - Date.parse(b.lastCompletedAt)
          if (timeDiff !== 0) return timeDiff
          return a.userId.localeCompare(b.userId)
        })
      const totalPlayers = fullSorted.length
      const pageRows = fullSorted.slice(offset, offset + limit)

      const entries: DailyLeaderboardEntry[] = pageRows.map((row, index) => ({
        rank: offset + index + 1,
        user_id: row.userId,
        display_name: row.displayName,
        avatar_url: row.avatarUrl,
        games_completed: row.gamesCompleted,
        total_points: row.totalPoints,
        last_completed_at: row.lastCompletedAt,
        activity_date: today,
        streak_timezone: 'Asia/Kolkata',
        is_current_user: row.userId === activeUserId,
        total_players: totalPlayers,
      }))

      return { data: entries, error: null }
    }

    if (fnName === 'get_my_daily_leaderboard_entry') {
      if (simulatePreMigration) {
        return {
          data: null,
          error: {
            code: 'PGRST202',
            message:
              'Could not find the function public.get_my_daily_leaderboard_entry() in the schema cache',
          },
        }
      }

      const today = getTodayKey('Asia/Kolkata')
      const fullSorted = dailyRows
        .filter((row) => row.activityDate === today && row.gamesCompleted > 0)
        .sort((a, b) => {
          if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
          const timeDiff = Date.parse(a.lastCompletedAt) - Date.parse(b.lastCompletedAt)
          if (timeDiff !== 0) return timeDiff
          return a.userId.localeCompare(b.userId)
        })
      const idx = fullSorted.findIndex((row) => row.userId === activeUserId)
      if (idx === -1) return { data: [], error: null }
      const row = fullSorted[idx]!
      return {
        data: [
          {
            rank: idx + 1,
            user_id: row.userId,
            display_name: row.displayName,
            avatar_url: row.avatarUrl,
            games_completed: row.gamesCompleted,
            total_points: row.totalPoints,
            last_completed_at: row.lastCompletedAt,
            activity_date: today,
            streak_timezone: 'Asia/Kolkata',
            is_current_user: true,
            total_players: fullSorted.length,
          },
        ],
        error: null,
      }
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

    // Under podium avatars, names and points are visible directly; extra stats appear in PlayerPopover on hover/tap
    expect(within(podium).getByText('Player B')).toBeInTheDocument()
    expect(within(podium).getByText('Rohan Das')).toBeInTheDocument()
    expect(within(podium).getByText('Ananya Sen')).toBeInTheDocument()
    expect(within(podium).getByText('1,129 pts')).toBeInTheDocument()
    expect(within(podium).getByText('1,000 pts')).toBeInTheDocument()
    expect(within(podium).getByText('999 pts')).toBeInTheDocument()

    // Hover/tap 1st place avatar shows PlayerPopover with games and stats
    fireEvent.click(within(podium).getByRole('button', { name: /player b, rank #1/i }))
    expect(within(podium).getAllByText('1,129 pts').length).toBeGreaterThanOrEqual(2)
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
    expect(within(podium).getAllByText('1,400 pts').length).toBeGreaterThanOrEqual(2)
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

  it('displays today accuracy percentages, renders — when unavailable, preserves ranking, and audits Migration 4', async () => {
    hoisted.rpc.mockResolvedValueOnce({
      data: [
        {
          rank: 1,
          user_id: 'acc-p1',
          display_name: 'High Score Lower Acc',
          avatar_url: 'aptizaro:avatar:05',
          games_completed: 2,
          total_points: 1400,
          last_completed_at: '2026-12-16T08:55:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: 78,
        },
        {
          rank: 2,
          user_id: 'player-me',
          display_name: 'Ananya Sen',
          avatar_url: 'aptizaro:avatar:03',
          games_completed: 3,
          total_points: 950,
          last_completed_at: '2026-12-16T08:20:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: true,
          today_accuracy_percent: 92.5,
        },
        {
          rank: 3,
          user_id: 'acc-p3',
          display_name: 'No Answered Yet',
          avatar_url: 'aptizaro:avatar:07',
          games_completed: 1,
          total_points: 600,
          last_completed_at: '2026-12-16T08:10:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: null,
        },
        {
          rank: 4,
          user_id: 'acc-p4',
          display_name: 'Fourth Player',
          avatar_url: 'aptizaro:avatar:08',
          games_completed: 2,
          total_points: 450,
          last_completed_at: '2026-12-16T08:05:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: 85,
        },
        {
          rank: 5,
          user_id: 'acc-p5',
          display_name: 'Fifth Player',
          avatar_url: 'aptizaro:avatar:09',
          games_completed: 1,
          total_points: 300,
          last_completed_at: '2026-12-16T08:00:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: null,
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
    expect(screen.getByText(/today's accuracy/i)).toBeInTheDocument()

    // Podium popover shows today's accuracy for #1 and "—" for #3
    fireEvent.click(within(podium).getByRole('button', { name: /high score lower acc, rank #1/i }))
    expect(within(podium).getByText('78%')).toBeInTheDocument()
    fireEvent.click(within(podium).getByRole('button', { name: /no answered yet, rank #3/i }))
    expect(within(podium).getByText('—')).toBeInTheDocument()

    // YouCard shows current user's accuracy
    const youCard = screen.getByRole('region', { name: /your leaderboard summary/i })
    expect(within(youCard).getByText('92.5%')).toBeInTheDocument()

    // Ranked rows preserve points-first order and display accuracy or "—"
    const list = screen.getByRole('list', { name: /today's rankings/i })
    const items = within(list).getAllByRole('listitem')
    expect(within(items[0]!).getByText('#4')).toBeInTheDocument()
    expect(within(items[0]!).getByText('85%')).toBeInTheDocument()
    expect(within(items[1]!).getByText('#5')).toBeInTheDocument()
    expect(within(items[1]!).getByText('—')).toBeInTheDocument()

    // Audit Migration 4 SQL safety and formula
    const migration4Sql = readFileSync(
      path.resolve(
        process.cwd(),
        'supabase/migrations/20261219000002_add_today_accuracy_to_daily_leaderboard.sql',
      ),
      'utf8',
    ).replace(/\r\n/g, '\n')
    const executableSql = migration4Sql
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
    expect(executableSql).not.toMatch(/DELETE\s+FROM/i)
    expect(executableSql).not.toMatch(/\bTRUNCATE\b/i)
    expect(migration4Sql).toContain('SUM(ga.correct_count)::NUMERIC')
    expect(migration4Sql).toContain('NULLIF(SUM(ga.correct_count + ga.incorrect_count), 0)')
    expect(migration4Sql).toContain("ga.status IN ('completed', 'expired')")
    expect(migration4Sql).toContain("ga.verification_status <> 'rejected'")
    expect(migration4Sql).toContain("AT TIME ZONE 'Asia/Kolkata'")
    expect(migration4Sql).toContain('today_accuracy_percent NUMERIC(5,2)')
    expect(migration4Sql).toContain("NOTIFY pgrst, 'reload schema';")
  })

  it('handles numeric, string, zero, null, empty-string, and missing RPC accuracy values accurately', async () => {
    hoisted.rpc.mockResolvedValueOnce({
      data: [
        {
          rank: 1,
          user_id: 'diag-p1',
          display_name: 'Numeric Decimal',
          avatar_url: 'aptizaro:avatar:01',
          games_completed: 2,
          total_points: 900,
          last_completed_at: '2026-12-16T08:50:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: 82.5,
        },
        {
          rank: 2,
          user_id: 'diag-p2',
          display_name: 'String Decimal',
          avatar_url: 'aptizaro:avatar:02',
          games_completed: 2,
          total_points: 800,
          last_completed_at: '2026-12-16T08:40:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: '76.5' as unknown as number,
        },
        {
          rank: 3,
          user_id: 'diag-p3',
          display_name: 'Exact Zero',
          avatar_url: 'aptizaro:avatar:03',
          games_completed: 1,
          total_points: 700,
          last_completed_at: '2026-12-16T08:30:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: 0,
        },
        {
          rank: 4,
          user_id: 'diag-p4',
          display_name: 'Null Value',
          avatar_url: 'aptizaro:avatar:04',
          games_completed: 1,
          total_points: 600,
          last_completed_at: '2026-12-16T08:20:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: null,
        },
        {
          rank: 5,
          user_id: 'diag-p5',
          display_name: 'Missing Field',
          avatar_url: 'aptizaro:avatar:05',
          games_completed: 1,
          total_points: 500,
          last_completed_at: '2026-12-16T08:10:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
        },
        {
          rank: 6,
          user_id: 'diag-p6',
          display_name: 'Empty String',
          avatar_url: 'aptizaro:avatar:06',
          games_completed: 1,
          total_points: 400,
          last_completed_at: '2026-12-16T08:05:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: '' as unknown as number,
        },
        {
          rank: 7,
          user_id: 'player-me',
          display_name: 'Ananya Sen',
          avatar_url: 'aptizaro:avatar:07',
          games_completed: 2,
          total_points: 300,
          last_completed_at: '2026-12-16T08:00:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: true,
          today_accuracy_percent: 0,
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
    fireEvent.click(within(podium).getByRole('button', { name: /numeric decimal, rank #1/i }))
    expect(within(podium).getByText('82.5%')).toBeInTheDocument()
    fireEvent.click(within(podium).getByRole('button', { name: /string decimal, rank #2/i }))
    expect(within(podium).getByText('76.5%')).toBeInTheDocument()
    fireEvent.click(within(podium).getByRole('button', { name: /exact zero, rank #3/i }))
    expect(within(podium).getByText('0%')).toBeInTheDocument()

    const list = screen.getByRole('list', { name: /today's rankings/i })
    const items = within(list).getAllByRole('listitem')
    expect(within(items[0]!).getByText('—')).toBeInTheDocument()
    expect(within(items[1]!).getByText('—')).toBeInTheDocument()
    expect(within(items[2]!).getByText('—')).toBeInTheDocument()
    expect(within(items[3]!).getByText('0%')).toBeInTheDocument()

    const youCard = screen.getByRole('region', { name: /your leaderboard summary/i })
    expect(within(youCard).getByText('0%')).toBeInTheDocument()
  })

  it('shows real daily summary in YouCard when signed-in user played today but is absent from RPC rows, and excludes abandoned/yesterday attempts', async () => {
    const makeAttemptsQuery = (rows: unknown[]) => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        in: () => builder,
        neq: () => builder,
        gte: () => builder,
        lt: async () => ({ data: rows, error: null }),
      }
      return builder
    }

    // Case B: User completed 2 eligible attempts today (8/10 + 1/1 = 9/11 = 81.8%, 420 pts),
    // but is missing from the RPC's returned top list.
    hoisted.rpc.mockResolvedValueOnce({
      data: [
        {
          rank: 1,
          user_id: 'other-leader',
          display_name: 'Top Leader',
          avatar_url: 'aptizaro:avatar:05',
          games_completed: 3,
          total_points: 1500,
          last_completed_at: '2026-12-16T08:50:00.000Z',
          activity_date: '2026-12-16',
          streak_timezone: 'Asia/Kolkata',
          is_current_user: false,
          today_accuracy_percent: 95,
        },
      ],
      error: null,
    })
    hoisted.mockSupabase.from.mockReturnValueOnce(
      makeAttemptsQuery([
        {
          id: 'att-1',
          status: 'expired',
          verification_status: 'unverified',
          total_score: 300,
          correct_count: 8,
          incorrect_count: 2,
          ended_at: '2026-12-16T07:00:00.000Z',
        },
        {
          id: 'att-2',
          status: 'completed',
          verification_status: 'unverified',
          total_score: 120,
          correct_count: 1,
          incorrect_count: 0,
          ended_at: '2026-12-16T08:00:00.000Z',
        },
        {
          id: 'att-abandoned',
          status: 'abandoned',
          verification_status: 'unverified',
          total_score: 999,
          correct_count: 0,
          incorrect_count: 10,
          ended_at: '2026-12-16T08:10:00.000Z',
        },
      ]),
    )

    const { unmount } = render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    const youCard = await screen.findByRole('region', { name: /your leaderboard summary/i })
    expect(within(youCard).getByText('420')).toBeInTheDocument()
    expect(within(youCard).getByText('81.8%')).toBeInTheDocument()
    expect(within(youCard).getByText(/played today · 2 games/i)).toBeInTheDocument()
    expect(
      screen.queryByText(/complete a challenge today to claim your spot/i),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /play today/i })).not.toBeInTheDocument()
    unmount()

    // Case C: Only an abandoned attempt exists -> empty CTA is shown honestly
    hoisted.rpc.mockResolvedValueOnce({ data: [], error: null })
    hoisted.mockSupabase.from.mockReturnValueOnce(
      makeAttemptsQuery([
        {
          id: 'att-only-abandoned',
          status: 'abandoned',
          verification_status: 'unverified',
          total_score: 50,
          correct_count: 1,
          incorrect_count: 1,
          ended_at: '2026-12-16T08:10:00.000Z',
        },
      ]),
    )

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(
      await screen.findByText(/complete a challenge today to claim your spot on the board/i),
    ).toBeInTheDocument()
  })

  it('paginates beyond 50 players with global ranks, total player count, Load more, and rank #75 current-user visibility', async () => {
    for (let i = 1; i <= 75; i += 1) {
      hoisted.dailyRows.push({
        userId: i === 75 ? 'player-me' : `player-${String(i).padStart(3, '0')}`,
        displayName: i === 75 ? 'Ananya Sen' : `Player ${i}`,
        avatarUrl: null,
        activityDate: '2026-12-16',
        gamesCompleted: 1,
        totalPoints: 1000 - i,
        lastCompletedAt: '2026-12-16T08:00:00.000Z',
      })
    }

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue('player-me')}>
          <LeaderboardPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    // Total participants badge shows ALL 75 eligible players immediately on page 1
    expect(await screen.findByTestId('leaderboard-total-players')).toHaveTextContent(
      "TODAY'S PLAYERS — 75",
    )

    // Current user ranked #75 sees their real rank immediately in YouCard
    const youCard = screen.getByRole('region', { name: /your leaderboard summary/i })
    expect(within(youCard).getByText('Your rank #75')).toBeInTheDocument()
    expect(within(youCard).getByText('925')).toBeInTheDocument()
    expect(screen.queryByText(/complete a challenge today/i)).not.toBeInTheDocument()

    // Page 1 has ranks 4..50 (47 list items; ranks 1..3 are on the podium)
    const listBefore = screen.getByRole('list', { name: /today's rankings/i })
    expect(within(listBefore).getAllByRole('listitem')).toHaveLength(47)

    // Load page 2 via Load more (25 remaining)
    const loadMoreBtn = screen.getByRole('button', { name: /load more \(25 remaining\)/i })
    fireEvent.click(loadMoreBtn)

    await waitFor(() => {
      expect(screen.getByText('Showing all 75 players')).toBeInTheDocument()
    })

    const listAfter = screen.getByRole('list', { name: /today's rankings/i })
    const itemsAfter = within(listAfter).getAllByRole('listitem')
    expect(itemsAfter).toHaveLength(72)
    // Page 2 started continuously at #51 (index 47 in list of ranks 4..75)
    expect(within(itemsAfter[47]!).getByText('#51')).toBeInTheDocument()
    expect(within(itemsAfter[71]!).getByText('#75')).toBeInTheDocument()
    expect(within(itemsAfter[71]!).getByText('Ananya Sen')).toBeInTheDocument()

    // Verify no duplicate ranks exist
    const rankTexts = itemsAfter.map((item) => item.getAttribute('data-leaderboard-rank'))
    expect(new Set(rankTexts).size).toBe(72)

    // Audit Migration 5 SQL safety
    const migration5Sql = readFileSync(
      path.resolve(
        process.cwd(),
        'supabase/migrations/20261219000003_paginate_daily_leaderboard.sql',
      ),
      'utf8',
    ).replace(/\r\n/g, '\n')
    const executableSql = migration5Sql
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
    expect(executableSql).not.toMatch(/DELETE\s+FROM/i)
    expect(executableSql).not.toMatch(/\bTRUNCATE\b/i)
    expect(migration5Sql).toContain('p_offset INTEGER DEFAULT 0')
    expect(migration5Sql).toContain('COUNT(*) OVER () AS total_players')
    expect(migration5Sql).toContain('get_my_daily_leaderboard_entry')
    expect(migration5Sql).toContain("NOTIFY pgrst, 'reload schema';")
  })
})
