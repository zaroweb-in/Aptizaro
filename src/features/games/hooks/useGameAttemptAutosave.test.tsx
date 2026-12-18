import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { useGameAttemptAutosave } from '@/features/games/hooks/useGameAttemptAutosave'
import { useGameSession } from '@/features/games/hooks/useGameSession'

const hoisted = vi.hoisted(() => ({
  saveGameAttemptHistory: vi.fn().mockResolvedValue({ saved: true, status: 'expired' }),
  saveGameAttemptHistoryKeepalive: vi.fn().mockReturnValue(false),
}))

vi.mock('@/features/games/services/gameAttemptHistoryService', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/features/games/services/gameAttemptHistoryService')>()
  return {
    ...actual,
    saveGameAttemptHistory: hoisted.saveGameAttemptHistory,
    saveGameAttemptHistoryKeepalive: hoisted.saveGameAttemptHistoryKeepalive,
  }
})

const signedInAuthValue: AuthContextValue = {
  session: {
    access_token: 'access-token-123',
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'refresh-123',
    user: {
      id: 'user-1',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'student@example.com',
      created_at: '2026-12-10T00:00:00Z',
      app_metadata: {},
      user_metadata: {},
    },
  },
  user: {
    id: 'user-1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'student@example.com',
    created_at: '2026-12-10T00:00:00Z',
    app_metadata: {},
    user_metadata: {},
  },
  loading: false,
  isRecoverySession: false,
  isConfigured: true,
  configError: null,
  signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
  signUpWithEmail: vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: false }),
  signInWithGoogle: vi.fn().mockResolvedValue({ error: null }),
  switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
  refreshUser: vi.fn().mockResolvedValue(null),
  sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
  updatePassword: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue({ error: null }),
}

function wrapper({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={signedInAuthValue}>{children}</AuthContext.Provider>
}

describe('useGameAttemptAutosave showcase compatibility', () => {
  beforeEach(() => {
    hoisted.saveGameAttemptHistory.mockClear()
    hoisted.saveGameAttemptHistoryKeepalive.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not send unsupported interrupted checkpoints on round submit, intervals, pagehide, or unmount', () => {
    vi.useFakeTimers()

    const { result, rerender, unmount } = renderHook(
      ({ elapsed }: { elapsed: number }) => {
        const session = useGameSession({
          runDurationSeconds: 360,
          onAdvanceLevel: vi.fn(),
        })
        const autosave = useGameAttemptAutosave({
          gameSlug: 'switch-challenge',
          session,
          elapsedSeconds: elapsed,
        })
        return { session, autosave }
      },
      { initialProps: { elapsed: 0 }, wrapper },
    )

    expect(result.current.autosave.userId).toBe('user-1')

    act(() => {
      result.current.session.startRun()
    })
    rerender({ elapsed: 20 })
    act(() => {
      vi.advanceTimersByTime(30_000)
      result.current.session.submitAnswer('p-1', '1234', 'correct', 50, {
        correctAnswer: '1234',
      })
      window.dispatchEvent(new Event('pagehide'))
      result.current.autosave.flushInterruptedBeforeRestart()
    })
    unmount()

    expect(hoisted.saveGameAttemptHistory).not.toHaveBeenCalled()
    expect(hoisted.saveGameAttemptHistoryKeepalive).not.toHaveBeenCalled()
  })
})
