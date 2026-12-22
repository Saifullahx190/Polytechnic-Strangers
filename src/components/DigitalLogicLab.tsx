import { useCallback, useMemo } from 'react';
import { Cpu } from 'lucide-react';
import {
  LOGIC_GATES,
  LOGIC_GATE_METADATA,
  evaluateLogicGate,
  generateTruthTable,
  type LogicGateType,
  type LogicInputCount,
  type LogicLabState,
} from '../shared/engineeringLab';
import type { UiLanguage } from '../shared/i18n';
import { triggerHaptic } from '../utils/haptics';

interface DigitalLogicLabProps {
  state: LogicLabState;
  disabled: boolean;
  isP2pActive: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onChangeState: (next: LogicLabState) => void;
}

const INPUT_LABELS = ['A', 'B', 'C'] as const;

export function DigitalLogicLab({
  state,
  disabled,
  isP2pActive,
  lang,
  hapticsEnabled,
  onChangeState,
}: DigitalLogicLabProps) {
  const isNotGate = state.gate === 'NOT';
  const activeCols = isNotGate ? 1 : state.inputCount;
  const outputHigh = useMemo(
    () => evaluateLogicGate(state.gate, state.inputs, state.inputCount),
    [state.gate, state.inputs, state.inputCount],
  );
  const truthRows = useMemo(
    () => generateTruthTable(state.gate, state.inputCount, state.inputs),
    [state.gate, state.inputCount, state.inputs],
  );
  const meta = LOGIC_GATE_METADATA[state.gate];
  const formula = state.inputCount === 3 && !isNotGate ? meta.formula3 : meta.formula2;

  const selectGate = useCallback(
    (gate: LogicGateType) => {
      if (disabled || gate === state.gate) return;
      triggerHaptic('tap', hapticsEnabled);
      onChangeState({
        ...state,
        gate,
        revision: state.revision + 1,
      });
    },
    [disabled, hapticsEnabled, onChangeState, state],
  );

  const selectInputCount = useCallback(
    (inputCount: LogicInputCount) => {
      if (disabled || isNotGate || inputCount === state.inputCount) return;
      triggerHaptic('tap', hapticsEnabled);
      onChangeState({
        ...state,
        inputCount,
        revision: state.revision + 1,
      });
    },
    [disabled, hapticsEnabled, isNotGate, onChangeState, state],
  );

  const toggleInput = useCallback(
    (index: 0 | 1 | 2) => {
      if (disabled) return;
      triggerHaptic('tap', hapticsEnabled);
      const nextInputs: [boolean, boolean, boolean] = [
        state.inputs[0],
        state.inputs[1],
        state.inputs[2],
      ];
      nextInputs[index] = !nextInputs[index];
      onChangeState({
        ...state,
        inputs: nextInputs,
        revision: state.revision + 1,
      });
    },
    [disabled, hapticsEnabled, onChangeState, state],
  );

  const applyRowInputs = useCallback(
    (rowInputs: boolean[]) => {
      if (disabled) return;
      triggerHaptic('tap', hapticsEnabled);
      const nextInputs: [boolean, boolean, boolean] = [
        Boolean(rowInputs[0]),
        rowInputs.length > 1 ? Boolean(rowInputs[1]) : state.inputs[1],
        rowInputs.length > 2 ? Boolean(rowInputs[2]) : state.inputs[2],
      ];
      onChangeState({
        ...state,
        inputs: nextInputs,
        revision: state.revision + 1,
      });
    },
    [disabled, hapticsEnabled, onChangeState, state],
  );

  // Wire vertical coordinates in the 420x190 SVG schematic
  const wireYs = isNotGate
    ? [95]
    : state.inputCount === 3
      ? [45, 95, 145]
      : [65, 125];

  const isInverting =
    state.gate === 'NAND' ||
    state.gate === 'NOR' ||
    state.gate === 'XNOR' ||
    state.gate === 'NOT';

  const outputWireStartX = isInverting ? 278 : 264;
  const highStroke = '#10b981';
  const lowStroke = '#64748b';

  return (
    <div data-testid="digital-logic-lab" className="space-y-3">
      {/* Gate Selector & 2-In / 3-In Control Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={lang === 'bn' ? 'লজিক গেট নির্বাচন' : 'Select logic gate'}
          className="flex flex-wrap items-center gap-1"
        >
          {LOGIC_GATES.map((gate) => {
            const active = state.gate === gate;
            return (
              <button
                key={gate}
                type="button"
                data-testid={`logic-gate-${gate}`}
                aria-pressed={active}
                disabled={disabled}
                onClick={() => selectGate(gate)}
                className={`min-h-[44px] sm:min-h-[34px] px-2.5 rounded-xl border text-xs font-mono font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 hover:bg-stone-100 dark:bg-[#191e2a] dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {gate}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label={lang === 'bn' ? 'ইনপুট সংখ্যা' : 'Number of inputs'}
          className="inline-flex items-center gap-1 p-1 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-100 dark:bg-[#0b0e14]"
        >
          {isNotGate ? (
            <span className="min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              1-In (A)
            </span>
          ) : (
            ([2, 3] as const).map((cnt) => {
              const active = state.inputCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  data-testid={`logic-inputs-${cnt}`}
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => selectInputCount(cnt)}
                  className={`min-h-[38px] sm:min-h-[30px] px-2.5 rounded-lg font-mono text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {cnt}-In
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Unboxed Engineering Formula & TTL IC Reference */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <div className="inline-flex items-center gap-2 font-mono text-zinc-700 dark:text-zinc-200">
          <Cpu className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
          <span className="font-semibold" data-testid="logic-formula">
            {formula}
          </span>
          <span aria-hidden="true" className="text-zinc-400">
            ·
          </span>
          <span className="text-zinc-500 dark:text-zinc-400">{meta.icCode}</span>
        </div>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {isP2pActive ? 'P2P Live Sync' : 'WebSocket Sync'}
        </span>
      </div>

      {/* Interactive Blueprint Circuit Stage (Pure Inline SVG + Accessible Switches) */}
      <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-2.5 sm:p-3 space-y-2.5">
        <div className="w-full overflow-hidden">
          <svg
            viewBox="0 0 420 190"
            role="img"
            aria-label={`${state.gate} logic gate schematic, output ${outputHigh ? '1 HIGH' : '0 LOW'}`}
            className="w-full h-auto max-h-[210px] select-none"
          >
            <defs>
              <pattern
                id="logic-blueprint-grid"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <circle
                  cx="2"
                  cy="2"
                  r="0.85"
                  className="fill-zinc-300/70 dark:fill-slate-700/60"
                />
              </pattern>
              <filter id="emerald-signal-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Blueprint Dot Grid */}
            <rect
              x="0"
              y="0"
              width="420"
              height="190"
              rx="10"
              fill="url(#logic-blueprint-grid)"
            />

            {/* Input Signal Wires + Interactive SVG Switch Nodes */}
            {wireYs.map((y, idx) => {
              const isHigh = state.inputs[idx];
              const strokeColor = isHigh ? highStroke : lowStroke;
              const wireEndX =
                state.gate === 'OR' ||
                state.gate === 'NOR' ||
                state.gate === 'XOR' ||
                state.gate === 'XNOR'
                  ? 176
                  : 168;

              return (
                <g key={INPUT_LABELS[idx]}>
                  <path
                    d={`M 74 ${y} L ${wireEndX} ${y}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isHigh ? 3.2 : 2.2}
                    strokeLinecap="round"
                    filter={isHigh ? 'url(#emerald-signal-glow)' : undefined}
                    className="transition-all duration-150"
                  />
                  {/* Interactive Switch Pad */}
                  <g
                    role="button"
                    tabIndex={disabled ? -1 : 0}
                    aria-label={`Toggle input ${INPUT_LABELS[idx]}, currently ${isHigh ? '1' : '0'}`}
                    onClick={() => toggleInput(idx as 0 | 1 | 2)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleInput(idx as 0 | 1 | 2);
                      }
                    }}
                    className={disabled ? 'opacity-60' : 'cursor-pointer'}
                  >
                    <rect
                      x="14"
                      y={y - 16}
                      width="60"
                      height="32"
                      rx="8"
                      fill={isHigh ? 'rgba(16, 185, 129, 0.16)' : 'rgba(100, 116, 139, 0.12)'}
                      stroke={strokeColor}
                      strokeWidth={isHigh ? 1.8 : 1.2}
                    />
                    <text
                      x="30"
                      y={y + 4}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="monospace"
                      className="fill-zinc-800 dark:fill-zinc-100"
                    >
                      {INPUT_LABELS[idx]}
                    </text>
                    <text
                      x="55"
                      y={y + 4}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="monospace"
                      fill={isHigh ? '#10b981' : '#94a3b8'}
                    >
                      {isHigh ? '1' : '0'}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* ANSI / IEEE Standard Logic Gate Symbol */}
            <g>
              {(state.gate === 'AND' || state.gate === 'NAND') && (
                <path
                  d="M 168 42 L 214 42 A 50 53 0 0 1 214 148 L 168 148 Z"
                  className="fill-white dark:fill-[#12161f] stroke-zinc-700 dark:stroke-zinc-200"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              )}

              {(state.gate === 'OR' || state.gate === 'NOR') && (
                <path
                  d="M 166 42 Q 186 95 166 148 L 204 148 Q 244 146 264 95 Q 244 44 204 42 Z"
                  className="fill-white dark:fill-[#12161f] stroke-zinc-700 dark:stroke-zinc-200"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              )}

              {(state.gate === 'XOR' || state.gate === 'XNOR') && (
                <>
                  <path
                    d="M 157 44 Q 177 95 157 146"
                    fill="none"
                    className="stroke-zinc-700 dark:stroke-zinc-200"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 168 42 Q 188 95 168 148 L 204 148 Q 244 146 264 95 Q 244 44 204 42 Z"
                    className="fill-white dark:fill-[#12161f] stroke-zinc-700 dark:stroke-zinc-200"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                </>
              )}

              {state.gate === 'NOT' && (
                <path
                  d="M 168 48 L 260 95 L 168 142 Z"
                  className="fill-white dark:fill-[#12161f] stroke-zinc-700 dark:stroke-zinc-200"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              )}

              {isInverting && (
                <circle
                  cx="271"
                  cy="95"
                  r="6.5"
                  className="fill-white dark:fill-[#12161f] stroke-zinc-700 dark:stroke-zinc-200"
                  strokeWidth="2.2"
                />
              )}

              {/* Gate Label Inside Symbol */}
              <text
                x={state.gate === 'NOT' ? 198 : 210}
                y="99"
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fontFamily="monospace"
                className="fill-zinc-700 dark:fill-zinc-200"
              >
                {state.gate}
              </text>
            </g>

            {/* Output Signal Wire */}
            <path
              d={`M ${outputWireStartX} 95 L 344 95`}
              fill="none"
              stroke={outputHigh ? highStroke : lowStroke}
              strokeWidth={outputHigh ? 3.5 : 2.2}
              strokeLinecap="round"
              filter={outputHigh ? 'url(#emerald-signal-glow)' : undefined}
              className="transition-all duration-150"
            />

            {/* Output LED Indicator */}
            <g>
              {outputHigh && (
                <circle
                  cx="374"
                  cy="95"
                  r="27"
                  fill="rgba(16, 185, 129, 0.18)"
                />
              )}
              <circle
                cx="374"
                cy="95"
                r="20"
                fill={outputHigh ? '#10b981' : 'rgba(100, 116, 139, 0.22)'}
                stroke={outputHigh ? '#34d399' : '#64748b'}
                strokeWidth="2.2"
                filter={outputHigh ? 'url(#emerald-signal-glow)' : undefined}
              />
              <text
                x="374"
                y="100"
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fontFamily="monospace"
                fill={outputHigh ? '#052e16' : '#94a3b8'}
              >
                {outputHigh ? '1' : '0'}
              </text>
              <text
                x="374"
                y="134"
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fontFamily="monospace"
                fill={outputHigh ? '#10b981' : '#94a3b8'}
              >
                {outputHigh ? 'Y = HIGH' : 'Y = LOW'}
              </text>
            </g>
          </svg>
        </div>

        {/* Mobile-First >=44px Input Toggle Switches & Live Output Readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-200/80 dark:border-white/[0.06]">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: activeCols }).map((_, idx) => {
              const high = state.inputs[idx];
              return (
                <button
                  key={INPUT_LABELS[idx]}
                  type="button"
                  data-testid={`logic-switch-${INPUT_LABELS[idx]}`}
                  aria-pressed={high}
                  disabled={disabled}
                  onClick={() => toggleInput(idx as 0 | 1 | 2)}
                  className={`min-h-[44px] min-w-[68px] px-3 rounded-xl border font-mono text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                    high
                      ? 'border-emerald-500/60 bg-emerald-500/14 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <span>{INPUT_LABELS[idx]}</span>
                  <span>=</span>
                  <span>{high ? '1' : '0'}</span>
                </button>
              );
            })}
          </div>

          <span
            data-testid="logic-output-readout"
            className={`font-mono text-xs font-bold tabular-nums ${
              outputHigh
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {lang === 'bn'
              ? `আউটপুট Y = ${outputHigh ? '1 (চালু)' : '0 (বন্ধ)'}`
              : `Output Y = ${outputHigh ? '1 (HIGH)' : '0 (LOW)'}`}
          </span>
        </div>
      </div>

      {/* Concise Bilingual Gate Explanation */}
      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
        {lang === 'bn' ? meta.descBn : meta.descEn}
      </p>

      {/* Auto-Generated Synchronized Truth Table (Tap Any Row to Test) */}
      <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 bg-stone-100/90 dark:bg-[#12161f] border-b border-zinc-200/80 dark:border-white/[0.06] text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
          <span>{lang === 'bn' ? 'লাইভ ট্রুথ টেবিল' : 'Live Truth Table'}</span>
          <span className="text-zinc-500 dark:text-zinc-400">
            {lang === 'bn' ? 'যেকোনো সারি ট্যাপ করো' : 'Tap any row to test'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table
            data-testid="logic-truth-table"
            className="w-full text-center font-mono text-xs tabular-nums border-collapse"
          >
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] text-zinc-500 dark:text-zinc-400">
                {Array.from({ length: activeCols }).map((_, idx) => (
                  <th key={INPUT_LABELS[idx]} className="py-1.5 px-2 font-semibold">
                    {INPUT_LABELS[idx]}
                  </th>
                ))}
                <th className="py-1.5 px-2 font-semibold text-emerald-700 dark:text-emerald-400">
                  Y ({state.gate})
                </th>
              </tr>
            </thead>
            <tbody>
              {truthRows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  data-testid={row.isActive ? 'logic-active-row' : undefined}
                  onClick={() => applyRowInputs(row.inputs)}
                  className={`border-b last:border-b-0 border-zinc-200/60 dark:border-white/[0.05] transition-colors cursor-pointer ${
                    row.isActive
                      ? 'bg-emerald-500/14 text-emerald-800 dark:text-emerald-200 font-bold'
                      : 'bg-white dark:bg-[#12161f]/60 text-zinc-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  {row.inputs.map((bit, cIdx) => (
                    <td key={cIdx} className="py-1.5 px-2">
                      {bit ? '1' : '0'}
                    </td>
                  ))}
                  <td
                    className={`py-1.5 px-2 font-bold ${
                      row.output
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {row.output ? '1' : '0'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
