import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as userGameStatsService from '@/features/games/services/userGameStatsService'
import { AUTO_ADVANCE_DELAY_MS } from '@/features/games/types'
import { QueensChallengeGame } from './QueensChallengeGame'
import { solveRegionQueens } from './solver'

vi.mock('@/features/auth/context/useAuth', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    loading: false,
    configured: false,
  }),
}))

function readBoardRegions(cells: HTMLButtonElement[]) {
  const size = Math.sqrt(cells.length)
  const regions = Array.from({ length: size }, () => new Array<number>(size).fill(0))

  for (const btn of cells) {
    const match = btn.dataset.cellId?.match(/queens-cell-(\d+)-(\d+)/)
    if (!match) continue
    const row = Number(match[1])
    const col = Number(match[2])
    regions[row]![col] = Number(btn.dataset.regionId ?? 0)
  }

  return { size, regions }
}

describe('QueensChallengeGame (Region Queens — open board)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('supports Easy, Medium, Hard, and Expert difficulties and starts completely empty with 00:00 upward stopwatch', () => {
    render(
      <MemoryRouter>
        <QueensChallengeGame />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: /easy/i })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /medium/i }))
    expect(screen.getByRole('button', { name: /medium/i })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /hard/i }))
    expect(screen.getByRole('button', { name: /hard/i })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /expert/i }))
    expect(screen.getByRole('button', { name: /expert/i })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /start game/i }))

    const cells = screen.getAllByRole('gridcell') as HTMLButtonElement[]
    expect(cells.every((cell) => cell.dataset.state === 'empty')).toBe(true)
    expect(screen.getByText('Queens: 0/8')).toBeInTheDocument()

    const stopwatch = screen.getByLabelText('Round stopwatch')
    expect(stopwatch).toHaveTextContent('00:00')

    act(() => {
      vi.advanceTimersByTime(420_000)
    })

    expect(screen.getByLabelText('Round stopwatch')).toHaveTextContent('07:00')
    expect(screen.getByRole('grid')).toBeInTheDocument()
  })

  it('supports Mark X mode, removable queens, row/region/diagonal conflict tracking without reversing mismatches, and Completion Modal', () => {
    render(
      <MemoryRouter>
        <QueensChallengeGame />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start game/i }))

    const cells = screen.getAllByRole('gridcell') as HTMLButtonElement[]
    const { size, regions } = readBoardRegions(cells)
    expect(cells.every((cell) => cell.dataset.state === 'empty')).toBe(true)

    // Switch to Mark X mode and mark an empty cell cleanly.
    fireEvent.click(screen.getByRole('button', { name: /mark x/i }))
    fireEvent.click(cells[0]!)
    expect(cells[0]!.dataset.state).toBe('marked-x')
    expect(screen.getByText('Mismatches: 0')).toBeInTheDocument()

    // Switch back to Queen mode, place a valid queen on (0,0), then place another in row 0 -> conflict!
    fireEvent.click(screen.getByRole('button', { name: /^queen$/i }))
    fireEvent.click(cells[0]!)
    expect(cells[0]!.dataset.state).toBe('queen')
    expect(screen.getByText('Queens: 1/4')).toBeInTheDocument()

    const sameRowTarget = cells[1]!
    fireEvent.click(sameRowTarget)
    expect(screen.getByText('Mismatches: 1')).toBeInTheDocument()
    expect(sameRowTarget.dataset.state).toBe('queen-conflict')

    // Every placed queen is removable — remove BOTH placed queens cleanly, preserving Mismatches: 1.
    fireEvent.click(sameRowTarget)
    fireEvent.click(cells[0]!)
    expect(screen.getByText('Queens: 0/4')).toBeInTheDocument()
    expect(screen.getByText('Mismatches: 1')).toBeInTheDocument()

    // Advance stopwatch and solve the puzzle cleanly.
    act(() => {
      vi.advanceTimersByTime(14_000)
    })
    expect(screen.getByLabelText('Round stopwatch')).toHaveTextContent('00:14')

    const solved = solveRegionQueens(size, regions, { maxSolutions: 2 })
    expect(solved.solvable).toBe(true)
    expect(solved.solutionCount).toBe(1)

    for (const coord of solved.solutions[0]!) {
      const target = screen
        .getAllByRole('gridcell')
        .find((el) => el.getAttribute('data-cell-id') === `queens-cell-${coord.row}-${coord.col}`)
      expect(target).toBeDefined()
      fireEvent.click(target!)
    }

    const modal = within(screen.getByRole('dialog'))
    expect(modal.getByRole('heading', { name: /puzzle solved/i })).toBeInTheDocument()
    expect(modal.getByText('+10 pts')).toBeInTheDocument()
    expect(modal.getByText('00:14')).toBeInTheDocument()
    expect(modal.getByLabelText(/out of 3 stars/i)).toHaveAttribute(
      'aria-label',
      '2 out of 3 stars',
    )

    // Replay Level restarts cleanly at 00:00 with an empty board on Level 1.
    fireEvent.click(modal.getByRole('button', { name: /replay level/i }))
    expect(screen.getByLabelText('Round stopwatch')).toHaveTextContent('00:00')
    expect(screen.getByText('Queens: 0/4')).toBeInTheDocument()

    for (const coord of solved.solutions[0]!) {
      const target = screen
        .getAllByRole('gridcell')
        .find((el) => el.getAttribute('data-cell-id') === `queens-cell-${coord.row}-${coord.col}`)
      fireEvent.click(target!)
    }

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /next level/i }))
    expect(screen.getByLabelText('Round stopwatch')).toHaveTextContent('00:00')
    expect(screen.getByText(/Level 2/i)).toBeInTheDocument()
  })

  it('awards 3 stars on zero-mismatch solve, saves compact completed round stats, and does not count skipped or abandoned rounds', () => {
    const recordSpy = vi
      .spyOn(userGameStatsService, 'recordCompletedGameStat')
      .mockResolvedValue({ saved: false, reason: 'not-authenticated' })

    render(
      <MemoryRouter>
        <QueensChallengeGame />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start game/i }))
    const cells = screen.getAllByRole('gridcell') as HTMLButtonElement[]
    const { size, regions } = readBoardRegions(cells)

    act(() => {
      vi.advanceTimersByTime(154_000)
    })

    const solved = solveRegionQueens(size, regions, { maxSolutions: 1 })
    for (const coord of solved.solutions[0]!) {
      const target = screen
        .getAllByRole('gridcell')
        .find((el) => el.getAttribute('data-cell-id') === `queens-cell-${coord.row}-${coord.col}`)
      fireEvent.click(target!)
    }

    expect(screen.getByLabelText('3 out of 3 stars')).toBeInTheDocument()
    expect(recordSpy).toHaveBeenCalledTimes(1)
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'queens-challenge',
        isCompletedPlay: true,
        completionTimeSeconds: 154,
      }),
    )
    recordSpy.mockClear()

    fireEvent.click(screen.getByRole('button', { name: /next difficulty \(medium\)/i }))
    expect(screen.getByLabelText('Round stopwatch')).toHaveTextContent('00:00')
    expect(screen.getByText(/Level 1 · /i)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5_000)
    })
    fireEvent.click(screen.getByRole('button', { name: /skip/i }))
    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })
    expect(screen.getByLabelText('Round stopwatch')).toHaveTextContent('00:00')
    expect(recordSpy).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /end run/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /play again/i })).toBeInTheDocument()
    expect(recordSpy).not.toHaveBeenCalled()

    recordSpy.mockRestore()
  })
})
