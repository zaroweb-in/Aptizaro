import { createContext, useContext, useEffect } from 'react'

export interface GameFocusModeSnapshot {
  isFocusMode: boolean
  isRunActive: boolean
  gameTitle: string | null
}

export interface GameFocusModeContextValue extends GameFocusModeSnapshot {
  setFocusState: (state: GameFocusModeSnapshot) => void
}

const DEFAULT_SNAPSHOT: GameFocusModeSnapshot = {
  isFocusMode: false,
  isRunActive: false,
  gameTitle: null,
}

const DEFAULT_CONTEXT: GameFocusModeContextValue = {
  ...DEFAULT_SNAPSHOT,
  setFocusState: () => {},
}

export const GameFocusModeContext = createContext<GameFocusModeContextValue>(DEFAULT_CONTEXT)

export function useGameFocusMode(): GameFocusModeContextValue {
  return useContext(GameFocusModeContext)
}

export function useGameFocusModeState(
  isFocusMode: boolean,
  isRunActive: boolean,
  gameTitle: string,
): void {
  const { setFocusState } = useContext(GameFocusModeContext)

  useEffect(() => {
    setFocusState({
      isFocusMode,
      isRunActive,
      gameTitle: isFocusMode ? gameTitle : null,
    })
  }, [gameTitle, isFocusMode, isRunActive, setFocusState])

  useEffect(() => {
    return () => {
      setFocusState(DEFAULT_SNAPSHOT)
    }
  }, [setFocusState])
}
