import { describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({
  select: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  requireSupabase: () => ({
    from: vi.fn((table: string) => {
      if (table === 'profiles') {
        return {
          select: hoisted.select,
          update: hoisted.update,
        }
      }
      throw new Error(`Unexpected table: ${table}`)
    }),
  }),
}))

import { getMyProfile, updateMyProfile } from '@/features/profile/profileService'
import { isMissingRpcError, isMissingStreakColumnError } from '@/lib/supabaseSchemaCompat'

describe('supabaseSchemaCompat & profileService pre-migration fallback', () => {
  it('identifies missing streak column errors narrowly and never masks unrelated errors', () => {
    expect(
      isMissingStreakColumnError({
        code: '42703',
        message: 'column user_game_stats.current_streak does not exist',
      }),
    ).toBe(true)
    expect(
      isMissingStreakColumnError({
        code: 'PGRST204',
        message: "Could not find the 'streak_timezone' column of 'profiles' in the schema cache",
      }),
    ).toBe(true)
    expect(
      isMissingStreakColumnError({
        code: '42703',
        message: 'column user_game_stats.games_played does not exist',
      }),
    ).toBe(false)
    expect(
      isMissingStreakColumnError({
        code: '42501',
        message: 'permission denied for table user_game_stats',
      }),
    ).toBe(false)

    expect(
      isMissingRpcError(
        {
          code: 'PGRST202',
          message:
            'Could not find the function public.get_daily_leaderboard(p_limit) in schema cache',
        },
        'get_daily_leaderboard',
      ),
    ).toBe(true)
    expect(
      isMissingRpcError(
        {
          code: 'P0001',
          message: 'Points out of valid bounds in record_completed_game_stat',
        },
        'record_completed_game_stat',
      ),
    ).toBe(false)
  })

  it('loads and updates profiles smoothly when streak columns are not yet in production, while propagating real DB errors', async () => {
    const baseRow = {
      id: 'prof-1',
      display_name: 'Aarav',
      avatar_url: 'aptizaro:avatar:az-avatar-01',
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    }

    hoisted.select.mockImplementation((cols: string) => ({
      eq: vi.fn(() => ({
        maybeSingle: vi.fn().mockResolvedValue(
          cols.includes('current_streak')
            ? {
                data: null,
                error: {
                  code: '42703',
                  message: 'column profiles.current_streak does not exist',
                },
              }
            : { data: baseRow, error: null },
        ),
      })),
    }))

    const loaded = await getMyProfile('prof-1')
    expect(loaded).toEqual({
      ...baseRow,
      current_streak: 0,
      longest_streak: 0,
      last_activity_date: null,
      streak_timezone: 'Asia/Kolkata',
    })

    hoisted.update.mockImplementation(() => ({
      eq: vi.fn(() => ({
        select: vi.fn((cols: string) => ({
          single: vi.fn().mockResolvedValue(
            cols.includes('current_streak')
              ? {
                  data: null,
                  error: {
                    code: '42703',
                    message: 'column profiles.streak_timezone does not exist',
                  },
                }
              : {
                  data: { ...baseRow, display_name: 'Aarav M.' },
                  error: null,
                },
          ),
        })),
      })),
    }))

    const updated = await updateMyProfile('prof-1', { display_name: 'Aarav M.' })
    expect(updated.display_name).toBe('Aarav M.')
    expect(updated.streak_timezone).toBe('Asia/Kolkata')

    // Genuine permission errors still reject loudly
    hoisted.select.mockImplementationOnce(() => ({
      eq: vi.fn(() => ({
        maybeSingle: vi.fn().mockResolvedValue({
          data: null,
          error: { code: '42501', message: 'permission denied for table profiles' },
        }),
      })),
    }))
    await expect(getMyProfile('prof-1')).rejects.toThrow(/permission denied for table profiles/i)
  })
})
