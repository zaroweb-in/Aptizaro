import { act, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as dailyLeaderboardService from '@/features/leaderboard/dailyLeaderboardService'
import {
  buildDailyTopThree,
  getSharedLeaderboardDates,
} from '@/features/leaderboard/dailyLeaderboardService'
import { STREAK_UPDATED_EVENT } from '@/features/games/services/userGameStatsService'
import type { DailyLeaderboardEntry } from '@/lib/database.types'
import { DailyTopPlayersHero } from './DailyTopPlayersHero'

function makeEntry(
  overrides: Partial<DailyLeaderboardEntry> & { user_id: string; display_name: string },
): DailyLeaderboardEntry {
  return {
    rank: 1,
    games_completed: 2,
    total_points: 100,
    last_completed_at: '2026-12-19T06:00:00Z',
    activity_date: '2026-12-19',
    streak_timezone: 'Asia/Kolkata',
    is_current_user: false,
    avatar_url: null,
    ...overrides,
  }
}

function renderHero() {
  return render(
    <MemoryRouter>
      <DailyTopPlayersHero />
    </MemoryRouter>,
  )
}

describe('DailyTopPlayersHero & daily fallback logic', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('computes shared Asia/Kolkata today and yesterday dates accurately across midnight rollover', () => {
    // 2026-12-18 18:29 UTC === 2026-12-18 23:59 IST
    expect(getSharedLeaderboardDates(new Date('2026-12-18T18:29:00Z'))).toEqual({
      todayDate: '2026-12-18',
      yesterdayDate: '2026-12-17',
    })
    // 2026-12-18 18:31 UTC === 2026-12-19 00:01 IST (rolled over to next day in IST)
    expect(getSharedLeaderboardDates(new Date('2026-12-18T18:31:00Z'))).toEqual({
      todayDate: '2026-12-19',
      yesterdayDate: '2026-12-18',
    })
  })

  it('Case A: displays today’s top 3 ranked by points DESC, earlier completion ASC', () => {
    const today = [
      makeEntry({
        user_id: 'u2',
        display_name: 'Priya Sharma',
        total_points: 620,
        last_completed_at: '2026-12-19T07:00:00Z',
      }),
      makeEntry({
        user_id: 'u1',
        display_name: 'Aarav Patel',
        total_points: 1120,
        games_completed: 1,
      }),
      makeEntry({
        user_id: 'u3',
        display_name: 'Meera Nair',
        total_points: 620,
        last_completed_at: '2026-12-19T06:00:00Z',
      }),
    ]
    const result = buildDailyTopThree(today, [], '2026-12-19', '2026-12-18')
    expect(result.mode).toBe('today')
    expect(result.badgeLabel).toBe("Today's Top 3")
    expect(result.slots.map((s) => [s.displayRank, s.display_name, s.isYesterdayFallback])).toEqual(
      [
        [1, 'Aarav Patel', false],
        [2, 'Meera Nair', false],
        [3, 'Priya Sharma', false],
      ],
    )
  })

  it('Case B: falls back to yesterday’s top 3 when nobody played today', async () => {
    const yesterday = [
      makeEntry({
        user_id: 'y1',
        display_name: 'Rohan Verma',
        total_points: 940,
        activity_date: '2026-12-18',
      }),
      makeEntry({
        user_id: 'y2',
        display_name: 'Ananya Rao',
        total_points: 780,
        activity_date: '2026-12-18',
      }),
      makeEntry({
        user_id: 'y3',
        display_name: 'Kabir Das',
        total_points: 510,
        activity_date: '2026-12-18',
      }),
    ]
    vi.spyOn(dailyLeaderboardService, 'getDailyTopThreePlayers').mockResolvedValue(
      buildDailyTopThree([], yesterday, '2026-12-19', '2026-12-18'),
    )

    renderHero()

    expect(await screen.findByText("Yesterday's Top 3")).toBeInTheDocument()
    expect(screen.getByText('Rohan Verma')).toBeInTheDocument()
    expect(screen.getByText('Ananya Rao')).toBeInTheDocument()
    expect(screen.getByText('Kabir Das')).toBeInTheDocument()
    expect(screen.getByText('940')).toBeInTheDocument()
  })

  it('Case C: mixes today + distinct yesterday entries without duplicating players and marks fallbacks', async () => {
    const today = [makeEntry({ user_id: 'same', display_name: 'Neha Kulkarni', total_points: 450 })]
    const yesterday = [
      makeEntry({
        user_id: 'same',
        display_name: 'Neha Kulkarni',
        total_points: 990,
        activity_date: '2026-12-18',
      }),
      makeEntry({
        user_id: 'y2',
        display_name: 'Vikram Joshi',
        total_points: 820,
        activity_date: '2026-12-18',
      }),
      makeEntry({
        user_id: 'y3',
        display_name: 'Diya Sen',
        total_points: 610,
        activity_date: '2026-12-18',
      }),
    ]
    vi.spyOn(dailyLeaderboardService, 'getDailyTopThreePlayers').mockResolvedValue(
      buildDailyTopThree(today, yesterday, '2026-12-19', '2026-12-18'),
    )

    renderHero()

    expect(await screen.findByText('Neha Kulkarni')).toBeInTheDocument()
    // Neha appears exactly once (from today), never duplicated from yesterday
    expect(screen.getAllByText('Neha Kulkarni')).toHaveLength(1)
    expect(screen.getByText('Vikram Joshi')).toBeInTheDocument()
    expect(screen.getByText('Diya Sen')).toBeInTheDocument()

    const firstSlot = document.querySelector('[data-hero-rank="1"]')!
    const secondSlot = document.querySelector('[data-hero-rank="2"]')!
    expect(within(firstSlot as HTMLElement).queryByText('Yesterday')).not.toBeInTheDocument()
    expect(within(secondSlot as HTMLElement).getByText('Yesterday')).toBeInTheDocument()
  })

  it('shows honest empty slots with no fake data and handles errors gracefully', async () => {
    const spy = vi
      .spyOn(dailyLeaderboardService, 'getDailyTopThreePlayers')
      .mockResolvedValueOnce(buildDailyTopThree([], [], '2026-12-19', '2026-12-18'))
      .mockRejectedValueOnce(new Error('network down'))

    renderHero()

    expect(await screen.findByText(/be the first to set today/i)).toBeInTheDocument()
    expect(screen.getAllByText('Open spot')).toHaveLength(3)

    // Trigger refresh via STREAK_UPDATED_EVENT -> error state stays graceful
    act(() => {
      window.dispatchEvent(new Event(STREAK_UPDATED_EVENT))
    })

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(2)
      expect(screen.getByText(/unable to load today/i)).toBeInTheDocument()
    })
  })
})
