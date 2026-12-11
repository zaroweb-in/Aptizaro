import { useCallback, useContext } from 'react'
import { AuthContext } from '@/features/auth/authContext'
import type { useGameSession } from '@/features/games/hooks/useGameSession'
import type { GameSlug } from '@/features/games/registry'

export const DEFAULT_CHECKPOINT_INTERVAL_MS = 15_000

export interface UseGameAttemptAutosaveOptions {
  gameSlug: GameSlug
  session: Pick<
    ReturnType<typeof useGameSession>,
    'attemptId' | 'lifecycle' | 'isRunComplete' | 'metrics' | 'getLiveMetrics'
  >
  elapsedSeconds: number
  checkpointIntervalMs?: number
}

/**
 * Showcase compatibility mode: active/interrupted checkpointing is deferred until schema 000002.
 * Finalized runs ('expired' and 'abandoned') still save via onRunFinished -> saveGameAttemptHistory.
 */
export function useGameAttemptAutosave(options: UseGameAttemptAutosaveOptions) {
  void options
  const authContext = useContext(AuthContext)
  const userId = authContext ? (authContext.user?.id ?? null) : undefined

  const flushInterruptedBeforeRestart = useCallback(() => {
    // No-op while interrupted checkpoints are deferred for 000001 database compatibility.
  }, [])

  return {
    userId,
    flushInterruptedBeforeRestart,
  }
}
