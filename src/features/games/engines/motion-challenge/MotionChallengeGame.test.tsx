import { act, fireEvent, render, screen } from '@testing-library/react'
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
    expect(screen.getByText('LEVEL 1 / EASY')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /choose difficulty|medium|hard|expert/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('motion-current-moves')).toHaveTextContent('0')
    expect(screen.getByTestId('motion-board-frame').className).toContain('az-motion-tray')
    expect(screen.getByTestId('motion-current-moves').className).toContain('text-[#4ADE80]')
    expect(screen.getByRole('button', { name: /^undo$/i }).className).toContain('h-10')
    expect(screen.getByRole('button', { name: /solve \(0 pts\)/i }).className).toContain('h-10')
    expect(screen.getByRole('button', { name: /^skip$/i }).className).toContain('h-10')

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

      expect(screen.getByText('LEVEL 2 / EASY')).toBeInTheDocument()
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
    expect(screen.getByText('LEVEL 1 / EASY')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()

    // Click Solve -> steps through solver solution and awards 0 points
    const solveBtn = screen.getByRole('button', { name: /solve \(0 pts\)/i })
    fireEvent.click(solveBtn)
    expect(screen.getByText(/auto-solving with bfs pathfinding/i)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getByText('0 pts')).toBeInTheDocument()
    expect(screen.getByText('LEVEL 1 / EASY')).toBeInTheDocument()
    expect(initialTarget).toBeDefined()

    // Expire remaining 360s clock -> final result screen
    act(() => {
      vi.advanceTimersByTime(STANDARD_RUN_DURATION_SECONDS * 1000)
    })

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/time complete/i)
    expect(screen.getByLabelText(/time remaining: 0 seconds/i)).toHaveTextContent('00:00')

    fireEvent.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByText('LEVEL 1 / EASY')).toBeInTheDocument()
    expect(screen.getByLabelText(/time remaining: 360 seconds/i)).toHaveTextContent('06:00')
    expect(loadEndlessRunStats('motion-challenge').bestScore).toBe(0)
  })
})

