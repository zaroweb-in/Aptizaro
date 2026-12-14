import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { MyProgressPage } from '@/features/progress/MyProgressPage'
import type { AttemptAnswer, GameAttempt } from '@/lib/database.types'

const hoisted = vi.hoisted(() => ({
  getMyGameAttemptHistory: vi.fn(),
}))

vi.mock('@/features/games/services/myGameAttemptHistoryService', () => ({
  getMyGameAttemptHistory: hoisted.getMyGameAttemptHistory,
}))

const signedInAuthValue: AuthContextValue = {
  session: null,
  user: {
    id: 'user-progress-1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'learner@example.com',
    created_at: '2026-12-10T00:00:00Z',
    app_metadata: {},
    user_metadata: {},
  },
  loading: false,
  isRecoverySession: false,
  isConfigured: true,
  configError: null,
  signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
  signUpWithEmail: vi.fn().mockResolvedValue({ error: null, needsEmailConfirmation: false }),
  signInWithGoogle: vi.fn().mockResolvedValue({ error: null }),
  sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
  updatePassword: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue({ error: null }),
}

function buildAnswersForAttempt(attemptId: string, count: number): AttemptAnswer[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    attempt_id: attemptId,
    round_index: idx + 1,
    level_number: Math.min(34, idx + 1),
    puzzle_id: `p-${idx + 1}`,
    difficulty_band: 'easy',
    outcome: idx < 33 ? 'correct' : 'incorrect',
    selected_answer: idx < 33 ? 'circle' : 'square',
    correct_answer: 'circle',
    question_snapshot: { explanation: 'Row and column elimination.' },
    explanation: 'Row and column elimination.',
    points_awarded: idx < 33 ? 10 : 0,
    elapsed_seconds: 5,
    used_hint: false,
    created_at: '2026-12-11T10:05:00.000Z',
  }))
}

