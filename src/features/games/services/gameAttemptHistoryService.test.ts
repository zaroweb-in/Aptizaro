import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameRunMetrics } from '@/features/games/types'

const hoisted = vi.hoisted(() => {
  const attemptUpsert = vi.fn()
  const answerUpsert = vi.fn()
  const getUser = vi.fn()

  return {
    attemptUpsert,
    answerUpsert,
    getUser,
    mockSupabase: {
      auth: {
        getUser,
      },
      from: vi.fn((table: string) => {
        if (table === 'game_attempts') {
          return { upsert: attemptUpsert }
        }
        if (table === 'attempt_answers') {
          return { upsert: answerUpsert }
        }
        throw new Error(`Unexpected table: ${table}`)
      }),
    },
  }
})

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: hoisted.mockSupabase,
  supabaseRestConfig: {
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_test_key',
  },
  supabaseConfigError: null,
  requireSupabase: () => hoisted.mockSupabase,
}))

import {
  flushPendingAttemptSaves,
  resetAttemptHistoryPersistenceForTests,
  saveGameAttemptHistory,
  saveGameAttemptHistoryKeepalive,
} from '@/features/games/services/gameAttemptHistoryService'

function buildMetrics(overrides: Partial<GameRunMetrics> = {}): GameRunMetrics {
  return {
    attemptId: 'run-showcase-100',
    startedAt: '2026-12-11T10:00:00.000Z',
    totalScore: 20,
    correctCount: 2,
    incorrectCount: 1,
    skippedCount: 1,
    levelsCompleted: 2,
    highestLevelReached: 3,
    accuracyPercent: 50,
    totalElapsedSeconds: 360,
    durationSeconds: 360,
    remainingSeconds: 0,
    rankedEligible: true,
    results: [
      {
        puzzleId: 'p-1',
        levelNumber: 1,
        difficultyBand: 'very-easy',
        selectedOptionId: 'circle',
        elapsedSeconds: 15,
        usedHint: false,
        outcome: 'correct',
        pointsAwarded: 10,
        correctAnswer: 'circle',
        questionSnapshot: { explanation: 'Circle is unique in row and column.' },
      },
      {
        puzzleId: 'p-2',
        levelNumber: 2,
        difficultyBand: 'very-easy',
        selectedOptionId: 'square',
        elapsedSeconds: 18,
        usedHint: false,
        outcome: 'incorrect',
        pointsAwarded: 0,
        correctAnswer: 'star',
        questionSnapshot: { explanation: 'Star was missing.' },
      },
      {
        puzzleId: 'p-3',
        levelNumber: 2,
        difficultyBand: 'very-easy',
        selectedOptionId: null,
        elapsedSeconds: 12,
        usedHint: false,
        outcome: 'skipped',
        pointsAwarded: 0,
        correctAnswer: 'star',
        questionSnapshot: { explanation: 'Skipped.' },
      },
      {
        puzzleId: 'p-4',
        levelNumber: 2,
        difficultyBand: 'very-easy',
        selectedOptionId: 'star',
        elapsedSeconds: 20,
        usedHint: false,
        outcome: 'correct',
        pointsAwarded: 10,
        correctAnswer: 'star',
        questionSnapshot: { explanation: 'Solved on retry.' },
      },
    ],
    ...overrides,
  }
}

