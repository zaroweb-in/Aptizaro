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
    wrapper: 'border-[var(--az-lavender-border)] bg-[var(--az-surface)]',
    badge:
      'border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]',
    digit:
      'border-[var(--az-chartreuse-border)] bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]',
    optionIdle:
      'border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] hover:border-[#D4FF3F]',
    optionSelected: 'border-[#D4FF3F] bg-[var(--az-chartreuse-tint)] ring-2 ring-[#D4FF3F]/55',
  },
  {
    wrapper: 'border-[var(--az-lavender-border)] bg-[var(--az-surface)]',
    badge:
      'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
    digit:
      'border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
    optionIdle:
      'border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] hover:border-[#CBB3E8]',
    optionSelected: 'border-[#CBB3E8] bg-[var(--az-lavender-tint)] ring-2 ring-[#CBB3E8]/55',
  },
  {
    wrapper: 'border-[var(--az-border-strong)] bg-[var(--az-surface)]',
    badge: 'border-[var(--az-border-strong)] bg-[var(--az-surface-elevated)] text-[var(--az-text)]',
    digit: 'border-[var(--az-border-strong)] bg-[var(--az-surface-elevated)] text-[var(--az-text)]',
    optionIdle:
      'border-[var(--az-border-strong)] bg-[var(--az-surface-inset)] hover:border-[#D4FF3F]',
    optionSelected: 'border-[#D4FF3F] bg-[var(--az-chartreuse-tint)] ring-2 ring-[#CBB3E8]/55',
  },
] as const

const SHORTCUT_LETTERS = ['A', 'B', 'C'] as const

