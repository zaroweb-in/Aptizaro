import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { GameControls } from '@/features/games/components/GameControls'
import { GameHeader } from '@/features/games/components/GameHeader'
import { GameInstructions } from '@/features/games/components/GameInstructions'
import { GameResultScreen } from '@/features/games/components/GameResultScreen'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import type { DisplayDifficulty } from '@/features/games/components/RoundDifficultyBadge'
import { useGameFocusModeState } from '@/features/games/context/gameFocusMode'
import { getGameAccentStyle } from '@/features/games/gameVisualConfig'
import type { GameSlug } from '@/features/games/registry'
import type { EndlessDifficultyBand } from '@/features/games/services/difficultyScalingEngine'
import type { GameLifecycleState, GameRunMetrics } from '@/features/games/types'
import type { StreakCelebrationSummary } from '@/features/streaks/streakUtils'

export interface GameShellProps {
  gameSlug?: GameSlug
  title: string
  category: string
  levelNumber: number
  difficulty?: DisplayDifficulty
  highestLevelSaved?: number
  secondsRemaining: number
  totalDurationSeconds: number
  lifecycle: GameLifecycleState
  metrics: GameRunMetrics
  isNewBestScore: boolean
  savedBestScore: number
  savedHighestLevel: number
  streakCelebration?: StreakCelebrationSummary | null
  canUseHint: boolean
  isSessionComplete: boolean
  difficultyBands?: readonly EndlessDifficultyBand[]
  hideFooterControls?: boolean
  canUndo?: boolean
  canSolve?: boolean
  isSolving?: boolean
  instructionsOpen: boolean
  onOpenInstructions: () => void
  onCloseInstructions: () => void
  instructionsContent: ReactNode
  onStart: () => void
  onHint?: () => void
  onUndo?: () => void
  onResetBoard?: () => void
  onSolve?: () => void
  onSkip: () => void
  onAbandon: () => void
  onRestart: () => void
  children: ReactNode
}

const TITLE_TO_SLUG: Record<string, GameSlug> = {
  'Motion Challenge': 'motion-challenge',
  'Geo Sudoku': 'geo-sudoku',
  'Inductive Challenge': 'inductive-challenge',
  'Grid Challenge': 'grid-challenge',
  'Switch Challenge': 'switch-challenge',
  'Queens Challenge': 'queens-challenge',
}

export function GameShell({
  gameSlug,
  title,
  category,
  levelNumber,
  difficulty = 'easy',
  secondsRemaining,
  totalDurationSeconds,
  lifecycle,
  metrics,
  isNewBestScore,
  savedBestScore,
  savedHighestLevel,
  streakCelebration,
  canUseHint,
  isSessionComplete,
  difficultyBands,
  hideFooterControls = false,
  canUndo,
  canSolve,
  isSolving,
  instructionsOpen,
  onOpenInstructions,
  onCloseInstructions,
  instructionsContent,
  onStart,
  onHint,
  onUndo,
  onResetBoard,
  onSolve,
  onSkip,
  onAbandon,
  onRestart,
  children,
}: GameShellProps) {
  const resolvedSlug = gameSlug ?? TITLE_TO_SLUG[title]
  const isFocusMode = lifecycle !== 'READY' || isSessionComplete
  const isRunActive = isFocusMode && !isSessionComplete
  useGameFocusModeState(isFocusMode, isRunActive, title)

  return (
    <div
      style={resolvedSlug ? getGameAccentStyle(resolvedSlug) : undefined}
      className={GAME_SURFACE_CLASSES.shell}
    >
      <div className="space-y-4">
        <GameHeader
          title={title}
          category={category}
          levelNumber={levelNumber}
          difficulty={difficulty}
          secondsRemaining={secondsRemaining}
          totalDurationSeconds={totalDurationSeconds}
          lifecycle={lifecycle}
          totalScore={metrics.totalScore}
          accuracyPercent={metrics.accuracyPercent}
          rankedEligible={metrics.rankedEligible}
          onOpenInstructions={onOpenInstructions}
        />

        <div>{children}</div>

        {!hideFooterControls && (
          <>
            <GameControls
              lifecycle={lifecycle}
              canUseHint={canUseHint}
              canUndo={canUndo}
              canSolve={canSolve}
              isSolving={isSolving}
              onStart={onStart}
              onHint={onHint}
              onUndo={onUndo}
              onResetBoard={onResetBoard}
              onSolve={onSolve}
              onSkip={onSkip}
              onAbandon={onAbandon}
              onRestart={onRestart}
            />

            <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Info className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                Automatic endless progression: every solved level generates a fresh validated
                puzzle.
              </span>
            </p>
          </>
        )}
      </div>

      <GameInstructions
        open={instructionsOpen}
        title={`How to play ${title}`}
        onClose={onCloseInstructions}
      >
        {instructionsContent}
      </GameInstructions>

      <GameResultScreen
        open={isSessionComplete}
        gameTitle={title}
        lifecycle={lifecycle}
        metrics={metrics}
        isNewBestScore={isNewBestScore}
        savedBestScore={savedBestScore}
        savedHighestLevel={savedHighestLevel}
        streakCelebration={streakCelebration}
        difficultyBands={difficultyBands}
        onPlayAgain={onRestart}
      />
    </div>
  )
}
