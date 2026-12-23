import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Globe2,
  Radio,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  BANGLADESH_DIVISIONS,
  normalizeDivisionPulseList,
  type BangladeshDivisionId,
  type DivisionActivityTier,
  type DivisionMeta,
  type DivisionPreference,
  type DivisionPulseItem,
} from '../shared/divisions.ts';
import type { UiLanguage } from '../shared/i18n.ts';

interface BangladeshPulseMapProps {
  lang: UiLanguage;
  divisionPulse?: DivisionPulseItem[];
  activeDivisionFilter: DivisionPreference;
  onSelectDivisionMatch: (division: BangladeshDivisionId) => void;
  /** Optional 1-tap instant match callback (pre-selects division and launches matchmaking) */
  onStartDivisionMatch?: (division: BangladeshDivisionId) => void;
  onClearDivisionFilter: () => void;
}

const TIER_COPY: Record<
  DivisionActivityTier,
  { en: string; bn: string; dotClass: string; badgeClass: string }
> = {
  quiet: {
    en: 'Quiet',
    bn: 'শান্ত',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
    badgeClass:
      'border-slate-200/90 bg-slate-100/90 text-slate-600 dark:border-white/[0.08] dark:bg-[#191e2a] dark:text-slate-400',
  },
  active: {
    en: 'Active',
    bn: 'সক্রিয়',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  buzzing: {
    en: 'Buzzing',
    bn: 'জমজমাট',
    dotClass: 'bg-emerald-400',
    badgeClass:
      'border-emerald-500/45 bg-emerald-500/18 text-emerald-800 dark:border-emerald-300/45 dark:bg-emerald-400/20 dark:text-emerald-200',
  },
};

interface DivisionPolygonProps {
  div: DivisionMeta;
  index: number;
  onlineCount: number;
  intensity: number;
  tier: DivisionActivityTier;
  isInspected: boolean;
  isFilterMatch: boolean;
  onSelect: (id: BangladeshDivisionId) => void;
  onHover: (id: BangladeshDivisionId | null) => void;
}

const DivisionPolygon = memo(function DivisionPolygon({
  div,
  index,
  onlineCount,
  intensity,
  tier,
  isInspected,
  isFilterMatch,
  onSelect,
  onHover,
}: DivisionPolygonProps) {
  const isBuzzing = tier === 'buzzing';
  const isActive = tier === 'active';
  const beaconBaseRadius = 3.5 + intensity * 5;
  const pulseRingRadius = isBuzzing ? 15 + intensity * 6 : 10 + intensity * 6;

  const pathClass = isInspected
    ? 'fill-emerald-500/26 stroke-emerald-600 transition-colors duration-200 dark:fill-emerald-400/28 dark:stroke-emerald-300'
    : isFilterMatch
      ? 'fill-emerald-500/20 stroke-emerald-500 transition-colors duration-200 dark:fill-emerald-400/22 dark:stroke-emerald-400'
      : isBuzzing
        ? 'fill-emerald-500/22 stroke-emerald-500/85 transition-colors duration-200 hover:fill-emerald-500/30 dark:fill-emerald-400/24 dark:stroke-emerald-300/85 dark:hover:fill-emerald-400/32'
        : isActive
          ? 'fill-emerald-500/12 stroke-emerald-600/55 transition-colors duration-200 hover:fill-emerald-500/20 dark:fill-emerald-500/13 dark:stroke-emerald-400/55 dark:hover:fill-emerald-400/22'
          : 'fill-slate-200/70 stroke-slate-400/65 transition-colors duration-200 hover:fill-emerald-500/12 hover:stroke-emerald-500/50 dark:fill-[#191e2a] dark:stroke-white/[0.14] dark:hover:fill-emerald-500/12 dark:hover:stroke-emerald-400/45';

  return (
    <g
      data-testid={`bd-div-${div.id}`}
      data-activity-tier={tier}
      role="button"
      tabIndex={0}
      aria-pressed={isInspected}
      aria-label={`${div.nameEn} (${div.nameBn}) — ${onlineCount} live, ${tier}`}
      onClick={() => onSelect(div.id)}
      onMouseEnter={() => onHover(div.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onSelect(div.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(div.id);
        } else if (e.key === 'Escape') {
          onHover(null);
        }
      }}
      className="cursor-pointer outline-none"
    >
      <path
        d={div.svgPath}
        strokeLinejoin="round"
        strokeWidth={isInspected || isFilterMatch ? 2.1 : isBuzzing ? 1.5 : 1.1}
        className={pathClass}
      />

      {/* GPU-only sonar pulse ring (transform + opacity strictly for active/buzzing divisions) */}
      {(isActive || isBuzzing) && (
        <circle
          cx={div.cx}
          cy={div.cy}
          r={pulseRingRadius}
          className="animate-map-beacon fill-none stroke-emerald-500 dark:stroke-emerald-400"
          strokeWidth={isBuzzing ? 1.5 : 1.15}
          style={{
            animationDelay: `${(index % 4) * 0.45}s`,
          }}
        />
      )}

      {/* Secondary harmonic sonar ring strictly for buzzing divisions */}
      {isBuzzing && (
        <circle
          cx={div.cx}
          cy={div.cy}
          r={pulseRingRadius + 7}
          className="animate-map-beacon fill-none stroke-emerald-400/70 dark:stroke-emerald-300/65"
          strokeWidth="1"
          style={{
            animationDelay: `${((index % 4) * 0.45 + 0.9).toFixed(2)}s`,
          }}
        />
      )}

      {/* Subtle density glow */}
      {(isActive || isBuzzing || isInspected) && (
        <circle
          cx={div.cx}
          cy={div.cy}
          r={beaconBaseRadius + (isBuzzing ? 9 : 6)}
          fill="url(#bd-beacon-glow)"
          opacity={isBuzzing ? 0.85 : isActive ? 0.55 : 0.32}
        />
      )}

      {/* Beacon core dot */}
      <circle
        cx={div.cx}
        cy={div.cy}
        r={isInspected ? 4.8 : isBuzzing ? 4.4 : isActive ? 3.8 : 2.8}
        className={
          isInspected
            ? 'fill-emerald-600 stroke-white dark:fill-emerald-300 dark:stroke-[#0b0e14]'
            : isBuzzing || isActive
              ? 'fill-emerald-500 stroke-white dark:fill-emerald-400 dark:stroke-[#0b0e14]'
              : 'fill-slate-400 stroke-white dark:fill-slate-500 dark:stroke-[#0b0e14]'
        }
        strokeWidth="1.35"
      />

      {/* Compact monospace division code */}
      <text
        x={div.labelX}
        y={div.labelY}
        textAnchor="middle"
        className={
          isInspected
            ? 'pointer-events-none fill-slate-950 font-mono text-[9.5px] font-bold dark:fill-emerald-200'
            : isBuzzing || isActive
              ? 'pointer-events-none fill-slate-800 font-mono text-[8.5px] font-semibold dark:fill-emerald-300/90'
              : 'pointer-events-none fill-slate-500 font-mono text-[8.5px] font-medium dark:fill-slate-400'
        }
      >
        {div.shortEn}
      </text>
    </g>
  );
});

const BangladeshPulseMap: React.FC<BangladeshPulseMapProps> = memo(
  function BangladeshPulseMap({
    lang,
    divisionPulse,
    activeDivisionFilter,
    onSelectDivisionMatch,
    onStartDivisionMatch,
    onClearDivisionFilter,
  }) {
    const isBn = lang === 'bn';
    const [collapsed, setCollapsed] = useState(false);
    const [selectedId, setSelectedId] = useState<BangladeshDivisionId>(
      activeDivisionFilter !== 'any' ? activeDivisionFilter : 'dhaka',
    );
    const [hoveredId, setHoveredId] = useState<BangladeshDivisionId | null>(null);

    useEffect(() => {
      if (activeDivisionFilter !== 'any') {
        setSelectedId(activeDivisionFilter);
      }
    }, [activeDivisionFilter]);

    const normalizedList = useMemo(
      () => normalizeDivisionPulseList(divisionPulse),
      [divisionPulse],
    );

    const pulseById = useMemo(
      () =>
        new Map<BangladeshDivisionId, DivisionPulseItem>(
          normalizedList.map((item) => [item.id, item]),
        ),
      [normalizedList],
    );

    const { totalTaggedOnline, buzzingCount } = useMemo(() => {
      let sum = 0;
      let buzzing = 0;
      for (const item of normalizedList) {
        sum += item.onlineCount;
        if (item.activityTier === 'buzzing') buzzing += 1;
      }
      return { totalTaggedOnline: sum, buzzingCount: buzzing };
    }, [normalizedList]);

    const inspectedId = hoveredId ?? selectedId;
    const inspectedMeta = useMemo(
      () =>
        BANGLADESH_DIVISIONS.find((d) => d.id === inspectedId) ??
        BANGLADESH_DIVISIONS[0],
      [inspectedId],
    );

    const inspectedPulse = pulseById.get(inspectedMeta.id) ?? {
      id: inspectedMeta.id,
      nameEn: inspectedMeta.nameEn,
      nameBn: inspectedMeta.nameBn,
      onlineCount: 0,
      activeCampusCount: 0,
      directoryCampusCount: inspectedMeta.directoryCampusCount,
      intensity: 0,
      activityTier: 'quiet' as DivisionActivityTier,
    };

    const tierInfo = TIER_COPY[inspectedPulse.activityTier];
    const isInspectedActiveFilter = activeDivisionFilter === inspectedMeta.id;

    const handleSelectDivision = useCallback((id: BangladeshDivisionId) => {
      setSelectedId(id);
    }, []);

    const handleHoverDivision = useCallback(
      (id: BangladeshDivisionId | null) => {
        setHoveredId(id);
      },
      [],
    );

    const handleMatchNow = useCallback(() => {
      if (onStartDivisionMatch) {
        onStartDivisionMatch(inspectedMeta.id);
      } else {
        onSelectDivisionMatch(inspectedMeta.id);
      }
    }, [inspectedMeta.id, onSelectDivisionMatch, onStartDivisionMatch]);

    return (
      <section
        data-testid="bd-pulse-map-card"
        aria-label={
          isBn
            ? 'বাংলাদেশ ক্যাম্পাস পালস রাডার'
            : 'Bangladesh Campus Pulse Radar'
        }
        onKeyDown={(e) => {
          if (e.key === 'Escape' && hoveredId) {
            setHoveredId(null);
          }
        }}
        className="rounded-2xl border border-zinc-200/80 bg-white/95 p-4 transition-colors dark:border-white/[0.08] dark:bg-[#12161f]"
      >
        {/* Header Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Compass
                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <h2 className="truncate font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {isBn ? 'ক্যাম্পাস পালস রাডার (৮ বিভাগ)' : 'Campus Pulse Radar'}
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {isBn
                ? 'বিভাগ সিলেক্ট করে ১-ট্যাপে আঞ্চলিক ম্যাচ শুরু করো'
                : 'Inspect live division activity & 1-tap regional match'}
            </p>
          </div>

          <button
            type="button"
            data-testid="bd-map-collapse-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            className="micro-spring inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-stone-50 text-zinc-600 transition-colors hover:border-emerald-500/40 hover:text-emerald-700 dark:border-white/[0.08] dark:bg-[#191e2a] dark:text-zinc-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300 sm:min-h-[34px] sm:min-w-[34px] cursor-pointer"
            title={
              collapsed
                ? isBn
                  ? 'রাডার খোলো'
                  : 'Expand radar'
                : isBn
                  ? 'সংক্ষিপ্ত করো'
                  : 'Collapse radar'
            }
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
            {/* Inline SVG Blueprint Campus Pulse Radar (0 KB external map libraries) */}
            <div className="relative overflow-hidden rounded-xl border border-zinc-200/90 bg-stone-950/[0.03] p-2.5 dark:border-white/[0.08] dark:bg-[#0b0e14]">
              <div className="mb-1.5 flex items-center justify-between gap-2 px-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-emerald-400/80">
                <span>BD-OS · 8 DIV RADAR</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Radio
                    className="h-3 w-3 text-emerald-500 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  {totalTaggedOnline > 0
                    ? `${totalTaggedOnline} ${isBn ? 'সক্রিয়' : 'live'}`
                    : isBn
                      ? 'লাইভ পালস'
                      : 'Live Pulse'}
                  {buzzingCount > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-300">
                      · {buzzingCount} {isBn ? 'জমজমাট' : 'hot'}
                    </span>
                  )}
                </span>
              </div>

              <svg
                viewBox="0 0 360 440"
                role="img"
                aria-label={
                  isBn
                    ? 'বাংলাদেশের ৮টি বিভাগের ইন্টারঅ্যাক্টিভ ক্যাম্পাস পালস রাডার'
                    : 'Interactive Blueprint Campus Pulse Radar of all 8 divisions of Bangladesh'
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
                      className="stroke-slate-300/60 dark:stroke-emerald-400/10"
                      strokeWidth="0.7"
                    />
                  </pattern>
                  <radialGradient id="bd-beacon-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.82" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Blueprint Drafting Frame */}
                <rect
                  x="4"
                  y="4"
                  width="352"
                  height="432"
                  rx="12"
                  fill="url(#bd-blueprint-grid)"
                  className="stroke-slate-300/75 dark:stroke-emerald-500/20"
                  strokeWidth="1"
                />

                {/* Subtle Blueprint Radar Range Contours (static, 0 cost) */}
                <circle
                  cx="198"
                  cy="210"
                  r="86"
                  fill="none"
                  className="stroke-emerald-500/12 dark:stroke-emerald-400/10"
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                />
                <circle
                  cx="198"
                  cy="210"
                  r="156"
                  fill="none"
                  className="stroke-emerald-500/10 dark:stroke-emerald-400/8"
                  strokeWidth="0.8"
                  strokeDasharray="3 5"
                />

                {/* Coordinate Ticks */}
                <text
                  x="14"
                  y="20"
                  className="fill-slate-400 font-mono text-[8px] dark:fill-slate-500"
                >
                  26°N · 88°E
                </text>
                <text
                  x="14"
                  y="426"
                  className="fill-slate-400 font-mono text-[8px] dark:fill-slate-500"
                >
                  20°N · BAY OF BENGAL
                </text>

                {/* Memoized 8 Interactive Division Polygons */}
                {BANGLADESH_DIVISIONS.map((div, index) => {
                  const stat = pulseById.get(div.id);
                  return (
                    <DivisionPolygon
                      key={div.id}
                      div={div}
                      index={index}
                      onlineCount={stat?.onlineCount ?? 0}
                      intensity={stat?.intensity ?? 0}
                      tier={stat?.activityTier ?? 'quiet'}
                      isInspected={inspectedId === div.id}
                      isFilterMatch={activeDivisionFilter === div.id}
                      onSelect={handleSelectDivision}
                      onHover={handleHoverDivision}
                    />
                  );
                })}
              </svg>

              {/* Compact Restrained Activity Tier Legend */}
              <div className="mt-1.5 flex items-center justify-center gap-4 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {(['quiet', 'active', 'buzzing'] as const).map((tierKey) => (
                  <span key={tierKey} className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${TIER_COPY[tierKey].dotClass}`}
                      aria-hidden="true"
                    />
                    <span>{isBn ? TIER_COPY[tierKey].bn : TIER_COPY[tierKey].en}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* All BD vs. Division Quick-Switch Strip (>=44px touch targets for 320px+ mobile) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                  {isBn ? 'দ্রুত বিভাগ পরিবর্তন' : 'Quick-Switch Region'}
                </span>
                <button
                  type="button"
                  data-testid="bd-quick-all-btn"
                  onClick={onClearDivisionFilter}
                  aria-pressed={activeDivisionFilter === 'any'}
                  className={`micro-spring inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    activeDivisionFilter === 'any'
                      ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/55 dark:bg-emerald-500/15 dark:text-emerald-200'
                      : 'border-zinc-200 bg-stone-50 text-zinc-600 hover:border-emerald-500/40 dark:border-white/[0.08] dark:bg-[#191e2a] dark:text-zinc-300'
                  }`}
                >
                  <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isBn ? 'সারা বাংলাদেশ' : 'All BD'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {BANGLADESH_DIVISIONS.map((div) => {
                  const stat = pulseById.get(div.id);
                  const online = stat?.onlineCount ?? 0;
                  const tier = stat?.activityTier ?? 'quiet';
                  const isSelected = inspectedId === div.id;
                  const isFilter = activeDivisionFilter === div.id;

                  return (
                    <button
                      key={div.id}
                      type="button"
                      data-testid={`bd-div-chip-${div.id}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectDivision(div.id)}
                      className={`micro-spring flex min-h-[44px] sm:min-h-[38px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected || isFilter
                          ? 'border-emerald-500/65 bg-emerald-500/12 text-emerald-900 dark:border-emerald-400/60 dark:bg-emerald-500/15 dark:text-emerald-200'
                          : 'border-zinc-200/85 bg-stone-50/80 text-zinc-700 hover:border-emerald-500/40 dark:border-white/[0.08] dark:bg-[#191e2a]/85 dark:text-zinc-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${TIER_COPY[tier].dotClass}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {isBn ? div.nameBn : div.nameEn}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-mono text-[10.5px] tabular-nums ${
                          online > 0
                            ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {online}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Bilingual Division Spotlight Card */}
            <div
              data-testid="bd-division-detail"
              className="rounded-xl border border-zinc-200/90 bg-stone-50/85 p-3 dark:border-white/[0.08] dark:bg-[#0b0e14]/90"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {isBn ? 'রাডার স্পটলাইট' : 'Radar Spotlight'} · {inspectedMeta.shortEn}
                  </div>
                  <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                    {isBn
                      ? `${inspectedMeta.nameBn} বিভাগ`
                      : `${inspectedMeta.nameEn} Division`}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    data-testid="bd-division-tier-badge"
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${tierInfo.badgeClass}`}
                  >
                    {inspectedPulse.activityTier === 'buzzing' ? (
                      <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${tierInfo.dotClass}`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{isBn ? tierInfo.bn : tierInfo.en}</span>
                  </span>

                  {isInspectedActiveFilter && (
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      {isBn ? 'ফিল্টার চালু' : 'Active'}
                    </span>
                  )}
                </div>
              </div>

              {/* Clean 3-metric telemetry row */}
              <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-zinc-200/80 py-2 dark:border-white/[0.08]">
                <div>
                  <div className="font-mono text-base font-bold text-zinc-900 tabular-nums dark:text-white">
                    {inspectedPulse.onlineCount}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isBn ? 'অনলাইন পালস' : 'Live Pulse'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {inspectedPulse.activeCampusCount}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isBn ? 'সক্রিয় ক্যাম্পাস' : 'Active Polys'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-base font-bold text-zinc-700 tabular-nums dark:text-zinc-200">
                    {inspectedPulse.directoryCampusCount}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isBn ? 'সরকারি ও বেসরকারি' : 'Listed Polys'}
                  </div>
                </div>
              </div>

              {/* 1-Tap Match in [Division] CTA (>=44px touch target) */}
              <div className="mt-3 flex flex-col gap-1.5 sm:flex-row">
                <button
                  type="button"
                  data-testid="map-match-division-btn"
                  onClick={handleMatchNow}
                  className="micro-spring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                >
                  <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isBn
                      ? `${inspectedMeta.nameBn} বিভাগে ম্যাচ শুরু করো`
                      : `Match in ${inspectedMeta.nameEn}`}
                  </span>
                </button>

                {activeDivisionFilter !== 'any' && (
                  <button
                    type="button"
                    data-testid="map-clear-division-btn"
                    onClick={onClearDivisionFilter}
                    className="micro-spring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 cursor-pointer dark:border-white/[0.1] dark:bg-[#191e2a] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                  >
                    <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isBn ? 'সারা বাংলাদেশ' : 'All BD'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  },
);

export default BangladeshPulseMap;
