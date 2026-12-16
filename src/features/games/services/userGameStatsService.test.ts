import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { evaluateStreakTransition, getLocalCalendarDateKey } from '@/features/streaks/streakUtils'
import type { RecordCompletedGameStatRow, UserGameStat } from '@/lib/database.types'

const ALLOWED_GAME_IDS = new Set([
  'motion-challenge',
  'geo-sudoku',
  'inductive-challenge',
  'grid-challenge',
  'switch-challenge',
  'tab-based-di',
  'tab-based-rc',
  'queens-challenge',
])

const TIMED_GAME_IDS = new Set([
  'motion-challenge',
  'geo-sudoku',
  'grid-challenge',
  'switch-challenge',
])

interface SimulatedProfileStreak {
  current_streak: number
  longest_streak: number
  last_activity_date: string | null
  streak_timezone: string
}

const hoisted = vi.hoisted(() => {
  const store = new Map<string, UserGameStat>()
  const profileStore = new Map<string, SimulatedProfileStreak>()
  const tokenStore = new Set<string>()
  let seq = 0
  let clockIso = '2026-12-15T12:00:00.000Z'
  let preCommitDelay: (() => Promise<void>) | null = null
  let lockChain: Promise<void> = Promise.resolve()

  const rpc = vi.fn(
    async (
      fnName: string,
      args: {
        p_game_id?: string | null
        p_round_token?: string | null
        p_completion_time_seconds?: number | null
      },
    ) => {
      if (fnName !== 'record_completed_game_stat') {
        throw new Error(`Unexpected RPC: ${fnName}`)
      }
      const userRes = await hoisted.getUser()
      const uid = userRes.data.user?.id
      if (!uid) {
        return { data: null, error: new Error('Authentication required') }
      }

      if (!args.p_game_id || !ALLOWED_GAME_IDS.has(args.p_game_id)) {
        return {
          data: null,
          error: new Error(`Unsupported game_id: ${args.p_game_id ?? '<null>'}`),
        }
      }

      if (typeof args.p_round_token !== 'string') {
        return { data: null, error: new Error('A non-empty round token is required') }
      }
      const token = args.p_round_token.trim()
      if (!token) {
        return { data: null, error: new Error('A non-empty round token is required') }
      }
      if (token.length > 256) {
        return {
          data: null,
          error: new Error('Round token exceeds maximum length of 256 characters'),
        }
      }

      if (args.p_completion_time_seconds !== undefined && args.p_completion_time_seconds !== null) {
        if (args.p_completion_time_seconds < 0 || args.p_completion_time_seconds > 86400) {
          return { data: null, error: new Error('Completion time out of valid bounds') }
        }
        if (TIMED_GAME_IDS.has(args.p_game_id) && args.p_completion_time_seconds > 360) {
          return {
            data: null,
            error: new Error('Timed round completion time exceeds 360 seconds'),
          }
        }
      }

      seq += 1
      const serverRecordedMs = Date.parse(clockIso) + seq * 1000
      const serverRecordedIso = new Date(serverRecordedMs).toISOString()

      // Allow tests to simulate an earlier server request completing its upsert after a newer one.
      if (preCommitDelay) {
        const delay = preCommitDelay
        preCommitDelay = null
        await delay()
      }

      const statKey = `${uid}:${args.p_game_id}`
      const tokenKey = `${uid}:${args.p_game_id}:${token}`

      // Simulate server-side per-user transaction serialization (`SELECT ... FROM profiles FOR UPDATE`).
      const releaseLock = lockChain
      let unlock!: () => void
      lockChain = new Promise<void>((resolve) => {
        unlock = resolve
      })
      await releaseLock

      try {
        const existing = store.get(statKey)
        const prof: SimulatedProfileStreak = profileStore.get(uid) ?? {
          current_streak: 0,
          longest_streak: 0,
          last_activity_date: null,
          streak_timezone: 'Asia/Kolkata',
        }
        const activityDate = getLocalCalendarDateKey(
          new Date(serverRecordedMs),
          prof.streak_timezone,
        )

        const toRpcRow = (
          stat: UserGameStat,
          overallExtended: boolean,
          gameExtended: boolean,
        ): RecordCompletedGameStatRow => ({
          ...stat,
          overall_current_streak: prof.current_streak,
          overall_longest_streak: prof.longest_streak,
          overall_last_activity_date: prof.last_activity_date,
          overall_streak_extended: overallExtended,
          game_streak_extended: gameExtended,
          streak_activity_date: activityDate,
        })

        if (tokenStore.has(tokenKey)) {
          return { data: existing ? [toRpcRow(existing, false, false)] : [], error: null }
        }

        tokenStore.add(tokenKey)
        const commitUpdatedAtIso = new Date(
          Date.parse(clockIso) + Math.max(seq, tokenStore.size) * 1000,
        ).toISOString()

        const overallNext = evaluateStreakTransition({
          previousCurrentStreak: prof.current_streak,
          previousLongestStreak: prof.longest_streak,
          previousActivityDate: prof.last_activity_date,
          activityDate,
        })
        prof.current_streak = overallNext.currentStreak
        prof.longest_streak = overallNext.longestStreak
        prof.last_activity_date = overallNext.lastActivityDate
        profileStore.set(uid, prof)

        const gameNext = evaluateStreakTransition({
          previousCurrentStreak: existing?.current_streak ?? 0,
          previousLongestStreak: existing?.longest_streak ?? 0,
          previousActivityDate: existing?.last_activity_date ?? null,
          activityDate,
        })

        if (!existing) {
          const created: UserGameStat = {
            id: `stat-${seq}`,
            user_id: uid,
            game_id: args.p_game_id,
            games_played: 1,
            last_completion_time_seconds: args.p_completion_time_seconds ?? null,
            last_played_at: serverRecordedIso,
            updated_at: commitUpdatedAtIso,
            current_streak: gameNext.currentStreak,
            longest_streak: gameNext.longestStreak,
            last_activity_date: gameNext.lastActivityDate,
          }
          store.set(statKey, created)
          return { data: [toRpcRow(created, overallNext.extended, gameNext.extended)], error: null }
        }

        const existingRecordedMs = Date.parse(existing.last_played_at)
        const isNewerOrEqual = serverRecordedMs >= existingRecordedMs

        const updated: UserGameStat = {
          ...existing,
          games_played: existing.games_played + 1,
          last_completion_time_seconds: isNewerOrEqual
            ? (args.p_completion_time_seconds ?? null)
            : existing.last_completion_time_seconds,
          last_played_at: isNewerOrEqual ? serverRecordedIso : existing.last_played_at,
          updated_at:
            Date.parse(commitUpdatedAtIso) >= Date.parse(existing.updated_at)
              ? commitUpdatedAtIso
              : existing.updated_at,
          current_streak: gameNext.currentStreak,
          longest_streak: gameNext.longestStreak,
          last_activity_date: gameNext.lastActivityDate,
        }
        store.set(statKey, updated)
        return { data: [toRpcRow(updated, overallNext.extended, gameNext.extended)], error: null }
      } finally {
        unlock()
      }
    },
  )

  const order = vi.fn(async () => {
    const userRes = await hoisted.getUser()
    const uid = userRes.data.user?.id
    const rows = [...store.values()]
      .filter((row) => row.user_id === uid)
      .map((row) => ({
        id: row.id,
        user_id: row.user_id,
        game_id: row.game_id,
        games_played: row.games_played,
        last_completion_time_seconds: row.last_completion_time_seconds,
        last_played_at: row.last_played_at,
        updated_at: row.updated_at,
        current_streak: row.current_streak,
        longest_streak: row.longest_streak,
        last_activity_date: row.last_activity_date,
      }))
    return { data: rows, error: null }
  })

  const eq = vi.fn(() => ({ order }))
  const select = vi.fn(() => ({ eq }))
  const getUser = vi.fn()

  return {
    store,
    profileStore,
    tokenStore,
    setClockIso: (iso: string) => {
      clockIso = iso
    },
    setNextPreCommitDelay: (fn: () => Promise<void>) => {
      preCommitDelay = fn
    },
    resetSeq: () => {
      seq = 0
      clockIso = '2026-12-15T12:00:00.000Z'
      preCommitDelay = null
    },
    rpc,
    select,
    eq,
    order,
    getUser,
    mockSupabase: {
      auth: { getUser },
      rpc,
      from: vi.fn((table: string) => {
        if (table === 'user_game_stats') {
          return { select }
        }
        if (table === 'user_game_stat_tokens') {
          throw new Error('Direct client access to user_game_stat_tokens is forbidden')
        }
        throw new Error(`Unexpected write or read on legacy table: ${table}`)
      }),
    },
  }
})

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: hoisted.mockSupabase,
  requireSupabase: () => hoisted.mockSupabase,
}))

