import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Session, User } from '@supabase/supabase-js'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from '@/app/router'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { MotionBoard } from '@/features/games/engines/motion-challenge/MotionBoard'
import { getBallReachableCells } from '@/features/games/engines/motion-challenge/engine'
import { solveMotionBoard } from '@/features/games/engines/motion-challenge/solver'
import type { MotionBlock, MotionBoardState } from '@/features/games/engines/motion-challenge/types'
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
  switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
  refreshUser: vi.fn().mockResolvedValue(testUser),
  sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
  updatePassword: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue({ error: null }),
}

function renderMotionChallenge() {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: ['/games/motion-challenge'],
  })
  return render(
    <AuthContext.Provider value={testAuthValue}>
      <RouterProvider router={memoryRouter} />
    </AuthContext.Provider>,
  )
}

function readBoardStateFromDom(): MotionBoardState {
  const ballBtn = screen.getByRole('button', { name: /^Red ball at row \d+ column \d+$/i })
  const ballMatch = ballBtn.getAttribute('aria-label')!.match(/row (\d+) column (\d+)/i)!
  const ball = { row: Number(ballMatch[1]) - 1, col: Number(ballMatch[2]) - 1 }

  const targetCell = screen.getByRole('gridcell', { name: /^Target hole row \d+ column \d+$/i })
  const targetMatch = targetCell.getAttribute('aria-label')!.match(/row (\d+) column (\d+)/i)!
  const target = { row: Number(targetMatch[1]) - 1, col: Number(targetMatch[2]) - 1 }

  const wallCells = screen.queryAllByRole('gridcell', { name: /^Fixed wall row \d+ column \d+$/i })
  const walls = wallCells.map((el) => {
    const m = el.getAttribute('aria-label')!.match(/row (\d+) column (\d+)/i)!
    return { row: Number(m[1]) - 1, col: Number(m[2]) - 1 }
  })

  const blockBtns = screen.queryAllByRole('button', {
    name: /^(horizontal|vertical) block /i,
  })
  const blocks: MotionBlock[] = blockBtns.map((el) => {
    const m = el
      .getAttribute('aria-label')!
      .match(/^(horizontal|vertical) block (\S+), length (2|3) at row (\d+) column (\d+)$/i)!
    return {
      id: m[2]!,
      orientation: m[1] as 'horizontal' | 'vertical',
      length: Number(m[3]) as 2 | 3,
      row: Number(m[4]) - 1,
      col: Number(m[5]) - 1,
      color: 'cyan',
    }
  })

  return { ball, target, walls, blocks }
}

function performKeyboardStepSequenceForDomMove(
  fromBoard: MotionBoardState,
  move: ReturnType<typeof solveMotionBoard> extends infer R
    ? R extends { solvable: true; steps: readonly (infer M)[] }
      ? M
      : never
    : never,
) {
  if (move.kind === 'ball') {
    const ballBtn = screen.getByRole('button', { name: /^Red ball at row \d+ column \d+$/i })
    const dRow = move.toRow - fromBoard.ball.row
    const dCol = move.toCol - fromBoard.ball.col
    if (dCol === 0) {
      const key = dRow > 0 ? 'ArrowDown' : 'ArrowUp'
      for (let i = 0; i < Math.abs(dRow); i += 1) {
        fireEvent.keyDown(ballBtn, { key })
      }
    } else {
      const key = dCol > 0 ? 'ArrowRight' : 'ArrowLeft'
      for (let i = 0; i < Math.abs(dCol); i += 1) {
        fireEvent.keyDown(ballBtn, { key })
      }
    }
    return
  }

  const block = fromBoard.blocks.find((b) => b.id === move.blockId)!
  const dRow = move.toRow - block.row
  const dCol = move.toCol - block.col
  const delta = block.orientation === 'horizontal' ? dCol : dRow
  const key =
    block.orientation === 'horizontal'
      ? delta > 0
        ? 'ArrowRight'
        : 'ArrowLeft'
      : delta > 0
        ? 'ArrowDown'
        : 'ArrowUp'

  for (let i = 0; i < Math.abs(delta); i += 1) {
    const currentBlockBtn = screen.getByRole('button', {
      name: new RegExp(`^${block.orientation} block ${block.id},`, 'i'),
    })
    fireEvent.keyDown(currentBlockBtn, { key })
  }
}

