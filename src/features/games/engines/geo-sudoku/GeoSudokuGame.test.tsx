import { act, fireEvent, render, screen } from '@testing-library/react'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import { getIntersectingElimination } from '@/features/games/engines/geo-sudoku/validator'
import {
  clearGameProgress,
  loadEndlessRunStats,
} from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'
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
  const { remainingCandidates } = getIntersectingElimination(grid, symbolPool, targetRow, targetCol)
  const answerId = remainingCandidates[0]!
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

    // Single click starts Level 1 (Very Easy)
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.getByText('LEVEL 1 / VERY EASY')).toBeInTheDocument()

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

    // Automatically reached Level 11 (Easy) without clicking Next Level or choosing difficulty!
    expect(screen.getByText('LEVEL 11 / EASY')).toBeInTheDocument()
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
    expect(screen.getByText('LEVEL 2 / VERY EASY')).toBeInTheDocument()

    // Expire remaining 360 seconds
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })

    const resultDialog = screen.getByRole('dialog')
    expect(resultDialog).toHaveTextContent(/time complete/i)
    expect(resultDialog).toHaveTextContent(/reached level 2/i)
    expect(screen.getByLabelText(/time remaining: 0 seconds/i)).toHaveTextContent('00:00')
    expect(screen.queryByRole('button', { name: /change difficulty/i })).not.toBeInTheDocument()

    const saved = loadEndlessRunStats('geo-sudoku')
    expect(saved.highestLevelReached).toBe(2)
    expect(saved.bestScore).toBe(10)
    expect(saved.bestLevelsCompleted).toBe(1)

    // PLAY AGAIN resets run to Level 1 with fresh puzzle and full 06:00 timer while keeping saved bests
    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByText('LEVEL 1 / VERY EASY')).toBeInTheDocument()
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
})
