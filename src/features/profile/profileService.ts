import type { Profile } from '@/lib/database.types'
import { requireSupabase } from '@/lib/supabase'
import {
  isMissingAvatarSourceColumnError,
  isMissingStreakColumnError,
} from '@/lib/supabaseSchemaCompat'

const BASE_PROFILE_COLUMNS = 'id, display_name, avatar_url, created_at, updated_at'
const STREAK_PROFILE_COLUMNS = `${BASE_PROFILE_COLUMNS}, current_streak, longest_streak, last_activity_date, streak_timezone`
const FULL_PROFILE_COLUMNS = `${STREAK_PROFILE_COLUMNS}, avatar_source`

function normalizeProfile(
  row: Omit<
    Profile,
    'current_streak' | 'longest_streak' | 'last_activity_date' | 'streak_timezone' | 'avatar_source'
  > &
    Partial<
      Pick<
        Profile,
        | 'current_streak'
        | 'longest_streak'
        | 'last_activity_date'
        | 'streak_timezone'
        | 'avatar_source'
      >
    >,
): Profile {
  return {
    ...row,
    avatar_source: row.avatar_source,
    current_streak: typeof row.current_streak === 'number' ? row.current_streak : 0,
    longest_streak: typeof row.longest_streak === 'number' ? row.longest_streak : 0,
    last_activity_date: row.last_activity_date ?? null,
    streak_timezone: row.streak_timezone?.trim() || 'Asia/Kolkata',
  }
}

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select(FULL_PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()

  if (!error) {
    return data ? normalizeProfile(data) : null
  }

  if (isMissingAvatarSourceColumnError(error)) {
    const streakFallback = await client
      .from('profiles')
      .select(STREAK_PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()

    if (!streakFallback.error) {
      return streakFallback.data ? normalizeProfile(streakFallback.data) : null
    }
    if (!isMissingStreakColumnError(streakFallback.error)) {
      throw new Error(streakFallback.error.message)
    }
  } else if (!isMissingStreakColumnError(error)) {
    throw new Error(error.message)
  }

  const fallback = await client
    .from('profiles')
    .select(BASE_PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()

  if (fallback.error) {
    throw new Error(fallback.error.message)
  }

  return fallback.data ? normalizeProfile(fallback.data) : null
}

export async function updateMyProfile(
  userId: string,
  updates: {
    display_name?: string | null
    avatar_url?: string | null
    avatar_source?: 'default' | 'custom' | 'google'
  },
): Promise<Profile> {
  const client = requireSupabase()
  const payload: {
    display_name?: string | null
    avatar_url?: string | null
    avatar_source?: 'default' | 'custom' | 'google'
  } = {}
  if ('display_name' in updates) {
    payload.display_name = updates.display_name ?? null
  }
  if ('avatar_url' in updates) {
    payload.avatar_url = updates.avatar_url ?? null
  }
  if ('avatar_source' in updates && updates.avatar_source !== undefined) {
    payload.avatar_source = updates.avatar_source
  }

  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select(FULL_PROFILE_COLUMNS)
    .single()

  if (!error) {
    return normalizeProfile(data)
  }

  if (isMissingAvatarSourceColumnError(error)) {
    const { avatar_source: _ignored, ...payloadWithoutSource } = payload
    void _ignored
    const streakFallback = await client
      .from('profiles')
      .update(payloadWithoutSource)
      .eq('id', userId)
      .select(STREAK_PROFILE_COLUMNS)
      .single()

    if (!streakFallback.error) {
      return normalizeProfile(streakFallback.data)
    }
    if (!isMissingStreakColumnError(streakFallback.error)) {
      throw new Error(streakFallback.error.message)
    }
  } else if (!isMissingStreakColumnError(error)) {
    throw new Error(error.message)
  }

  const { avatar_source: _ignored2, ...basePayload } = payload
  void _ignored2
  const fallback = await client
    .from('profiles')
    .update(basePayload)
    .eq('id', userId)
    .select(BASE_PROFILE_COLUMNS)
    .single()

  if (fallback.error) {
    throw new Error(fallback.error.message)
  }

  return normalizeProfile(fallback.data)
}