describe('MotionBoard smooth pointer/touch dragging, no-bounce transforms & snapping', () => {
  it('supports direct horizontal/vertical mouse & touch dragging with pointer capture, clamps diagonal/wall/block collisions, uses zero-bounce translate3d, and snaps cleanly into target', () => {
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

    const { rerender } = render(
      <MotionBoard board={dragBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )

    const ballBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i })
    expect(ballBtn).toHaveAttribute('data-draggable', 'true')
    expect(ballBtn.className).toContain('ease-out')

    const ballVisual = screen.getByTestId('motion-red-ball-visual')
    expect(ballVisual.className).not.toContain('animate-feedback-correct')
    expect(ballVisual.className).not.toContain('animate-bounce')

    // Mock setPointerCapture to verify pointer stability capture on drag start
    const captureSpy = vi.fn()
    ballBtn.setPointerCapture = captureSpy

    // 1. Horizontal mouse drag attempting diagonal + beyond wall at col 3 (fallback cellPx = 54)
    // Rightward dx = +250px (> wall!), dy = +40px (smaller -> locked horizontally, never diagonal)
    fireEvent.pointerDown(ballBtn, {
      pointerId: 7,
      pointerType: 'mouse',
      clientX: 100,
      clientY: 100,
    })
    expect(captureSpy).toHaveBeenCalledWith(7)

    fireEvent.pointerMove(ballBtn, {
      pointerId: 7,
      pointerType: 'mouse',
      clientX: 350,
      clientY: 140,
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 7,
      pointerType: 'mouse',
      clientX: 350,
      clientY: 140,
    })

    // Clamped before wall at col 3 -> max valid col is col 2 (1 move from col 1!)
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 2, toCol: 2 })

    // 2. Vertical touch drag upward toward block at row 0 (blocked at row 1 by block b1)
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 9,
      pointerType: 'touch',
      clientX: 100,
      clientY: 200,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 9,
      pointerType: 'touch',
      clientX: 105,
      clientY: 20, // huge upward swipe (-180px) -> must clamp at row 1 above col 1 block b1
    })
    fireEvent.pointerUp(ballBtn, {
      pointerId: 9,
      pointerType: 'touch',
      clientX: 105,
      clientY: 20,
    })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenLastCalledWith({ kind: 'ball', toRow: 1, toCol: 1 })

    // 3. Direct snap into unobstructed Target Hole (no overshoot past board bounds!)
    const clearPathBoard: MotionBoardState = {
      ball: { row: 2, col: 3 },
      target: { row: 2, col: 5 },
      walls: [],
      blocks: [],
    }
    rerender(
      <MotionBoard board={clearPathBoard} lifecycle="ACTIVE" isSolving={false} onMove={onMove} />,
    )
    expect(getBallReachableCells(clearPathBoard).some((c) => c.row === 2 && c.col === 5)).toBe(true)

    const clearBallBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 4$/i })
    onMove.mockClear()
    fireEvent.pointerDown(clearBallBtn, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    // Drag ~1.7 cells (+92px at 54px/cell) toward col 5 -> snaps cleanly to Target col 5
    fireEvent.pointerMove(clearBallBtn, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 192,
      clientY: 102,
    })
    fireEvent.pointerUp(clearBallBtn, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 192,
      clientY: 102,
    })
    expect(onMove).toHaveBeenCalledWith({ kind: 'ball', toRow: 2, toCol: 5 })
  })

  it('shows drag path preview, recovers from small initial off-axis wobble, cancels cleanly, and triggers thud feedback on invalid rock drags without moving', () => {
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
        { row: 0, col: 3 }, // contiguous 2-cell rock
      ],
      blocks: [{ id: 'b1', row: 3, col: 1, length: 2, orientation: 'horizontal', color: 'blue' }],
    }

    const { rerender } = render(
      <MotionBoard
        board={rockBoard}
        lifecycle="ACTIVE"
        isSolving={false}
        soundHooks={{ onSlide, onThud, onWin }}
        onMove={onMove}
      />,
    )

    // Goal hole accessible label and multi-cell rock rendering
    expect(screen.getByRole('img', { name: 'Goal hole' })).toBeInTheDocument()
    const multiRock = screen.getByTestId('motion-rock-rock-h-0-2')
    fireEvent.pointerDown(multiRock, { pointerId: 1, clientX: 50, clientY: 50 })
    expect(multiRock).toHaveAttribute('data-thud', 'true')
    expect(onThud).toHaveBeenCalledTimes(1)
    expect(onMove).not.toHaveBeenCalled()

    const ballBtn = screen.getByRole('button', { name: /^Red ball at row 3 column 2$/i })

    // Dragging left into adjacent rock at (2, 0) fails cleanly with thud feedback and no move
    onThud.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 2,
      pointerType: 'mouse',
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 2,
      pointerType: 'mouse',
      clientX: 70,
      clientY: 100,
    })
    fireEvent.pointerUp(ballBtn, { pointerId: 2, pointerType: 'mouse', clientX: 70, clientY: 100 })
    expect(onMove).not.toHaveBeenCalled()
    expect(onThud).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('motion-rock-rock-s-2-0')).toHaveAttribute('data-thud', 'true')

    // Small initial vertical wobble (+4px) then strong horizontal drag right (+110px) recovers horizontal axis & shows path preview
    fireEvent.pointerDown(ballBtn, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 101,
      clientY: 104,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 210,
      clientY: 104,
    })

    const previewTargetCell = screen.getByRole('gridcell', { name: 'Empty cell row 3 column 4' })
    expect(previewTargetCell.className).toContain('az-motion-cell--preview')
    expect(previewTargetCell.className).toContain('az-motion-cell--snap-target')

    fireEvent.pointerUp(ballBtn, { pointerId: 3, pointerType: 'touch', clientX: 210, clientY: 104 })
    expect(onSlide).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ kind: 'ball', toRow: 2, toCol: 3 })

    // Pointer cancel returns ball without triggering a move
    onMove.mockClear()
    fireEvent.pointerDown(ballBtn, {
      pointerId: 4,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(ballBtn, {
      pointerId: 4,
      pointerType: 'touch',
      clientX: 160,
      clientY: 100,
    })
    fireEvent.pointerCancel(ballBtn, { pointerId: 4, pointerType: 'touch' })
    expect(onMove).not.toHaveBeenCalled()

    // Movable block drag fires onSlide and respects block constraints
    onSlide.mockClear()
    const blockBtn = screen.getByRole('button', {
      name: /^horizontal block b1, length 2 at row 4 column 2$/i,
    })
    fireEvent.pointerDown(blockBtn, {
      pointerId: 5,
      pointerType: 'mouse',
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
  })
})