const DIGIT_TILE_STYLES: Record<1 | 2 | 3 | 4, string> = {
  1: 'border-[#0B66C3]/70 border-b-[3px] border-b-[#074B94] bg-gradient-to-b from-[#78E2FF] via-[#24B4F8] to-[#0D72CC] text-white shadow-[0_4px_10px_-2px_rgba(13,114,204,0.42),inset_0_1.5px_1px_rgba(255,255,255,0.68)] [text-shadow:0_1px_2px_rgba(7,75,148,0.55)]',
  2: 'border-[#0B8748]/70 border-b-[3px] border-b-[#066132] bg-gradient-to-b from-[#85FFC0] via-[#22D172] to-[#0D9149] text-white shadow-[0_4px_10px_-2px_rgba(13,145,73,0.42),inset_0_1.5px_1px_rgba(255,255,255,0.68)] [text-shadow:0_1px_2px_rgba(6,97,50,0.55)]',
  3: 'border-[#C45106]/70 border-b-[3px] border-b-[#8F3702] bg-gradient-to-b from-[#FFD480] via-[#FF8C24] to-[#D65807] text-white shadow-[0_4px_10px_-2px_rgba(214,88,7,0.42),inset_0_1.5px_1px_rgba(255,255,255,0.68)] [text-shadow:0_1px_2px_rgba(143,55,2,0.55)]',
  4: 'border-[#6821CF]/70 border-b-[3px] border-b-[#471196] bg-gradient-to-b from-[#E5B8FF] via-[#A34DFF] to-[#6820CC] text-white shadow-[0_4px_10px_-2px_rgba(104,32,204,0.42),inset_0_1.5px_1px_rgba(255,255,255,0.68)] [text-shadow:0_1px_2px_rgba(71,17,150,0.55)]',
}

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
            'grid h-9 min-w-0 place-items-center rounded-xl border font-mono text-base font-extrabold tabular-nums transition-transform sm:h-10 sm:text-lg',
            digit === '?'
              ? 'border-dashed border-sky-400/55 bg-sky-500/10 text-sky-400 shadow-[inset_0_2px_5px_rgba(0,0,0,0.18)]'
              : (DIGIT_TILE_STYLES[digit as 1 | 2 | 3 | 4] ?? cellClassName),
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
      <div className="h-2.5 w-0.5 bg-[var(--az-lavender-border)]" />
      <div className="flex items-center gap-1.5 rounded-full border border-[var(--az-border-strong)] bg-[var(--az-surface)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--az-text-muted)] shadow-[0_3px_8px_rgba(0,0,0,0.18),inset_0_1px_1px_rgba(255,255,255,0.22)]">
        <span className="grid size-4 place-items-center rounded-full bg-gradient-to-b from-[#78E2FF] to-[#117AD8] text-white shadow-[0_2px_4px_rgba(17,122,216,0.45),inset_0_1px_1px_rgba(255,255,255,0.6)]">
          <ArrowDown className="size-2.5" />
        </span>
        {label && <span>{label}</span>}
      </div>
      <div className="h-2.5 w-0.5 bg-[var(--az-lavender-border)]" />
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
        'rounded-2xl border p-3 sm:p-4',
        tone === 'target'
          ? 'border-[var(--az-chartreuse-border)] bg-[var(--az-surface)]'
          : 'border-[var(--az-lavender-border)] bg-[var(--az-surface)]',
      )}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-[0.16em]">
        <span
          className={
            tone === 'target' ? 'text-[var(--az-chartreuse-ink)]' : 'text-[var(--az-lavender-ink)]'
          }
        >
          {title}
        </span>
        <span className="rounded-full border border-[var(--az-border)] bg-[var(--az-surface-inset)] px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-[var(--az-text-muted)]">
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
                'flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 sm:p-3',
                tone === 'target'
                  ? 'border-[var(--az-chartreuse-border)] bg-[var(--az-surface-inset)]'
                  : 'border-[var(--az-border)] bg-[var(--az-surface-inset)]',
              )}
            >
              <GeoSymbolIcon symbol={symbolId} animated className="size-10 sm:size-12 lg:size-14" />
              <span
                className={cn(
                  'rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider tabular-nums',
                  tone === 'target'
                    ? 'bg-[var(--az-chartreuse-tint)] text-[var(--az-chartreuse-ink)]'
                    : 'bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]',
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
      className="rounded-2xl border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] p-3 sm:px-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[var(--az-lavender-ink)]">
        <span>Intermediate Sequence {stageIndex + 1}</span>
        <span className="rounded-full border border-[var(--az-border)] bg-[var(--az-surface)] px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-[var(--az-text-muted)]">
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
                'flex flex-col items-center justify-center gap-1 rounded-xl border p-2',
                revealed
                  ? 'border-[var(--az-lavender-border)] bg-[var(--az-surface)]'
                  : 'border-dashed border-[var(--az-lavender-border)] bg-[var(--az-surface)]/70',
              )}
            >
              {revealed ? (
                <GeoSymbolIcon symbol={symbolId} animated className="size-8 sm:size-10" />
              ) : (
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center rounded-xl border border-dashed border-purple-400/50 bg-gradient-to-b from-purple-400/20 to-purple-500/10 font-mono text-sm font-black text-purple-400 shadow-[inset_0_2px_4px_rgba(0,0,0,0.18)] sm:size-10 sm:text-base"
                >
                  ?
                </span>
              )}
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--az-text-muted)]">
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
                className="rounded-2xl border border-[var(--az-lavender-border)] bg-[var(--az-surface)] p-3.5 sm:p-4"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--az-lavender-ink)]">
                    <Lock className="size-3" aria-hidden="true" />
                    <span>Layer {idx + 1} · Fixed Operator</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--az-text-muted)]">
                    Preset transformation
                  </span>
                </div>

                <div className="mx-auto max-w-sm">
                  <OperatorDigitsGrid
                    testId={`fixed-layer-grid-${idx + 1}`}
                    digits={layer.operator}
                    cellClassName="border-[var(--az-lavender-border)] bg-[var(--az-lavender-tint)] text-[var(--az-lavender-ink)]"
                  />
                  <p className="mt-1.5 text-center text-[11px] font-bold uppercase tracking-widest text-[var(--az-lavender-ink)]">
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
                'rounded-2xl border p-3.5 transition-all sm:p-4',
                layerStyle.wrapper,
                isKeyboardActive && 'ring-2 ring-[#D4FF3F]/65',
              )}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider',
                      layerStyle.badge,
                    )}
                  >
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Layer {idx + 1} · Select Operator</span>
                  </span>

                  {isKeyboardActive && (
                    <span className="rounded-full bg-[var(--az-chartreuse-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--az-chartreuse-ink)]">
                      Active for keys 1–3 / A–C
                    </span>
                  )}
                </div>

                <span className="text-xs font-bold text-[var(--az-text)]">
                  {chosenOperator
                    ? `Chosen: ${formatOperatorSpaced(chosenOperator)}`
                    : 'Choose 1 of 3'}
                </span>
              </div>

              {/* Current slot readout for this layer */}
              <div className="mx-auto mb-3.5 max-w-sm rounded-xl border border-[var(--az-border)] bg-[var(--az-surface-inset)] p-2.5">
                <OperatorDigitsGrid
                  testId={`selectable-layer-readout-${idx + 1}`}
                  digits={chosenOperator ?? ['?', '?', '?', '?']}
                  cellClassName={layerStyle.digit}
                />
                <p className="mt-1.5 text-center text-[11px] font-semibold uppercase tracking-widest text-[var(--az-text-muted)]">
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
                        'flex w-full min-w-0 flex-col items-center rounded-2xl border p-3 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--az-surface)] disabled:cursor-default',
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

                      <span className="mt-2 block text-xs font-extrabold uppercase tracking-wider text-[var(--az-text)]">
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
