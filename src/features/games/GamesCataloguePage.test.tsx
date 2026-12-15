import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { GAME_VISUAL_CONFIG } from '@/features/games/gameVisualConfig'
import type { GameSlug } from '@/features/games/registry'

function renderCatalogue(path = '/games') {
  const memoryRouter = createMemoryRouter(appRoutes, { initialEntries: [path] })
  return render(
    <AuthProvider>
      <RouterProvider router={memoryRouter} />
    </AuthProvider>,
  )
}

const CARD_CTA_PATTERN = /launch your first game|play now|view brief/i

describe('GamesCataloguePage', () => {
  it('renders the introduction, benefits, first-game onboarding CTA, how-it-works steps, and closing CTA', async () => {
    renderCatalogue()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /think sharper\. play smarter\. get placement ready\./i,
      }),
    ).toBeInTheDocument()

    expect(screen.getByText(/your first challenge/i)).toBeInTheDocument()
    const firstGameCta = screen.getByRole('link', { name: /launch your first game/i })
    expect(firstGameCta).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: /logical thinking/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /spatial intelligence/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /memory & focus/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /speed & accuracy/i })).toBeInTheDocument()

    expect(screen.getAllByText('01').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('heading', { name: /choose a challenge\./i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /play and solve the puzzles\./i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /track your completed games in my progress\./i }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { name: /your next improvement starts with one challenge\./i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /explore games/i })).toHaveAttribute(
      'href',
      '#games-catalogue',
    )
  })

  it('filters challenges by category and search query with an empty state fallback', async () => {
    const user = userEvent.setup()
    renderCatalogue()

    expect(await screen.findAllByRole('link', { name: CARD_CTA_PATTERN })).toHaveLength(8)

    await user.click(screen.getByRole('button', { name: 'Verbal Ability' }))
    expect(screen.getAllByRole('link', { name: CARD_CTA_PATTERN })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Tab Based RC' })).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: /search games/i }), 'zzz-no-match')
    expect(
      screen.getByRole('heading', { name: /no matching challenges found/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /reset filters/i }))
    expect(screen.getAllByRole('link', { name: CARD_CTA_PATTERN })).toHaveLength(8)
  })

  it('respects the initial group query parameter from hero deep links', async () => {
    renderCatalogue('/games?group=quantitative')

    expect(await screen.findAllByRole('link', { name: CARD_CTA_PATTERN })).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Geo Sudoku' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tab Based DI' })).toBeInTheDocument()
  })

  it('applies centralized game-specific accent colors and 16:9 previews without lime leakage', async () => {
    const { container } = renderCatalogue()
    await screen.findAllByRole('link', { name: CARD_CTA_PATTERN })

    const previewNodes = Array.from(container.querySelectorAll<HTMLElement>('[data-game-preview]'))
    expect(previewNodes).toHaveLength(8)

    for (const preview of previewNodes) {
      const slug = preview.dataset.gamePreview as GameSlug
      const expected = GAME_VISUAL_CONFIG[slug]
      expect(preview.className).toContain('aspect-video')
      expect(preview.style.getPropertyValue('--game-color')).toBe(expected.accent)
      expect(preview.style.getPropertyValue('--game-color-soft')).toBe(expected.soft)
      expect(preview.innerHTML).not.toContain('var(--accent)')
      expect(preview.innerHTML.toLowerCase()).not.toContain('#d4ff3a')
    }
  })
})