describe('MotionChallengeGame gameplay, controls, BFS Solve (0 pts), and 06:00 timer', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearGameProgress()
    clearPuzzleHistory()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('supports manual moves, Undo, Restart Board, automatic progression across levels, and continuous 06:00 timer', async () => {
    renderMotionChallenge()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })
    vi.useFakeTimers()

    expect(screen.getByRole('heading', { name: 'Motion Challenge' })).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/difficulty: (easy|medium|hard)/i)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(/automatic difficulty progression stages/i),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /choose difficulty|medium|hard|expert/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('0')
    expect(screen.getByTestId('motion-board-frame').className).toContain('az-motion-tray')
    expect(screen.getByTestId('motion-current-moves').className).toContain('text-[var(--success)]')
    expect(screen.getByRole('button', { name: /^undo$/i }).className).toContain('h-10')
    expect(screen.getByRole('button', { name: /solve \(0 pts\)/i }).className).toContain('h-10')
    expect(screen.getByRole('button', { name: /^skip$/i }).className).toContain('h-9')
    expect(screen.queryByRole('button', { name: /^restart$/i })).not.toBeInTheDocument()

    const initialBoard = readBoardStateFromDom()
    const solved = solveMotionBoard(initialBoard)
    expect(solved.solvable).toBe(true)

    if (solved.solvable) {
      expect(solved.optimalMoves).toBeGreaterThanOrEqual(4)
      // Execute 1st move -> check move counter + Undo decrements by 1 -> Restart Board restores exact initial board
      performKeyboardStepSequenceForDomMove(initialBoard, solved.steps[0]!)
      const movesAfterFirst = Number(screen.getByTestId('motion-current-moves').textContent)
      expect(movesAfterFirst).toBeGreaterThanOrEqual(1)

      fireEvent.click(screen.getByRole('button', { name: /^undo$/i }))
      expect(Number(screen.getByTestId('motion-current-moves').textContent)).toBe(
        movesAfterFirst - 1,
      )

      // Re-apply move 0 then Restart Board (must restore board without generating a different puzzle)
      performKeyboardStepSequenceForDomMove(initialBoard, solved.steps[0]!)
      fireEvent.click(screen.getByRole('button', { name: /^restart board$/i }))
      expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('0')
      expect(readBoardStateFromDom().target).toEqual(initialBoard.target)
      expect(readBoardStateFromDom().ball).toEqual(initialBoard.ball)

      // Now advance 2s on timer and solve Level 1 completely to trigger automatic progression!
      act(() => {
        vi.advanceTimersByTime(2000)
      })

      let current = readBoardStateFromDom()
      for (const step of solved.steps) {
        performKeyboardStepSequenceForDomMove(current, step)
        current = readBoardStateFromDom()
      }

      expect(screen.getByText('Correct!')).toBeInTheDocument()

      act(() => {
        vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
      })

      expect(screen.getByText('ROUND 02')).toBeInTheDocument()
      // Continuous 06:00 timer did not reset (2s elapsed)
      expect(
        screen.getByLabelText(
          new RegExp(`time remaining: ${STANDARD_RUN_DURATION_SECONDS - 2} seconds`, 'i'),
        ),
      ).toBeInTheDocument()
    }
  }, 15_000)

  it('awards 0 points when Solve is used, handles Skip & 00:00 timer expiry, and PLAY AGAIN resets cleanly', async () => {
    renderMotionChallenge()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })
    vi.useFakeTimers()

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    const initialTarget = screen.getByTestId('motion-target-moves').textContent

    // Click Skip -> loads a fresh puzzle without credit
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))
    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()

    // Click Solve -> steps through solver solution and awards 0 points
    const solveBtn = screen.getByRole('button', { name: /solve \(0 pts\)/i })
    fireEvent.click(solveBtn)
    expect(screen.getByText(/auto-solving with bfs pathfinding/i)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getByText('0 pts')).toBeInTheDocument()
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(initialTarget).toBeDefined()

    // Expire remaining 360s clock -> final result screen
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/time complete/i)
    expect(screen.getByLabelText(/time remaining: 0 seconds/i)).toHaveTextContent('00:00')

    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByText('ROUND 01')).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')
    expect(loadEndlessRunStats('motion-challenge').bestScore).toBe(0)
  })

  it('responds to light and dark themes without hardcoded dark-only HUD/board wrappers', async () => {
    document.documentElement.setAttribute('data-theme', 'light')
    renderMotionChallenge()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })

    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))
    const hud = screen.getByTestId('motion-hud')
    expect(hud.className).toContain('bg-[var(--surface)]')
    expect(hud.className).toContain('border-[var(--border)]')
    expect(hud.className).not.toContain('bg-[#141414]')

    const boardFrame = screen.getByTestId('motion-board-frame')
    expect(boardFrame.className).toContain('az-motion-tray')

    document.documentElement.setAttribute('data-theme', 'dark')
  })
})

