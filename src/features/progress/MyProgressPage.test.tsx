import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { MyProgressPage } from '@/features/progress/MyProgressPage'
import type { UserGameStat } from '@/lib/database.types'

const hoisted = vi.hoisted(() => ({
  getMyGameStats: vi.fn(),
}))

vi.mock('@/features/games/services/userGameStatsService', () => ({
  getMyGameStats: hoisted.getMyGameStats,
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
  switchGoogleAccount: vi.fn().mockResolvedValue({ error: null }),
  refreshUser: vi.fn().mockResolvedValue(null),
  sendPasswordResetEmail: vi.fn().mockResolvedValue({ error: null }),
  updatePassword: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue({ error: null }),
}

describe('MyProgressPage compact summary display', () => {
  beforeEach(() => {
    hoisted.getMyGameStats.mockReset()
  })

  it('displays Queens Challenge compact summary with 02:34 MM:SS time and omits stars, accuracy, scores, and individual answers', async () => {
    const stats: UserGameStat[] = [
      {
        id: 'stat-queens-1',
        user_id: 'user-progress-1',
        game_id: 'queens-challenge',
        games_played: 5,
        last_completion_time_seconds: 154,
        last_played_at: '2026-12-15T10:15:00.000Z',
        updated_at: '2026-12-15T10:15:00.000Z',
        current_streak: 3,
        longest_streak: 4,
        last_activity_date: '2026-12-15',
      },
      {
        id: 'stat-geo-1',
        user_id: 'user-progress-1',
        game_id: 'geo-sudoku',
        games_played: 12,
        last_completion_time_seconds: 42,
        last_played_at: '2026-12-14T18:20:00.000Z',
        updated_at: '2026-12-14T18:20:00.000Z',
        current_streak: 0,
        longest_streak: 2,
        last_activity_date: '2026-12-14',
      },
    ]

    hoisted.getMyGameStats.mockResolvedValue(stats)

    render(
      <MemoryRouter>
        <AuthContext.Provider value={signedInAuthValue}>
          <MyProgressPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Queens Challenge' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Geo Sudoku' })).toBeInTheDocument()
    expect(screen.getByText('Played 5 times')).toBeInTheDocument()
    expect(screen.getByText('Played 12 times')).toBeInTheDocument()

    // 154 seconds displays prominently as 02:34 MM:SS
    expect(screen.getAllByText('02:34').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('00:42')).toBeInTheDocument()
    expect(screen.getAllByText(/15 December 2026/i).length).toBeGreaterThanOrEqual(1)

    // No stars, accuracy, score, or detailed answer review
    expect(screen.queryByText(/average accuracy/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/review session/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/total points/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/out of 3 stars/i)).not.toBeInTheDocument()
  })

  it('renders clean empty state when user has no completed games', async () => {
    hoisted.getMyGameStats.mockResolvedValue([])

    render(
      <MemoryRouter>
        <AuthContext.Provider value={signedInAuthValue}>
          <MyProgressPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(
      await screen.findByText(/your progress starts with your first completed round/i),
    ).toBeInTheDocument()
    expect(hoisted.getMyGameStats).toHaveBeenCalledWith('user-progress-1')
  })

  it('displays genuine database errors instead of swallowing them', async () => {
    hoisted.getMyGameStats.mockRejectedValue(
      new Error('permission denied for table user_game_stats'),
    )

    render(
      <MemoryRouter>
        <AuthContext.Provider value={signedInAuthValue}>
          <MyProgressPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /permission denied for table user_game_stats/i,
    )
  })
})
