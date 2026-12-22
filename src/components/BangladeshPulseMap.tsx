import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Globe2, Radio } from 'lucide-react';
import {
  BANGLADESH_DIVISIONS,
  computeDivisionPulse,
  type BangladeshDivisionId,
  type DivisionPreference,
  type DivisionPulseItem,
} from '../shared/divisions.ts';
import type { UiLanguage } from '../shared/i18n.ts';

interface BangladeshPulseMapProps {
  lang: UiLanguage;
  divisionPulse?: DivisionPulseItem[];
  activeDivisionFilter: DivisionPreference;
  onSelectDivisionMatch: (division: BangladeshDivisionId) => void;
  onClearDivisionFilter: () => void;
}

export default function BangladeshPulseMap({
  lang,
  divisionPulse,
  activeDivisionFilter,
  onSelectDivisionMatch,
  onClearDivisionFilter,
}: BangladeshPulseMapProps) {
  const isBn = lang === 'bn';
  const [collapsed, setCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<BangladeshDivisionId>(
    activeDivisionFilter !== 'any' ? activeDivisionFilter : 'dhaka',
  );

  const pulseById = useMemo(() => {
    const list =
      divisionPulse && divisionPulse.length === BANGLADESH_DIVISIONS.length
        ? divisionPulse
        : computeDivisionPulse([]);
    return new Map<BangladeshDivisionId, DivisionPulseItem>(
      list.map((item) => [item.id, item]),
    );
  }, [divisionPulse]);

  const totalTaggedOnline = useMemo(() => {
    let sum = 0;
    for (const item of pulseById.values()) {
      sum += item.onlineCount;
    }
    return sum;
  }, [pulseById]);

  const selectedMeta =
    BANGLADESH_DIVISIONS.find((d) => d.id === selectedId) ?? BANGLADESH_DIVISIONS[0];
  const selectedPulse = pulseById.get(selectedMeta.id) ?? {
    id: selectedMeta.id,
    nameEn: selectedMeta.nameEn,
    nameBn: selectedMeta.nameBn,
    onlineCount: 0,
    activeCampusCount: 0,
    directoryCampusCount: selectedMeta.directoryCampusCount,
    intensity: 0,
  };

  const isSelectedActiveFilter = activeDivisionFilter === selectedMeta.id;

  return (
    <section
      data-testid="bd-pulse-map-card"
      aria-label={
        isBn
          ? 'বাংলাদেশ ৮-বিভাগ পলিটেকনিক পালস ম্যাপ'
          : 'Bangladesh 8-Division Polytechnic Pulse Map'
      }
      className="rounded-2xl border border-zinc-200/80 bg-white/95 p-4 transition-colors dark:border-white/[0.08] dark:bg-[#12161f]"
    >
      {/* Header row with collapsible control for tiny viewports */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Compass
              className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h2 className="truncate font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {isBn
                ? 'বাংলাদেশ ৮-বিভাগ পালস ম্যাপ'
                : 'Bangladesh 8-Division Pulse Map'}
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            {isBn
              ? 'যেকোনো বিভাগে ট্যাপ করে আঞ্চলিক বা সারা দেশে ম্যাচ করো'
              : 'Tap any division to inspect live activity or match regionally'}
          </p>
        </div>

        <button
          type="button"
          data-testid="bd-map-collapse-btn"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-stone-50 text-zinc-600 transition-colors hover:border-emerald-500/40 hover:text-emerald-700 dark:border-white/[0.08] dark:bg-[#191e2a] dark:text-zinc-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300 sm:min-h-[34px] sm:min-w-[34px] cursor-pointer"
          title={collapsed ? (isBn ? 'ম্যাপ খোলো' : 'Expand map') : (isBn ? 'সংক্ষিপ্ত করো' : 'Collapse map')}
        >
          {collapsed ? (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-3 flex flex-col gap-3">
          {/* Pure Inline SVG Engineering Blueprint Map (0 KB external map libs) */}
          <div className="relative overflow-hidden rounded-xl border border-zinc-200/90 bg-stone-950/[0.03] p-2.5 dark:border-white/[0.08] dark:bg-[#0b0e14]">
            <div className="mb-1 flex items-center justify-between px-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-emerald-400/80">
              <span>BD-BTEB · 8 DIV</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Radio className="h-3 w-3 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
                {totalTaggedOnline > 0
                  ? `${totalTaggedOnline} ${isBn ? 'ট্যাগড' : 'live'}`
                  : isBn
                    ? 'লাইভ পালস'
                    : 'Live Pulse'}
              </span>
            </div>

            <svg
              viewBox="0 0 360 440"
              role="img"
              aria-label={
                isBn
                  ? 'বাংলাদেশের ৮টি বিভাগের ইন্টারঅ্যাক্টিভ ব্লুপ্রিন্ট ম্যাপ'
                  : 'Interactive Engineering Blueprint map of all 8 divisions of Bangladesh'
              }
              className="mx-auto block h-auto w-full max-w-[270px] select-none"
            >
              <defs>
                <pattern
                  id="bd-blueprint-grid"
                  width="24"
                  height="24"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 24 0 L 0 0 0 24"
                    fill="none"
                    className="stroke-slate-300/60 dark:stroke-teal-400/10"
                    strokeWidth="0.7"
                  />
                </pattern>
                <radialGradient id="bd-beacon-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Blueprint Technical Grid */}
              <rect
                x="4"
                y="4"
                width="352"
                height="432"
                rx="12"
                fill="url(#bd-blueprint-grid)"
                className="stroke-slate-300/70 dark:stroke-teal-500/20"
                strokeWidth="1"
              />

              {/* Subtle technical coordinate ticks */}
              <text
                x="14"
                y="20"
                className="fill-slate-400 font-mono text-[8px] dark:fill-slate-500"
              >
                26°N
              </text>
              <text
                x="14"
                y="426"
                className="fill-slate-400 font-mono text-[8px] dark:fill-slate-500"
              >
                20°N · BAY OF BENGAL
              </text>

              {/* 8 Interactive Division Polygons */}
              {BANGLADESH_DIVISIONS.map((div) => {
                const stat = pulseById.get(div.id);
                const online = stat?.onlineCount ?? 0;
                const intensity = stat?.intensity ?? 0;
                const isSelected = selectedId === div.id;
                const isFilterMatch = activeDivisionFilter === div.id;
                const beaconBaseRadius = 4 + intensity * 6;
                const pulseRingRadius = 9 + intensity * 12;

                return (
                  <g
                    key={div.id}
                    data-testid={`bd-div-${div.id}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${div.nameEn} (${div.nameBn}) — ${online} online`}
                    onClick={() => setSelectedId(div.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(div.id);
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <path
                      d={div.svgPath}
                      strokeLinejoin="round"
                      strokeWidth={isSelected || isFilterMatch ? 2.1 : 1.15}
                      className={
                        isSelected
                          ? 'fill-teal-500/25 stroke-teal-600 transition-colors dark:fill-teal-400/25 dark:stroke-teal-300'
                          : isFilterMatch
                            ? 'fill-cyan-500/20 stroke-cyan-500 transition-colors dark:fill-cyan-400/20 dark:stroke-cyan-300'
                            : online > 0
                              ? 'fill-teal-500/12 stroke-teal-600/60 transition-colors hover:fill-teal-500/20 dark:fill-teal-400/12 dark:stroke-teal-400/50 dark:hover:fill-teal-400/20'
                              : 'fill-slate-200/65 stroke-slate-400/70 transition-colors hover:fill-teal-500/15 dark:fill-slate-800/75 dark:stroke-slate-600/80 dark:hover:fill-teal-500/15'
                      }
                    />

                    {/* GPU-animated pulse beacon ring (transform + opacity only) */}
                    {(online > 0 || isSelected) && (
                      <circle
                        cx={div.cx}
                        cy={div.cy}
                        r={pulseRingRadius}
                        className="animate-map-beacon fill-none stroke-teal-500 dark:stroke-teal-300"
                        strokeWidth={isSelected ? 1.6 : 1.2}
                        style={{
                          animationDelay: `${(BANGLADESH_DIVISIONS.indexOf(div) % 4) * 0.45}s`,
                        }}
                      />
                    )}

                    {/* Ambient soft glow */}
                    <circle
                      cx={div.cx}
                      cy={div.cy}
                      r={beaconBaseRadius + 6}
                      fill="url(#bd-beacon-glow)"
                      opacity={online > 0 ? 0.45 + intensity * 0.45 : isSelected ? 0.35 : 0.14}
                    />

                    {/* Beacon core dot */}
                    <circle
                      cx={div.cx}
                      cy={div.cy}
                      r={isSelected ? 5 : online > 0 ? 4.2 : 3}
                      className={
                        isSelected
                          ? 'fill-teal-600 stroke-white dark:fill-teal-300 dark:stroke-slate-950'
                          : online > 0
                            ? 'fill-emerald-500 stroke-white dark:fill-emerald-400 dark:stroke-slate-950'
                            : 'fill-slate-400 stroke-white dark:fill-slate-500 dark:stroke-slate-950'
                      }
                      strokeWidth="1.4"
                    />

                    {/* Compact division short code */}
                    <text
                      x={div.labelX}
                      y={div.labelY}
                      textAnchor="middle"
                      className={
                        isSelected
                          ? 'pointer-events-none fill-slate-900 font-mono text-[9.5px] font-bold dark:fill-teal-200'
                          : 'pointer-events-none fill-slate-600 font-mono text-[8.5px] font-semibold dark:fill-slate-300'
                      }
                    >
                      {div.shortEn}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Quick-tap 8 division buttons — clean 2-col layout so full division names never truncate */}
          <div className="grid grid-cols-2 gap-1.5">
            {BANGLADESH_DIVISIONS.map((div) => {
              const stat = pulseById.get(div.id);
              const online = stat?.onlineCount ?? 0;
              const isSelected = selectedId === div.id;
              return (
                <button
                  key={div.id}
                  type="button"
                  data-testid={`bd-div-chip-${div.id}`}
                  onClick={() => setSelectedId(div.id)}
                  className={`flex min-h-[38px] items-center justify-between gap-1 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-teal-500 bg-teal-500/12 text-teal-800 dark:border-teal-400/60 dark:bg-teal-500/15 dark:text-teal-200'
                      : 'border-slate-200/80 bg-slate-50/70 text-slate-600 hover:border-teal-500/40 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300'
                  }`}
                >
                  <span className="truncate">
                    {isBn ? div.nameBn : div.nameEn}
                  </span>
                  {online > 0 && (
                    <span className="shrink-0 font-mono text-[10px] text-emerald-600 tabular-nums dark:text-emerald-400">
                      {online}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Full-Width Selected Division Blueprint Detail Card */}
          <div
            data-testid="bd-division-detail"
            className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  {isBn ? 'নির্বাচিত বিভাগ' : 'Selected Division'}
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {isBn
                    ? `${selectedMeta.nameBn} বিভাগ`
                    : `${selectedMeta.nameEn} Division`}
                </h3>
              </div>
              {isSelectedActiveFilter && (
                <span className="shrink-0 rounded-md bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                  {isBn ? 'ফিল্টার চালু' : 'Active'}
                </span>
              )}
            </div>

            {/* Clean unboxed 3-metric telemetry row */}
            <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-slate-200/80 py-2 dark:border-slate-800">
              <div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-white">
                  {selectedPulse.onlineCount}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isBn ? 'অনলাইন' : 'Live Students'}
                </div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-teal-700 tabular-nums dark:text-teal-300">
                  {selectedPulse.activeCampusCount}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isBn ? 'সক্রিয় ক্যাম্পাস' : 'Active Campuses'}
                </div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-slate-700 tabular-nums dark:text-slate-200">
                  {selectedPulse.directoryCampusCount}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isBn ? 'তালিকাভুক্ত' : 'Listed Polys'}
                </div>
              </div>
            </div>

            {/* 1-Tap Match from [Division] CTA (>=44px mobile touch target) */}
            <div className="mt-3 flex flex-col gap-1.5 sm:flex-row">
              <button
                type="button"
                data-testid="map-match-division-btn"
                onClick={() => onSelectDivisionMatch(selectedMeta.id)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-teal-500 active:scale-[0.99] cursor-pointer dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isBn
                    ? `${selectedMeta.nameBn} বিভাগ থেকে ম্যাচ করো`
                    : `Match from ${selectedMeta.nameEn}`}
                </span>
              </button>

              {activeDivisionFilter !== 'any' && (
                <button
                  type="button"
                  data-testid="map-clear-division-btn"
                  onClick={onClearDivisionFilter}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isBn ? 'সারা বাংলাদেশ' : 'Nationwide'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
