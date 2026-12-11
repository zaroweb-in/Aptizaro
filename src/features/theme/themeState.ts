import { createContext, useContext } from 'react'

export type ThemeMode = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'aptizaro:theme'

export interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (nextTheme: ThemeMode) => void
  toggleTheme: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function readInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme
    if (attr === 'light' || attr === 'dark') {
      return attr
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (stored === 'light' || stored === 'dark') {
        return stored
      }
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }
  }

  return 'dark'
}

export function applyThemeToDocument(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  const themeMeta = document.querySelector('meta[name="theme-color"]')
  if (themeMeta) {
    themeMeta.setAttribute('content', theme === 'light' ? '#F7F5F2' : '#0B0B0B')
  }
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (ctx) {
    return ctx
  }

  // Fallback for isolated route/component tests rendered without ThemeProvider
  return {
    theme: readInitialTheme(),
    setTheme: (nextTheme: ThemeMode) => {
      applyThemeToDocument(nextTheme)
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
      } catch {
        // Ignore storage failures
      }
    },
    toggleTheme: () => {
      const next: ThemeMode = readInitialTheme() === 'dark' ? 'light' : 'dark'
      applyThemeToDocument(next)
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // Ignore storage failures
      }
    },
  }
}
