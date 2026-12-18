import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import {
  AuthContext,
  formatAuthError,
  type AuthActionResult,
  type AuthContextValue,
  type SignUpPayload,
  type SignUpResult,
} from '@/features/auth/authContext'
import { isSupabaseConfigured, supabase, supabaseConfigError } from '@/lib/supabase'

export interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [isRecoverySession, setIsRecoverySession] = useState<boolean>(false)

  useEffect(() => {
    if (!supabase) {
      return
    }

    let isMounted = true

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return
        if (error) {
          setSession(null)
        } else {
          setSession(data.session)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!isMounted) return
        setSession(null)
        setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return
      setSession(nextSession)
      setLoading(false)

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoverySession(true)
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setIsRecoverySession(false)
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' }
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      return { error: error ? formatAuthError(error) : null }
    },
    [],
  )

  const signUpWithEmail = useCallback(
    async ({ email, password, displayName }: SignUpPayload): Promise<SignUpResult> => {
      if (!supabase) {
        return {
          error: supabaseConfigError ?? 'Supabase is not configured.',
          needsEmailConfirmation: false,
        }
      }

      const trimmedName = displayName?.trim()
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: trimmedName ? { display_name: trimmedName } : undefined,
        },
      })

      if (error) {
        return { error: formatAuthError(error), needsEmailConfirmation: false }
      }

      const needsEmailConfirmation = data.session === null && data.user !== null
      return { error: null, needsEmailConfirmation }
    },
    [],
  )

  const signInWithGoogle = useCallback(
    async (
      redirectPath = '/profile',
      options?: { promptSelectAccount?: boolean },
    ): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' }
      }

      const safeTarget = redirectPath.startsWith('/') ? redirectPath : '/profile'
      const promptSelectAccount = options?.promptSelectAccount ?? false
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${safeTarget}`,
          ...(promptSelectAccount ? { queryParams: { prompt: 'select_account' } } : {}),
        },
      })

      return { error: error ? formatAuthError(error) : null }
    },
    [],
  )

  const switchGoogleAccount = useCallback(
    async (redirectPath = '/profile'): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' }
      }

      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) {
        return { error: formatAuthError(signOutError) }
      }

      return signInWithGoogle(redirectPath, { promptSelectAccount: true })
    },
    [signInWithGoogle],
  )

  const refreshUser = useCallback(async (): Promise<User | null> => {
    if (!supabase) {
      return null
    }

    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) {
      return null
    }

    const refreshedUser = data.user
    setSession((prev) => (prev ? { ...prev, user: refreshedUser } : prev))
    return refreshedUser
  }, [])

  const sendPasswordResetEmail = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: supabaseConfigError ?? 'Supabase is not configured.' }
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    return { error: error ? formatAuthError(error) : null }
  }, [])

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: supabaseConfigError ?? 'Supabase is not configured.' }
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (!error) {
      setIsRecoverySession(false)
    }

    return { error: error ? formatAuthError(error) : null }
  }, [])

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      return { error: supabaseConfigError ?? 'Supabase is not configured.' }
    }

    const { error } = await supabase.auth.signOut()
    return { error: error ? formatAuthError(error) : null }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isRecoverySession,
      isConfigured: isSupabaseConfigured,
      configError: supabaseConfigError,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      switchGoogleAccount,
      refreshUser,
      sendPasswordResetEmail,
      updatePassword,
      signOut,
    }),
    [
      session,
      loading,
      isRecoverySession,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      switchGoogleAccount,
      refreshUser,
      sendPasswordResetEmail,
      updatePassword,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
