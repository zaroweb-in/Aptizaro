import { beforeEach, describe, expect, it } from 'vitest'
import {
  applyMotionMove,
  calculateMotionScore,
  isBoardSolved,
  validateMotionBoard,
} from '@/features/games/engines/motion-challenge/engine'
import {
  CURATED_MOTION_ARCHETYPES,
  analyzeMotionSolutionComplexity,
  generateMotionChallengeCandidate,
  getMotionChallengeFingerprint,
  validateMotionChallengePuzzle,
} from '@/features/games/engines/motion-challenge/generator'
import { generateMotionChallengeLevelPuzzle } from '@/features/games/engines/motion-challenge/levels'
import { solveMotionBoard } from '@/features/games/engines/motion-challenge/solver'
import type { MotionBoardState } from '@/features/games/engines/motion-challenge/types'
import {
  MOTION_CHALLENGE_DIFFICULTY_BANDS,
  getMotionChallengeLevelScaling,
} from '@/features/games/services/difficultyScalingEngine'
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

describe('Motion Challenge pure engine, collision rules, BFS solver & upgraded progression', () => {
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

  it('maps exact Easy -> Medium -> Hard -> Expert bands, keeps hints enabled everywhere, and scales complexity thresholds', () => {
    expect(MOTION_CHALLENGE_DIFFICULTY_BANDS.map((b) => [b.minLevel, b.maxLevel, b.label])).toEqual(
      [
        [1, 5, 'Easy'],
        [6, 10, 'Medium'],
        [11, 15, 'Hard'],
        [16, null, 'Expert'],
      ],
    )

    const lvl1 = getMotionChallengeLevelScaling(1)
    const lvl4 = getMotionChallengeLevelScaling(4)
    const lvl6 = getMotionChallengeLevelScaling(6)
    const lvl11 = getMotionChallengeLevelScaling(11)
    const lvl16 = getMotionChallengeLevelScaling(16)
    const lvl25 = getMotionChallengeLevelScaling(25)

    expect(lvl1.band.label).toBe('Easy')
    expect(lvl1.minOptimalMoves).toBeGreaterThanOrEqual(4)
    expect(lvl1.hintAllowed).toBe(true)

    expect(lvl4.band.label).toBe('Easy')
    expect(lvl4.minOptimalMoves).toBeGreaterThanOrEqual(5)

    expect(lvl6.band.label).toBe('Medium')
    expect(lvl6.minOptimalMoves).toBeGreaterThan(lvl4.minOptimalMoves)
    expect(lvl6.minBallTurns).toBeGreaterThanOrEqual(2)
    expect(lvl6.hintAllowed).toBe(true)

    expect(lvl11.band.label).toBe('Hard')
    expect(lvl11.minOptimalMoves).toBeGreaterThan(lvl6.minOptimalMoves)
    expect(lvl11.minBlockMoves).toBeGreaterThanOrEqual(4)
    expect(lvl11.hintAllowed).toBe(true)

    expect(lvl16.band.label).toBe('Expert')
    expect(lvl16.minOptimalMoves).toBeGreaterThan(lvl11.minOptimalMoves)
    expect(lvl16.hintAllowed).toBe(true)

    expect(lvl25.band.label).toBe('Expert')
    expect(lvl25.minOptimalMoves).toBeGreaterThanOrEqual(lvl16.minOptimalMoves)
    expect(lvl25.minBallTurns).toBeGreaterThanOrEqual(3)
    expect(lvl25.hintAllowed).toBe(true)
  })

  it('generates qualifying unique BFS-verified puzzles across Easy, Medium, and Hard without silent easy fallbacks, and throws when thresholds are unreachable', () => {
    const sampleDifficulties = ['easy', 'easy', 'medium', 'medium', 'hard', 'hard'] as const
    const seenFingerprints = new Set<string>()
    const measured: Array<{
      level: number
      label: string
      optimalMoves: number
      ballTurns: number
      blockMoves: number
      distinctBlocksMoved: number
      walls: number
      blocks: number
      ms: number
    }> = []

    for (const arch of CURATED_MOTION_ARCHETYPES) {
      const s = solveMotionBoard(arch.board, { maxVisitedStates: 25_000 })
      expect(s.solvable).toBe(true)
      const comp = analyzeMotionSolutionComplexity(arch.board, s.steps)
      expect(comp.optimalMoves).toBeGreaterThanOrEqual(4)
    }

    for (let idx = 0; idx < sampleDifficulties.length; idx += 1) {
      const lvl = idx + 1
      const difficulty = sampleDifficulties[idx]!
      const t0 = performance.now()
      const { puzzle, scaling } = generateMotionChallengeLevelPuzzle(
        lvl,
        [...seenFingerprints],
        difficulty,
      )
      const elapsedMs = performance.now() - t0
      const complexity = analyzeMotionSolutionComplexity(puzzle.initialBoard, puzzle.solutionPath)

      expect(elapsedMs).toBeLessThan(2_000)
      expect(validateMotionChallengePuzzle(puzzle).valid).toBe(true)
      expect(getMotionChallengeFingerprint(puzzle)).toBe(puzzle.fingerprint)
      expect(seenFingerprints.has(puzzle.fingerprint)).toBe(false)
      seenFingerprints.add(puzzle.fingerprint)

      expect(complexity.optimalMoves).toBeGreaterThanOrEqual(scaling.minOptimalMoves)
      expect(complexity.optimalMoves).toBeLessThanOrEqual(scaling.maxOptimalMoves)
      expect(complexity.ballMoves).toBeGreaterThanOrEqual(scaling.minBallMoves)
      expect(complexity.ballTurns).toBeGreaterThanOrEqual(scaling.minBallTurns)
      expect(complexity.blockMoves).toBeGreaterThanOrEqual(scaling.minBlockMoves)
      expect(complexity.distinctBlocksMoved).toBeGreaterThanOrEqual(scaling.minDistinctBlocksMoved)

      measured.push({
        level: lvl,
        label: scaling.band.label,
        optimalMoves: complexity.optimalMoves,
        ballTurns: complexity.ballTurns,
        blockMoves: complexity.blockMoves,
        distinctBlocksMoved: complexity.distinctBlocksMoved,
        walls: puzzle.initialBoard.walls.length,
        blocks: puzzle.initialBoard.blocks.length,
        ms: Math.round(elapsedMs),
      })
    }

    // Verify Hard puzzles require deeper solutions than Easy puzzles
    const easyMoves = measured[0]!.optimalMoves
    const hardMoves = measured[measured.length - 1]!.optimalMoves
    expect(hardMoves).toBeGreaterThan(easyMoves)

    // Never silently fall back to an easier puzzle when constraints are impossible
    const impossibleScaling = {
      ...getMotionChallengeLevelScaling(16),
      minOptimalMoves: 99,
      maxOptimalMoves: 120,
    }
    expect(() =>
      generateMotionChallengeCandidate(12345, 'p-impossible', impossibleScaling),
    ).toThrow(/unable to generate a qualifying motion challenge puzzle/i)

    // Scoring rules remain intact
    expect(calculateMotionScore(4, 4, false)).toBe(15)
    expect(calculateMotionScore(6, 4, false)).toBe(12)
    expect(calculateMotionScore(12, 4, false)).toBeLessThan(12)
    expect(calculateMotionScore(4, 4, true)).toBe(0)
  }, 20_000)
})
