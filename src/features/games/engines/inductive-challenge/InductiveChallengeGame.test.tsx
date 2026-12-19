import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as userGameStatsService from '@/features/games/services/userGameStatsService'
import { clearGameProgress } from '@/features/games/services/gameProgressService'
import { STANDARD_RUN_DURATION_SECONDS } from '@/features/games/types'
import { explain, mark, solve, toggle, type Level } from './game.mjs'
import { InductiveChallengeGame } from './InductiveChallengeGame'
import rawLevels from './levels.json'

const LEVELS = rawLevels as Level[]

function renderInductive() {
  return render(
    <MemoryRouter>
      <InductiveChallengeGame />
    </MemoryRouter>,
  )
}

describe('InductiveChallengeGame (90 supplied PDF questions, 6-minute session)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('loads all 90 verified questions (30 Easy 3x3, 30 Medium 5x5, 30 Hard 6x6)', () => {
    expect(LEVELS).toHaveLength(90)
    expect(LEVELS.filter((q) => q.n === 3)).toHaveLength(30)
    expect(LEVELS.filter((q) => q.n === 5)).toHaveLength(30)
    expect(LEVELS.filter((q) => q.n === 6)).toHaveLength(30)

    for (const q of LEVELS) {
      expect(q.g).toHaveLength(6)
      expect(solve(q)).toBe(q.a)
      expect(q.a).toHaveLength(2)
      expect(mark(q, q.a).points).toBe(10)
      expect(mark(q, q.a, true).points).toBe(0)
      const wrongLetters = ['A', 'B', 'C', 'D'].filter((l) => !q.a.includes(l))
      for (const letter of wrongLetters) {
        const idx = 'ABCD'.indexOf(letter)
        expect(explain(q, q.g[idx + 2]!).length).toBeGreaterThan(0)
      }
    }

    expect(toggle('D', 'A')).toBe('AD')
    expect(toggle('AD', 'B')).toBe('AD')
    expect(toggle('AD', 'A')).toBe('D')
  })

  it('handles 3-mode selection, 2-choice rules, Clear, correct/incorrect 2s red flash, and continuous 06:00 timer', () => {
    renderInductive()

    const modeGroup = screen.getByRole('group', { name: /select difficulty mode/i })
    const modeButtons = within(modeGroup).getAllByRole('button')
    expect(modeButtons).toHaveLength(3)
    expect(modeButtons.map((b) => b.dataset.modeOption)).toEqual(['easy', 'medium', 'hard'])

    // Default is Easy (3x3) -> start game
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.getByText(/Q01 \/ 30/)).toBeInTheDocument()

    // Submit disabled until 2 distinct choices selected
    const submitBtn = screen.getByRole('button', { name: /^submit/i })
    expect(submitBtn).toBeDisabled()

    const choiceA = screen.getByRole('button', { name: /^choice a/i })
    const choiceB = screen.getByRole('button', { name: /^choice b/i })
    const choiceC = screen.getByRole('button', { name: /^choice c/i })
    const choiceD = screen.getByRole('button', { name: /^choice d/i })

    // Select C, D, try third (A) -> ignored
    fireEvent.click(choiceC)
    fireEvent.click(choiceD)
    fireEvent.click(choiceA)
    expect(choiceC).toHaveAttribute('aria-pressed', 'true')
    expect(choiceD).toHaveAttribute('aria-pressed', 'true')
    expect(choiceA).toHaveAttribute('aria-pressed', 'false')

    // Toggle C off, Clear removes remaining
    fireEvent.click(choiceC)
    expect(choiceC).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: /^clear$/i }))
    expect(choiceD).toHaveAttribute('aria-pressed', 'false')
    expect(submitBtn).toBeDisabled()

    // Submit wrong pair on Q01 (answer is AB) -> red 2s flash + reveals AB
    fireEvent.click(choiceC)
    fireEvent.click(choiceD)
    fireEvent.click(submitBtn)
    expect(within(screen.getByRole('status')).getByText(/incorrect/i)).toBeInTheDocument()
    expect(choiceC).toHaveAttribute('data-feedback-state', 'incorrect-flash')
    expect(choiceA).toHaveAttribute('data-feedback-state', 'correct')
    expect(choiceB).toHaveAttribute('data-feedback-state', 'correct')

    // Verify NO manual Next Question button is shown
    expect(screen.queryByRole('button', { name: /^next question$/i })).not.toBeInTheDocument()

    // After 2 seconds, automatically transitions to Q02 with clean state and continuous timer
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByText(/Q02 \/ 30/)).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining:/i)).not.toHaveTextContent('06:00')
    expect(screen.getByRole('button', { name: /^choice a/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('provides one blinking choice hint per round (0 pts, counts toward accuracy), places Submit on the right, and saves exactly one final DB result on run completion', () => {
    const recordSpy = vi
      .spyOn(userGameStatsService, 'recordCompletedGameStat')
      .mockResolvedValue({ saved: false, reason: 'not-authenticated' })

    renderInductive()
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    // Controls layout: Submit sits on the right side alongside All games (after Clear and Hint)
    const hintBtn = screen.getByRole('button', { name: /hint — 1 available/i })
    const submitBtn = screen.getByRole('button', { name: /^submit/i })
    const allGamesLink = screen.getByRole('link', { name: /^all games$/i })
    expect(submitBtn.parentElement).toBe(allGamesLink.parentElement)
    expect(
      hintBtn.compareDocumentPosition(submitBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // Q01 (answer AB): click Hint -> highlights/blinks one correct choice, disables Hint for Q01, awards 0 pts
    fireEvent.click(hintBtn)
    expect(screen.getByRole('button', { name: /hint — 0 available/i })).toBeDisabled()
    expect(screen.getByText(/hint:/i)).toBeInTheDocument()
    const hintedChoice = screen.getByRole('button', { name: /^choice a, hinted match/i })
    expect(hintedChoice).toHaveAttribute('data-hinted', 'true')
    expect(hintedChoice).toHaveClass('animate-pulse', 'motion-reduce:animate-none')

    // Once the user selects the hinted box, the blink/hint highlight disappears immediately
    fireEvent.click(hintedChoice)
    expect(screen.getByRole('button', { name: /^choice a, selected$/i })).not.toHaveAttribute(
      'data-hinted',
    )
    expect(screen.getByRole('button', { name: /^choice a, selected$/i })).not.toHaveClass(
      'animate-pulse',
    )
    fireEvent.click(screen.getByRole('button', { name: /^choice b/i }))
    fireEvent.click(screen.getByRole('button', { name: /^submit/i }))
    expect(screen.getByText('+0 pts')).toBeInTheDocument()
    expect(screen.getByText(/100% accuracy/i)).toBeInTheDocument()
    expect(recordSpy).not.toHaveBeenCalled()

    // Automatically advances to Q02 after 1.5s: hint is available again (1) and previous highlight is cleared
    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(screen.getByText(/Q02 \/ 30/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /hint — 1 available/i })).toBeEnabled()
    expect(screen.queryByRole('button', { name: /hinted match/i })).not.toBeInTheDocument()

    // Solve Q02 unaided -> +10 pts
    fireEvent.click(screen.getByRole('button', { name: /^choice b/i }))
    fireEvent.click(screen.getByRole('button', { name: /^choice c/i }))
    fireEvent.click(screen.getByRole('button', { name: /^submit/i }))
    expect(screen.getByText('+10 pts')).toBeInTheDocument()
    expect(recordSpy).not.toHaveBeenCalled()

    // Expire 6-minute timer during feedback -> saves EXACTLY ONE final run result and does not advance
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })
    expect(screen.getByRole('dialog', { name: /inductive challenge results/i })).toBeInTheDocument()
    expect(recordSpy).toHaveBeenCalledTimes(1)
    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'inductive-challenge',
        isCompletedPlay: true,
        pointsEarned: 10,
      }),
    )

    // Play Again starts fresh run with 1 hint available again and 06:00 timer
    fireEvent.click(screen.getByRole('button', { name: /^play again$/i }))
    expect(screen.getByText(/Q01 \/ 30/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /hint — 1 available/i })).toBeEnabled()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')
  })
})
