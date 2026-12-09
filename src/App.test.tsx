import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '@/App'

describe('App', () => {
  it('renders the AptiZaro landing headline and all eight planned challenge areas', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /turn practice into progress\./i }),
    ).toBeInTheDocument()

    const expectedGames = [
      'Motion Challenge',
      'Geo Sudoku',
      'Inductive Challenge',
      'Grid Challenge',
      'Switch Challenge',
      'Tab Based DI',
      'Tab Based RC',
      'Queens Challenge',
    ]

    for (const game of expectedGames) {
      expect(screen.getByRole('heading', { name: game })).toBeInTheDocument()
    }
  })
})
