import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { GameControls } from '@/features/games/components/GameControls'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameResultScreen } from '@/features/games/components/GameResultScreen'
import { GameShell } from '@/features/games/components/GameShell'
import { GameTimer } from '@/features/games/components/GameTimer'
import { HINT_COOLDOWN_MS } from '@/features/games/components/HintCooldownButton'
import { RoundDifficultyBadge } from '@/features/games/components/RoundDifficultyBadge'
import { GeoSymbolIcon } from '@/features/games/engines/geo-sudoku/GeoSymbolIcon'
import { selectRandomDifficulty } from '@/features/games/services/difficultyScalingEngine'

describe('Shared game UI components across game types', () => {
  it('renders GameTimer states for 6-minute run, prevents negative display, and applies reduced-motion classes', () => {
    const { rerender } = render(
      <GameTimer secondsRemaining={360} totalDurationSeconds={360} isActive={true} />,
    )

    const timer = screen.getByLabelText(/time remaining: 360 seconds/i)
    expect(timer).toHaveAttribute('data-timer-state', 'normal')
    expect(timer).toHaveTextContent('06:00')

    rerender(<GameTimer secondsRemaining={30} totalDurationSeconds={360} isActive={true} />)
    expect(screen.getByLabelText(/time remaining: 30 seconds/i)).toHaveAttribute(
      'data-timer-state',
      'low',
    )

    rerender(<GameTimer secondsRemaining={8} totalDurationSeconds={360} isActive={true} />)
    const criticalTimer = screen.getByLabelText(/time remaining: 8 seconds/i)
    expect(criticalTimer).toHaveAttribute('data-timer-state', 'critical')
    expect(criticalTimer.className).toContain('motion-reduce:animate-none')

    rerender(<GameTimer secondsRemaining={-12} totalDurationSeconds={360} isActive={false} />)
    const clampedTimer = screen.getByLabelText(/time remaining: 0 seconds/i)
    expect(clampedTimer).toHaveTextContent('00:00')
  })

  it('renders redesigned GameShell header without progression strip, shows RoundDifficultyBadge, and renders GameFeedback', () => {
    render(
      <MemoryRouter>
        <GameShell
          title="Switch Challenge"
          category="Problem solving"
          levelNumber={12}
          difficulty="medium"
          highestLevelSaved={15}
          secondsRemaining={140}
          totalDurationSeconds={180}
          lifecycle="SCORED"
          metrics={{
            attemptId: 'run-test-1',
            startedAt: '2026-12-11T00:00:00.000Z',
            totalScore: 110,
            correctCount: 11,
            incorrectCount: 1,
            skippedCount: 0,
            levelsCompleted: 11,
            highestLevelReached: 12,
            accuracyPercent: 92,
            totalElapsedSeconds: 40,
            rankedEligible: true,
            results: [],
          }}
          isNewBestScore={false}
          savedBestScore={150}
          savedHighestLevel={15}
          canUseHint={true}
          isSessionComplete={false}
          instructionsOpen={false}
          onOpenInstructions={vi.fn()}
          onCloseInstructions={vi.fn()}
          instructionsContent={<p>Decode the permutation rule.</p>}
          onStart={vi.fn()}
          onHint={vi.fn()}
          onSkip={vi.fn()}
          onAbandon={vi.fn()}
          onRestart={vi.fn()}
        >
          <GameFeedback
            result={{
              puzzleId: 'p-12',
              levelNumber: 12,
              difficultyBand: 'medium',
              selectedOptionId: '312',
              elapsedSeconds: 4,
              usedHint: false,
              outcome: 'correct',
              pointsAwarded: 10,
            }}
            explanation="Operator 3-1-2 moves the third symbol first."
            nextLevelLabel="Round 13"
          />
        </GameShell>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Switch Challenge' })).toBeInTheDocument()
    expect(screen.getByText('ROUND 12')).toBeInTheDocument()
    expect(screen.getByText('MEDIUM')).toBeInTheDocument()
    expect(screen.getByText('Problem solving')).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Very Easy')).not.toBeInTheDocument()
    expect(screen.queryByText('Expert')).not.toBeInTheDocument()
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    expect(screen.getByText(/advancing to round 13/i)).toBeInTheDocument()
  })

  it('renders RoundDifficultyBadge for EASY, MEDIUM, HARD and selects random difficulties with repeats allowed', () => {
    const { rerender } = render(<RoundDifficultyBadge difficulty="easy" />)
    expect(screen.getByText('EASY')).toHaveAttribute('data-difficulty', 'easy')

    rerender(<RoundDifficultyBadge difficulty="medium" />)
    expect(screen.getByText('MEDIUM')).toHaveAttribute('data-difficulty', 'medium')

    rerender(<RoundDifficultyBadge difficulty="hard" />)
    expect(screen.getByText('HARD')).toHaveAttribute('data-difficulty', 'hard')

    // Consecutive repeats are allowed and only easy/medium/hard are produced
    const values = [0.05, 0.05, 0.45, 0.45, 0.85, 0.85]
    let i = 0
    const picked = values.map(() => selectRandomDifficulty(() => values[i++] ?? 0))
    expect(picked).toEqual(['easy', 'easy', 'medium', 'medium', 'hard', 'hard'])
  })

  it('renders GameResultScreen with only PLAY AGAIN and BACK TO GAMES', () => {
    render(
      <MemoryRouter>
        <GameResultScreen
          open={true}
          gameTitle="Geo Sudoku"
          lifecycle="EXPIRED"
          metrics={{
            attemptId: 'run-summary-1',
            startedAt: '2026-12-11T00:00:00.000Z',
            totalScore: 140,
            correctCount: 14,
            incorrectCount: 2,
            skippedCount: 0,
            levelsCompleted: 14,
            highestLevelReached: 15,
            accuracyPercent: 88,
            totalElapsedSeconds: 180,
            rankedEligible: true,
            results: [],
          }}
          isNewBestScore={true}
          savedBestScore={140}
          savedHighestLevel={15}
          onPlayAgain={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: /play again/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^back to games$/i })).toHaveAttribute('href', '/games')
    expect(screen.queryByRole('button', { name: /next level/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /change difficulty/i })).not.toBeInTheDocument()
  })

  it('renders flat architectural GeoSymbolIcon instances without gradients and with reduced-motion support', () => {
    const { container } = render(
      <>
        <GeoSymbolIcon symbol="circle" animated className="size-16" />
        <GeoSymbolIcon symbol="circle" animated className="size-16" />
      </>,
    )

    const svgs = container.querySelectorAll('svg[data-symbol="circle"]')
    expect(svgs).toHaveLength(2)
    expect(svgs[0]?.getAttribute('class')).toContain('animate-symbol-pop')
    expect(svgs[0]?.getAttribute('class')).toContain('motion-reduce:animate-none')
    expect(container.querySelectorAll('radialGradient, linearGradient')).toHaveLength(0)
  })

  it('renders Restart (not Restart run) and applies a 3-second red Hint cooldown without showing a countdown number', () => {
    vi.useFakeTimers()
    const onHint = vi.fn()
    const onRestart = vi.fn()

    render(
      <MemoryRouter>
        <GameControls
          lifecycle="ACTIVE"
          canUseHint={true}
          onHint={onHint}
          onSkip={vi.fn()}
          onAbandon={vi.fn()}
          onRestart={onRestart}
        />
      </MemoryRouter>,
    )

    // Restart is removed and Skip takes its place on the right side
    expect(screen.queryByRole('button', { name: /^restart$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^restart run$/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^skip$/i })).toBeInTheDocument()

    // Click Hint -> starts 3s red fill cooldown with no countdown digit
    const hintButton = screen.getByRole('button', { name: /^hint$/i })
    fireEvent.click(hintButton)
    expect(onHint).toHaveBeenCalledTimes(1)
    expect(hintButton).toBeDisabled()
    expect(hintButton).toHaveAttribute('data-hint-cooling', 'true')
    expect(hintButton).toHaveTextContent(/^Hint$/)
    expect(screen.getByTestId('hint-cooldown-fill')).toBeInTheDocument()

    // Still cooling down at 2.9s
    act(() => {
      vi.advanceTimersByTime(HINT_COOLDOWN_MS - 100)
    })
    expect(hintButton).toBeDisabled()
    expect(hintButton).toHaveAttribute('data-hint-cooling', 'true')

    // Returns to normal enabled box after 3s
    act(() => {
      vi.advanceTimersByTime(100)
    })
    expect(hintButton).toBeEnabled()
    expect(hintButton).not.toHaveAttribute('data-hint-cooling')
    expect(screen.queryByTestId('hint-cooldown-fill')).not.toBeInTheDocument()

    vi.useRealTimers()
  })
})
