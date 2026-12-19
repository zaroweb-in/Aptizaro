import { act, fireEvent, render, screen } from '@testing-library/react'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import * as geoSudokuLevels from '@/features/games/engines/geo-sudoku/levels'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { countGeoSudokuSolutions } from '@/features/games/engines/geo-sudoku/validator'
import {
  clearGameProgress,
  loadEndlessRunStats,
} from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'
import * as userGameStatsService from '@/features/games/services/userGameStatsService'
import { AUTO_ADVANCE_DELAY_MS, STANDARD_RUN_DURATION_SECONDS } from '@/features/games/types'

const testUser = {
  id: 'test-player-1',
  email: 'player@example.com',
  user_metadata: { display_name: 'Test Player' },
} as unknown as User

const testAuthValue: AuthContextValue = {
  session: { user: testUser } as Session,
  user: testUser,
  loading: false,
  isRecoverySession: false,
  isConfigured: true,
  configError: null,
  signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
  signUpWithEmail: vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: true }),
  signInWithGoogle: vi.fn().mockResolvedValue({ error: null }),
  switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
  refreshUser: vi.fn().mockResolvedValue(testUser),
  sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
  updatePassword: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue({ error: null }),
}

function renderGeoSudoku() {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: ['/games/geo-sudoku'],
  })
  return render(
    <AuthContext.Provider value={testAuthValue}>
      <RouterProvider router={memoryRouter} />
    </AuthContext.Provider>,
  )
}

function deduceCorrectSymbolFromDomBoard(): {
  label: string
  boardSignature: string
} {
  const gridCells = screen.getAllByRole('gridcell')
  const gridSize = Math.round(Math.sqrt(gridCells.length))
  const symbolLabels = Object.values(GEO_SYMBOL_MAP).map((m) => m.label)
  const labelToId = new Map<string, GeoSymbolId>(
    Object.values(GEO_SYMBOL_MAP).map((m) => [m.label, m.id]),
  )

  const grid: (GeoSymbolId | null)[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => null),
  )

  let targetRow = 0
  let targetCol = 0

  for (let i = 0; i < gridCells.length; i += 1) {
    const r = Math.floor(i / gridSize)
    const c = i % gridSize
    const aria = gridCells[i]?.getAttribute('aria-label') ?? ''

    if (aria.startsWith('Target cell')) {
      targetRow = r
      targetCol = c
      grid[r]![c] = null
    } else {
      const matchedLabel = symbolLabels.find((lbl) => aria.endsWith(lbl))
      grid[r]![c] = matchedLabel ? (labelToId.get(matchedLabel) ?? null) : null
    }
  }

  const symbolPool = Object.values(GEO_SYMBOL_MAP)
    .slice(0, gridSize)
    .map((m) => m.id)
  const { firstSolution } = countGeoSudokuSolutions(grid, symbolPool, 2)
  const answerId = firstSolution![targetRow]![targetCol]!
  return {
    label: GEO_SYMBOL_MAP[answerId].label,
    boardSignature: `${targetRow},${targetCol}:${gridCells.map((el) => el.getAttribute('aria-label')).join('|')}`,
  }
}

