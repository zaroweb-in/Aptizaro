import type { AuthError, Session, User } from '@supabase/supabase-js'
import { createContext } from 'react'

export interface AuthActionResult {
  error: string | null
}

export interface SignUpResult extends AuthActionResult {
  needsEmailConfirmation: boolean
}

export interface SignUpPayload {
  email: string
  password: string
  displayName?: string
}

export interface AuthContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  isRecoverySession: boolean
  isConfigured: boolean
  configError: string | null
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>
  signUpWithEmail: (payload: SignUpPayload) => Promise<SignUpResult>
  signInWithGoogle: (
    redirectPath?: string,
    options?: { promptSelectAccount?: boolean },
  ) => Promise<AuthActionResult>
  switchGoogleAccount: (redirectPath?: string) => Promise<AuthActionResult>
  refreshUser: () => Promise<User | null>
  sendPasswordResetEmail: (email: string) => Promise<AuthActionResult>
  updatePassword: (newPassword: string) => Promise<AuthActionResult>
  signOut: () => Promise<AuthActionResult>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function formatAuthError(error: unknown): string {
  if (!error) return 'An unexpected authentication error occurred.'

  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : ((error as AuthError).message ?? 'An unexpected authentication error occurred.')

  const normalized = message.toLowerCase()

  if (normalized.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials and try again.'
  }

  if (normalized.includes('email not confirmed')) {
    return 'Please verify your email address before signing in.'
  }

  if (normalized.includes('user already registered')) {
    return 'An account with this email address already exists. Try signing in instead.'
  }

  if (
    normalized.includes('unsupported provider') ||
    normalized.includes('provider is not enabled')
  ) {
    return 'Google sign-in is not enabled on this Supabase project yet. Use email and password, or enable the Google provider in your Supabase dashboard.'
  }

  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment before trying again.'
  }

  if (normalized.includes('same password')) {
    return 'Please choose a new password that differs from your current password.'
  }

  return message
}

export function getSafeRedirectPath(state: unknown, fallback = '/profile'): string {
  if (
    state &&
    typeof state === 'object' &&
    'from' in state &&
    typeof (state as { from: unknown }).from === 'string'
  ) {
    const candidate = (state as { from: string }).from
    if (
      candidate.startsWith('/') &&
      !candidate.startsWith('//') &&
      !candidate.startsWith('/login') &&
      !candidate.startsWith('/register')
    ) {
      return candidate
    }
  }

  return fallback
}
