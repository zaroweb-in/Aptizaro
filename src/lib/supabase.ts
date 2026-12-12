import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const rawSupabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''

function getConfigError(url: string, publishableKey: string): string | null {
  if (!url || !publishableKey) {
    return 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.'
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'VITE_SUPABASE_URL must be a valid http or https URL.'
    }
  } catch {
    return 'VITE_SUPABASE_URL is not a valid URL.'
  }

  return null
}

export const supabaseConfigError: string | null = getConfigError(
  rawSupabaseUrl,
  rawSupabasePublishableKey,
)

export const isSupabaseConfigured: boolean = supabaseConfigError === null

export const supabaseRestConfig: { url: string; publishableKey: string } | null =
  isSupabaseConfigured
    ? {
        url: rawSupabaseUrl.replace(/\/+$/, ''),
        publishableKey: rawSupabasePublishableKey,
      }
    : null

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(rawSupabaseUrl, rawSupabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ??
        'Supabase client is unavailable. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
    )
  }

  return supabase
}
