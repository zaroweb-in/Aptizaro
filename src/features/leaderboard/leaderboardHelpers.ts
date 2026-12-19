import { resolveUserAvatar } from '@/features/profile/avatars'
import type { DailyLeaderboardEntry } from '@/lib/database.types'

export type LeaderboardTier = 'platinum' | 'gold' | 'silver' | 'bronze' | 'rising'
export type LeaderboardTimeframe = 'all-time' | 'this-week' | 'today'
export type PodiumRankKey = '1' | '2' | '3'

export const DEFAULT_PODIUM_ORDER: readonly PodiumRankKey[] = ['1', '2', '3'] as const

export interface LeaderboardPlayer {
  readonly userId: string
  readonly rank: number
  readonly name: string
  readonly avatar: ReturnType<typeof resolveUserAvatar>
  readonly points: number
  readonly level: number
  readonly tier: LeaderboardTier
  readonly isCurrentUser: boolean
  readonly gamesCompleted: number
  readonly accuracyPercent: number | null
  readonly isUnrankedToday?: boolean
  readonly rankDelta?: number
}

export function computePlayerLevel(points: number, gamesCompleted: number): number {
  const safePoints = Math.max(0, points)
  const safeGames = Math.max(0, gamesCompleted)
  return Math.max(1, Math.floor(safePoints / 250) + Math.floor(safeGames / 3) + 1)
}

export function computeLeaderboardTier(rank: number, points: number): LeaderboardTier {
  if (rank === 1 || points >= 2000) return 'platinum'
  if (rank <= 3 || points >= 1000) return 'gold'
  if (rank <= 10 || points >= 500) return 'silver'
  if (rank <= 25 || points >= 150) return 'bronze'
  return 'rising'
}

function parseAccuracyValue(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'string' && raw.trim() === '') return null
  const num = Number(raw)
  if (!Number.isFinite(num)) return null
  return Math.max(0, Math.min(100, Math.round(num * 10) / 10))
}

export function mapLeaderboardEntryToPlayer(entry: DailyLeaderboardEntry): LeaderboardPlayer {
  const avatar = resolveUserAvatar(entry.user_id, entry.avatar_url)
  return {
    userId: entry.user_id,
    rank: entry.rank,
    name: entry.display_name || 'AptiZaro Player',
    avatar,
    points: entry.total_points,
    level: computePlayerLevel(entry.total_points, entry.games_completed),
    tier: computeLeaderboardTier(entry.rank, entry.total_points),
    isCurrentUser: entry.is_current_user,
    gamesCompleted: entry.games_completed,
    accuracyPercent: parseAccuracyValue(entry.today_accuracy_percent),
  }
}

export function formatAccuracyPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const rounded = Math.round(Math.max(0, Math.min(100, value)) * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

export function formatPoints(points: number): string {
  return points.toLocaleString('en-US')
}

export function getNextTierProgress(points: number, currentTier: LeaderboardTier): string {
  const safePoints = Math.max(0, points)
  if (currentTier === 'platinum') {
    return 'Top tier reached'
  }
  if (currentTier === 'gold') {
    const needed = Math.max(0, 2000 - safePoints)
    return needed === 0 ? 'Rank #1 for Platinum' : `${formatPoints(needed)} pts to Platinum`
  }
  if (currentTier === 'silver') {
    const needed = Math.max(0, 1000 - safePoints)
    return needed === 0 ? 'Top 3 for Gold' : `${formatPoints(needed)} pts to Gold`
  }
  if (currentTier === 'bronze') {
    const needed = Math.max(0, 500 - safePoints)
    return needed === 0 ? 'Top 10 for Silver' : `${formatPoints(needed)} pts to Silver`
  }
  const needed = Math.max(0, 150 - safePoints)
  return `${formatPoints(needed)} pts to Bronze`
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'AP'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}
