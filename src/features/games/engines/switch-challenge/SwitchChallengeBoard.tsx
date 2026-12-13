import { ArrowDown, Lock, Sparkles } from 'lucide-react'
import { GAME_SURFACE_CLASSES } from '@/features/games/components/gameSurfaceStyles'
import { GeoSymbolIcon } from '@/features/games/engines/geo-sudoku/GeoSymbolIcon'
import { GEO_SYMBOL_MAP } from '@/features/games/engines/geo-sudoku/symbols'
import type { GeoSymbolId } from '@/features/games/engines/geo-sudoku/types'
import type {
  FourShapeSequence,
  SelectableOperatorLayer,
  SwitchChallengePuzzle,
  SwitchOperatorTuple,
} from '@/features/games/engines/switch-challenge/types'
import {
  formatOperatorCode,
  formatOperatorSpaced,
} from '@/features/games/engines/switch-challenge/validator'
import type { GameLifecycleState } from '@/features/games/types'
import { cn } from '@/lib/utils/cn'

export interface SwitchChallengeBoardProps {
  puzzle: SwitchChallengePuzzle
  lifecycle: GameLifecycleState
  selectedByLayer: Readonly<Record<string, SwitchOperatorTuple>>
  activeSelectableLayerId: string | null
  onSelectLayerOption: (layerId: string, operator: SwitchOperatorTuple) => void
  onFocusSelectableLayer: (layerId: string) => void
}

const LAYER_STYLES = [
  {
    wrapper: 'border-[var(--border)] bg-[var(--surface)]',
    badge: 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]',
    digit: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
    optionIdle:
      'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    optionSelected: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    wrapper: 'border-[var(--border)] bg-[var(--surface)]',
    badge: 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]',
    digit: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
    optionIdle:
      'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    optionSelected: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
  {
    wrapper: 'border-[var(--border)] bg-[var(--surface)]',
    badge: 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text)]',
    digit: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
    optionIdle:
      'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]',
    optionSelected: 'border-[var(--accent)] bg-[var(--accent-tint)]',
  },
] as const

const SHORTCUT_LETTERS = ['A', 'B', 'C'] as const

interface OperatorDigitsGridProps {
  digits: readonly (number | '?')[]
  cellClassName?: string
  testId?: string
}

