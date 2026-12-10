import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { GameControls } from '@/features/games/components/GameControls'
import { GameHeader } from '@/features/games/components/GameHeader'
import { GameInstructions } from '@/features/games/components/GameInstructions'
import { GameResultScreen } from '@/features/games/components/GameResultScreen'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import type { EndlessDifficultyBand } from '@/features/games/services/difficultyScalingEngine'
import type { GameLifecycleState, GameRunMetrics } from '@/features/games/types'

export interface GameShellProps {
  title: string
  category: string
  levelNumber: number
  highestLevelSaved?: number
  secondsRemaining: number
  totalDurationSeconds: number
  lifecycle: GameLifecycleState
  metrics: GameRunMetrics
  isNewBestScore: boolean
  savedBestScore: number
  savedHighestLevel: number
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

export function GameShell({
  title,
  category,
  levelNumber,
  highestLevelSaved,
  secondsRemaining,
  totalDurationSeconds,
  lifecycle,
  metrics,
  isNewBestScore,
  savedBestScore,
  savedHighestLevel,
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
  return (
    <div className={GAME_SURFACE_CLASSES.shell}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-violet-600/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-20 size-80 rounded-full bg-blue-600/25 blur-3xl"
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="animate-particle-float motion-reduce:animate-none absolute left-[12%] top-[18%] size-2 rounded-full bg-violet-300/35 blur-[1px]" />
        <span className="animate-particle-float motion-reduce:animate-none absolute right-[16%] top-[24%] size-2.5 rounded-full bg-cyan-300/30 blur-[1px] [animation-delay:1.5s]" />
        <span className="animate-particle-float motion-reduce:animate-none absolute bottom-[20%] left-[22%] size-1.5 rounded-full bg-lime-300/35 [animation-delay:3s]" />
        <span className="animate-particle-float motion-reduce:animate-none absolute bottom-[14%] right-[24%] size-2 rounded-full bg-indigo-300/35 [animation-delay:2.2s]" />
      </div>

      <div className="relative space-y-2.5">
        <GameHeader
          title={title}
          category={category}
          levelNumber={levelNumber}
          levelsCompleted={metrics.levelsCompleted}
          highestLevelSaved={highestLevelSaved}
          secondsRemaining={secondsRemaining}
          totalDurationSeconds={totalDurationSeconds}
          lifecycle={lifecycle}
          totalScore={metrics.totalScore}
          accuracyPercent={metrics.accuracyPercent}
          rankedEligible={metrics.rankedEligible}
          difficultyBands={difficultyBands}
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

            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Info className="size-3 shrink-0 text-indigo-300/80" aria-hidden="true" />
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
        difficultyBands={difficultyBands}
        onPlayAgain={onRestart}
      />
    </div>
  )
}
