import { beforeEach, describe, expect, it } from 'vitest'
import {
  applyMotionMove,
  calculateMotionScore,
  isBoardSolved,
  validateMotionBoard,
} from '@/features/games/engines/motion-challenge/engine'
import {
  getMotionChallengeFingerprint,
  validateMotionChallengePuzzle,
} from '@/features/games/engines/motion-challenge/generator'
import { generateMotionChallengeLevelPuzzle } from '@/features/games/engines/motion-challenge/levels'
import { solveMotionBoard } from '@/features/games/engines/motion-challenge/solver'
import type { MotionBoardState } from '@/features/games/engines/motion-challenge/types'
import { getMotionChallengeLevelScaling } from '@/features/games/services/difficultyScalingEngine'
import { clearPuzzleHistory } from '@/features/games/services/puzzleHistoryService'

const sampleCoupledBoard: MotionBoardState = {
  ball: { row: 2, col: 0 },
  target: { row: 2, col: 5 },
  walls: [
    { row: 0, col: 3 },
    { row: 5, col: 0 },
  ],
  blocks: [
    { id: 'b1', row: 1, col: 2, length: 2, orientation: 'vertical', color: 'cyan' },
    { id: 'b2', row: 3, col: 1, length: 3, orientation: 'horizontal', color: 'amber' },
    { id: 'b3', row: 1, col: 4, length: 3, orientation: 'vertical', color: 'violet' },
    { id: 'b4', row: 4, col: 3, length: 2, orientation: 'horizontal', color: 'emerald' },
  ],
}

describe('Motion Challenge pure engine, collision rules, BFS solver & progression', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearPuzzleHistory()
  })

  it('validates initial boards and enforces ball/block direction, collision & boundary rules', () => {
    expect(validateMotionBoard(sampleCoupledBoard).valid).toBe(true)

    const overlappingBlockBoard: MotionBoardState = {
      ...sampleCoupledBoard,
      blocks: [
        ...sampleCoupledBoard.blocks,
        { id: 'bad', row: 1, col: 2, length: 2, orientation: 'horizontal', color: 'blue' },
      ],
    }
    expect(validateMotionBoard(overlappingBlockBoard).valid).toBe(false)

    // Ball blocked by vertical block b1 at col 2, so cannot jump to (2, 3)
    const blockedBall = applyMotionMove(sampleCoupledBoard, { kind: 'ball', toRow: 2, toCol: 3 })
    expect(blockedBall.moved).toBe(false)

    // Ball can slide multi-cell orthogonally to empty (2, 1)
    const validBallSlide = applyMotionMove(sampleCoupledBoard, { kind: 'ball', toRow: 2, toCol: 1 })
    expect(validBallSlide.moved).toBe(true)
    expect(validBallSlide.board.ball).toEqual({ row: 2, col: 1 })

    // Horizontal block b4 cannot move vertically
    const illegalVerticalOnHoriz = applyMotionMove(sampleCoupledBoard, {
      kind: 'block',
      blockId: 'b4',
      toRow: 3,
      toCol: 3,
    })
    expect(illegalVerticalOnHoriz.moved).toBe(false)

    // Horizontal block b4 can slide left multiple cells to col 1
    const slideHoriz = applyMotionMove(sampleCoupledBoard, {
      kind: 'block',
      blockId: 'b4',
      toRow: 4,
      toCol: 1,
    })
    expect(slideHoriz.moved).toBe(true)

    // Vertical block b1 cannot move horizontally or leave top boundary
    const illegalHorizOnVert = applyMotionMove(slideHoriz.board, {
      kind: 'block',
      blockId: 'b1',
      toRow: 1,
      toCol: 3,
    })
    expect(illegalHorizOnVert.moved).toBe(false)

    const outOfBounds = applyMotionMove(slideHoriz.board, {
      kind: 'block',
      blockId: 'b1',
      toRow: -1,
      toCol: 2,
    })
    expect(outOfBounds.moved).toBe(false)
  })

  it('finds optimal multi-step paths via BFS solver and safely rejects unsolvable or limit-exceeded boards', () => {
    const solved = solveMotionBoard(sampleCoupledBoard)
    expect(solved.solvable).toBe(true)
    if (solved.solvable) {
      expect(solved.optimalMoves).toBeGreaterThanOrEqual(4)
      expect(solved.steps).toHaveLength(solved.optimalMoves)

      let state = sampleCoupledBoard
      for (const step of solved.steps) {
        const res = applyMotionMove(state, step)
        expect(res.moved).toBe(true)
        state = res.board
      }
      expect(isBoardSolved(state)).toBe(true)
    }

    // Wall-locked unsolvable board
    const unsolvableBoard: MotionBoardState = {
      ball: { row: 0, col: 0 },
      target: { row: 5, col: 5 },
      walls: [
        { row: 0, col: 1 },
        { row: 1, col: 0 },
      ],
      blocks: [],
    }
    const unsolvableRes = solveMotionBoard(unsolvableBoard)
    expect(unsolvableRes.solvable).toBe(false)
    if (!unsolvableRes.solvable) {
      expect(unsolvableRes.reason).toBe('unsolvable')
    }

    // Search limit enforcement
    const capped = solveMotionBoard(sampleCoupledBoard, { maxVisitedStates: 2 })
    expect(capped.solvable).toBe(false)
    if (!capped.solvable) {
      expect(capped.reason).toBe('search-limit-reached')
    }
  })

  it('scales difficulty cleanly, generates unique solvable puzzles per level/replay, and enforces efficiency & 0-pt Solve scoring', () => {
    const lvl1 = getMotionChallengeLevelScaling(1)
    const lvl25 = getMotionChallengeLevelScaling(25)
    const lvl55 = getMotionChallengeLevelScaling(55)
    expect(lvl1.band.label).toBe('Very Easy')
    expect(lvl25.band.label).toBe('Medium')
    expect(lvl55.band.label).toBe('Expert')
    expect(lvl55.hintAllowed).toBe(false)
    expect(lvl55.targetBlockCount).toBeGreaterThan(lvl1.targetBlockCount)

    const seenFingerprints = new Set<string>()
    for (const lvl of [1, 1, 15, 28, 45, 72]) {
      const { puzzle } = generateMotionChallengeLevelPuzzle(lvl, [...seenFingerprints])
      expect(validateMotionChallengePuzzle(puzzle).valid).toBe(true)
      expect(getMotionChallengeFingerprint(puzzle)).toBe(puzzle.fingerprint)
      expect(seenFingerprints.has(puzzle.fingerprint)).toBe(false)
      seenFingerprints.add(puzzle.fingerprint)
    }

    // Efficiency & 0-pt auto-solve scoring rules
    expect(calculateMotionScore(4, 4, false)).toBe(15)
    expect(calculateMotionScore(6, 4, false)).toBe(12)
    expect(calculateMotionScore(12, 4, false)).toBeLessThan(12)
    expect(calculateMotionScore(4, 4, true)).toBe(0)
  }, 15_000)
})
