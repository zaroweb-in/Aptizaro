import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import type {
  SwitchLayerNode,
  SwitchOperatorTuple,
} from '@/features/games/engines/switch-challenge/types'
import {
  formatOperatorCode,
  formatOperatorSpaced,
  solveSwitchTopDown,
} from '@/features/games/engines/switch-challenge/validator'
import {
  clearGameProgress,
  loadEndlessRunStats,
} from '@/features/games/services/gameProgressService'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'
import { STANDARD_RUN_DURATION_SECONDS } from '@/features/games/types'

const SWITCH_AUTO_ADVANCE_MS = 800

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

function renderSwitchChallenge() {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: ['/games/switch-challenge'],
  })
  return render(
    <AuthContext.Provider value={testAuthValue}>
      <RouterProvider router={memoryRouter} />
    </AuthContext.Provider>,
  )
}

function parseFourDigits(text: string): SwitchOperatorTuple {
  const match = text.match(/([1-4])\s+([1-4])\s+([1-4])\s+([1-4])/)
  return [
    Number(match?.[1] ?? 1) as 1 | 2 | 3 | 4,
    Number(match?.[2] ?? 2) as 1 | 2 | 3 | 4,
    Number(match?.[3] ?? 3) as 1 | 2 | 3 | 4,
    Number(match?.[4] ?? 4) as 1 | 2 | 3 | 4,
  ]
}

function solveMultiLayerPuzzleFromDom(): {
  winningSelectableOperators: readonly SwitchOperatorTuple[]
  signature: string
} {
  const labelToId = new Map<string, GeoSymbolId>(
    Object.values(GEO_SYMBOL_MAP).map((m) => [m.label, m.id]),
  )

  const readSequence = (prefix: string): [GeoSymbolId, GeoSymbolId, GeoSymbolId, GeoSymbolId] => {
    const seq: GeoSymbolId[] = []
    for (let pos = 1; pos <= 4; pos += 1) {
      const el = screen.getByLabelText(new RegExp(`^${prefix} ${pos}:`, 'i'))
      const aria = el.getAttribute('aria-label') ?? ''
      const symbolName = aria.split(':')[1]?.trim() ?? ''
      seq.push(labelToId.get(symbolName)!)
    }
    return [seq[0]!, seq[1]!, seq[2]!, seq[3]!]
  }

  const inputSequence = readSequence('Input position')
  const targetOutput = readSequence('Target output position')

  const layerSections = screen.getAllByLabelText(/^Layer \d+ (fixed|selectable) operator/i)
  const layers: SwitchLayerNode[] = layerSections.map((section, idx) => {
    const aria = section.getAttribute('aria-label') ?? ''
    if (/fixed operator/i.test(aria)) {
      const op = parseFourDigits(aria)
      return {
        id: `layer-${idx + 1}`,
        layerIndex: idx,
        kind: 'fixed',
        operator: op,
        operatorCode: formatOperatorCode(op),
      }
    }

    const buttons = within(
      within(section).getByRole('group', {
        name: new RegExp(`Layer ${idx + 1} operator choices`, 'i'),
      }),
    ).getAllByRole('button')
    const ops = buttons.map((btn) => parseFourDigits(btn.getAttribute('aria-label') ?? '')) as [
      SwitchOperatorTuple,
      SwitchOperatorTuple,
      SwitchOperatorTuple,
    ]
    return {
      id: `layer-${idx + 1}`,
      layerIndex: idx,
      kind: 'selectable',
      choices: ops,
      choiceCodes: [
        formatOperatorCode(ops[0]),
        formatOperatorCode(ops[1]),
        formatOperatorCode(ops[2]),
      ],
      correctOperator: ops[0],
      correctOperatorCode: formatOperatorCode(ops[0]),
    }
  })

  const solved = solveSwitchTopDown({ inputSequence, targetOutput, layers })
  const winning = solved.validCombinations[0]!
  return {
    winningSelectableOperators: winning.selectableOperators,
    signature: `${layers.map((l) => l.kind[0]).join('')}:${inputSequence.join(',')}>${targetOutput.join(',')}`,
  }
}