describe('gameAttemptHistoryService showcase compatibility (schema 000001)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetAttemptHistoryPersistenceForTests()
    hoisted.attemptUpsert.mockReset().mockResolvedValue({ error: null })
    hoisted.answerUpsert.mockReset().mockResolvedValue({ error: null })
    hoisted.getUser.mockReset().mockResolvedValue({
      data: { user: { id: 'user-a' } },
      error: null,
    })
  })

  it('saves expired and abandoned sessions via insert-only upsert without remaining_seconds and skips unsupported lifecycles', async () => {
    const active = await saveGameAttemptHistory('geo-sudoku', buildMetrics(), 'ACTIVE', {
      userId: 'user-a',
    })
    const interrupted = await saveGameAttemptHistory('geo-sudoku', buildMetrics(), 'INTERRUPTED', {
      userId: 'user-a',
    })
    expect(active).toEqual({ saved: false, reason: 'invalid-lifecycle' })
    expect(interrupted).toEqual({ saved: false, reason: 'invalid-lifecycle' })
    expect(hoisted.attemptUpsert).not.toHaveBeenCalled()

    // Completed 6-minute run ('expired')
    const expiredMetrics = buildMetrics()
    const expiredResult = await saveGameAttemptHistory('geo-sudoku', expiredMetrics, 'EXPIRED', {
      userId: 'user-a',
    })
    expect(expiredResult).toEqual({ saved: true, status: 'expired' })
    expect(hoisted.attemptUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'run-showcase-100',
        user_id: 'user-a',
        game_slug: 'geo-sudoku',
        status: 'expired',
        elapsed_seconds: 360,
        total_score: 20,
        correct_count: 2,
        incorrect_count: 1,
        skipped_count: 1,
      }),
      { onConflict: 'id', ignoreDuplicates: true },
    )

    const insertedAttemptPayload = hoisted.attemptUpsert.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >
    expect('remaining_seconds' in insertedAttemptPayload).toBe(false)

    expect(hoisted.answerUpsert).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ attempt_id: 'run-showcase-100', round_index: 1 }),
        expect.objectContaining({ attempt_id: 'run-showcase-100', round_index: 4 }),
      ]),
      { onConflict: 'attempt_id,round_index', ignoreDuplicates: true },
    )

    // Duplicate finalize for the same attemptId does not repeat DB writes
    const duplicate = await saveGameAttemptHistory('geo-sudoku', expiredMetrics, 'EXPIRED', {
      userId: 'user-a',
    })
    expect(duplicate).toEqual({ saved: false, reason: 'duplicate-skipped', status: 'expired' })
    expect(hoisted.attemptUpsert).toHaveBeenCalledTimes(1)

    // Ended-early run ('abandoned') uses a separate attemptId and insert-only upsert
    const abandonedMetrics = buildMetrics({
      attemptId: 'run-showcase-abandoned',
      totalElapsedSeconds: 95,
      remainingSeconds: 265,
    })
    const abandonedResult = await saveGameAttemptHistory(
      'motion-challenge',
      abandonedMetrics,
      'ABANDONED',
      { userId: 'user-a' },
    )
    expect(abandonedResult).toEqual({ saved: true, status: 'abandoned' })
    expect(hoisted.attemptUpsert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        id: 'run-showcase-abandoned',
        status: 'abandoned',
        elapsed_seconds: 95,
      }),
      { onConflict: 'id', ignoreDuplicates: true },
    )
  })

  it('propagates errors on failed saves and leaves pre-existing localStorage checkpoint data untouched', async () => {
    window.localStorage.setItem(
      'aptizaro:pending-attempt-checkpoints:v1',
      JSON.stringify({ stale: { userId: 'user-a' } }),
    )

    hoisted.attemptUpsert.mockResolvedValueOnce({
      error: new Error('Supabase insert failed'),
    })

    await expect(
      saveGameAttemptHistory(
        'switch-challenge',
        buildMetrics({ attemptId: 'run-fail-1' }),
        'EXPIRED',
        { userId: 'user-a' },
      ),
    ).rejects.toThrow('Supabase insert failed')

    expect(
      saveGameAttemptHistoryKeepalive('switch-challenge', buildMetrics(), 'INTERRUPTED', {
        userId: 'user-a',
        accessToken: 'token-123',
      }),
    ).toBe(false)

    await flushPendingAttemptSaves('user-a')
    expect(window.localStorage.getItem('aptizaro:pending-attempt-checkpoints:v1')).not.toBeNull()
  })
})
