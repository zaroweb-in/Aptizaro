import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserGameStat } from '@/lib/database.types'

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

const hoisted = vi.hoisted(() => {
  const store = new Map<string, UserGameStat>()
  const tokenStore = new Set<string>()
  let seq = 0
  let preCommitDelay: (() => Promise<void>) | null = null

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
      const serverRecordedMs = Date.parse('2026-12-15T12:00:00.000Z') + seq * 1000
      const serverRecordedIso = new Date(serverRecordedMs).toISOString()

      // Allow tests to simulate an earlier server request completing its upsert after a newer one.
      if (preCommitDelay) {
        const delay = preCommitDelay
        preCommitDelay = null
        await delay()
      }

      const statKey = `${uid}:${args.p_game_id}`
      const tokenKey = `${uid}:${args.p_game_id}:${token}`
      const existing = store.get(statKey)

      if (tokenStore.has(tokenKey)) {
        return { data: existing ? [existing] : [], error: null }
      }

      tokenStore.add(tokenKey)
      const commitUpdatedAtIso = new Date(
        Date.parse('2026-12-15T12:00:00.000Z') + Math.max(seq, tokenStore.size) * 1000,
      ).toISOString()

      if (!existing) {
        const created: UserGameStat = {
          id: `stat-${seq}`,
          user_id: uid,
          game_id: args.p_game_id,
          games_played: 1,
          last_completion_time_seconds: args.p_completion_time_seconds ?? null,
          last_played_at: serverRecordedIso,
          updated_at: commitUpdatedAtIso,
        }
        store.set(statKey, created)
        return { data: [created], error: null }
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
      }
      store.set(statKey, updated)
      return { data: [updated], error: null }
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
      }))
    return { data: rows, error: null }
  })

  const eq = vi.fn(() => ({ order }))
  const select = vi.fn(() => ({ eq }))
  const getUser = vi.fn()

  return {
    store,
    tokenStore,
    setNextPreCommitDelay: (fn: () => Promise<void>) => {
      preCommitDelay = fn
    },
    resetSeq: () => {
      seq = 0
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
})