describe('GeoSudokuGame automatic endless progression & 6-minute timed run', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts at Level 1 on single START GAME click, progresses automatically across bands without manual selectors, and preserves continuous timer', async () => {
    renderGeoSudoku()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })
    vi.useFakeTimers()

    // Simple entry screen with no manual difficulty or level selection
    expect(screen.getByRole('heading', { name: 'Geo Sudoku' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /easy/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /expert/i })).not.toBeInTheDocument()
    expect(
      screen.getByLabelText(
        new RegExp(`time remaining: ${STANDARD_RUN_DURATION_SECONDS} seconds`, 'i'),
      ),
    ).toBeInTheDocument()

    // Single click starts Round 01 on a 6x6 board with no SYMBOLS legend
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard|expert)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/^symbols:$/i)).not.toBeInTheDocument()
    expect(screen.getAllByRole('gridcell')).toHaveLength(36)

    // Advance 3 seconds, solve Level 1 -> Level 11 to cross into EASY difficulty band automatically!
    act(() => {
      vi.advanceTimersByTime(3000)
    })

    for (let lvl = 1; lvl <= 10; lvl += 1) {
      const { label } = deduceCorrectSymbolFromDomBoard()
      const choiceBtn = screen.getByRole('button', {
        name: new RegExp(`choice \\d+: ${label}`, 'i'),
      })
      fireEvent.click(choiceBtn)

      // Double click while feedback is active must be ignored
      expect(choiceBtn).toBeDisabled()
      fireEvent.click(choiceBtn)

      act(() => {
        vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
      })
    }

    // Automatically reached Round 11 without clicking Next Level or choosing difficulty!
    expect(screen.getByText('ROUND 11')).toBeInTheDocument()
    expect(screen.getByText('100 pts')).toBeInTheDocument()

    // Continuous 6-minute timer did NOT reset across all 10 level transitions (3s + 10*700ms = 10s)
    expect(
      screen.getByLabelText(
        new RegExp(`time remaining: ${STANDARD_RUN_DURATION_SECONDS - 10} seconds`, 'i'),
      ),
    ).toBeInTheDocument()
  }, 15_000)

  it('expires at 00:00, persists best stats, and PLAY AGAIN starts fresh Level 1 run without losing bests', async () => {
    renderGeoSudoku()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })
    vi.useFakeTimers()

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    const level1FirstRun = deduceCorrectSymbolFromDomBoard()

    // Solve Level 1 before timer expires
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(`choice \\d+: ${level1FirstRun.label}`, 'i'),
      }),
    )
    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })
    expect(screen.getByText('ROUND 02')).toBeInTheDocument()

    // Expire remaining 360 seconds
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })

    const resultDialog = screen.getByRole('dialog')
    expect(resultDialog).toHaveTextContent(/time complete/i)
    expect(resultDialog).toHaveTextContent(/reached round 2/i)
    expect(screen.getByLabelText(/time remaining: 0 seconds/i)).toHaveTextContent('00:00')
    expect(screen.queryByRole('button', { name: /change difficulty/i })).not.toBeInTheDocument()

    const saved = loadEndlessRunStats('geo-sudoku')
    expect(saved.highestLevelReached).toBe(2)
    expect(saved.bestScore).toBe(10)
    expect(saved.bestLevelsCompleted).toBe(1)

    // PLAY AGAIN resets run to Round 01 with fresh puzzle and full 06:00 timer while keeping saved bests
    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()
    expect(
      screen.getByLabelText(
        new RegExp(`time remaining: ${STANDARD_RUN_DURATION_SECONDS} seconds`, 'i'),
      ),
    ).toBeInTheDocument()

    const level1Replay = deduceCorrectSymbolFromDomBoard()
    expect(level1Replay.boardSignature).not.toBe(level1FirstRun.boardSignature)
    expect(loadEndlessRunStats('geo-sudoku').bestScore).toBe(10)
  })

  it('records 20 correct answers inside one six-minute run as exactly one completed play at 360s, and ignores abandoned runs', async () => {
    const recordSpy = vi
      .spyOn(userGameStatsService, 'recordCompletedGameStat')
      .mockResolvedValue({ saved: false, reason: 'not-authenticated' })

    renderGeoSudoku()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })
    vi.useFakeTimers()

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    for (let round = 1; round <= 20; round += 1) {
      const { label } = deduceCorrectSymbolFromDomBoard()
      const choiceBtn = screen.getByRole('button', {
        name: new RegExp(`choice \\d+: ${label}`, 'i'),
      })
      fireEvent.click(choiceBtn)

      act(() => {
        vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
      })
    }

    expect(screen.getByText('200 pts')).toBeInTheDocument()
    // Solving 20 rounds mid-run must NEVER write per-round completed plays.
    expect(recordSpy).not.toHaveBeenCalled()

    // Completing the remaining 6-minute run triggers exactly one completed play with full 360s duration.
    const remainingSeconds = STANDARD_RUN_DURATION_SECONDS - 14
    act(() => {
      vi.advanceTimersByTime(remainingSeconds * 1000)
    })

    expect(recordSpy).toHaveBeenCalledTimes(1)
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'geo-sudoku',
        isCompletedPlay: true,
        completionTimeSeconds: STANDARD_RUN_DURATION_SECONDS,
        userId: 'test-player-1',
      }),
    )

    // Starting a new run, answering a round, and ending early (ABANDONED) must NOT record a play.
    recordSpy.mockClear()
    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    const replayAnswer = deduceCorrectSymbolFromDomBoard()
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(`choice \\d+: ${replayAnswer.label}`, 'i'),
      }),
    )
    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })
    fireEvent.click(screen.getByRole('button', { name: /end run/i }))
    expect(recordSpy).not.toHaveBeenCalled()

    recordSpy.mockRestore()
  }, 20_000)

  it('recovers cleanly from deterministic initial, next-level, and Play Again puzzle-generation failures', async () => {
    const originalGenerate = geoSudokuLevels.generateGeoSudokuLevelPuzzle
    const genSpy = vi.spyOn(geoSudokuLevels, 'generateGeoSudokuLevelPuzzle')

    // 1. Initial generation failure -> page renders cleanly with Retry
    genSpy.mockImplementationOnce(() => {
      throw new Error('Initial generator unavailable')
    })

    const { unmount } = renderGeoSudoku()
    expect(await screen.findByRole('alert', {}, { timeout: 8000 })).toHaveTextContent(
      /initial generator unavailable/i,
    )
    expect(screen.getByRole('button', { name: /^start game$/i })).toBeInTheDocument()

    // Retry initial generation -> clears alert and stays on READY
    fireEvent.click(screen.getByRole('button', { name: /^retry$/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()

    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    // Advance 5s so timer is at 05:55 (355s remaining)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getByLabelText(/time remaining: 355 seconds/i)).toHaveTextContent('05:55')

    // 2. Next-level generation failure during automatic advancement
    const round1 = deduceCorrectSymbolFromDomBoard()
    const seenRound2Fingerprints: string[][] = []
    genSpy.mockImplementation((levelNumber, runFingerprints = [], difficulty) => {
      if (levelNumber === 2) {
        seenRound2Fingerprints.push([...runFingerprints])
        throw new Error('Round 2 generation failed')
      }
      return originalGenerate(levelNumber, runFingerprints, difficulty)
    })

    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(`choice \\d+: ${round1.label}`, 'i') }),
    )
    expect(screen.getByText('10 pts')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })

    expect(screen.getByText('ROUND 02')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/could not load round 2 puzzle/i)
    // Last valid puzzle stays displayed rather than being replaced by an invalid puzzle
    expect(
      deduceCorrectSymbolFromDomBoard().boardSignature.replace(
        /, selected [^|]+/,
        ', missing symbol',
      ),
    ).toBe(round1.boardSignature)
    // Choices must be disabled and score/timer preserved while generation error is active
    const choiceBtnsDuringError = screen.getAllByRole('button', { name: /^choice \d+:/i })
    expect(choiceBtnsDuringError.every((btn) => btn.hasAttribute('disabled'))).toBe(true)
    expect(screen.getByText('10 pts')).toBeInTheDocument()

    // Timer remains paused during failure
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByLabelText(/time remaining: 355 seconds/i)).toHaveTextContent('05:55')

    // Retry Round 2 -> succeeds without resetting timer, duplicating score, or committing invalid fingerprints
    genSpy.mockImplementation((levelNumber, runFingerprints = [], difficulty) => {
      if (levelNumber === 2) {
        seenRound2Fingerprints.push([...runFingerprints])
      }
      return originalGenerate(levelNumber, runFingerprints, difficulty)
    })
    fireEvent.click(screen.getByRole('button', { name: /^retry$/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('ROUND 02')).toBeInTheDocument()
    expect(screen.getByText('10 pts')).toBeInTheDocument()
    // Failed attempt must not have added a second fingerprint before Retry
    expect(seenRound2Fingerprints).toHaveLength(2)
    expect(seenRound2Fingerprints[1]).toEqual(seenRound2Fingerprints[0])
    // Timer resumes from 05:55 after successful retry
    expect(screen.getByLabelText(/time remaining: 355 seconds/i)).toHaveTextContent('05:55')
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByLabelText(/time remaining: 353 seconds/i)).toHaveTextContent('05:53')

    // 3. Play Again generation failure -> preserves existing run summary, stats, and timer until Retry succeeds
    fireEvent.click(screen.getByRole('button', { name: /end run/i }))
    expect(screen.getByRole('button', { name: /play again/i })).toBeInTheDocument()
    const statsBeforePlayAgain = loadEndlessRunStats('geo-sudoku')
    expect(statsBeforePlayAgain.totalRuns).toBeGreaterThanOrEqual(1)
    expect(statsBeforePlayAgain.bestScore).toBeGreaterThanOrEqual(10)

    genSpy.mockImplementationOnce(() => {
      throw new Error('Play again generation failed')
    })
    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/play again generation failed/i)
    expect(screen.getByText('10 pts')).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 353 seconds/i)).toHaveTextContent('05:53')

    const callsBeforeRetry = genSpy.mock.calls.length
    fireEvent.click(screen.getByRole('button', { name: /^retry$/i }))
    expect(genSpy.mock.calls.length).toBe(callsBeforeRetry + 1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')

    // Unmounting does not trigger any extra generation attempts
    const callsBeforeUnmount = genSpy.mock.calls.length
    unmount()
    expect(genSpy.mock.calls.length).toBe(callsBeforeUnmount)
    genSpy.mockRestore()
  })
})
