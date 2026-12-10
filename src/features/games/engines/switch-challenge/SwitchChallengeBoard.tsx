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
    wrapper: 'border-lime-300/30 bg-gradient-to-br from-[#121c3a]/95 to-[#172347]/95',
    badge: 'border-lime-300/40 bg-lime-300/15 text-lime-200',
    digit: 'border-lime-300/35 bg-lime-300/10 text-lime-100',
    optionIdle: 'border-lime-300/25 bg-[#0f1633]/90 hover:border-lime-300/80 hover:bg-lime-300/10',
    optionSelected:
      'border-lime-300 bg-lime-400/20 shadow-[0_0_24px_rgba(190,242,100,0.28)] ring-2 ring-lime-300/50',
  },
  {
    wrapper: 'border-amber-300/30 bg-gradient-to-br from-[#19173b]/95 to-[#241b47]/95',
    badge: 'border-amber-300/40 bg-amber-300/15 text-amber-200',
    digit: 'border-amber-300/35 bg-amber-300/10 text-amber-100',
    optionIdle:
      'border-amber-300/25 bg-[#111536]/90 hover:border-amber-300/80 hover:bg-amber-300/10',
    optionSelected:
      'border-amber-300 bg-amber-400/20 shadow-[0_0_24px_rgba(251,191,36,0.28)] ring-2 ring-amber-300/50',
  },
  {
    wrapper: 'border-rose-300/30 bg-gradient-to-br from-[#1e153c]/95 to-[#2b1745]/95',
    badge: 'border-rose-300/40 bg-rose-300/15 text-rose-200',
    digit: 'border-rose-300/35 bg-rose-300/10 text-rose-100',
    optionIdle: 'border-rose-300/25 bg-[#141336]/90 hover:border-rose-300/80 hover:bg-rose-300/10',
    optionSelected:
      'border-rose-300 bg-rose-400/20 shadow-[0_0_24px_rgba(251,113,133,0.28)] ring-2 ring-rose-300/50',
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
            'grid h-9 min-w-0 place-items-center rounded-lg border font-mono text-base font-extrabold tabular-nums sm:h-10 sm:text-lg',
            digit === '?'
              ? 'border-dashed border-lime-300/45 bg-lime-300/10 text-lime-200'
              : (cellClassName ?? 'border-cyan-300/35 bg-cyan-400/15 text-cyan-100'),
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
      <div className="h-2.5 w-0.5 bg-gradient-to-b from-indigo-400/60 to-cyan-300/80" />
      <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0d1230]/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
        <ArrowDown className="size-3 text-lime-300" />
        {label && <span>{label}</span>}
      </div>
      <div className="h-2.5 w-0.5 bg-gradient-to-b from-cyan-300/80 to-indigo-400/60" />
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
          ? 'border-cyan-300/35 bg-gradient-to-br from-[#111942]/95 to-[#1a1548]/95'
          : 'border-indigo-300/25 bg-[#101638]/90',
      )}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-[0.16em]">
        <span className={tone === 'target' ? 'text-lime-200' : 'text-indigo-200'}>{title}</span>
        <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-slate-300">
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
                  ? 'border-cyan-300/35 bg-gradient-to-br from-[#15224c] to-[#1e174b] shadow-[0_8px_20px_rgba(6,8,28,0.45)]'
                  : 'border-indigo-300/20 bg-[#151c42]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
              )}
            >
              <GeoSymbolIcon symbol={symbolId} animated className="size-10 sm:size-12 lg:size-14" />
              <span
                className={cn(
                  'rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider tabular-nums',
                  tone === 'target'
                    ? 'bg-cyan-400/15 text-cyan-200'
                    : 'bg-white/10 text-indigo-200',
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
      className="rounded-2xl border border-violet-300/25 bg-[#121338]/85 p-3 sm:px-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-violet-200">
        <span>Intermediate Sequence {stageIndex + 1}</span>
        <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-slate-300">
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
                  ? 'border-violet-300/40 bg-violet-500/15'
                  : 'border-dashed border-violet-300/30 bg-violet-950/25',
              )}
            >
              {revealed ? (
                <GeoSymbolIcon symbol={symbolId} animated className="size-8 sm:size-10" />
              ) : (
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center font-mono text-sm font-black text-violet-200/75 sm:size-10 sm:text-base"
                >
                  ?
                </span>
              )}
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-200/80">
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
                className="rounded-2xl border border-cyan-300/30 bg-[#121a3e]/95 p-3.5 sm:p-4"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-cyan-200">
                    <Lock className="size-3" aria-hidden="true" />
                    <span>Layer {idx + 1} · Fixed Operator</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-300">
                    Preset transformation
                  </span>
                </div>

                <div className="mx-auto max-w-sm">
                  <OperatorDigitsGrid
                    testId={`fixed-layer-grid-${idx + 1}`}
                    digits={layer.operator}
                    cellClassName="border-cyan-300/35 bg-cyan-400/15 text-cyan-100"
                  />
                  <p className="mt-1.5 text-center text-[11px] font-bold uppercase tracking-widest text-cyan-200/80">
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
                isKeyboardActive && 'ring-2 ring-lime-300/60',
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
                    <span className="rounded-full bg-lime-300/20 px-2 py-0.5 text-[10px] font-bold text-lime-200">
                      Active for keys 1–3 / A–C
                    </span>
                  )}
                </div>

                <span className="text-xs font-bold text-slate-200">
                  {chosenOperator
                    ? `Chosen: ${formatOperatorSpaced(chosenOperator)}`
                    : 'Choose 1 of 3'}
                </span>
              </div>

              {/* Current slot readout for this layer */}
              <div className="mx-auto mb-3.5 max-w-sm rounded-xl border border-white/10 bg-[#0b1029]/70 p-2.5">
                <OperatorDigitsGrid
                  testId={`selectable-layer-readout-${idx + 1}`}
                  digits={chosenOperator ?? ['?', '?', '?', '?']}
                  cellClassName={layerStyle.digit}
                />
                <p className="mt-1.5 text-center text-[11px] font-semibold uppercase tracking-widest text-slate-300">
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
                        'flex w-full min-w-0 flex-col items-center rounded-2xl border p-3 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1633] disabled:cursor-default',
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

                      <span className="mt-2 block text-xs font-extrabold uppercase tracking-wider text-slate-100">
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
