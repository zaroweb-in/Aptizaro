import type { GameSlug } from '@/features/games/registry'

const STORAGE_KEY = 'aptizaro:puzzle-history:v2'
const MAX_FINGERPRINTS_PER_GAME = 150

interface PuzzleHistoryStore {
  version: 2
  games: Record<string, string[]>
}

let memoryFallbackStore: PuzzleHistoryStore = { version: 2, games: {} }

function isValidStore(value: unknown): value is PuzzleHistoryStore {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return record.version === 2 && Boolean(record.games) && typeof record.games === 'object'
}

function readStore(): PuzzleHistoryStore {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return memoryFallbackStore
    }
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { version: 2, games: {} }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isValidStore(parsed)) {
      return { version: 2, games: {} }
    }
    const sanitizedGames: Record<string, string[]> = {}
    for (const [key, list] of Object.entries(parsed.games)) {
      if (Array.isArray(list)) {
        sanitizedGames[key] = list.filter((item): item is string => typeof item === 'string')
      }
    }
    return { version: 2, games: sanitizedGames }
  } catch {
    return memoryFallbackStore
  }
}

function writeStore(store: PuzzleHistoryStore): void {
  memoryFallbackStore = store
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    }
  } catch {
    // Keep memory fallback if storage access fails
  }
}

export function getRecentPuzzleFingerprints(gameSlug: GameSlug): readonly string[] {
  const store = readStore()
  return store.games[gameSlug] ?? []
}

export function hasSeenPuzzleFingerprint(gameSlug: GameSlug, fingerprint: string): boolean {
  return getRecentPuzzleFingerprints(gameSlug).includes(fingerprint)
}

export function recordPuzzleFingerprints(
  gameSlug: GameSlug,
  fingerprints: readonly string[],
): void {
  if (fingerprints.length === 0) return

  const store = readStore()
  const existing = store.games[gameSlug] ?? []
  const merged = [...existing]

  for (const fp of fingerprints) {
    const idx = merged.indexOf(fp)
    if (idx !== -1) {
      merged.splice(idx, 1)
    }
    merged.push(fp)
  }

  const trimmed =
    merged.length > MAX_FINGERPRINTS_PER_GAME
      ? merged.slice(merged.length - MAX_FINGERPRINTS_PER_GAME)
      : merged

  writeStore({
    version: 2,
    games: {
      ...store.games,
      [gameSlug]: trimmed,
    },
  })
}

export function clearPuzzleHistory(gameSlug?: GameSlug): void {
  if (!gameSlug) {
    writeStore({ version: 2, games: {} })
    return
  }
  const store = readStore()
  const nextGames = { ...store.games }
  delete nextGames[gameSlug]
  writeStore({ version: 2, games: nextGames })
}
