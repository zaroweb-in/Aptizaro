import { beforeEach, describe, expect, it } from 'vitest'
import {
  getDifficultyBandForLevel,
  getGeoSudokuLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
import {
  finalizeEndlessRun,
  getSavedEndlessStats,
} from '@/features/games/services/endlessProgressionController'
import {
  clearGameProgress,
  loadEndlessRunStats,
} from '@/features/games/services/gameProgressService'
import {
  clearPuzzleHistory,
  getRecentPuzzleFingerprints,
  recordPuzzleFingerprints,
} from '@/features/games/services/puzzleHistoryService'
import { generateUniqueValidatedPuzzle } from '@/features/games/services/puzzleUniquenessValidator'

describe('Automatic endless difficulty bands, scaling, uniqueness, and persistence', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  it('maps exact level boundaries across all 8 automatic difficulty bands without caps', () => {
    expect(getDifficultyBandForLevel(1).label).toBe('Very Easy')
    expect(getDifficultyBandForLevel(10).label).toBe('Very Easy')
    expect(getDifficultyBandForLevel(11).label).toBe('Easy')
    expect(getDifficultyBandForLevel(20).label).toBe('Easy')
    expect(getDifficultyBandForLevel(21).label).toBe('Medium')
    expect(getDifficultyBandForLevel(30).label).toBe('Medium')
    expect(getDifficultyBandForLevel(31).label).toBe('Hard')
    expect(getDifficultyBandForLevel(40).label).toBe('Hard')
    expect(getDifficultyBandForLevel(41).label).toBe('Very Hard')
    expect(getDifficultyBandForLevel(50).label).toBe('Very Hard')
    expect(getDifficultyBandForLevel(51).label).toBe('Expert')
    expect(getDifficultyBandForLevel(60).label).toBe('Expert')
    expect(getDifficultyBandForLevel(61).label).toBe('Advanced Expert')
    expect(getDifficultyBandForLevel(70).label).toBe('Advanced Expert')
    expect(getDifficultyBandForLevel(71).label).toBe('Master / Endless')
    expect(getDifficultyBandForLevel(150).label).toBe('Master / Endless')
  })

  it('scales Geo Sudoku symbols, masking, choices, and hint availability gradually', () => {
    const lvl1 = getGeoSudokuLevelScaling(1)
    const lvl12 = getGeoSudokuLevelScaling(12)
    const lvl25 = getGeoSudokuLevelScaling(25)
    const lvl41 = getGeoSudokuLevelScaling(41)
    const lvl75 = getGeoSudokuLevelScaling(75)

    expect(lvl1.gridSize).toBe(4)
    expect(lvl1.choiceCount).toBe(3)
    expect(lvl1.hintAllowed).toBe(true)

    expect(lvl12.band.label).toBe('Easy')
    expect(lvl12.choiceCount).toBe(4)

    expect(lvl25.gridSize).toBe(5)
    expect(lvl25.band.label).toBe('Medium')
    expect(lvl25.hintAllowed).toBe(true)

    expect(lvl41.gridSize).toBe(6)
    expect(lvl41.band.label).toBe('Very Hard')
    expect(lvl41.hintAllowed).toBe(false)

    expect(lvl75.gridSize).toBe(6)
    expect(lvl75.extraMaskedCount).toBeGreaterThan(lvl41.extraMaskedCount)
    expect(lvl75.band.label).toBe('Master / Endless')
  })

  it('persists highest level, best score, best accuracy, and recovers from corrupted storage', () => {
    const run1 = finalizeEndlessRun({
      gameSlug: 'geo-sudoku',
      attemptId: 'run-1',
      score: 120,
      accuracyPercent: 92,
      levelsCompleted: 12,
      highestLevelReached: 13,
      elapsedSeconds: 180,
    })

    expect(run1.isNewBestScore).toBe(true)
    expect(run1.stats.highestLevelReached).toBe(13)
    expect(run1.stats.bestScore).toBe(120)
    expect(run1.stats.bestAccuracyPercent).toBe(92)
    expect(run1.stats.bestLevelsCompleted).toBe(12)
    expect(run1.stats.totalRuns).toBe(1)

    // Subsequent lower run must NOT overwrite historical bests
    const run2 = finalizeEndlessRun({
      gameSlug: 'geo-sudoku',
      attemptId: 'run-2',
      score: 40,
      accuracyPercent: 80,
      levelsCompleted: 4,
      highestLevelReached: 5,
      elapsedSeconds: 180,
    })

    expect(run2.isNewBestScore).toBe(false)
    expect(run2.stats.highestLevelReached).toBe(13)
    expect(run2.stats.bestScore).toBe(120)
    expect(run2.stats.bestAccuracyPercent).toBe(92)
    expect(run2.stats.totalRuns).toBe(2)
    expect(run2.stats.totalLevelsCompleted).toBe(16)

    // Restores cleanly
    expect(getSavedEndlessStats('geo-sudoku').bestScore).toBe(120)

    // Corrupted localStorage recovery
    window.localStorage.setItem('aptizaro:game-progress:v2', '{corrupted')
    window.localStorage.setItem('aptizaro:puzzle-history:v2', '{"version":99,"games":null}')

    const recovered = loadEndlessRunStats('geo-sudoku')
    expect(recovered.highestLevelReached).toBe(1)
    expect(recovered.bestScore).toBe(0)
    expect(getRecentPuzzleFingerprints('geo-sudoku')).toEqual([])
  })

  it('avoids duplicate fingerprints and falls back safely without breaking puzzle validity', () => {
    recordPuzzleFingerprints('geo-sudoku', ['fp-1', 'fp-2'])

    const generated = generateUniqueValidatedPuzzle({
      gameSlug: 'geo-sudoku',
      maxAttempts: 5,
      seedFactory: (idx) => idx + 1,
      generateCandidate: (seed, puzzleId) => ({
        puzzleId,
        fp: seed <= 2 ? `fp-${seed}` : `fp-unique-${seed}`,
      }),
      getFingerprint: (p) => p.fp,
      validatePuzzle: () => ({ valid: true }),
    })

    expect(generated.fingerprint).toBe('fp-unique-3')
    expect(generated.usedFallback).toBe(false)

    const fallback = generateUniqueValidatedPuzzle({
      gameSlug: 'geo-sudoku',
      maxAttempts: 2,
      seedFactory: (idx) => idx + 1,
      generateCandidate: (_seed, puzzleId) => ({ puzzleId, fp: 'fp-1' }),
      getFingerprint: (p) => p.fp,
      validatePuzzle: () => ({ valid: true }),
    })

    expect(fallback.usedFallback).toBe(true)
    expect(fallback.puzzle.fp).toBe('fp-1')
  })
})
