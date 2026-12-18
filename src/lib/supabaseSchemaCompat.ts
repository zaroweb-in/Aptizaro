export interface SupabaseErrorShape {
  readonly code?: string | null
  readonly message?: string | null
  readonly details?: string | null
  readonly hint?: string | null
}

const STREAK_COLUMN_NAMES = [
  'current_streak',
  'longest_streak',
  'last_activity_date',
  'streak_timezone',
] as const

/**
 * Returns true ONLY when PostgREST / PostgreSQL rejects a query specifically because
 * one of the additive Daily Streak columns has not yet been applied in Supabase
 * (SQLSTATE `42703` undefined_column or PostgREST `PGRST204` missing column).
 * Genuine DB, RLS, network, or unrelated column errors return false and must re-throw.
 */
export function isMissingStreakColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as SupabaseErrorShape
  const code = typeof err.code === 'string' ? err.code : ''
  const combined = `${err.message ?? ''} ${err.details ?? ''} ${err.hint ?? ''}`.toLowerCase()

  const referencesStreakColumn = STREAK_COLUMN_NAMES.some((col) => combined.includes(col))
  if (!referencesStreakColumn) return false

  return (
    code === '42703' ||
    code === 'PGRST204' ||
    combined.includes('does not exist') ||
    combined.includes('could not find')
  )
}

export function isMissingAvatarSourceColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as SupabaseErrorShape
  const code = typeof err.code === 'string' ? err.code : ''
  const combined = `${err.message ?? ''} ${err.details ?? ''} ${err.hint ?? ''}`.toLowerCase()

  if (!combined.includes('avatar_source')) return false

  return (
    code === '42703' ||
    code === 'PGRST204' ||
    combined.includes('does not exist') ||
    combined.includes('could not find')
  )
}

/**
 * Returns true ONLY when PostgREST / PostgreSQL rejects an RPC call specifically because
 * a new RPC function or overloaded signature has not yet been applied in Supabase
 * (PostgREST `PGRST202` or PostgreSQL `42883` undefined_function).
 * Genuine DB, RLS, validation, or network errors return false and must re-throw.
 */
export function isMissingRpcError(error: unknown, functionName: string): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as SupabaseErrorShape
  const code = typeof err.code === 'string' ? err.code : ''
  const combined = `${err.message ?? ''} ${err.details ?? ''} ${err.hint ?? ''}`.toLowerCase()
  const fnLower = functionName.toLowerCase()

  if (!combined.includes(fnLower)) {
    return false
  }

  return (
    code === 'PGRST202' ||
    code === '42883' ||
    combined.includes('could not find the function') ||
    (combined.includes('function') && combined.includes('does not exist'))
  )
}
