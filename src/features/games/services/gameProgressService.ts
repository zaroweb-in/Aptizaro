import type { GameSlug } from '@/features/games/registry'

const STORAGE_KEY = 'aptizaro:game-progress:v2'

export interface EndlessRunStats {
  highestLevelReached: number
  bestScore: number
  bestAccuracyPercent: number
  bestLevelsCompleted: number
  bestTimeSeconds: number | null
  totalRuns: number
  totalLevelsCompleted: number
  lastAttemptId: string | null
  lastPlayedAt: string | null
}

interface GameProgressStore {
  version: 2
  games: Partial<Record<GameSlug, EndlessRunStats>>
}

let memoryProgressStore: GameProgressStore = { version: 2, games: {} }

function createEmptyStats(): EndlessRunStats {
  return {
    highestLevelReached: 1,
    bestScore: 0,
    bestAccuracyPercent: 0,
    bestLevelsCompleted: 0,
    bestTimeSeconds: null,
    totalRuns: 0,
    totalLevelsCompleted: 0,
    lastAttemptId: null,
    lastPlayedAt: null,
  }
}

function sanitizeRunStats(raw: unknown): EndlessRunStats {
  const empty = createEmptyStats()
  if (!raw || typeof raw !== 'object') return empty
  const rec = raw as Record<string, unknown>

  const highestLevelReached =
    typeof rec.highestLevelReached === 'number' &&
    Number.isFinite(rec.highestLevelReached) &&
    rec.highestLevelReached >= 1
      ? Math.floor(rec.highestLevelReached)
      : 1

  const bestScore =
    typeof rec.bestScore === 'number' && Number.isFinite(rec.bestScore) && rec.bestScore >= 0
      ? rec.bestScore
      : 0

  const bestAccuracyPercent =
    typeof rec.bestAccuracyPercent === 'number' &&
    Number.isFinite(rec.bestAccuracyPercent) &&
    rec.bestAccuracyPercent >= 0 &&
    rec.bestAccuracyPercent <= 100
      ? Math.round(rec.bestAccuracyPercent)
      : 0

  const bestLevelsCompleted =
    typeof rec.bestLevelsCompleted === 'number' &&
    Number.isFinite(rec.bestLevelsCompleted) &&
    rec.bestLevelsCompleted >= 0
      ? Math.floor(rec.bestLevelsCompleted)
      : 0

  const bestTimeSeconds =
    typeof rec.bestTimeSeconds === 'number' &&
    Number.isFinite(rec.bestTimeSeconds) &&
    rec.bestTimeSeconds >= 0
      ? rec.bestTimeSeconds
      : null

  const totalRuns =
    typeof rec.totalRuns === 'number' && Number.isFinite(rec.totalRuns) && rec.totalRuns >= 0
      ? Math.floor(rec.totalRuns)
      : 0

  const totalLevelsCompleted =
    typeof rec.totalLevelsCompleted === 'number' &&
    Number.isFinite(rec.totalLevelsCompleted) &&
    rec.totalLevelsCompleted >= 0
      ? Math.floor(rec.totalLevelsCompleted)
      : 0

  return {
    highestLevelReached,
    bestScore,
    bestAccuracyPercent,
    bestLevelsCompleted,
    bestTimeSeconds,
    totalRuns,
    totalLevelsCompleted,
    lastAttemptId: typeof rec.lastAttemptId === 'string' ? rec.lastAttemptId : null,
    lastPlayedAt: typeof rec.lastPlayedAt === 'string' ? rec.lastPlayedAt : null,
  }
}

function readProgressStore(): GameProgressStore {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return memoryProgressStore
    }
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { version: 2, games: {} }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { version: 2, games: {} }
    }
    const rec = parsed as Record<string, unknown>
    if (rec.version !== 2 || !rec.games || typeof rec.games !== 'object') {
      return { version: 2, games: {} }
    }
    const sanitizedGames: Partial<Record<GameSlug, EndlessRunStats>> = {}
    for (const [slug, stats] of Object.entries(rec.games as Record<string, unknown>)) {
      sanitizedGames[slug as GameSlug] = sanitizeRunStats(stats)
    }
    return { version: 2, games: sanitizedGames }
  } catch {
    return { version: 2, games: {} }
  }
}

function writeProgressStore(store: GameProgressStore): void {
  memoryProgressStore = store
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    }
  } catch {
    // Keep memory fallback if storage access fails
  }
}

export function loadEndlessRunStats(gameSlug: GameSlug): EndlessRunStats {
  return readProgressStore().games[gameSlug] ?? createEmptyStats()
}

export interface RecordEndlessRunInput {
  gameSlug: GameSlug
  attemptId: string
  score: number
  accuracyPercent: number
  levelsCompleted: number
  highestLevelReached: number
  elapsedSeconds: number
}

export interface RecordEndlessRunOutcome {
  stats: EndlessRunStats
  isNewBestScore: boolean
  isNewHighestLevel: boolean
}

export function recordEndlessRun({
  gameSlug,
  attemptId,
  score,
  accuracyPercent,
  levelsCompleted,
  highestLevelReached,
  elapsedSeconds,
}: RecordEndlessRunInput): RecordEndlessRunOutcome {
  const store = readProgressStore()
  const existing = store.games[gameSlug] ?? createEmptyStats()

  const isNewBestScore = score > existing.bestScore && score > 0
  const isNewHighestLevel = highestLevelReached > existing.highestLevelReached

  const nextBestTime =
    levelsCompleted > 0 &&
    (existing.bestTimeSeconds === null || elapsedSeconds < existing.bestTimeSeconds)
      ? elapsedSeconds
      : existing.bestTimeSeconds

  const updated: EndlessRunStats = {
    highestLevelReached: Math.max(existing.highestLevelReached, highestLevelReached),
    bestScore: Math.max(existing.bestScore, score),
    bestAccuracyPercent: Math.max(existing.bestAccuracyPercent, accuracyPercent),
    bestLevelsCompleted: Math.max(existing.bestLevelsCompleted, levelsCompleted),
    bestTimeSeconds: nextBestTime,
    totalRuns: existing.totalRuns + 1,
    totalLevelsCompleted: existing.totalLevelsCompleted + levelsCompleted,
    lastAttemptId: attemptId,
    lastPlayedAt: new Date().toISOString(),
  }

  writeProgressStore({
    version: 2,
    games: {
      ...store.games,
      [gameSlug]: updated,
    },
  })

  return {
    stats: updated,
    isNewBestScore,
    isNewHighestLevel,
  }
}

export function clearGameProgress(gameSlug?: GameSlug): void {
  if (!gameSlug) {
    writeProgressStore({ version: 2, games: {} })
    return
  }
  const store = readProgressStore()
  const nextGames = { ...store.games }
  delete nextGames[gameSlug]
  writeProgressStore({ version: 2, games: nextGames })
}