describe('MotionBoard boundary clamping, empty-path collision & pointer/touch dragging', () => {
  it('keeps the ball inside all 4 board boundaries using the board bounding rect, enforces empty-path-only movement, and prevents diagonal, obstacle-jump, or invalid moves', () => {
    const onMove = vi.fn()
    const dragBoard: MotionBoardState = {
      ball: { row: 2, col: 1 },
      target: { row: 2, col: 5 },
      walls: [{ row: 2, col: 3 }],
      blocks: [
        { id: 'b1', row: 0, col: 1, length: 2, orientation: 'horizontal', color: 'cyan' },
        { id: 'b2', row: 4, col: 1, length: 2, orientation: 'vertical', color: 'amber' },
      ],
    }

    const { container, rerender } = render(
      <MotionBoard board={dragBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )

    // Mock actual 6x6 board bounding rect (330px -> 6 * 50px cells + 5 * 6px gaps, stepPx = 56px)
    const gridEl = screen.getByRole('grid', { name: 'Motion Challenge 6 by 6 puzzle board' })
    gridEl.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 100,
        right: 430,
        bottom: 430,
        width: 330,
        height: 330,
        x: 100,
        y: 100,
        toJSON: () => {},
      }) as DOMRect

    // Zero ball trajectory/path indicators
    expect(container.querySelector('.az-motion-cell--reachable')).toBeNull()
    expect(container.querySelector('.az-motion-cell--preview')).toBeNull()
    expect(container.querySelector('.az-motion-cell--snap-target')).toBeNull()
    expect(container.querySelector('.az-motion-ball-trail')).toBeNull()

    const ballBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i })
    expect(ballBtn).toHaveAttribute('data-draggable', 'true')
    expect(ballBtn.className).toContain('cursor-grab')

    const captureSpy = vi.fn()
    ballBtn.setPointerCapture = captureSpy

    // Ball origin center is at left + 1*56 + 25 = 181, top + 2*56 + 25 = 237
    // 1. Dragging far right past rock at col 3 and outside right board boundary clamps visually at col 2 (offset +56px)
    fireEvent.pointerDown(ballBtn, {
      pointerId: 7,
      pointerType: 'mouse',
      button: 0,
      clientX: 181,
      clientY: 237,
    })
    expect(captureSpy).toHaveBeenCalledWith(7)

    fireEvent.pointerMove(ballBtn, {
      pointerId: 7,
      pointerType: 'mouse',
      clientX: 900, // far outside right edge of board
      clientY: 237,
    })
    expect(ballBtn.style.transform).toContain('+ 56px')
    expect(ballBtn.style.transform).toContain('+ 0px')

    fireEvent.pointerUp(ballBtn, {
      pointerId: 7,
      pointerType: 'mouse',
      clientX: 900,
      clientY: 237,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 2, toCol: 2 })

    // 2. Dragging far left outside left board boundary clamps to col 0 (offset -56px, never < 0)
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 8,
      pointerType: 'mouse',
      button: 0,
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 8,
      pointerType: 'mouse',
      clientX: -400, // far outside left edge
      clientY: 237,
    })
    expect(ballBtn.style.transform).toContain('+ -56px')
    fireEvent.pointerUp(ballBtn, {
      pointerId: 8,
      pointerType: 'mouse',
      clientX: -400,
      clientY: 237,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 2, toCol: 0 })

    // 3. Touch drag upward toward movable block b1 at row 0 stops at row 1 (never passes through block)
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 9,
      pointerType: 'touch',
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 9,
      pointerType: 'touch',
      clientX: 186,
      clientY: -200, // far above top edge
    })
    expect(ballBtn.style.transform).toContain('+ -56px')
    fireEvent.pointerUp(ballBtn, {
      pointerId: 9,
      pointerType: 'touch',
      clientX: 186,
      clientY: -200,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 1, toCol: 1 })

    // 4. Touch drag downward toward vertical block b2 at row 4 clamps at row 3 (never passes through block or bottom edge)
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 10,
      pointerType: 'touch',
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 10,
      pointerType: 'touch',
      clientX: 181,
      clientY: 900, // far below bottom edge
    })
    expect(ballBtn.style.transform).toContain('+ 56px')
    fireEvent.pointerUp(ballBtn, {
      pointerId: 10,
      pointerType: 'touch',
      clientX: 181,
      clientY: 900,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 3, toCol: 1 })

    // 5. Diagonal drag on an open corner decomposes into legal orthogonal steps (never diagonal),
    // and when both adjacent orthogonal cells are blocked the ball cannot jump diagonally
    const onBallPathMove = vi.fn()
    rerender(
      <MotionBoard
        board={dragBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        onMove={onMove}
        onBallPathMove={onBallPathMove}
      />,
    )
    onMove.mockClear()
    onBallPathMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 11,
      pointerType: 'mouse',
      button: 0,
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 11,
      pointerType: 'mouse',
      clientX: 237, // +1 col
      clientY: 293, // +1 row
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 11,
      pointerType: 'mouse',
      clientX: 237,
      clientY: 293,
    })
    expect(onBallPathMove).toHaveBeenCalledTimes(1)
    expect(onBallPathMove).toHaveBeenLastCalledWith([
      { kind: 'ball', toRow: 2, toCol: 2 },
      { kind: 'ball', toRow: 3, toCol: 2 },
    ])

    // Corner-blocked diagonal check: ball at (1, 0), rocks at (1, 1) and (2, 0) -> cannot jump diagonally to (2, 1)
    const cornerBlockedBoard: MotionBoardState = {
      ball: { row: 1, col: 0 },
      target: { row: 5, col: 5 },
      walls: [
        { row: 1, col: 1 },
        { row: 2, col: 0 },
      ],
      blocks: [],
    }
    rerender(
      <MotionBoard
        board={cornerBlockedBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        onMove={onMove}
        onBallPathMove={onBallPathMove}
      />,
    )
    gridEl.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 100,
        right: 430,
        bottom: 430,
        width: 330,
        height: 330,
        x: 100,
        y: 100,
        toJSON: () => {},
      }) as DOMRect
    const cornerBallBtn = screen.getByRole('button', { name: /^Red ball at row 2 column 1$/i })
    onMove.mockClear()
    onBallPathMove.mockClear()
    fireEvent.pointerDown(cornerBallBtn, {
      pointerId: 15,
      pointerType: 'mouse',
      button: 0,
      clientX: 125,
      clientY: 181,
    })
    fireEvent.pointerMove(cornerBallBtn, {
      pointerId: 15,
      pointerType: 'mouse',
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerUp(cornerBallBtn, {
      pointerId: 15,
      pointerType: 'mouse',
      clientX: 181,
      clientY: 237,
    })
    expect(onMove).not.toHaveBeenCalled()
    expect(onBallPathMove).not.toHaveBeenCalled()

    // 6. Ball cannot jump over an adjacent rock at (2, 2) even when dragging across to empty (2, 4) or goal (2, 5)
    const adjacentObstacleBoard: MotionBoardState = {
      ball: { row: 2, col: 1 },
      target: { row: 2, col: 5 },
      walls: [{ row: 2, col: 2 }],
      blocks: [],
    }
    rerender(
      <MotionBoard
        board={adjacentObstacleBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        onMove={onMove}
      />,
    )
    const blockedBallBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i })
    onMove.mockClear()
    fireEvent.pointerDown(blockedBallBtn, {
      pointerId: 14,
      pointerType: 'mouse',
      button: 0,
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerMove(blockedBallBtn, {
      pointerId: 14,
      pointerType: 'mouse',
      clientX: 405, // over col 5 (beyond rock at col 2)
      clientY: 237,
    })
    expect(blockedBallBtn.style.transform).toContain('+ 0px')
    fireEvent.pointerUp(blockedBallBtn, {
      pointerId: 14,
      pointerType: 'mouse',
      clientX: 405,
      clientY: 237,
    })
    expect(onMove).not.toHaveBeenCalled()

    // 7. Clear multi-cell path + dragging past right boundary clamps cleanly to col 5 (Goal Hole) without out-of-bounds coords
    const clearPathBoard: MotionBoardState = {
      ball: { row: 2, col: 1 },
      target: { row: 2, col: 5 },
      walls: [],
      blocks: [],
    }
    rerender(
      <MotionBoard board={clearPathBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )
    const clearBallBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i })
    onMove.mockClear()
    fireEvent.pointerDown(clearBallBtn, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 181,
      clientY: 237,
    })
    fireEvent.pointerMove(clearBallBtn, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 800, // outside right edge -> clamped to col 5 (4 * 56 = 224px)
      clientY: 239,
    })
    expect(clearBallBtn.style.transform).toContain('+ 224px')
    fireEvent.pointerUp(clearBallBtn, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 800,
      clientY: 239,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ kind: 'ball', toRow: 2, toCol: 5 })
  })

  it('slides across multiple empty cells in all 4 directions, stops immediately before a distant rock, and clamps beyond all 4 unobstructed board edges', () => {
    const onMove = vi.fn()
    // Ball at col 0 (row 2), cols 1-3 empty, rock at col 4 -> dragging toward col 5 stops at col 3
    const distantRockBoard: MotionBoardState = {
      ball: { row: 2, col: 0 },
      target: { row: 5, col: 5 },
      walls: [{ row: 2, col: 4 }],
      blocks: [],
    }

    const { rerender } = render(
      <MotionBoard board={distantRockBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )

    const gridEl = screen.getByRole('grid', { name: 'Motion Challenge 6 by 6 puzzle board' })
    const mockGridRect = () =>
      ({
        left: 100,
        top: 100,
        right: 430,
        bottom: 430,
        width: 330,
        height: 330,
        x: 100,
        y: 100,
        toJSON: () => {},
      }) as DOMRect
    gridEl.getBoundingClientRect = mockGridRect

    // Rightward drag across 3 empty cells toward col 5 -> stops & snaps at col 3 before rock at col 4
    let ballBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 1$/i })
    fireEvent.pointerDown(ballBtn, {
      pointerId: 31,
      pointerType: 'mouse',
      button: 0,
      clientX: 125,
      clientY: 237,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 31,
      pointerType: 'mouse',
      clientX: 405, // col 5
      clientY: 237,
    })
    expect(ballBtn.style.transform).toContain('+ 168px') // 3 * 56px
    fireEvent.pointerUp(ballBtn, {
      pointerId: 31,
      pointerType: 'mouse',
      clientX: 405,
      clientY: 237,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 2, toCol: 3 })

    // Leftward drag across multiple empty cells beyond left board edge -> clamps to col 0
    const rightEdgeBoard: MotionBoardState = {
      ball: { row: 2, col: 5 },
      target: { row: 0, col: 0 },
      walls: [],
      blocks: [],
    }
    rerender(
      <MotionBoard board={rightEdgeBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )
    gridEl.getBoundingClientRect = mockGridRect
    ballBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 6$/i })
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 32,
      pointerType: 'touch',
      clientX: 405,
      clientY: 237,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 32,
      pointerType: 'touch',
      clientX: -100, // beyond left board edge
      clientY: 237,
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 32,
      pointerType: 'touch',
      clientX: -100,
      clientY: 237,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 2, toCol: 0 })

    // Upward drag across multiple empty cells beyond top board edge -> clamps to row 0
    const bottomEdgeBoard: MotionBoardState = {
      ball: { row: 5, col: 2 },
      target: { row: 0, col: 0 },
      walls: [],
      blocks: [],
    }
    rerender(
      <MotionBoard board={bottomEdgeBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )
    gridEl.getBoundingClientRect = mockGridRect
    ballBtn = screen.getByRole('button', { name: /^Red ball at row 6 column 3$/i })
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 33,
      pointerType: 'touch',
      clientX: 237,
      clientY: 405,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 33,
      pointerType: 'touch',
      clientX: 237,
      clientY: -100, // beyond top board edge
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 33,
      pointerType: 'touch',
      clientX: 237,
      clientY: -100,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 0, toCol: 2 })

    // Downward drag across multiple empty cells beyond bottom board edge -> clamps to row 5
    const topEdgeBoard: MotionBoardState = {
      ball: { row: 0, col: 2 },
      target: { row: 5, col: 5 },
      walls: [],
      blocks: [],
    }
    rerender(
      <MotionBoard board={topEdgeBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )
    gridEl.getBoundingClientRect = mockGridRect
    ballBtn = screen.getByRole('button', { name: /^Red ball at row 1 column 3$/i })
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 34,
      pointerType: 'mouse',
      button: 0,
      clientX: 237,
      clientY: 125,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 34,
      pointerType: 'mouse',
      clientX: 237,
      clientY: 700, // beyond bottom board edge
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 34,
      pointerType: 'mouse',
      clientX: 237,
      clientY: 700,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 5, toCol: 2 })
  })

  it('supports one continuous multi-direction drag with turns (right -> down -> left -> up) around obstacles via mouse and touch', () => {
    const onMove = vi.fn()
    const onBallPathMove = vi.fn()
    const loopBoard: MotionBoardState = {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 5 },
      walls: [
        { row: 1, col: 1 },
        { row: 2, col: 1 },
      ],
      blocks: [{ id: 'b1', row: 1, col: 2, length: 2, orientation: 'vertical', color: 'cyan' }],
    }

    const { rerender } = render(
      <MotionBoard
        board={loopBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        onMove={onMove}
        onBallPathMove={onBallPathMove}
      />,
    )

    const gridEl = screen.getByRole('grid', { name: 'Motion Challenge 6 by 6 puzzle board' })
    const mockGridRect = () =>
      ({
        left: 100,
        top: 100,
        right: 430,
        bottom: 430,
        width: 330,
        height: 330,
        x: 100,
        y: 100,
        toJSON: () => {},
      }) as DOMRect
    gridEl.getBoundingClientRect = mockGridRect

    const ballBtn = screen.getByRole('button', { name: /^Red ball at row 1 column 1$/i })

    // Mouse continuous multi-turn drag: right -> down -> left -> up without releasing
    fireEvent.pointerDown(ballBtn, {
      pointerId: 40,
      pointerType: 'mouse',
      button: 0,
      clientX: 125,
      clientY: 125,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 40,
      pointerType: 'mouse',
      clientX: 125 + 3 * 56, // (0, 3)
      clientY: 125,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 40,
      pointerType: 'mouse',
      clientX: 125 + 3 * 56,
      clientY: 125 + 3 * 56, // (3, 3)
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 40,
      pointerType: 'mouse',
      clientX: 125, // (3, 0)
      clientY: 125 + 3 * 56,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 40,
      pointerType: 'mouse',
      clientX: 125,
      clientY: 125 + 1 * 56, // (1, 0)
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 40,
      pointerType: 'mouse',
      clientX: 125,
      clientY: 125 + 1 * 56,
    })

    expect(onMove).not.toHaveBeenCalled()
    expect(onBallPathMove).toHaveBeenCalledTimes(1)
    expect(onBallPathMove).toHaveBeenLastCalledWith([
      { kind: 'ball', toRow: 0, toCol: 3 },
      { kind: 'ball', toRow: 3, toCol: 3 },
      { kind: 'ball', toRow: 3, toCol: 0 },
      { kind: 'ball', toRow: 1, toCol: 0 },
    ])

    // Touch drag around a corner on mobile
    rerender(
      <MotionBoard
        board={loopBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        onMove={onMove}
        onBallPathMove={onBallPathMove}
      />,
    )
    gridEl.getBoundingClientRect = mockGridRect
    onBallPathMove.mockClear()

    fireEvent.pointerDown(ballBtn, {
      pointerId: 41,
      pointerType: 'touch',
      clientX: 125,
      clientY: 125,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 41,
      pointerType: 'touch',
      clientX: 125 + 3 * 56,
      clientY: 125,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 41,
      pointerType: 'touch',
      clientX: 125 + 3 * 56,
      clientY: 125 + 2 * 56,
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 41,
      pointerType: 'touch',
      clientX: 125 + 3 * 56,
      clientY: 125 + 2 * 56,
    })

    expect(onBallPathMove).toHaveBeenCalledTimes(1)
    expect(onBallPathMove).toHaveBeenLastCalledWith([
      { kind: 'ball', toRow: 0, toCol: 3 },
      { kind: 'ball', toRow: 2, toCol: 3 },
    ])
  })

  it('handles pointer cancellation, invalid rock drag thud feedback, failed drag move count safety, and single-move counting with Undo restoring board state', async () => {
    const onMove = vi.fn()
    const onSlide = vi.fn()
    const onThud = vi.fn()
    const onWin = vi.fn()

    const rockBoard: MotionBoardState = {
      ball: { row: 2, col: 1 },
      target: { row: 2, col: 4 },
      walls: [
        { row: 2, col: 0 },
        { row: 0, col: 2 },
        { row: 0, col: 3 },
      ],
      blocks: [{ id: 'b1', row: 3, col: 1, length: 2, orientation: 'horizontal', color: 'blue' }],
    }

    const { rerender, unmount } = render(
      <MotionBoard
        board={rockBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        soundHooks={{ onSlide, onThud, onWin }}
        onMove={onMove}
      />,
    )

    expect(screen.getByRole('img', { name: 'Goal hole' })).toBeInTheDocument()
    const multiRock = screen.getByTestId('motion-rock-rock-h-0-2')
    fireEvent.pointerDown(multiRock, { pointerId: 1, clientX: 50, clientY: 50 })
    expect(multiRock).toHaveAttribute('data-thud', 'true')
    expect(onThud).toHaveBeenCalledTimes(1)
    expect(onMove).not.toHaveBeenCalled()

    const ballBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i })

    // Invalid drag into adjacent rock at (2, 0) fails cleanly, triggers thud, and returns ball to origin
    onThud.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 2,
      pointerType: 'mouse',
      button: 0,
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 2,
      pointerType: 'mouse',
      clientX: 46,
      clientY: 100,
    })
    fireEvent.pointerUp(ballBtn, { pointerId: 2, pointerType: 'mouse', clientX: 46, clientY: 100 })
    expect(onMove).not.toHaveBeenCalled()
    expect(onThud).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('motion-rock-rock-s-2-0')).toHaveAttribute('data-thud', 'true')
    expect(ballBtn.style.transform).toContain('calc(1 * var(--motion-step))')

    // Multi-cell drag (2 cells right to col 3) succeeds in 1 move
    fireEvent.pointerDown(ballBtn, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 208,
      clientY: 102,
    })
    fireEvent.pointerUp(ballBtn, { pointerId: 3, pointerType: 'touch', clientX: 208, clientY: 102 })
    expect(onSlide).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ kind: 'ball', toRow: 2, toCol: 3 })

    // Pointer cancel restores cursor/state and returns ball without triggering a move
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 4,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    expect(ballBtn).toHaveAttribute('data-dragging', 'true')
    fireEvent.pointerMove(ballBtn, {
      pointerId: 4,
      pointerType: 'touch',
      clientX: 160,
      clientY: 100,
    })
    fireEvent.pointerCancel(ballBtn, { pointerId: 4, pointerType: 'touch' })
    expect(ballBtn).not.toHaveAttribute('data-dragging', 'true')
    expect(onMove).not.toHaveBeenCalled()

    // Movable block drag fires onSlide and respects block constraints
    onSlide.mockClear()
    const blockBtn = screen.getByRole('button', {
      name: /^horizontal block b1, length 2 at row 4 column 2$/i,
    })
    fireEvent.pointerDown(blockBtn, {
      pointerId: 5,
      pointerType: 'mouse',
      button: 0,
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(blockBtn, {
      pointerId: 5,
      pointerType: 'mouse',
      clientX: 210,
      clientY: 100,
    })
    fireEvent.pointerUp(blockBtn, {
      pointerId: 5,
      pointerType: 'mouse',
      clientX: 210,
      clientY: 100,
    })
    expect(onSlide).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ kind: 'block', blockId: 'b1', toRow: 3, toCol: 3 })

    // Solved state invokes onWin and marks goal hole solved
    rerender(
      <MotionBoard
        board={{ ...rockBoard, ball: { row: 2, col: 4 } }}
        lifecycle="SUBMITTED"
        isSolving={false}
        soundHooks={{ onSlide, onThud, onWin }}
        onMove={onMove}
      />,
    )
    expect(onWin).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('motion-goal-hole')).toHaveAttribute('data-solved', 'true')
    unmount()

    // Full game integration: failed drag keeps moves at 0, valid drag increments once, Undo restores ball state
    renderMotionChallenge()
    await screen.findByRole('button', { name: /^start game$/i }, { timeout: 8000 })
    fireEvent.click(screen.getByRole('button', { name: /^start game$/i }))

    const domBoard = readBoardStateFromDom()
    const gameBallBtn = screen.getByRole('button', { name: /^Red ball at row \d+ column \d+$/i })

    // Failed drag (tiny drag returning to start cell) keeps moves at 0
    fireEvent.pointerDown(gameBallBtn, {
      pointerId: 20,
      pointerType: 'mouse',
      button: 0,
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(gameBallBtn, {
      pointerId: 20,
      pointerType: 'mouse',
      clientX: 104,
      clientY: 100,
    })
    fireEvent.pointerUp(gameBallBtn, {
      pointerId: 20,
      pointerType: 'mouse',
      clientX: 104,
      clientY: 100,
    })
    expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('0')

    // Valid drag increments moves once and Undo restores previous ball coordinate
    const reachable = getBallReachableCells(domBoard)
    const targetCell = reachable[0]
    if (targetCell) {
      const dx = (targetCell.col - domBoard.ball.col) * 54
      const dy = (targetCell.row - domBoard.ball.row) * 54
      fireEvent.pointerDown(gameBallBtn, {
        pointerId: 21,
        pointerType: 'mouse',
        button: 0,
        clientX: 100,
        clientY: 100,
      })
      fireEvent.pointerMove(gameBallBtn, {
        pointerId: 21,
        pointerType: 'mouse',
        clientX: 100 + dx,
        clientY: 100 + dy,
      })
      fireEvent.pointerUp(gameBallBtn, {
        pointerId: 21,
        pointerType: 'mouse',
        clientX: 100 + dx,
        clientY: 100 + dy,
      })
      expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('1')
      expect(readBoardStateFromDom().ball).toEqual(targetCell)

      fireEvent.click(screen.getByRole('button', { name: /^undo$/i }))
      expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('0')
      expect(readBoardStateFromDom().ball).toEqual(domBoard.ball)
    }

    // Multi-turn continuous drag in full MotionChallengeGame counts as 1 move and Undo reverts completely
    const turnCorner = reachable.find((firstCell) => {
      const nextBoard: MotionBoardState = { ...domBoard, ball: firstCell }
      const secondReachable = getBallReachableCells(nextBoard)
      return secondReachable.some(
        (secondCell) =>
          secondCell.row !== domBoard.ball.row && secondCell.col !== domBoard.ball.col,
      )
    })
    if (turnCorner) {
      const nextBoard: MotionBoardState = { ...domBoard, ball: turnCorner }
      const secondCell = getBallReachableCells(nextBoard).find(
        (c) => c.row !== domBoard.ball.row && c.col !== domBoard.ball.col,
      )!
      const dx1 = (turnCorner.col - domBoard.ball.col) * 54
      const dy1 = (turnCorner.row - domBoard.ball.row) * 54
      const dx2 = (secondCell.col - domBoard.ball.col) * 54
      const dy2 = (secondCell.row - domBoard.ball.row) * 54

      const activeBallBtn = screen.getByRole('button', {
        name: /^Red ball at row \d+ column \d+$/i,
      })
      fireEvent.pointerDown(activeBallBtn, {
        pointerId: 22,
        pointerType: 'mouse',
        button: 0,
        clientX: 100,
        clientY: 100,
      })
      fireEvent.pointerMove(activeBallBtn, {
        pointerId: 22,
        pointerType: 'mouse',
        clientX: 100 + dx1,
        clientY: 100 + dy1,
      })
      fireEvent.pointerMove(activeBallBtn, {
        pointerId: 22,
        pointerType: 'mouse',
        clientX: 100 + dx2,
        clientY: 100 + dy2,
      })
      fireEvent.pointerUp(activeBallBtn, {
        pointerId: 22,
        pointerType: 'mouse',
        clientX: 100 + dx2,
        clientY: 100 + dy2,
      })

      expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('1')
      expect(readBoardStateFromDom().ball).toEqual(secondCell)

      fireEvent.click(screen.getByRole('button', { name: /^undo$/i }))
      expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('0')
      expect(readBoardStateFromDom().ball).toEqual(domBoard.ball)
    }

    // Invalid rock/blocked attempt invokes onInvalidAttempt callback & reduces session accuracy when solved
    unmount()
    cleanup()
    const onInvalidAttempt = vi.fn()
    const invBoard: MotionBoardState = {
      ball: { row: 2, col: 1 },
      target: { row: 2, col: 2 },
      walls: [{ row: 2, col: 0 }],
      blocks: [],
    }
    render(
      <MotionBoard
        board={invBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        onMove={vi.fn()}
        onInvalidAttempt={onInvalidAttempt}
      />,
    )
    fireEvent.pointerDown(screen.getByTestId('motion-rock-rock-s-2-0'), {
      pointerId: 50,
      clientX: 40,
      clientY: 100,
    })
    fireEvent.keyDown(screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i }), {
      key: 'ArrowLeft',
    })
    expect(onInvalidAttempt).toHaveBeenCalledTimes(2)
  })
})