import {
  getMyGameStats,
  recordCompletedGameStat,
  resetUserGameStatsQueueForTests,
} from '@/features/games/services/userGameStatsService'

describe('userGameStatsService', () => {
  beforeEach(() => {
    hoisted.store.clear()
    hoisted.profileStore.clear()
    hoisted.tokenStore.clear()
    hoisted.resetSeq()
    resetUserGameStatsQueueForTests()
    hoisted.rpc.mockClear()
    hoisted.select.mockClear()
    hoisted.getUser.mockReset().mockResolvedValue({
      data: { user: { id: 'user-a' } },
      error: null,
    })
  })

  it('increments on first submission, omits client timestamps from RPC payload, and treats distinct tokens independently', async () => {
    const first = await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 154,
      playToken: 'q-play-1',
      userId: 'user-a',
    })

    expect(first.saved).toBe(true)
    expect(first.stat?.games_played).toBe(1)
    expect(first.stat?.last_completion_time_seconds).toBe(154)
    expect(first.stat?.last_played_at).toBe('2026-12-15T12:00:01.000Z')
    expect(hoisted.rpc).toHaveBeenCalledWith('record_completed_game_stat', {
      p_game_id: 'queens-challenge',
      p_round_token: 'q-play-1',
      p_completion_time_seconds: 154,
      p_points_earned: 0,
    })

    const second = await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 88,
      playToken: 'q-play-2',
      userId: 'user-a',
    })

    expect(second.saved).toBe(true)
    expect(second.stat?.games_played).toBe(2)
    expect(second.stat?.last_completion_time_seconds).toBe(88)
    expect(second.stat?.last_played_at).toBe('2026-12-15T12:00:02.000Z')
    expect(hoisted.store.size).toBe(1)
    expect(hoisted.tokenStore.size).toBe(2)
  })

  it('rejects non-completed plays and prevents repeating the same token from incrementing', async () => {
    const abandoned = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: false,
      completionTimeSeconds: 120,
      playToken: 'run-abandoned',
      userId: 'user-a',
    })
    const skipped = await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: false,
      completionTimeSeconds: 15,
      playToken: 'q-skip',
      userId: 'user-a',
    })

    expect(abandoned).toEqual({ saved: false, reason: 'non-completed-play' })
    expect(skipped).toEqual({ saved: false, reason: 'non-completed-play' })
    expect(hoisted.rpc).not.toHaveBeenCalled()

    await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'run-complete-1',
      userId: 'user-a',
    })

    const duplicateClient = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'run-complete-1',
      userId: 'user-a',
    })
    expect(duplicateClient).toEqual({ saved: false, reason: 'duplicate-skipped' })

    resetUserGameStatsQueueForTests()
    const duplicateServer = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'run-complete-1',
      userId: 'user-a',
    })
    expect(duplicateServer.saved).toBe(true)
    expect(duplicateServer.stat?.games_played).toBe(1)
    expect(duplicateServer.stat?.last_completion_time_seconds).toBe(360)
  })

  it('prevents an older token retried after a newer token from incrementing or overwriting stats', async () => {
    await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'run-older',
      userId: 'user-a',
    })

    const newer = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 355,
      playToken: 'run-newer',
      userId: 'user-a',
    })

    expect(newer.stat?.games_played).toBe(2)
    expect(newer.stat?.last_completion_time_seconds).toBe(355)
    expect(newer.stat?.last_played_at).toBe('2026-12-15T12:00:02.000Z')

    resetUserGameStatsQueueForTests()
    const replayedOldToken = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'run-older',
      userId: 'user-a',
    })

    expect(replayedOldToken.saved).toBe(true)
    expect(replayedOldToken.stat?.games_played).toBe(2)
    expect(replayedOldToken.stat?.last_completion_time_seconds).toBe(355)
    expect(replayedOldToken.stat?.last_played_at).toBe('2026-12-15T12:00:02.000Z')
  })

  it('preserves the newer server-recorded timestamp and duration when concurrent requests commit out of order', async () => {
    let releaseOlderRpc!: () => void
    let markOlderEntered!: () => void
    const olderGate = new Promise<void>((resolve) => {
      releaseOlderRpc = resolve
    })
    const olderEnteredServer = new Promise<void>((resolve) => {
      markOlderEntered = resolve
    })

    hoisted.setNextPreCommitDelay(async () => {
      markOlderEntered()
      await olderGate
    })

    // Request 1 enters the server first (T1 = 12:00:01) and yields before committing.
    const olderPromise = recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 215,
      playToken: 'q-concurrent-older',
      userId: 'user-a',
    })

    await olderEnteredServer

    // Simulate a concurrent session/client sending Request 2 (T2 = 12:00:02) that commits first.
    resetUserGameStatsQueueForTests()
    const newerCommitted = await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 72,
      playToken: 'q-concurrent-newer',
      userId: 'user-a',
    })

    expect(newerCommitted.stat?.games_played).toBe(1)
    expect(newerCommitted.stat?.last_completion_time_seconds).toBe(72)
    expect(newerCommitted.stat?.last_played_at).toBe('2026-12-15T12:00:02.000Z')

    releaseOlderRpc()
    const olderCommitted = await olderPromise

    // Request 1 still counts once, but cannot overwrite the newer server-recorded play.
    expect(olderCommitted.saved).toBe(true)
    expect(olderCommitted.stat?.games_played).toBe(2)
    expect(olderCommitted.stat?.last_completion_time_seconds).toBe(72)
    expect(olderCommitted.stat?.last_played_at).toBe('2026-12-15T12:00:02.000Z')
  })

  it('rejects missing or blank tokens and null or unsupported game IDs without incrementing counts', async () => {
    await expect(
      recordCompletedGameStat({
        gameId: 'switch-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        userId: 'user-a',
      }),
    ).rejects.toThrow(/non-empty round token/i)

    await expect(
      recordCompletedGameStat({
        gameId: 'switch-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        playToken: '',
        userId: 'user-a',
      }),
    ).rejects.toThrow(/non-empty round token/i)

    await expect(
      recordCompletedGameStat({
        gameId: 'switch-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        playToken: '   ',
        userId: 'user-a',
      }),
    ).rejects.toThrow(/non-empty round token/i)

    const missingRpcToken = await hoisted.rpc('record_completed_game_stat', {
      p_game_id: 'switch-challenge',
      p_completion_time_seconds: 360,
    })
    expect(missingRpcToken.error?.message).toMatch(/non-empty round token/i)

    const blankRpcToken = await hoisted.rpc('record_completed_game_stat', {
      p_game_id: 'switch-challenge',
      p_round_token: '   ',
      p_completion_time_seconds: 360,
    })
    expect(blankRpcToken.error?.message).toMatch(/non-empty round token/i)

    const nullGameId = await hoisted.rpc('record_completed_game_stat', {
      p_game_id: null,
      p_round_token: 'valid-token',
      p_completion_time_seconds: 360,
    })
    expect(nullGameId.error?.message).toMatch(/unsupported game_id/i)

    expect(hoisted.store.size).toBe(0)
    expect(hoisted.tokenStore.size).toBe(0)
  })

  it('scopes token namespaces independently across users and games while isolating queries per user', async () => {
    await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'shared-token-1',
      userId: 'user-a',
    })

    const userAOtherGame = await recordCompletedGameStat({
      gameId: 'grid-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'shared-token-1',
      userId: 'user-a',
    })
    expect(userAOtherGame.stat?.games_played).toBe(1)

    hoisted.getUser.mockResolvedValue({
      data: { user: { id: 'user-b' } },
      error: null,
    })

    const userBSameGame = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 340,
      playToken: 'shared-token-1',
      userId: 'user-b',
    })
    expect(userBSameGame.stat?.games_played).toBe(1)

    const userBRows = await getMyGameStats('user-b')
    expect(userBRows).toHaveLength(1)
    expect(userBRows[0]?.game_id).toBe('geo-sudoku')
    expect(userBRows[0]?.games_played).toBe(1)
    expect(hoisted.eq).toHaveBeenCalledWith('user_id', 'user-b')
  })

  it('propagates RPC errors without caching the failed token so a subsequent retry can succeed', async () => {
    hoisted.rpc.mockResolvedValueOnce({
      data: null,
      error: new Error('column reference "user_id" is ambiguous'),
    })

    await expect(
      recordCompletedGameStat({
        gameId: 'motion-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        playToken: 'run-retryable-after-error',
        userId: 'user-a',
      }),
    ).rejects.toThrow(/ambiguous/i)

    expect(hoisted.store.size).toBe(0)
    expect(hoisted.tokenStore.size).toBe(0)

    const retryResult = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'run-retryable-after-error',
      userId: 'user-a',
    })

    expect(retryResult.saved).toBe(true)
    expect(retryResult.stat?.games_played).toBe(1)
  })

  it('defines follow-up migration 20261215000002 with explicit ON CONFLICT ON CONSTRAINT targets', () => {
    const migrationPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261215000002_fix_record_completed_game_stat_conflict_ambiguity.sql',
    )
    const sql = readFileSync(migrationPath, 'utf8')

    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.record_completed_game_stat(')
    expect(sql).toContain('SECURITY DEFINER')
    expect(sql).toContain("SET search_path = ''")
    expect(sql).toContain('ON CONFLICT ON CONSTRAINT user_game_stat_tokens_pkey DO NOTHING')
    expect(sql).toContain('ON CONFLICT ON CONSTRAINT user_game_stats_user_game_unique DO UPDATE')
    expect(sql).not.toMatch(/ON\s+CONFLICT\s*\(\s*user_id/i)
    expect(sql).toContain('char_length(v_token) > 256')
    expect(sql).toContain(
      'GRANT EXECUTE ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER) TO authenticated;',
    )
  })

  it('tracks overall and per-game daily streaks across consecutive days, same-day repeats, cross-game play, missed-day resets, longest preservation, and concurrent completions', async () => {
    // Day 1 (Asia/Kolkata = 2026-12-10): first activity in Motion Challenge -> both streaks become 1
    hoisted.setClockIso('2026-12-10T10:00:00.000Z')
    const day1Motion = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'm-d1-1',
      userId: 'user-a',
    })
    expect(day1Motion.stat?.current_streak).toBe(1)
    expect(day1Motion.stat?.overall_current_streak).toBe(1)
    expect(day1Motion.stat?.overall_streak_extended).toBe(true)
    expect(day1Motion.stat?.game_streak_extended).toBe(true)

    // Same local day repeat in Motion Challenge + another game (Geo Sudoku)
    hoisted.setClockIso('2026-12-10T15:00:00.000Z')
    const day1MotionRepeat = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'm-d1-2',
      userId: 'user-a',
    })
    expect(day1MotionRepeat.stat?.current_streak).toBe(1)
    expect(day1MotionRepeat.stat?.overall_current_streak).toBe(1)
    expect(day1MotionRepeat.stat?.overall_streak_extended).toBe(false)
    expect(day1MotionRepeat.stat?.game_streak_extended).toBe(false)

    const day1Geo = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'g-d1-1',
      userId: 'user-a',
    })
    expect(day1Geo.stat?.current_streak).toBe(1)
    expect(day1Geo.stat?.overall_current_streak).toBe(1)
    expect(day1Geo.stat?.overall_streak_extended).toBe(false)
    expect(day1Geo.stat?.game_streak_extended).toBe(true)

    // Day 2 (2026-12-11): only Switch Challenge played -> overall increments to 2, Switch = 1, Motion stays at Day 1
    hoisted.setClockIso('2026-12-11T08:00:00.000Z')
    const day2Switch = await recordCompletedGameStat({
      gameId: 'switch-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 's-d2-1',
      userId: 'user-a',
    })
    expect(day2Switch.stat?.overall_current_streak).toBe(2)
    expect(day2Switch.stat?.overall_longest_streak).toBe(2)
    expect(day2Switch.stat?.overall_streak_extended).toBe(true)
    expect(day2Switch.stat?.current_streak).toBe(1)

    // Day 3 (2026-12-12): concurrent completions of Switch Challenge + Grid Challenge
    hoisted.setClockIso('2026-12-12T09:00:00.000Z')
    const [day3Switch, day3Grid] = await Promise.all([
      recordCompletedGameStat({
        gameId: 'switch-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        playToken: 's-d3-1',
        userId: 'user-a',
      }),
      recordCompletedGameStat({
        gameId: 'grid-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 360,
        playToken: 'gr-d3-1',
        userId: 'user-a',
      }),
    ])
    // Concurrent writes must yield overall = 3 (not double-counted to 4!)
    expect(day3Switch.stat?.overall_current_streak).toBe(3)
    expect(day3Grid.stat?.overall_current_streak).toBe(3)
    expect(day3Switch.stat?.current_streak).toBe(2)
    expect(day3Grid.stat?.current_streak).toBe(1)
    // Exactly one of the two concurrent requests reports overall_streak_extended=true
    expect(
      [day3Switch.stat?.overall_streak_extended, day3Grid.stat?.overall_streak_extended].filter(
        Boolean,
      ),
    ).toHaveLength(1)

    // Missed Day 4 (2026-12-13) -> play on Day 5 (2026-12-14): current resets to 1, longest stays 3!
    hoisted.setClockIso('2026-12-14T10:00:00.000Z')
    const day5Queens = await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 95,
      playToken: 'q-d5-1',
      userId: 'user-a',
    })
    expect(day5Queens.stat?.overall_current_streak).toBe(1)
    expect(day5Queens.stat?.overall_longest_streak).toBe(3)
    expect(day5Queens.stat?.overall_streak_extended).toBe(true)
  })

  it('calculates local activity dates using IANA timezones at UTC midnight boundaries and enforces server-side RLS/migration safeguards', () => {
    // 2026-12-15T19:00:00Z is 2026-12-16 00:30 in Asia/Kolkata, but 2026-12-15 14:00 in America/New_York
    const instant = new Date('2026-12-15T19:00:00.000Z')
    expect(getLocalCalendarDateKey(instant, 'Asia/Kolkata')).toBe('2026-12-16')
    expect(getLocalCalendarDateKey(instant, 'America/New_York')).toBe('2026-12-15')
    // Invalid or corrupted timezone safely falls back to Asia/Kolkata
    expect(getLocalCalendarDateKey(instant, 'Invalid/Timezone_Name')).toBe('2026-12-16')

    // Backward timezone shift (< previous activity date) preserves existing streak without resetting or erasing history
    const shifted = evaluateStreakTransition({
      previousCurrentStreak: 6,
      previousLongestStreak: 6,
      previousActivityDate: '2026-12-16',
      activityDate: '2026-12-15',
    })
    expect(shifted.currentStreak).toBe(6)
    expect(shifted.longestStreak).toBe(6)
    expect(shifted.lastActivityDate).toBe('2026-12-16')
    expect(shifted.extended).toBe(false)

    // Verify additive migration 20261216000001 security & concurrency requirements
    const streakMigrationPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261216000001_add_daily_streak_system.sql',
    )
    const sql = readFileSync(streakMigrationPath, 'utf8')
    expect(sql).toContain("streak_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'")
    expect(sql).toContain("conrelid = 'public.profiles'::regclass")
    expect(sql).toContain("conrelid = 'public.user_game_stats'::regclass")
    expect(sql).toContain('pg_catalog.pg_timezone_names')
    expect(sql).toContain('REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;')
    expect(sql).toContain('REVOKE UPDATE (')
    expect(sql).toContain(
      'GRANT UPDATE (display_name, avatar_url) ON TABLE public.profiles TO authenticated;',
    )
    expect(sql).toContain(
      'REVOKE ALL ON TABLE public.user_game_stats FROM PUBLIC, anon, authenticated;',
    )
    expect(sql).toContain(
      'REVOKE ALL ON TABLE public.user_game_stat_tokens FROM PUBLIC, anon, authenticated;',
    )
    expect(sql).toContain(
      'REVOKE ALL ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER) FROM PUBLIC, anon;',
    )
    expect(sql).not.toMatch(/GRANT\s+UPDATE[^;]*ON\s+TABLE\s+public\.user_game_stats/i)
    // Only profiles display_name & avatar_url have GRANT UPDATE — ensure streak columns are never granted
    expect(sql).not.toMatch(
      /GRANT\s+UPDATE\s*\([^)]*(current_streak|longest_streak|last_activity_date|streak_timezone)/i,
    )
    expect(sql).toContain('FOR UPDATE;')
    expect(sql).toContain('SECURITY DEFINER')
    expect(sql).toContain("SET search_path = ''")
    expect(sql).toContain('(SELECT auth.uid())')
  })

  it('rejects unauthenticated stat/streak recordings without calling the RPC', async () => {
    hoisted.getUser.mockResolvedValue({ data: { user: null }, error: null })

    const signedOutExplicit = await recordCompletedGameStat({
      gameId: 'motion-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'unauth-1',
      userId: null,
    })
    expect(signedOutExplicit).toEqual({ saved: false, reason: 'not-authenticated' })

    const signedOutSession = await recordCompletedGameStat({
      gameId: 'geo-sudoku',
      isCompletedPlay: true,
      completionTimeSeconds: 360,
      playToken: 'unauth-2',
    })
    expect(signedOutSession).toEqual({ saved: false, reason: 'not-authenticated' })
    expect(hoisted.rpc).not.toHaveBeenCalled()
  })

  it('falls back to base user_game_stats columns when streak columns do not exist yet, while throwing genuine DB errors', async () => {
    hoisted.select.mockImplementationOnce((...args: unknown[]) => {
      const cols = String(args[0] ?? '')
      if (cols.includes('current_streak')) {
        return {
          eq: vi.fn(() => ({
            order: vi.fn().mockResolvedValue({
              data: null,
              error: {
                code: '42703',
                message: 'column user_game_stats.current_streak does not exist',
              },
            }),
          })),
        }
      }
      return { eq: hoisted.eq }
    })

    // Seed an existing pre-migration game stat row via RPC
    await recordCompletedGameStat({
      gameId: 'queens-challenge',
      isCompletedPlay: true,
      completionTimeSeconds: 112,
      playToken: 'q-pre-mig-1',
      userId: 'user-a',
    })

    // Next call queries with streak columns -> receives 42703 -> retries base columns and returns existing progress
    const rows = await getMyGameStats('user-a')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.game_id).toBe('queens-challenge')
    expect(rows[0]?.games_played).toBe(1)
    expect(rows[0]?.last_completion_time_seconds).toBe(112)
    expect(rows[0]?.current_streak).toBe(1)

    // Genuine non-streak errors (e.g. RLS permission denied or non-streak column) MUST still throw
    hoisted.select.mockImplementationOnce(() => ({
      eq: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({
          data: null,
          error: {
            code: '42501',
            message: 'permission denied for table user_game_stats',
          },
        }),
      })),
    }))

    await expect(getMyGameStats('user-a')).rejects.toThrow(
      /permission denied for table user_game_stats/i,
    )
  })
})
