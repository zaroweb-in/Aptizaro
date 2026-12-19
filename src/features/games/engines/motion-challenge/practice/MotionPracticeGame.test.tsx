import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import rawBank from './motion-bank.txt?raw'
import { formatRecord, readBank, replay, score, solve } from './motion.mjs'
import { MotionPracticeGame } from './MotionPracticeGame'

describe('Motion Challenge 180-level practice bank & MotionPracticeGame', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('verifies all 263 bank records (180 campaign, 12 originals, 71 screenshots), replay legality, and exact PDF scoring', () => {
    const all = readBank(rawBank)
    expect(all).toHaveLength(263)

    const campaign = all.slice(0, 180)
    const originals = all.slice(180, 192)
    const screenshots = all.slice(192)
    expect(campaign).toHaveLength(180)
    expect(originals).toHaveLength(12)
    expect(screenshots).toHaveLength(71)

    // No duplicate active boards
    expect(new Set(campaign.map((q) => q.s)).size).toBe(180)

    // Every single replacement matches one of the 12 documented slots
    const replacedIds = campaign.filter((q) => q.p === -1).map((q) => q.id)
    expect(replacedIds).toEqual([
      'L009',
      'L015',
      'L020',
      'L027',
      'L038',
      'L040',
      'L049',
      'L052',
      'L055',
      'L069',
      'L073',
      'L078',
    ])

    // Validate every stored shortest solution replays cleanly to the goal
    for (const q of all) {
      const replayed = replay(q)
      expect(replayed.steps).toHaveLength(q.m)
    }

    // Spot-check BFS solver optimality on campaign edges (L001, L080, L081, L085, L180)
    for (const id of ['L001', 'L080', 'L081', 'L085', 'L180']) {
      const rec = campaign.find((q) => q.id === id)!
      expect(solve(rec)?.length).toBe(rec.m)
      expect(formatRecord(rec).optimalMoves).toBe(rec.m)
    }

    // Exact PDF scoring boundaries
    expect([0, 1, 3, 4, 5, 20].map((extra) => score(6 + extra, 6))).toEqual([15, 12, 12, 10, 9, 4])
    expect(score(6, 6, true)).toBe(0)
  })

  it('supports Start at 081, Originals/Screenshots tabs, Hint, Restart preserving hint flag, Solve (0 pts), Skip (0 pts), and per-player storage', () => {
    render(
      <MemoryRouter>
        <MotionPracticeGame playerId="player-42" />
      </MemoryRouter>,
    )

    expect(screen.getByText(/back to timed mode/i)).toBeInTheDocument()
    const levelSelect = screen.getByRole('combobox', { name: /select practice level/i })
    expect(levelSelect).toHaveValue('L001')

    // Jump to Level 081 and persist per player under az.motion.180.v2.<playerId>.
    fireEvent.click(screen.getByRole('button', { name: /start at 081/i }))
    expect(levelSelect).toHaveValue('L081')
    expect(window.localStorage.getItem('az.motion.180.v2.player-42.last')).toBe('L081')

    // Request BFS hint from current state; Restart keeps hint flag
    fireEvent.click(screen.getByRole('button', { name: /^hint$/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/hint:/i)
    fireEvent.click(screen.getByRole('button', { name: /^restart$/i }))
    expect(screen.getByText(/hint used on this board/i)).toBeInTheDocument()

    // Skip awards 0 pts and exposes Next level
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/skipped\. 0 pts/i)
    fireEvent.click(screen.getByRole('button', { name: /next level/i }))
    expect(levelSelect).toHaveValue('L082')

    // Solve animates verified solution from start (L082 = 3 moves) and awards 0 pts
    fireEvent.click(screen.getByRole('button', { name: /solve \(0 pts\)/i }))
    act(() => {
      vi.advanceTimersByTime(550 * 4)
    })
    expect(screen.getByRole('status')).toHaveTextContent(/solution shown \(3 moves\)\. 0 pts/i)
    expect(window.localStorage.getItem('az.motion.180.v2.player-42.best.L082')).toBeNull()

    // Originals (12) and Screenshots (71) remain separate from campaign
    fireEvent.click(screen.getByRole('button', { name: /originals \(12\)/i }))
    expect(levelSelect).toHaveValue('V009')
    expect(screen.getByText(/V009 · Saved Original/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /screenshots \(71\)/i }))
    expect(levelSelect).toHaveValue('S01')
    expect(screen.getByText(/S01 · Screenshot Ref/)).toBeInTheDocument()
  })
})
