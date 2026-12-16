import type { Profile } from '@/lib/database.types'
import { requireSupabase } from '@/lib/supabase'
import { isMissingStreakColumnError } from '@/lib/supabaseSchemaCompat'

const BASE_PROFILE_COLUMNS = 'id, display_name, avatar_url, created_at, updated_at'

const STREAK_PROFILE_COLUMNS = `${BASE_PROFILE_COLUMNS}, current_streak, longest_streak, last_activity_date, streak_timezone`

function normalizeProfile(
  row: Omit<
    Profile,
    'current_streak' | 'longest_streak' | 'last_activity_date' | 'streak_timezone'
  > &
    Partial<
      Pick<Profile, 'current_streak' | 'longest_streak' | 'last_activity_date' | 'streak_timezone'>
    >,
): Profile {
  return {
    ...row,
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
    .select(STREAK_PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()

  if (!error) {
    return data ? normalizeProfile(data) : null
  }

  if (!isMissingStreakColumnError(error)) {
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
  updates: { display_name?: string | null; avatar_url?: string | null },
): Promise<Profile> {
  const client = requireSupabase()
  const payload: { display_name?: string | null; avatar_url?: string | null } = {}
  if ('display_name' in updates) {
    payload.display_name = updates.display_name ?? null
  }
  if ('avatar_url' in updates) {
    payload.avatar_url = updates.avatar_url ?? null
  }

  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select(STREAK_PROFILE_COLUMNS)
    .single()

  if (!error) {
    return normalizeProfile(data)
  }

  if (!isMissingStreakColumnError(error)) {
    throw new Error(error.message)
  }

  const fallback = await client
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select(BASE_PROFILE_COLUMNS)
    .single()

  if (fallback.error) {
    throw new Error(fallback.error.message)
  }

  return normalizeProfile(fallback.data)
}
