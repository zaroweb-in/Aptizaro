import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { GameFeedback } from '@/features/games/components/GameFeedback'
import { GameResultScreen } from '@/features/games/components/GameResultScreen'
import { GameShell } from '@/features/games/components/GameShell'
import { GameTimer } from '@/features/games/components/GameTimer'
import { LevelProgress } from '@/features/games/components/LevelProgress'
import { GeoSymbolIcon } from '@/features/games/engines/geo-sudoku/GeoSymbolIcon'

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

  it('renders GameShell, non-clickable LevelProgress stages, and GameFeedback for another game type', () => {
    render(
      <MemoryRouter>
        <GameShell
          title="Switch Challenge"
          category="Problem solving"
          levelNumber={12}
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
              difficultyBand: 'easy',
              selectedOptionId: '312',
              elapsedSeconds: 4,
              usedHint: false,
              outcome: 'correct',
              pointsAwarded: 10,
            }}
            explanation="Operator 3-1-2 moves the third symbol first."
            nextLevelLabel="Level 13 (Easy)"
          />
        </GameShell>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Switch Challenge' })).toBeInTheDocument()
    expect(screen.getByText('LEVEL 12 / EASY')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /very easy/i })).not.toBeInTheDocument()
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    expect(screen.getByText(/advancing to level 13 \(easy\)/i)).toBeInTheDocument()
  })

  it('renders non-clickable LevelProgress strip and GameResultScreen with only PLAY AGAIN and BACK TO GAMES', () => {
    const { unmount } = render(
      <LevelProgress levelNumber={22} difficultyBandId="medium" levelsCompleted={21} />,
    )
    expect(screen.getByText('Medium').closest('button')).toBeNull()
    unmount()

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

  it('renders glossy 3D GeoSymbolIcon instances with unique gradient IDs and reduced-motion support', () => {
    const { container } = render(
      <>
        <GeoSymbolIcon symbol="circle" animated className="size-16" />
        <GeoSymbolIcon symbol="circle" animated className="size-16" />
      </>,
    )

    const svgs = container.querySelectorAll('svg')
    expect(svgs).toHaveLength(2)
    expect(svgs[0]?.getAttribute('class')).toContain('animate-symbol-pop')
    expect(svgs[0]?.getAttribute('class')).toContain('motion-reduce:animate-none')

    const gradients = container.querySelectorAll('linearGradient[id^="geo-grad-circle-"]')
    expect(gradients).toHaveLength(2)
    expect(gradients[0]?.id).not.toBe(gradients[1]?.id)
  })
})
