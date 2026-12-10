import type { Profile } from '@/lib/database.types'
import { requireSupabase } from '@/lib/supabase'

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select('id, display_name, avatar_url, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function updateMyProfile(
  userId: string,
  updates: { display_name: string | null },
): Promise<Profile> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .update({ display_name: updates.display_name })
    .eq('id', userId)
    .select('id, display_name, avatar_url, created_at, updated_at')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}
