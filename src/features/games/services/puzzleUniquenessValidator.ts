import type { GameSlug } from '@/features/games/registry'
import {
  getRecentPuzzleFingerprints,
  recordPuzzleFingerprints,
} from '@/features/games/services/puzzleHistoryService'

export interface PuzzleValidationCheck {
  valid: boolean
  reason?: string
}

export interface UniquePuzzleGenerationOptions<TPuzzle> {
  gameSlug: GameSlug
  maxAttempts?: number
  extraExcludedFingerprints?: readonly string[]
  seedFactory?: (attemptIndex: number) => number
  generateCandidate: (seed: number, puzzleId: string) => TPuzzle
  getFingerprint: (puzzle: TPuzzle) => string
  validatePuzzle: (puzzle: TPuzzle) => PuzzleValidationCheck
  persistToHistory?: boolean
}

export interface UniquePuzzleGenerationResult<TPuzzle> {
  puzzle: TPuzzle
  puzzleId: string
  fingerprint: string
  usedFallback: boolean
  attemptsTaken: number
}

let seedCounter = 0

export function createHighEntropySeed(salt = 0): number {
  seedCounter = (seedCounter + 1) >>> 0
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1)
    crypto.getRandomValues(buffer)
    return ((buffer[0] ?? 1) ^ (Date.now() >>> 0) ^ (seedCounter * 2654435761) ^ salt) >>> 0
  }
  return ((Date.now() >>> 0) ^ (seedCounter * 2654435761) ^ salt) >>> 0
}

export function createUniqueToken(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  seedCounter = (seedCounter + 1) >>> 0
  return `${prefix}-${Date.now().toString(36)}-${seedCounter.toString(36)}`
}

export function generateUniqueValidatedPuzzle<TPuzzle>({
  gameSlug,
  maxAttempts = 25,
  extraExcludedFingerprints = [],
  seedFactory,
  generateCandidate,
  getFingerprint,
  validatePuzzle,
  persistToHistory = true,
}: UniquePuzzleGenerationOptions<TPuzzle>): UniquePuzzleGenerationResult<TPuzzle> {
  const history = getRecentPuzzleFingerprints(gameSlug)
  const excluded = new Set<string>([...history, ...extraExcludedFingerprints])

  let lastValidFallback: {
    puzzle: TPuzzle
    puzzleId: string
    fingerprint: string
  } | null = null

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const seed = seedFactory ? seedFactory(attempt) : createHighEntropySeed(attempt + 1)
    const puzzleId = createUniqueToken('puzzle')

    try {
      const candidate = generateCandidate(seed, puzzleId)
      const validation = validatePuzzle(candidate)
      if (!validation.valid) {
        continue
      }

      const fingerprint = getFingerprint(candidate)
      lastValidFallback = { puzzle: candidate, puzzleId, fingerprint }

      if (!excluded.has(fingerprint)) {
        if (persistToHistory) {
          recordPuzzleFingerprints(gameSlug, [fingerprint])
        }
        return {
          puzzle: candidate,
          puzzleId,
          fingerprint,
          usedFallback: false,
          attemptsTaken: attempt + 1,
        }
      }
    } catch {
      // Retry on invalid candidate generation
    }
  }

  if (lastValidFallback) {
    if (persistToHistory) {
      recordPuzzleFingerprints(gameSlug, [lastValidFallback.fingerprint])
    }
    return {
      puzzle: lastValidFallback.puzzle,
      puzzleId: lastValidFallback.puzzleId,
      fingerprint: lastValidFallback.fingerprint,
      usedFallback: true,
      attemptsTaken: maxAttempts,
    }
  }

  const emergencySeed = createHighEntropySeed(999983)
  const emergencyId = createUniqueToken('puzzle')
  const emergencyCandidate = generateCandidate(emergencySeed, emergencyId)
  const finalCheck = validatePuzzle(emergencyCandidate)
  if (!finalCheck.valid) {
    throw new Error(
      `Unable to generate a valid ${gameSlug} puzzle: ${finalCheck.reason ?? 'validation failed'}`,
    )
  }

  const emergencyFingerprint = getFingerprint(emergencyCandidate)
  if (persistToHistory) {
    recordPuzzleFingerprints(gameSlug, [emergencyFingerprint])
  }

  return {
    puzzle: emergencyCandidate,
    puzzleId: emergencyId,
    fingerprint: emergencyFingerprint,
    usedFallback: true,
    attemptsTaken: maxAttempts + 1,
  }
}
