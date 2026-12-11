import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useGameSession } from '@/features/games/hooks/useGameSession'
import { AUTO_ADVANCE_DELAY_MS, STANDARD_RUN_DURATION_SECONDS } from '@/features/games/types'

describe('useGameSession endless automatic progression & lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('transitions READY -> ACTIVE -> SUBMITTED -> SCORED, advances automatically on correct answers, and guards double submits', () => {
    vi.useFakeTimers()
    const onAdvanceLevel = vi.fn()
    const onRunFinished = vi.fn()

    const { result } = renderHook(() =>
      useGameSession({
        runDurationSeconds: STANDARD_RUN_DURATION_SECONDS,
        onAdvanceLevel,
        onRunFinished,
      }),
    )

    expect(result.current.runDurationSeconds).toBe(STANDARD_RUN_DURATION_SECONDS)
    expect(result.current.lifecycle).toBe('READY')
    expect(result.current.currentLevelNumber).toBe(1)

    act(() => {
      result.current.startRun()
    })
    expect(result.current.lifecycle).toBe('ACTIVE')

    // Explicit SUBMITTED -> SCORED transition
    act(() => {
      result.current.submitAnswer('p-1', 'circle', 'correct', 5, {
        autoScore: false,
        autoAdvance: false,
        correctAnswer: 'circle',
        questionSnapshot: {
          prompt: 'Choose the matching symbol',
          explanation: 'The symbols match.',
        },
      })
    })
    expect(result.current.lifecycle).toBe('SUBMITTED')

    // Duplicate submission must be blocked
    act(() => {
      const duplicate = result.current.submitAnswer('p-1', 'triangle', 'incorrect', 6)
      expect(duplicate).toBeNull()
    })
    expect(result.current.metrics.totalScore).toBe(0)

    act(() => {
      result.current.finalizeSubmittedScore(result.current.pendingSubmission!, true)
    })
    expect(result.current.lifecycle).toBe('SCORED')
    expect(result.current.metrics.totalScore).toBe(10)
    expect(result.current.metrics.levelsCompleted).toBe(1)
    expect(result.current.metrics.results[0]?.correctAnswer).toBe('circle')
    expect(result.current.metrics.results[0]?.questionSnapshot).toEqual({
      prompt: 'Choose the matching symbol',
      explanation: 'The symbols match.',
    })
    expect(Number.isNaN(Date.parse(result.current.metrics.startedAt))).toBe(false)
    expect(result.current.highestLevelReached).toBe(2)

    // Auto-advance advances to Level 2 after 700ms
    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })
    expect(result.current.currentLevelNumber).toBe(2)
    expect(result.current.lifecycle).toBe('ACTIVE')
    expect(onAdvanceLevel).toHaveBeenCalledWith(2, 'correct')

    // Incorrect answer awards 0 pts and keeps levelNumber at 2 with a fresh puzzle callback
    act(() => {
      result.current.markHintUsed()
    })
    act(() => {
      result.current.submitAnswer('p-2', 'square', 'incorrect', 14)
    })
    expect(result.current.metrics.totalScore).toBe(10)
    expect(result.current.metrics.rankedEligible).toBe(false)

    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_DELAY_MS)
    })
    expect(result.current.currentLevelNumber).toBe(2)
    expect(onAdvanceLevel).toHaveBeenCalledWith(2, 'incorrect')

    // Expiring run stops session and reports metrics
    act(() => {
      result.current.expireRun(STANDARD_RUN_DURATION_SECONDS)
    })
    expect(result.current.lifecycle).toBe('EXPIRED')
    expect(result.current.isRunComplete).toBe(true)
    expect(onRunFinished).toHaveBeenCalledTimes(1)

    // Restarting resets to Level 1 with a new attemptId
    const oldAttemptId = result.current.attemptId
    act(() => {
      result.current.restartRun(true)
    })
    expect(result.current.attemptId).not.toBe(oldAttemptId)
    expect(result.current.currentLevelNumber).toBe(1)
    expect(result.current.metrics.totalScore).toBe(0)
    expect(result.current.lifecycle).toBe('ACTIVE')
  })

  it('tracks live metrics, supports interruptRun with exact elapsed/remaining time, and ignores unanswered rounds', () => {
    const onAdvanceLevel = vi.fn()
    const onRunFinished = vi.fn()

    const { result } = renderHook(() =>
      useGameSession({
        runDurationSeconds: 360,
        onAdvanceLevel,
        onRunFinished,
      }),
    )

    // Interruption in READY state must be ignored
    act(() => {
      expect(result.current.interruptRun(10)).toBeNull()
    })

    act(() => {
      result.current.startRun()
    })

    act(() => {
      result.current.submitAnswer('p-1', 'triangle', 'correct', 18, {
        correctAnswer: 'triangle',
      })
    })

    const liveBeforeFinish = result.current.getLiveMetrics(45)
    expect(liveBeforeFinish.totalScore).toBe(10)
    expect(liveBeforeFinish.correctCount).toBe(1)
    expect(liveBeforeFinish.totalElapsedSeconds).toBe(45)
    expect(liveBeforeFinish.remainingSeconds).toBe(315)
    expect(liveBeforeFinish.highestLevelReached).toBe(2)

    // Interrupt while Level 2 is unanswered: only 1 solved round should count
    act(() => {
      const interrupted = result.current.interruptRun(72)
      expect(interrupted?.lifecycle).toBe('INTERRUPTED')
    })

    expect(result.current.lifecycle).toBe('INTERRUPTED')
    expect(result.current.isRunComplete).toBe(true)
    expect(result.current.metrics.totalScore).toBe(10)
    expect(result.current.metrics.correctCount).toBe(1)
    expect(result.current.metrics.totalElapsedSeconds).toBe(72)
    expect(result.current.metrics.remainingSeconds).toBe(288)
    expect(onRunFinished).toHaveBeenCalledTimes(1)
    expect(onRunFinished).toHaveBeenCalledWith(
      expect.objectContaining({
        lifecycle: 'INTERRUPTED',
        metrics: expect.objectContaining({
          totalScore: 10,
          correctCount: 1,
          totalElapsedSeconds: 72,
          remainingSeconds: 288,
        }),
      }),
    )

    // Duplicate interrupt/expire calls are ignored idempotently
    act(() => {
      expect(result.current.interruptRun(80)).toBeNull()
      result.current.expireRun(360)
    })
    expect(onRunFinished).toHaveBeenCalledTimes(1)
  })
})