describe('MyProgressPage showcase compatibility & Geo Sudoku round breakdown', () => {
  beforeEach(() => {
    hoisted.getMyGameAttemptHistory.mockReset()
  })

  it('distinguishes Ended early sessions from Completed (6m) runs and reconciles solved vs attempted rounds', async () => {
    const attempts: GameAttempt[] = [
      {
        id: 'run-ended-early-1',
        user_id: 'user-progress-1',
        game_slug: 'motion-challenge',
        status: 'abandoned',
        started_at: '2026-12-11T10:15:00.000Z',
        ended_at: '2026-12-11T10:17:05.000Z',
        duration_seconds: 360,
        elapsed_seconds: 125,
        total_score: 45,
        correct_count: 3,
        incorrect_count: 0,
        skipped_count: 1,
        accuracy_percent: 75,
        levels_completed: 3,
        highest_level_reached: 4,
        ranked_eligible_reported: true,
        verification_status: 'unverified',
        leaderboard_eligible: false,
        created_at: '2026-12-11T10:15:05.000Z',
      },
      {
        id: 'run-geo-33-58',
        user_id: 'user-progress-1',
        game_slug: 'geo-sudoku',
        status: 'expired',
        started_at: '2026-12-11T09:50:00.000Z',
        ended_at: '2026-12-11T09:56:00.000Z',
        duration_seconds: 360,
        elapsed_seconds: 360,
        total_score: 330,
        correct_count: 33,
        incorrect_count: 25,
        skipped_count: 0,
        accuracy_percent: 57,
        levels_completed: 33,
        highest_level_reached: 34,
        ranked_eligible_reported: true,
        verification_status: 'unverified',
        leaderboard_eligible: false,
        created_at: '2026-12-11T09:56:00.000Z',
      },
    ]

    hoisted.getMyGameAttemptHistory.mockResolvedValue({
      attempts,
      answers: buildAnswersForAttempt('run-geo-33-58', 58),
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider value={signedInAuthValue}>
          <MyProgressPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Ended early')).toBeInTheDocument()
    expect(screen.getByText('Completed (6m)')).toBeInTheDocument()

    // Ended early session shows elapsed + computed remaining time + solved count
    expect(
      screen.getByText(/3 solved of 4 rounds · 1 skipped · 3m 55s remaining/i),
    ).toBeInTheDocument()
    expect(screen.getByText('2m 5s')).toBeInTheDocument()

    // Geo Sudoku shows 33 solved of 58 rounds alongside Review session (58 rounds), fixing 33 vs 58 confusion
    expect(
      screen.getByText(/Level 34 reached · 33 solved of 58 rounds · 25 incorrect/i),
    ).toBeInTheDocument()
    expect(screen.getByText('Review session (58 rounds)')).toBeInTheDocument()
  })

  it('formats Grid Challenge coordinate arrays cleanly in round review', async () => {
    const attempts: GameAttempt[] = [
      {
        id: 'run-grid-1',
        user_id: 'user-progress-1',
        game_slug: 'grid-challenge',
        status: 'expired',
        started_at: '2026-12-13T10:00:00.000Z',
        ended_at: '2026-12-13T10:06:00.000Z',
        duration_seconds: 360,
        elapsed_seconds: 360,
        total_score: 0,
        correct_count: 0,
        incorrect_count: 1,
        skipped_count: 0,
        accuracy_percent: 0,
        levels_completed: 0,
        highest_level_reached: 1,
        ranked_eligible_reported: true,
        verification_status: 'unverified',
        leaderboard_eligible: false,
        created_at: '2026-12-13T10:06:00.000Z',
      },
    ]
    const answers: AttemptAnswer[] = [
      {
        id: 9001,
        attempt_id: 'run-grid-1',
        round_index: 1,
        level_number: 1,
        puzzle_id: 'grid-l1-r1',
        difficulty_band: 'easy',
        outcome: 'incorrect',
        selected_answer: 'R1C1 → R2C2 → R3C3',
        correct_answer: ['R1C1', 'R2C3', 'R3C2'],
        question_snapshot: {
          explanation: 'Target sequence was R1C1 → R2C3 → R3C2 on a 3×3 grid.',
        },
        explanation: 'Target sequence was R1C1 → R2C3 → R3C2 on a 3×3 grid.',
        points_awarded: 0,
        elapsed_seconds: 7,
        used_hint: false,
        created_at: '2026-12-13T10:01:00.000Z',
      },
    ]

    hoisted.getMyGameAttemptHistory.mockResolvedValue({ attempts, answers })

    render(
      <MemoryRouter>
        <AuthContext.Provider value={signedInAuthValue}>
          <MyProgressPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect((await screen.findAllByText('Grid Challenge')).length).toBeGreaterThanOrEqual(1)
    const user = await import('@testing-library/user-event').then((m) => m.default.setup())
    await user.click(screen.getByText(/review session \(1 round\)/i))

    expect(screen.getByText('R1C1 → R2C2 → R3C3')).toBeInTheDocument()
    expect(screen.getByText('R1C1 → R2C3 → R3C2')).toBeInTheDocument()
  })

  it('refuses to show 100% for legacy Motion/Grid sessions without detailed telemetry and renders fair round accuracy + separate time efficiency for v2 sessions', async () => {
    const attempts: GameAttempt[] = [
      {
        id: 'legacy-motion-100',
        user_id: 'user-progress-1',
        game_slug: 'motion-challenge',
        status: 'expired',
        started_at: '2026-12-10T10:00:00.000Z',
        ended_at: '2026-12-10T10:06:00.000Z',
        duration_seconds: 360,
        elapsed_seconds: 360,
        total_score: 30,
        correct_count: 2,
        incorrect_count: 0,
        skipped_count: 0,
        accuracy_percent: 100,
        levels_completed: 2,
        highest_level_reached: 3,
        ranked_eligible_reported: true,
        verification_status: 'unverified',
        leaderboard_eligible: false,
        created_at: '2026-12-10T10:06:00.000Z',
      },
      {
        id: 'v2-motion-1',
        user_id: 'user-progress-1',
        game_slug: 'motion-challenge',
        status: 'expired',
        started_at: '2026-12-14T10:00:00.000Z',
        ended_at: '2026-12-14T10:06:00.000Z',
        duration_seconds: 360,
        elapsed_seconds: 360,
        total_score: 12,
        correct_count: 1,
        incorrect_count: 0,
        skipped_count: 0,
        accuracy_percent: 50,
        levels_completed: 1,
        highest_level_reached: 2,
        ranked_eligible_reported: true,
        verification_status: 'unverified',
        leaderboard_eligible: false,
        created_at: '2026-12-14T10:06:00.000Z',
      },
    ]

    const answers: AttemptAnswer[] = [
      {
        id: 1,
        attempt_id: 'legacy-motion-100',
        round_index: 1,
        level_number: 1,
        puzzle_id: 'm-leg-1',
        difficulty_band: 'easy',
        outcome: 'correct',
        selected_answer: 'solved:8',
        correct_answer: [],
        question_snapshot: { optimalMoves: 4, explanation: 'Legacy solve.' },
        explanation: 'Legacy solve.',
        points_awarded: 15,
        elapsed_seconds: 25,
        used_hint: false,
        created_at: '2026-12-10T10:01:00.000Z',
      },
      {
        id: 2,
        attempt_id: 'v2-motion-1',
        round_index: 1,
        level_number: 1,
        puzzle_id: 'm-v2-1',
        difficulty_band: 'easy',
        outcome: 'correct',
        selected_answer: 'solved:6',
        correct_answer: [],
        question_snapshot: {
          explanation: 'Solved with 2 extra moves and 2 invalid attempts.',
          performance: {
            telemetryVersion: 2,
            gameSlug: 'motion-challenge',
            roundAccuracyPercent: 50,
            expectedTimeSeconds: 15,
            timeEfficiencyPercent: 75,
            optimalMoves: 4,
            actualMoves: 6,
            invalidAttempts: 2,
            extraMoves: 2,
          },
        },
        explanation: 'Solved with 2 extra moves and 2 invalid attempts.',
        points_awarded: 12,
        elapsed_seconds: 20,
        used_hint: false,
        created_at: '2026-12-14T10:01:00.000Z',
      },
    ]

    hoisted.getMyGameAttemptHistory.mockResolvedValue({ attempts, answers })

    render(
      <MemoryRouter>
        <AuthContext.Provider value={signedInAuthValue}>
          <MyProgressPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Legacy run · accuracy unavailable')).toBeInTheDocument()
    // Overall and Motion Challenge average accuracy must reflect 50% (NOT averaged with legacy 100%)
    expect(screen.getAllByText('50%').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('75%').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText(/4 mistakes\/extra/i).length).toBeGreaterThanOrEqual(1)
  })
})
