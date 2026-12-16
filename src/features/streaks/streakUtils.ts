import { GAMES_CATALOGUE, type GameDefinition, type GameSlug } from '@/features/games/registry'
import type { RecordCompletedGameStatRow } from '@/lib/database.types'

export const DEFAULT_STREAK_TIMEZONE = 'Asia/Kolkata'

const STREAK_MILESTONE_DAYS = new Set([3, 7, 14, 21, 30, 50, 75, 100, 180, 365])

export const PLAYABLE_STREAK_GAMES: readonly GameDefinition[] = GAMES_CATALOGUE.filter(
  (game) => game.playable,
)

export interface StreakSnapshot {
  readonly currentStreak: number
  readonly longestStreak: number
  readonly lastActivityDate: string | null
  readonly timeZone: string
}

export interface StreakTransitionInput {
  readonly previousCurrentStreak: number
  readonly previousLongestStreak: number
  readonly previousActivityDate: string | null
  readonly activityDate: string
}

export interface StreakTransitionResult {
  readonly currentStreak: number
  readonly longestStreak: number
  readonly lastActivityDate: string
  readonly extended: boolean
}

export interface StreakPresentation {
  readonly effectiveCurrentStreak: number
  readonly storedCurrentStreak: number
  readonly longestStreak: number
  readonly lastActivityDate: string | null
  readonly todayDateKey: string
  readonly isCompletedToday: boolean
  readonly isActive: boolean
  readonly statusMessage: string
}

export interface StreakCelebrationSummary {
  readonly gameId: GameSlug
  readonly gameName: string
  readonly overallCurrentStreak: number
  readonly overallLongestStreak: number
  readonly overallExtended: boolean
  readonly gameCurrentStreak: number
  readonly gameLongestStreak: number
  readonly gameExtended: boolean
  readonly activityDate: string
  readonly milestoneLabel: string | null
}

function parseDateKeyUtcMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null
  }
  return Date.UTC(year, month - 1, day)
}

/**
 * Formats an instant as `YYYY-MM-DD` in the specified IANA timezone (defaulting to Asia/Kolkata).
 */
export function getLocalCalendarDateKey(
  date: Date = new Date(),
  timeZone: string = DEFAULT_STREAK_TIMEZONE,
): string {
  const safeTz = timeZone?.trim() || DEFAULT_STREAK_TIMEZONE
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_STREAK_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  }
}

/**
 * Returns whole local calendar days elapsed from `fromDateKey` to `toDateKey`.
 */
export function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const fromMs = parseDateKeyUtcMs(fromDateKey)
  const toMs = parseDateKeyUtcMs(toDateKey)
  if (fromMs === null || toMs === null) return 0
  return Math.round((toMs - fromMs) / 86_400_000)
}

/**
 * Pure reference evaluator mirroring the authoritative PostgreSQL `record_completed_game_stat` rules.
 * Official streaks are computed strictly server-side; this helper is for deterministic verification
 * and test assertions only.
 */
export function evaluateStreakTransition({
  previousCurrentStreak,
  previousLongestStreak,
  previousActivityDate,
  activityDate,
}: StreakTransitionInput): StreakTransitionResult {
  let nextCurrent: number
  let nextDate = activityDate
  let extended: boolean

  if (!previousActivityDate) {
    nextCurrent = 1
    extended = true
  } else {
    const deltaDays = diffCalendarDays(previousActivityDate, activityDate)
    if (deltaDays === 0) {
      nextCurrent = Math.max(1, previousCurrentStreak)
      nextDate = previousActivityDate
      extended = false
    } else if (deltaDays === 1) {
      nextCurrent = Math.max(0, previousCurrentStreak) + 1
      extended = true
    } else if (deltaDays > 1) {
      nextCurrent = 1
      extended = true
    } else {
      // Negative delta (e.g. backward timezone shift): preserve existing streak without erasing history.
      nextCurrent = Math.max(0, previousCurrentStreak)
      nextDate = previousActivityDate
      extended = false
    }
  }

  const nextLongest = Math.max(0, previousLongestStreak, nextCurrent)
  return {
    currentStreak: nextCurrent,
    longestStreak: nextLongest,
    lastActivityDate: nextDate,
    extended,
  }
}

export function getStreakMilestoneLabel(days: number): string | null {
  if (!STREAK_MILESTONE_DAYS.has(days)) return null
  return `${days}-day milestone`
}

export function buildStreakCelebration(
  stat: RecordCompletedGameStatRow | undefined,
  gameName: string,
): StreakCelebrationSummary | null {
  if (!stat) return null
  if (!stat.overall_streak_extended && !stat.game_streak_extended) {
    return null
  }

  const milestoneLabel = stat.overall_streak_extended
    ? getStreakMilestoneLabel(stat.overall_current_streak)
    : getStreakMilestoneLabel(stat.current_streak)

  return {
    gameId: stat.game_id as GameSlug,
    gameName,
    overallCurrentStreak: stat.overall_current_streak,
    overallLongestStreak: stat.overall_longest_streak,
    overallExtended: stat.overall_streak_extended,
    gameCurrentStreak: stat.current_streak,
    gameLongestStreak: stat.longest_streak,
    gameExtended: stat.game_streak_extended,
    activityDate: stat.streak_activity_date,
    milestoneLabel,
  }
}

export function formatStreakCountLabel(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

export function formatStreakActivityDate(
  dateKey: string | null | undefined,
  timeZone: string = DEFAULT_STREAK_TIMEZONE,
  now: Date = new Date(),
): string {
  if (!dateKey) return 'Not played yet'
  const todayKey = getLocalCalendarDateKey(now, timeZone)
  const delta = diffCalendarDays(dateKey, todayKey)
  if (delta === 0) return 'Today'
  if (delta === 1) return 'Yesterday'

  const utcMs = parseDateKeyUtcMs(dateKey)
  if (utcMs === null) return dateKey

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(utcMs))
}

export function getStreakPresentation(
  snapshot: StreakSnapshot,
  scopeLabel: 'overall' | 'game',
  now: Date = new Date(),
): StreakPresentation {
  const tz = snapshot.timeZone || DEFAULT_STREAK_TIMEZONE
  const todayDateKey = getLocalCalendarDateKey(now, tz)
  const daysSince = snapshot.lastActivityDate
    ? diffCalendarDays(snapshot.lastActivityDate, todayDateKey)
    : null

  const isCompletedToday = daysSince === 0
  // Any activity today, yesterday, or ahead of client clock keeps the active streak intact.
  const isActive = daysSince !== null && daysSince <= 1 && snapshot.currentStreak > 0
  const effectiveCurrentStreak = isActive ? snapshot.currentStreak : 0
  const longestStreak = Math.max(0, snapshot.longestStreak, effectiveCurrentStreak)

  let statusMessage: string
  if (!snapshot.lastActivityDate) {
    statusMessage =
      scopeLabel === 'overall'
        ? 'Complete any challenge today to start your streak.'
        : 'Complete a qualifying round today to start this game streak.'
  } else if (isCompletedToday) {
    statusMessage = `Completed today — play tomorrow for ${effectiveCurrentStreak + 1} days.`
  } else if (isActive) {
    statusMessage = `Play today to extend your ${effectiveCurrentStreak}-day streak.`
  } else {
    statusMessage = 'Previous streak ended — complete a qualifying round today to restart.'
  }

  return {
    effectiveCurrentStreak,
    storedCurrentStreak: snapshot.currentStreak,
    longestStreak,
    lastActivityDate: snapshot.lastActivityDate,
    todayDateKey,
    isCompletedToday,
    isActive,
    statusMessage,
  }
}
