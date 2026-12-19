import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import {
  AuthContext,
  formatAuthError,
  type AuthActionResult,
  type AuthContextValue,
  type SignUpPayload,
  type SignUpResult,
} from '@/features/auth/authContext'
import { extractGoogleAvatarUrl, isGoogleAccount } from '@/features/profile/identity'
import { isSupabaseConfigured, supabase, supabaseConfigError } from '@/lib/supabase'

export interface AuthProviderProps {
  children: ReactNode
}

async function fetchHydratedSupabaseUser(): Promise<User | null> {
  if (!supabase) return null

  let { data, error } = await supabase.auth.getUser()

  if ((error || !data.user) && typeof supabase.auth.refreshSession === 'function') {
    try {
      const refreshed = await supabase.auth.refreshSession()
      if (!refreshed.error && refreshed.data.session?.user) {
        const retry = await supabase.auth.getUser()
        if (!retry.error && retry.data.user) {
          data = retry.data
          error = null
        } else {
          data = { user: refreshed.data.session.user }
          error = null
        }
      }
    } catch {
      // Keep original result
    }
  }

  if (error || !data.user) {
    return null
  }

  let hydratedUser = data.user
  const needsIdentities =
    !Array.isArray(hydratedUser.identities) ||
    hydratedUser.identities.length === 0 ||
    (isGoogleAccount(hydratedUser) && !extractGoogleAvatarUrl(hydratedUser))

  if (needsIdentities && typeof supabase.auth.getUserIdentities === 'function') {
    try {
      const identitiesResult = await supabase.auth.getUserIdentities()
      if (!identitiesResult.error && Array.isArray(identitiesResult.data?.identities)) {
        hydratedUser = {
          ...hydratedUser,
          identities: identitiesResult.data.identities,
        }
      }
    } catch {
      // Non-fatal: return user from getUser()
    }
  }

  return hydratedUser
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [isRecoverySession, setIsRecoverySession] = useState<boolean>(false)
  const sessionRef = useRef<Session | null>(null)
  const mountedRef = useRef<boolean>(true)
  const lastHydratedTokenRef = useRef<string | null>(null)

  const commitSession = useCallback((next: Session | null) => {
    sessionRef.current = next
    setSession(next)
  }, [])

  const applyRefreshedUserToSession = useCallback(
    async (refreshedUser: User) => {
      if (!mountedRef.current) return
      const current = sessionRef.current
      if (current) {
        commitSession({ ...current, user: refreshedUser })
        return
      }
      if (!supabase) return
      try {
        const { data } = await supabase.auth.getSession()
        if (!mountedRef.current) return
        if (data.session) {
          commitSession({ ...data.session, user: refreshedUser })
        }
      } catch {
        // Ignore if session envelope is unavailable
      }
    },
    [commitSession],
  )

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const refreshedUser = await fetchHydratedSupabaseUser()
    if (!refreshedUser || !mountedRef.current) {
      return refreshedUser
    }

    await applyRefreshedUserToSession(refreshedUser)
    return refreshedUser
  }, [applyRefreshedUserToSession])

  useEffect(() => {
    mountedRef.current = true
    if (!supabase) {
      return () => {
        mountedRef.current = false
      }
    }

    let isMounted = true

    const hydrateIfGoogle = async (activeSession: Session | null) => {
      if (!activeSession?.user || !isGoogleAccount(activeSession.user)) return
      const tokenKey = `${activeSession.user.id}:${activeSession.access_token ?? ''}`
      if (lastHydratedTokenRef.current === tokenKey) return
      lastHydratedTokenRef.current = tokenKey
      const latest = await fetchHydratedSupabaseUser()
      if (!isMounted || !latest) return
      if (sessionRef.current?.user?.id === latest.id || !sessionRef.current) {
        await applyRefreshedUserToSession(latest)
      }
    }

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return
        if (error) {
          commitSession(null)
        } else {
          commitSession(data.session)
          void hydrateIfGoogle(data.session)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!isMounted) return
        commitSession(null)
        setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return
      commitSession(nextSession)
      setLoading(false)

      if (event === 'SIGNED_OUT') {
        lastHydratedTokenRef.current = null
        setIsRecoverySession(false)
      } else if (event === 'PASSWORD_RECOVERY') {
        setIsRecoverySession(true)
      } else if (event === 'USER_UPDATED') {
        setIsRecoverySession(false)
      }

      if (
        nextSession?.user &&
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED')
      ) {
        void hydrateIfGoogle(nextSession)
      }
    })

    return () => {
      isMounted = false
      mountedRef.current = false
      subscription.unsubscribe()
    }
  }, [applyRefreshedUserToSession, commitSession])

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

      lastHydratedTokenRef.current = null
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) {
        return { error: formatAuthError(signOutError) }
      }

      commitSession(null)
      return signInWithGoogle(redirectPath, { promptSelectAccount: true })
    },
    [commitSession, signInWithGoogle],
  )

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

    lastHydratedTokenRef.current = null
    const { error } = await supabase.auth.signOut()
    if (!error) {
      commitSession(null)
    }
    return { error: error ? formatAuthError(error) : null }
  }, [commitSession])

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
