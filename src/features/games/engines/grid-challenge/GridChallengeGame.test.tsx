import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { Session, User } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { GridChallengeGame } from '@/features/games/engines/grid-challenge/GridChallengeGame'
import {
  GRID_RECALL_DURATION_MS,
  GRID_RESULT_DURATION_MS,
  GRID_SYMMETRY_DURATION_MS,
  GRID_SYMMETRY_FEEDBACK_MS,
} from '@/features/games/engines/grid-challenge/types'
import { isPatternVerticallySymmetrical } from '@/features/games/engines/grid-challenge/validator'
import {
  getGridChallengeScalingForDifficulty,
  type RoundDifficulty,
} from '@/features/games/services/difficultyScalingEngine'
import { clearGameProgress } from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'
import { POINTS_PER_CORRECT_ANSWER, STANDARD_RUN_DURATION_SECONDS } from '@/features/games/types'

const testUser = {
  id: 'grid-player-1',
  email: 'player@example.com',
  user_metadata: { display_name: 'Grid Tester' },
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

function renderGridChallenge() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={testAuthValue}>
        <GridChallengeGame />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

function getAllGridCells(): HTMLButtonElement[] {
  const grid = screen.getByRole('grid', { name: /grid challenge/i })
  return within(grid).getAllByRole('button') as HTMLButtonElement[]
}

function getCellById(cellId: string): HTMLButtonElement {
  const match = getAllGridCells().find((btn) => btn.dataset.cellId === cellId)
  if (!match) {
    throw new Error(`Cell ${cellId} not found in DOM grid`)
  }
  return match
}

function observeMemorizeAndEnterSymmetry(levelNumber: number): string[] {
  const badge = screen.getByLabelText(/difficulty: (easy|medium|hard)/i)
  const difficulty = (badge.getAttribute('data-difficulty') ?? 'easy') as RoundDifficulty
  const scaling = getGridChallengeScalingForDifficulty(difficulty, levelNumber)
  const strideMs = scaling.stepLitMs + scaling.stepGapMs
  const recorded: string[] = []

  // Lead-in 60ms -> lands right inside Dot 1 flash
  act(() => {
    vi.advanceTimersByTime(65)
  })
  let elapsedInMemorize = 65

  for (let i = 0; i < scaling.sequenceLength; i += 1) {
    const flashing = getAllGridCells().filter((btn) => btn.dataset.flashing === 'true')
    expect(flashing).toHaveLength(1)
    recorded.push(flashing[0]!.dataset.cellId!)

    // Cells stay locked during MEMORIZE
    expect(flashing[0]).toBeDisabled()

    if (i < scaling.sequenceLength - 1) {
      act(() => {
        vi.advanceTimersByTime(strideMs)
      })
      elapsedInMemorize += strideMs
    }
  }

  const remainingMemorizeMs = Math.max(0, scaling.memorizeDurationMs - elapsedInMemorize)
  act(() => {
    vi.advanceTimersByTime(remainingMemorizeMs + 5)
  })

  return recorded
}

function computeSymmetryTruthFromDom(): boolean {
  const card = screen.getByTestId('grid-symmetry-challenge')
  const gridEl = within(card).getByRole('img')
  const match = /repeat\((\d+),/.exec(gridEl.style.gridTemplateColumns)
  const cols = match ? Number(match[1]) : 6
  const tiles = Array.from(card.querySelectorAll<HTMLElement>('[data-sym-filled]'))
  const rows = Math.round(tiles.length / cols)
  const matrix: boolean[][] = []
  for (let r = 0; r < rows; r += 1) {
    const row: boolean[] = []
    for (let c = 0; c < cols; c += 1) {
      row.push(tiles[r * cols + c]!.dataset.symFilled === 'true')
    }
    matrix.push(row)
  }
  return isPatternVerticallySymmetrical(matrix)
}

function answerSymmetryAndEnterRecall(chooseCorrect: boolean): boolean {
  const isActuallySymmetrical = computeSymmetryTruthFromDom()
  const buttonName = chooseCorrect === isActuallySymmetrical ? /^YES/i : /^NO/i
  fireEvent.click(screen.getByRole('button', { name: buttonName }))

  act(() => {
    vi.advanceTimersByTime(GRID_SYMMETRY_FEEDBACK_MS + 5)
  })

  return isActuallySymmetrical
}

describe('GridChallengeGame 4-phase loop, landscape layout & QA suite', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('completes the full 4-phase round (4s Memorize -> 3s Symmetry -> 10s Recall -> 3s Result), awards 10 pts, and never shows distraction penalties', () => {
    renderGridChallenge()

    expect(screen.getByRole('heading', { name: 'Grid Challenge' })).toBeInTheDocument()
    expect(
      screen.getByLabelText(
        new RegExp(`time remaining: ${STANDARD_RUN_DURATION_SECONDS} seconds`, 'i'),
      ),
    ).toHaveTextContent('06:00')

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.getByTestId('grid-landscape-workspace')).toBeInTheDocument()
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    const badge = screen.getByLabelText(/difficulty: (easy|medium|hard)/i)
    const difficulty = badge.getAttribute('data-difficulty') as RoundDifficulty
    const r1Scaling = getGridChallengeScalingForDifficulty(difficulty, 1)
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(
        `${r1Scaling.gridSize}×${r1Scaling.gridSize} Grid · ${r1Scaling.sequenceLength} Dots`,
      ),
    ).toBeInTheDocument()
    expect(getAllGridCells()).toHaveLength(r1Scaling.gridSize * r1Scaling.gridSize)

    // Attempted click during Memorize must stay blocked
    fireEvent.click(getAllGridCells()[0]!)
    expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
      `0/${r1Scaling.sequenceLength} selected`,
    )

    const seq = observeMemorizeAndEnterSymmetry(1)

    // Phase B: Symmetry challenge (3s), zero distraction-penalty copy
    expect(screen.getByText(/is this shape vertically symmetrical\?/i)).toBeInTheDocument()
    expect(screen.queryByText(/distraction task failed|penalty applied/i)).not.toBeInTheDocument()
    expect(screen.getByTestId('symmetry-phase-timer')).toHaveTextContent('3s left')

    answerSymmetryAndEnterRecall(true)

    // Phase C: Ordered Recall (10s)
    expect(screen.getByText(/phase 3 · ordered recall/i)).toBeInTheDocument()
    expect(screen.getByTestId('active-phase-countdown')).toHaveTextContent('10s')

    for (let i = 0; i < seq.length; i += 1) {
      fireEvent.click(getCellById(seq[i]!))
      if (i < seq.length - 1) {
        expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
          `${i + 1}/${seq.length} selected`,
        )
      }
    }

    // Phase D: 3s Result feedback -> +10 pts, stays in Result for 3000ms before advancing to Level 2
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    expect(screen.getByText(`+${POINTS_PER_CORRECT_ANSWER} pts`)).toBeInTheDocument()
    expect(screen.getByText(`${POINTS_PER_CORRECT_ANSWER} pts`)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_RESULT_DURATION_MS - 1500 + 20)
    })
    expect(screen.getByText('ROUND 02')).toBeInTheDocument()
  })

  it('handles 3-second symmetry timeout and incorrect symmetry answers by failing the round (0 pts, retains level)', () => {
    renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    // Round 1: Let 3s Symmetry timer expire -> brief timeout message -> Recall -> exact dots still yields 0 pts!
    const seq1 = observeMemorizeAndEnterSymmetry(1)
    expect(screen.getByText(/is this shape vertically symmetrical\?/i)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_SYMMETRY_DURATION_MS + 10)
    })
    expect(screen.getByText(/time expired \(3s\)/i)).toBeInTheDocument()
    expect(screen.queryByText(/distraction task failed|penalty applied/i)).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_SYMMETRY_FEEDBACK_MS + 10)
    })
    expect(screen.getByText(/phase 3 · ordered recall/i)).toBeInTheDocument()

    for (const id of seq1) {
      fireEvent.click(getCellById(id))
    }

    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText('+0 pts')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_RESULT_DURATION_MS + 10)
    })
    // Must stay at Level 1 with a fresh puzzle
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()

    // Round 2: Wrong symmetry answer + exact ordered recall -> also Incorrect (0 pts)
    const seq2 = observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(false)
    for (const id of seq2) {
      fireEvent.click(getCellById(id))
    }

    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText('+0 pts')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_RESULT_DURATION_MS + 10)
    })
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
  })

  it('handles 10-second recall timeout, wrong order, wrong coordinate, duplicate click, Undo and Restart board', () => {
    renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    // Round 1: Right symmetry -> test duplicate rejection, Undo (Backspace & button), Restart board -> submit wrong order
    const seq1 = observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(true)

    fireEvent.click(getCellById(seq1[0]!))
    expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
      `1/${seq1.length} selected`,
    )
    // Duplicate rejected
    fireEvent.click(getCellById(seq1[0]!))
    expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
      `1/${seq1.length} selected`,
    )

    fireEvent.click(getCellById(seq1[1]!))
    expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
      `2/${seq1.length} selected`,
    )
    fireEvent.keyDown(window, { key: 'Backspace' })
    expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
      `1/${seq1.length} selected`,
    )

    fireEvent.click(getCellById(seq1[1]!))
    fireEvent.click(screen.getByRole('button', { name: /^restart board$/i }))
    expect(screen.getByTestId('sequence-progress-counter')).toHaveTextContent(
      `0/${seq1.length} selected`,
    )

    // Wrong order (swapped) -> 0 pts
    const wrongOrderSeq = [seq1[1]!, seq1[0]!, ...seq1.slice(2)]
    for (const id of wrongOrderSeq) {
      fireEvent.click(getCellById(id))
    }
    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText('+0 pts')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_RESULT_DURATION_MS + 10)
    })
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()

    // Round 2: Right symmetry -> wrong coordinate
    const seq2 = observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(true)
    const nonTargetCell = getAllGridCells().find((cell) => !seq2.includes(cell.dataset.cellId!))!
    for (const id of seq2.slice(0, seq2.length - 1)) {
      fireEvent.click(getCellById(id))
    }
    fireEvent.click(nonTargetCell)
    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText('+0 pts')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_RESULT_DURATION_MS + 10)
    })

    // Round 3: 10s Recall timeout -> locks board input, 0 pts, retains Level 1
    const seq3 = observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(true)
    fireEvent.click(getCellById(seq3[0]!))

    act(() => {
      vi.advanceTimersByTime(GRID_RECALL_DURATION_MS + 10)
    })

    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText(/ordered recall timed out after 10s/i)).toBeInTheDocument()
    for (const cell of getAllGridCells()) {
      expect(cell).toBeDisabled()
    }
    expect(screen.getByText('0 pts')).toBeInTheDocument()
  })

  it('exposes exactly three selectable modes (Easy, Medium, Hard), locks the chosen mode across a run, and progresses round by round', () => {
    renderGridChallenge()

    const modeGroup = screen.getByRole('group', { name: /select difficulty mode/i })
    const modeButtons = within(modeGroup).getAllByRole('button')
    expect(modeButtons).toHaveLength(3)
    expect(modeButtons.map((btn) => btn.dataset.modeOption)).toEqual(['easy', 'medium', 'hard'])

    // Default selected mode is Easy
    expect(modeButtons[0]).toHaveAttribute('aria-pressed', 'true')
    expect(modeButtons[1]).toHaveAttribute('aria-pressed', 'false')
    expect(modeButtons[2]).toHaveAttribute('aria-pressed', 'false')

    // Switch to Medium before starting
    fireEvent.click(modeButtons[1]!)
    expect(modeButtons[1]).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    const initialTimer = screen.getByLabelText(/time remaining:/i).textContent

    // Play 4 consecutive Medium rounds -> mode stays Medium (8x8), dot count scales 6 -> 7
    for (let lvl = 1; lvl <= 4; lvl += 1) {
      const badge = screen.getByLabelText(/difficulty: medium/i)
      expect(badge).toHaveAttribute('data-difficulty', 'medium')
      const scaling = getGridChallengeScalingForDifficulty('medium', lvl)
      expect(getAllGridCells()).toHaveLength(64)
      expect(
        screen.getByText(
          `${scaling.gridSize}×${scaling.gridSize} Grid · ${scaling.sequenceLength} Dots`,
        ),
      ).toBeInTheDocument()

      const seq = observeMemorizeAndEnterSymmetry(lvl)
      answerSymmetryAndEnterRecall(true)
      for (const id of seq) {
        fireEvent.click(getCellById(id))
      }
      expect(screen.getByText('Correct!')).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(GRID_RESULT_DURATION_MS + 10)
      })
    }

    expect(screen.getByText('ROUND 05')).toBeInTheDocument()
    expect(screen.getByText('40 pts')).toBeInTheDocument()
    expect(screen.getByText('8×8 Grid · 7 Dots')).toBeInTheDocument()

    // Continuous 06:00 timer moved forward without resetting
    const elapsedTimer = screen.getByLabelText(/time remaining:/i).textContent
    expect(elapsedTimer).not.toBe(initialTimer)
    expect(elapsedTimer).not.toBe('06:00')
  }, 25_000)

  it('supports Hint (marks unranked practice) and Skip (0 pts, fresh same-level round)', () => {
    renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    const seq = observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(true)

    const hintBtn = screen.getByRole('button', { name: /^hint$/i })
    fireEvent.click(hintBtn)
    expect(hintBtn).toBeDisabled()
    expect(getCellById(seq[0]!)).toHaveTextContent('#1')
    expect(screen.getByText(/unranked practice/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))
    expect(screen.getByText('Skipped')).toBeInTheDocument()
    expect(screen.getByText('+0 pts')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(GRID_RESULT_DURATION_MS + 10)
    })
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
  })

  it('handles 06:00 session timer expiry during MEMORIZE, SYMMETRY, RECALL, and RESULT without stale callbacks', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    // 1) Expire during MEMORIZE
    const runMem = renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })
    expect(screen.getByText(/time complete/i)).toBeInTheDocument()
    runMem.unmount()

    // 2) Expire during SYMMETRY
    const runSym = renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    observeMemorizeAndEnterSymmetry(1)
    expect(screen.getByText(/is this shape vertically symmetrical\?/i)).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })
    expect(screen.getByText(/time complete/i)).toBeInTheDocument()
    runSym.unmount()

    // 3) Expire during RECALL
    const runRec = renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(true)
    expect(screen.getByText(/phase 3 · ordered recall/i)).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })
    expect(screen.getByText(/time complete/i)).toBeInTheDocument()
    runRec.unmount()

    // 4) Expire during RESULT
    const runRes = renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    const seqRes = observeMemorizeAndEnterSymmetry(1)
    answerSymmetryAndEnterRecall(true)
    for (const id of seqRes) {
      fireEvent.click(getCellById(id))
    }
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })
    expect(screen.getByText(/time complete/i)).toBeInTheDocument()
    runRes.unmount()

    // Ensure no stale timer exceptions occurred
    const nonSupabaseErrors = consoleErrorSpy.mock.calls.filter(
      ([msg]) => !String(msg).includes('Unable to save Grid Challenge attempt history'),
    )
    expect(nonSupabaseErrors).toHaveLength(0)
    consoleErrorSpy.mockRestore()
  })

  it('clears timers cleanly on Restart run, End run, Rules pause/resume, and unmount', () => {
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout')
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval')

    const { unmount } = renderGridChallenge()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    // Pause during Memorize -> timer pauses -> resume restarts Memorize cleanly
    act(() => {
      vi.advanceTimersByTime(500)
    })
    const pausedTimeText = screen.getByLabelText(/time remaining:/i).textContent
    fireEvent.click(screen.getByRole('button', { name: /^rules$/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getByLabelText(/time remaining:/i).textContent).toBe(pausedTimeText)

    fireEvent.click(screen.getByRole('button', { name: /^got it$/i }))
    observeMemorizeAndEnterSymmetry(1)

    // Restart button is removed and Skip sits in its slot; End run -> Play again resets timers cleanly
    expect(screen.queryByRole('button', { name: /^restart$/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^skip$/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^end run$/i }))
    fireEvent.click(screen.getByRole('button', { name: /^play again$/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
    expect(screen.getByText(/phase 1 · memorize/i)).toBeInTheDocument()
    expect(clearTimeoutSpy).toHaveBeenCalled()
    expect(clearIntervalSpy).toHaveBeenCalled()

    // Unmount mid-phase clears all remaining timers cleanly without errors
    unmount()
    act(() => {
      vi.advanceTimersByTime(20_000)
    })

    clearTimeoutSpy.mockRestore()
    clearIntervalSpy.mockRestore()
  })

  it('uses dynamic ~1s/dot memorization timing for 8x8 (6s) and Hard 10x10 (8s), keeps 6x6 at 4s, and resets cleanly on restart', () => {
    // Round 1 of each selectable mode:
    // Easy (6x6, 3 dots) -> 4s
    // Medium (8x8, 6 dots) -> 6s
    // Hard (10x10, 8 dots) -> 8s
    const cases: {
      difficulty: RoundDifficulty
      gridSize: number
      dots: number
      memorizeMs: number
    }[] = [
      { difficulty: 'easy', gridSize: 6, dots: 3, memorizeMs: 4000 },
      { difficulty: 'medium', gridSize: 8, dots: 6, memorizeMs: 6000 },
      { difficulty: 'hard', gridSize: 10, dots: 8, memorizeMs: 8000 },
    ]

    for (const tc of cases) {
      const view = renderGridChallenge()
      const modeGroup = screen.getByRole('group', { name: /select difficulty mode/i })
      fireEvent.click(
        within(modeGroup).getByRole('button', { name: new RegExp(`^${tc.difficulty}`, 'i') }),
      )
      fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

      const expectedSeconds = tc.memorizeMs / 1000
      const scaling = getGridChallengeScalingForDifficulty(tc.difficulty, 1)

      expect(
        screen.getByText(`${tc.gridSize}×${tc.gridSize} Grid · ${tc.dots} Dots`),
      ).toBeInTheDocument()
      expect(screen.getByTestId('active-phase-countdown')).toHaveTextContent(`${expectedSeconds}s`)

      // Dot 1 appears after lead-in and stays visible for nearly the full stepLitMs
      act(() => {
        vi.advanceTimersByTime(65)
      })
      const dot1 = getAllGridCells().filter((btn) => btn.dataset.flashing === 'true')
      expect(dot1).toHaveLength(1)
      const dot1Id = dot1[0]!.dataset.cellId!

      // Still visible near the end of its lit window
      act(() => {
        vi.advanceTimersByTime(scaling.stepLitMs - 50)
      })
      expect(getCellById(dot1Id).dataset.flashing).toBe('true')

      // For 8x8 and 10x10, verify Symmetry does NOT start prematurely at 4000ms
      if (tc.memorizeMs > 4000) {
        const elapsedSoFar = 65 + (scaling.stepLitMs - 50)
        act(() => {
          vi.advanceTimersByTime(4000 - elapsedSoFar)
        })
        expect(
          screen.queryByText(/is this shape vertically symmetrical\?/i),
        ).not.toBeInTheDocument()
        expect(screen.getByText(/phase 1 · memorize target dots/i)).toBeInTheDocument()

        // Also not prematurely 50ms before completion
        act(() => {
          vi.advanceTimersByTime(tc.memorizeMs - 4000 - 50)
        })
        expect(
          screen.queryByText(/is this shape vertically symmetrical\?/i),
        ).not.toBeInTheDocument()

        // Transitions right after memorizeDurationMs finishes
        act(() => {
          vi.advanceTimersByTime(60)
        })
      } else {
        const elapsedSoFar = 65 + (scaling.stepLitMs - 50)
        act(() => {
          vi.advanceTimersByTime(tc.memorizeMs - elapsedSoFar + 10)
        })
      }

      expect(screen.getByText(/is this shape vertically symmetrical\?/i)).toBeInTheDocument()

      // Restart button is removed; End run -> Play again resets phase countdown cleanly
      expect(screen.queryByRole('button', { name: /^restart$/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^skip$/i })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /^end run$/i }))
      fireEvent.click(screen.getByRole('button', { name: /^play again$/i }))
      expect(screen.getByText(/phase 1 · memorize target dots/i)).toBeInTheDocument()
      expect(screen.getByTestId('active-phase-countdown')).toHaveTextContent(`${expectedSeconds}s`)

      view.unmount()
    }
  })
})