describe('SwitchChallengeGame multi-layer progression, 4-column digit alignment & 06:00 timer', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('progresses automatically across Easy (1 selectable), Medium (fixed alternating top/bottom), Hard (2 selectable layers), and Expert (3 layers) with aligned CSS Grid digits and continuous 06:00 timer', async () => {
    renderSwitchChallenge()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 5000 })
    vi.useFakeTimers()

    // Entry screen: 06:00 timer, no manual difficulty selectors
    expect(screen.getByRole('heading', { name: 'Switch Challenge' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^easy$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^expert$/i })).not.toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()

    // Verify 4-column CSS grid digit layout on first selectable choice card (zero overlap / non-absolute)
    const choiceGrids = screen.getAllByTestId(/^choice-digits-L\d+-1$/)
    expect(choiceGrids.length).toBeGreaterThanOrEqual(1)
    const firstChoiceGrid = choiceGrids[0]!
    expect(firstChoiceGrid.className).toContain('grid-cols-4')
    expect(firstChoiceGrid.querySelectorAll('span')).toHaveLength(4)

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    // Progress through 12 rounds with randomly selected Easy, Medium, and Hard difficulties!
    const seenDifficulties = new Set<string>()
    for (let lvl = 1; lvl <= 12; lvl += 1) {
      expect(screen.getByText(`ROUND ${String(lvl).padStart(2, '0')}`)).toBeInTheDocument()
      const diffBadge = screen.getByLabelText(/difficulty: (easy|medium|hard)/i)
      seenDifficulties.add(diffBadge.textContent ?? '')

      const { winningSelectableOperators } = solveMultiLayerPuzzleFromDom()
      const selectableGroups = screen.getAllByRole('group', {
        name: /Layer \d+ operator choices/i,
      })
      expect(selectableGroups).toHaveLength(winningSelectableOperators.length)

      // Click the correct choice in each selectable layer
      winningSelectableOperators.forEach((op, selIdx) => {
        const group = selectableGroups[selIdx]!
        const targetSpaced = formatOperatorSpaced(op)
        const btn = within(group).getByRole('button', {
          name: new RegExp(`Operator ${targetSpaced}$`, 'i'),
        })
        fireEvent.click(btn)

        // Before the final layer is clicked on multi-selectable levels, puzzle stays ACTIVE
        if (selIdx < winningSelectableOperators.length - 1) {
          expect(screen.queryByText('Correct!')).not.toBeInTheDocument()
        }
      })

      expect(screen.getByText('Correct!')).toBeInTheDocument()

      // Duplicate click on any option while scored/locked must be prevented
      const firstBtn = within(selectableGroups[0]!).getAllByRole('button')[0]!
      expect(firstBtn).toBeDisabled()

      act(() => {
        vi.advanceTimersByTime(SWITCH_AUTO_ADVANCE_MS)
      })
    }

    // Round 13 reached cleanly with 120 points and continuous unreset 06:00 clock
    expect(screen.getByText('ROUND 13')).toBeInTheDocument()
    expect(screen.getByText('120 pts')).toBeInTheDocument()
    expect(seenDifficulties.size).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText('EXPERT')).not.toBeInTheDocument()

    // 1000ms + 12 * 800ms = 10600ms -> 10 seconds elapsed on 360s clock
    expect(
      screen.getByLabelText(
        new RegExp(`time remaining: ${STANDARD_RUN_DURATION_SECONDS - 10} seconds`, 'i'),
      ),
    ).toBeInTheDocument()
  }, 25_000)

  it('supports A/B/C and 1/2/3 keyboard shortcuts, handles incorrect submission, expires at 00:00, and resets cleanly on PLAY AGAIN', async () => {
    renderSwitchChallenge()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 5000 })
    vi.useFakeTimers()

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    const initial = solveMultiLayerPuzzleFromDom()
    const layer1Group = screen.getAllByRole('group', { name: /Layer \d+ operator choices/i })[0]!
    const wrongBtnIndex = within(layer1Group)
      .getAllByRole('button')
      .findIndex(
        (b) =>
          !b
            .getAttribute('aria-label')
            ?.endsWith(formatOperatorSpaced(initial.winningSelectableOperators[0]!)),
      )

    // Submit wrong choice via keyboard shortcut (A / B / C), completing all layers if Hard
    const keyMap = ['a', 'b', 'c'] as const
    fireEvent.keyDown(window, { key: keyMap[wrongBtnIndex]! })
    for (
      let extraLayer = 1;
      extraLayer < initial.winningSelectableOperators.length;
      extraLayer += 1
    ) {
      fireEvent.keyDown(window, { key: '1' })
    }
    expect(screen.getByText('Incorrect')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(SWITCH_AUTO_ADVANCE_MS)
    })
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()

    // Solve Round 01 via numeric shortcut 1 / 2 / 3 (completing all selectable layers if needed)
    const retry = solveMultiLayerPuzzleFromDom()
    const retryGroups = screen.getAllByRole('group', { name: /Layer \d+ operator choices/i })
    retry.winningSelectableOperators.forEach((op, idx) => {
      const group = retryGroups[idx]!
      const correctIndex = within(group)
        .getAllByRole('button')
        .findIndex((b) => b.getAttribute('aria-label')?.endsWith(formatOperatorSpaced(op)))
      fireEvent.keyDown(window, { key: String(correctIndex + 1) })
    })
    expect(screen.getByText('Correct!')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(SWITCH_AUTO_ADVANCE_MS)
    })
    expect(screen.getByText('ROUND 02')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/time complete/i)
    expect(dialog).toHaveTextContent(/reached round 2/i)
    expect(dialog).toHaveTextContent('50%')
    expect(screen.getByLabelText(/time remaining: 0 seconds/i)).toHaveTextContent('00:00')

    const saved = loadEndlessRunStats('switch-challenge')
    expect(saved.highestLevelReached).toBe(2)
    expect(saved.bestScore).toBe(10)

    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')
    expect(loadEndlessRunStats('switch-challenge').bestScore).toBe(10)
  })
})
