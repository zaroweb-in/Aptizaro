import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  GameFocusModeContext,
  type GameFocusModeSnapshot,
} from '@/features/games/context/gameFocusMode'

const INITIAL_STATE: GameFocusModeSnapshot = {
  isFocusMode: false,
  isRunActive: false,
  gameTitle: null,
}

export function GameFocusModeProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<GameFocusModeSnapshot>(INITIAL_STATE)

  const setFocusState = useCallback((next: GameFocusModeSnapshot) => {
    setSnapshot((prev) => {
      if (
        prev.isFocusMode === next.isFocusMode &&
        prev.isRunActive === next.isRunActive &&
        prev.gameTitle === next.gameTitle
      ) {
        return prev
      }
      return next
    })
  }, [])

  const value = useMemo(
    () => ({
      ...snapshot,
      setFocusState,
    }),
    [setFocusState, snapshot],
  )

  return <GameFocusModeContext.Provider value={value}>{children}</GameFocusModeContext.Provider>
}