function OperatorDigitsGrid({ digits, cellClassName, testId }: OperatorDigitsGridProps) {
  return (
    <div data-testid={testId} className="grid w-full grid-cols-4 gap-1.5 sm:gap-2">
      {digits.map((digit, idx) => (
        <span
          key={idx}
          className={cn(
            'grid h-9 min-w-0 place-items-center rounded border font-mono text-base font-medium tabular-nums sm:h-10 sm:text-lg',
            digit === '?'
              ? 'border-dashed border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-text)]'
              : (cellClassName ?? 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'),
          )}
        >
          {digit}
        </span>
      ))}
    </div>
  )
}

function FunnelConnector({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center py-0.5" aria-hidden="true">
      <div className="h-2.5 w-px bg-[var(--border)]" />
      <div className="flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
        <ArrowDown className="size-3 text-[var(--accent-text)]" />
        {label && <span>{label}</span>}
      </div>
      <div className="h-2.5 w-px bg-[var(--border)]" />
    </div>
  )
}

interface SequencePanelProps {
  title: string
  subtitle: string
  ariaPrefix: string
  sequence: FourShapeSequence
  tone: 'input' | 'target'
}

function SequencePanel({ title, subtitle, ariaPrefix, sequence, tone }: SequencePanelProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        'rounded-md border p-3 sm:p-4',
        tone === 'target'
          ? 'border-[var(--accent-border)] bg-[var(--surface)]'
          : 'border-[var(--border)] bg-[var(--surface)]',
      )}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em]">
        <span className={tone === 'target' ? 'text-[var(--accent-text)]' : 'text-[var(--text)]'}>
          {title}
        </span>
        <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[10px] font-normal normal-case tracking-normal text-[var(--text-muted)]">
          {subtitle}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {sequence.map((symbolId: GeoSymbolId, idx: number) => {
          const meta = GEO_SYMBOL_MAP[symbolId]
          return (
            <div
              key={`${ariaPrefix}-${idx}-${symbolId}`}
              aria-label={`${ariaPrefix} ${idx + 1}: ${meta.label}`}
              className={cn(
                'flex flex-col items-center justify-center gap-1.5 rounded-md border p-2.5 sm:p-3',
                tone === 'target'
                  ? 'border-[var(--accent-border)] bg-[var(--bg)]'
                  : 'border-[var(--border)] bg-[var(--bg)]',
              )}
            >
              <GeoSymbolIcon symbol={symbolId} animated className="size-10 sm:size-12 lg:size-14" />
              <span
                className={cn(
                  'rounded px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider tabular-nums',
                  tone === 'target'
                    ? 'bg-[var(--accent-tint)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface-hover)] text-[var(--text-muted)]',
                )}
              >
                Pos {idx + 1}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function IntermediateSequencePanel({
  stageIndex,
  sequence,
  revealed,
}: {
  stageIndex: number
  sequence: FourShapeSequence
  revealed: boolean
}) {
  return (
    <section
      aria-label={`Intermediate Sequence ${stageIndex + 1}`}
      className="rounded-md border border-[var(--border)] bg-[var(--surface-hover)] p-3 sm:px-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text)]">
        <span>Intermediate Sequence {stageIndex + 1}</span>
        <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-normal normal-case tracking-normal text-[var(--text-muted)]">
          {revealed
            ? `Output of Layer ${stageIndex + 1} → Input to Layer ${stageIndex + 2}`
            : `Layer ${stageIndex + 1} output becomes Layer ${stageIndex + 2} input`}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {sequence.map((symbolId, idx) => {
          const meta = GEO_SYMBOL_MAP[symbolId]
          return (
            <div
              key={`inter-${stageIndex}-${idx}-${revealed ? symbolId : 'hidden'}`}
              aria-label={
                revealed
                  ? `Intermediate ${stageIndex + 1} position ${idx + 1}: ${meta.label}`
                  : `Intermediate ${stageIndex + 1} position ${idx + 1}: Awaiting validation`
              }
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-md border p-2',
                revealed
                  ? 'border-[var(--border)] bg-[var(--surface)]'
                  : 'border-dashed border-[var(--border-strong)] bg-[var(--bg)]',
              )}
            >
              {revealed ? (
                <GeoSymbolIcon symbol={symbolId} animated className="size-8 sm:size-10" />
              ) : (
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center font-mono text-sm font-medium text-[var(--text-muted)] sm:size-10 sm:text-base"
                >
                  ?
                </span>
              )}
              <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Pos {idx + 1}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function SwitchChallengeBoard({
  puzzle,
  lifecycle,
  selectedByLayer,
  activeSelectableLayerId,
  onSelectLayerOption,
  onFocusSelectableLayer,
}: SwitchChallengeBoardProps) {
  const showFeedback = lifecycle === 'SUBMITTED' || lifecycle === 'SCORED'
  const isLocked = lifecycle !== 'ACTIVE'

  return (
    <div
      key={puzzle.puzzleId}
      className={cn(
        GAME_SURFACE_CLASSES.boardContainer,
        'animate-level-enter motion-reduce:animate-none space-y-1',
      )}
    >
      <SequencePanel
        title="Top Input Sequence"
        subtitle="Starting positions 1–4"
        ariaPrefix="Input position"
        sequence={puzzle.inputSequence}
        tone="input"
      />

      {puzzle.layers.map((layer, idx) => {
        const intermediateAfter = puzzle.intermediateSequences[idx]
        const layerStyle = LAYER_STYLES[idx % LAYER_STYLES.length]!

        if (layer.kind === 'fixed') {
          return (
            <div key={layer.id}>
              <FunnelConnector label={`Stage ${idx + 1}`} />

              <section
                aria-label={`Layer ${idx + 1} fixed operator: ${formatOperatorSpaced(layer.operator)}`}
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface-hover)] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text)]">
                    <Lock className="size-3" aria-hidden="true" />
                    <span>Layer {idx + 1} · Fixed Operator</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Preset transformation
                  </span>
                </div>

                <div className="mx-auto max-w-sm">
                  <OperatorDigitsGrid
                    testId={`fixed-layer-grid-${idx + 1}`}
                    digits={layer.operator}
                    cellClassName="border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
                  />
                  <p className="mt-1.5 text-center font-mono text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
                    Switch {formatOperatorSpaced(layer.operator)}
                  </p>
                </div>
              </section>

              {intermediateAfter && (
                <>
                  <FunnelConnector />
                  <IntermediateSequencePanel
                    stageIndex={idx}
                    sequence={intermediateAfter}
                    revealed={showFeedback}
                  />
                </>
              )}
            </div>
          )
        }

        const selectableLayer: SelectableOperatorLayer = layer
        const chosenOperator = selectedByLayer[selectableLayer.id] ?? null
        const chosenCode = chosenOperator ? formatOperatorCode(chosenOperator) : null
        const isKeyboardActive =
          lifecycle === 'ACTIVE' && activeSelectableLayerId === selectableLayer.id

        return (
          <div key={selectableLayer.id}>
            <FunnelConnector label={`Stage ${idx + 1}`} />

            <section
              aria-label={`Layer ${idx + 1} selectable operator`}
              onClick={() => onFocusSelectableLayer(selectableLayer.id)}
              className={cn(
                'rounded-md border p-4 transition-colors',
                layerStyle.wrapper,
                isKeyboardActive && 'border-[var(--accent)]',
              )}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider',
                      layerStyle.badge,
                    )}
                  >
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Layer {idx + 1} · Select Operator</span>
                  </span>

                  {isKeyboardActive && (
                    <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--accent-text)]">
                      Keys 1–3 / A–C
                    </span>
                  )}
                </div>

                <span className="font-mono text-xs font-medium text-[var(--text)]">
                  {chosenOperator
                    ? `Chosen: ${formatOperatorSpaced(chosenOperator)}`
                    : 'Choose 1 of 3'}
                </span>
              </div>

              {/* Current slot readout for this layer */}
              <div className="mx-auto mb-3.5 max-w-sm rounded-md border border-[var(--border)] bg-[var(--bg)] p-2.5">
                <OperatorDigitsGrid
                  testId={`selectable-layer-readout-${idx + 1}`}
                  digits={chosenOperator ?? ['?', '?', '?', '?']}
                  cellClassName={layerStyle.digit}
                />
                <p className="mt-1.5 text-center font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                  {chosenOperator
                    ? `Selected: ${formatOperatorSpaced(chosenOperator)}`
                    : `Layer ${idx + 1} Operator Slot`}
                </p>
              </div>

              {/* Dedicated 3-option group for this layer */}
              <div
                role="group"
                aria-label={`Layer ${idx + 1} operator choices`}
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
              >
                {selectableLayer.choices.map((option, optIdx) => {
                  const optionCode = formatOperatorCode(option)
                  const optionSpaced = formatOperatorSpaced(option)
                  const isSelected = chosenCode === optionCode
                  const isCorrectOption = optionCode === selectableLayer.correctOperatorCode
                  const showCorrect = showFeedback && isCorrectOption
                  const showWrong = showFeedback && isSelected && !isCorrectOption
                  const shortcutLetter = SHORTCUT_LETTERS[optIdx] ?? 'A'

                  return (
                    <button
                      key={`${selectableLayer.id}-${optionCode}`}
                      type="button"
                      disabled={isLocked}
                      aria-pressed={isSelected}
                      aria-label={`Layer ${idx + 1} Choice ${optIdx + 1} (${shortcutLetter}): Operator ${optionSpaced}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectLayerOption(selectableLayer.id, option)
                      }}
                      className={cn(
                        'flex w-full min-w-0 flex-col items-center rounded-md border p-3 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-default',
                        showCorrect
                          ? GAME_SURFACE_CLASSES.answerCardCorrect
                          : showWrong
                            ? GAME_SURFACE_CLASSES.answerCardIncorrect
                            : isSelected
                              ? layerStyle.optionSelected
                              : layerStyle.optionIdle,
                      )}
                    >
                      <OperatorDigitsGrid
                        testId={`choice-digits-L${idx + 1}-${optIdx + 1}`}
                        digits={option}
                        cellClassName={layerStyle.digit}
                      />

                      <span className="mt-2 block font-mono text-xs font-medium uppercase tracking-wider text-[var(--text)]">
                        {shortcutLetter} · Switch {optionSpaced}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {intermediateAfter && (
              <>
                <FunnelConnector />
                <IntermediateSequencePanel
                  stageIndex={idx}
                  sequence={intermediateAfter}
                  revealed={showFeedback}
                />
              </>
            )}
          </div>
        )
      })}

      <FunnelConnector label="Final Output" />

      <SequencePanel
        title="Bottom Target Output"
        subtitle="Match this exact order"
        ariaPrefix="Target output position"
        sequence={puzzle.targetOutput}
        tone="target"
      />
    </div>
  )
}
