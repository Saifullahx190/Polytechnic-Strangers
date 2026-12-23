import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowUpRight,
  Circle,
  Download,
  Eraser,
  Grid3X3,
  Lock,
  Minus,
  PenTool,
  Redo2,
  Square,
  Trash2,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import {
  SCHEMATIC_BG_HEX,
  SCHEMATIC_COLORS,
  SCHEMATIC_MAX_BATCH_OPS,
  SCHEMATIC_MAX_POINTS_PER_STROKE,
  compactStrokePoints,
  getSchematicColorHex,
  type SchematicColorId,
  type SchematicDeltaOp,
  type SchematicDeltaPacket,
  type SchematicElement,
  type SchematicToolId,
} from '../shared/blueprintSchematic';
import { triggerHaptic } from '../utils/haptics';

interface BlueprintSchematicCanvasProps {
  roomId: string;
  elements: readonly SchematicElement[];
  isP2pActive: boolean;
  isE2eeActive: boolean;
  disabled?: boolean;
  lang: UiLanguage;
  hapticsEnabled?: boolean;
  onEmitDelta: (packet: SchematicDeltaPacket) => void;
  onClose: () => void;
}

const TOOL_ITEMS: ReadonlyArray<{
  id: SchematicToolId;
  labelEn: string;
  labelBn: string;
}> = [
  { id: 'pen', labelEn: 'Pen', labelBn: 'কলম' },
  { id: 'line', labelEn: 'Line', labelBn: 'লাইন' },
  { id: 'rect', labelEn: 'Rect', labelBn: 'আয়ত' },
  { id: 'circle', labelEn: 'Circle', labelBn: 'বৃত্ত' },
  { id: 'arrow', labelEn: 'Arrow', labelBn: 'তীর' },
  { id: 'eraser', labelEn: 'Eraser', labelBn: 'ইরেজার' },
];

function renderToolIcon(id: SchematicToolId) {
  const cls = 'w-4 h-4 shrink-0';
  switch (id) {
    case 'pen':
      return <PenTool className={cls} aria-hidden="true" />;
    case 'line':
      return <Minus className={cls} aria-hidden="true" />;
    case 'rect':
      return <Square className={cls} aria-hidden="true" />;
    case 'circle':
      return <Circle className={cls} aria-hidden="true" />;
    case 'arrow':
      return <ArrowUpRight className={cls} aria-hidden="true" />;
    case 'eraser':
      return <Eraser className={cls} aria-hidden="true" />;
  }
}

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spacing = 24,
) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  for (let y = spacing; y < height; y += spacing) {
    for (let x = spacing; x < width; x += spacing) {
      ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
  }
  ctx.restore();
}

function drawSchematicElement(
  ctx: CanvasRenderingContext2D,
  el: SchematicElement,
  width: number,
  height: number,
  scaleFactor = 1,
) {
  if (el.points.length < 2) return;
  const strokeColor =
    el.tool === 'eraser' ? SCHEMATIC_BG_HEX : getSchematicColorHex(el.color);

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = el.width * scaleFactor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const toPx = (pt: [number, number]): [number, number] => [
    pt[0] * width,
    pt[1] * height,
  ];

  if (el.tool === 'pen' || el.tool === 'eraser') {
    const [x0, y0] = toPx(el.points[0]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    if (el.points.length === 2) {
      const [x1, y1] = toPx(el.points[1]);
      ctx.lineTo(x1, y1);
    } else {
      for (let i = 1; i < el.points.length - 1; i++) {
        const [cx, cy] = toPx(el.points[i]);
        const [nx, ny] = toPx(el.points[i + 1]);
        ctx.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
      }
      const [lx, ly] = toPx(el.points[el.points.length - 1]);
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const [x0, y0] = toPx(el.points[0]);
  const [x1, y1] = toPx(el.points[el.points.length - 1]);

  if (el.tool === 'line') {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  } else if (el.tool === 'rect') {
    ctx.beginPath();
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  } else if (el.tool === 'circle') {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const rx = Math.max(1, Math.abs(x1 - x0) / 2);
    const ry = Math.max(1, Math.abs(y1 - y0) / 2);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (el.tool === 'arrow') {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (len >= 6) {
      const angle = Math.atan2(dy, dx);
      const headLen = Math.min(18 * scaleFactor, Math.max(9 * scaleFactor, len * 0.22));
      const spread = Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(
        x1 - headLen * Math.cos(angle - spread),
        y1 - headLen * Math.sin(angle - spread),
      );
      ctx.moveTo(x1, y1);
      ctx.lineTo(
        x1 - headLen * Math.cos(angle + spread),
        y1 - headLen * Math.sin(angle + spread),
      );
      ctx.stroke();
    }
  }

  ctx.restore();
}

function createElementId(): string {
  return `sc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const BlueprintSchematicCanvas = memo(function BlueprintSchematicCanvas({
  roomId,
  elements,
  isP2pActive,
  isE2eeActive,
  disabled = false,
  lang,
  hapticsEnabled = false,
  onEmitDelta,
  onClose,
}: BlueprintSchematicCanvasProps) {
  const [tool, setTool] = useState<SchematicToolId>('pen');
  const [color, setColor] = useState<SchematicColorId>('emerald');
  const [dotGridOn, setDotGridOn] = useState<boolean>(true);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const elementsRef = useRef<readonly SchematicElement[]>(elements);
  const dotGridRef = useRef<boolean>(dotGridOn);
  const draftElementRef = useRef<SchematicElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const needsRenderRef = useRef<boolean>(true);

  const undoStackRef = useRef<SchematicElement[]>([]);
  const redoStackRef = useRef<SchematicElement[]>([]);
  const pendingOpsRef = useRef<SchematicDeltaOp[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const onEmitDeltaRef = useRef(onEmitDelta);

  elementsRef.current = elements;
  dotGridRef.current = dotGridOn;
  onEmitDeltaRef.current = onEmitDelta;

  const flushPendingOps = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (pendingOpsRef.current.length === 0) return;
    while (pendingOpsRef.current.length > 0) {
      const batch = pendingOpsRef.current.splice(0, SCHEMATIC_MAX_BATCH_OPS);
      onEmitDeltaRef.current({ v: 1, ops: batch });
    }
  }, []);

  const enqueueOp = useCallback(
    (op: SchematicDeltaOp, immediate = false) => {
      pendingOpsRef.current.push(op);
      if (immediate || pendingOpsRef.current.length >= SCHEMATIC_MAX_BATCH_OPS) {
        flushPendingOps();
        return;
      }
      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(flushPendingOps, 55);
      }
    },
    [flushPendingOps],
  );

  // Immediately clear local stacks, active strokes, and pending flush timers on room change or unmount
  useEffect(() => {
    draftElementRef.current = null;
    activePointerIdRef.current = null;
    undoStackRef.current = [];
    redoStackRef.current = [];
    pendingOpsRef.current = [];
    setUndoCount(0);
    setRedoCount(0);
    needsRenderRef.current = true;

    return () => {
      draftElementRef.current = null;
      activePointerIdRef.current = null;
      undoStackRef.current = [];
      redoStackRef.current = [];
      pendingOpsRef.current = [];
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [roomId]);

  const paintCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    if (cssWidth <= 0 || cssHeight <= 0) return;

    const targetW = Math.round(cssWidth * dpr);
    const targetH = Math.round(cssHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Calm dark-graphite CAD sheet fill
    ctx.fillStyle = SCHEMATIC_BG_HEX;
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    if (dotGridRef.current) {
      drawDotGrid(ctx, cssWidth, cssHeight, 24);
    }

    for (const el of elementsRef.current) {
      drawSchematicElement(ctx, el, cssWidth, cssHeight, 1);
    }

    if (draftElementRef.current) {
      drawSchematicElement(ctx, draftElementRef.current, cssWidth, cssHeight, 1);
    }

    ctx.restore();
  }, []);

  const scheduleRender = useCallback(() => {
    needsRenderRef.current = true;
  }, []);

  // Re-render whenever remote/local elements or grid toggle change
  useEffect(() => {
    scheduleRender();
  }, [elements, dotGridOn, scheduleRender]);

  // Dedicated 60fps requestAnimationFrame loop (dirty-flag gated so idle CPU is 0%)
  useEffect(() => {
    let active = true;
    const tick = () => {
      if (!active) return;
      if (needsRenderRef.current) {
        needsRenderRef.current = false;
        paintCanvas();
      }
      rafIdRef.current = window.requestAnimationFrame(tick);
    };
    rafIdRef.current = window.requestAnimationFrame(tick);

    const container = containerRef.current;
    const observer =
      typeof ResizeObserver !== 'undefined' && container
        ? new ResizeObserver(() => {
            needsRenderRef.current = true;
          })
        : null;
    if (observer && container) {
      observer.observe(container);
    }

    return () => {
      active = false;
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      observer?.disconnect();
    };
  }, [paintCanvas]);

  useEffect(() => {
    if (!exportToast) return;
    const timer = window.setTimeout(() => setExportToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [exportToast]);

  const getNormalizedPoint = (
    e: ReactPointerEvent<HTMLCanvasElement>,
  ): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    const strokeWidth = tool === 'eraser' ? 14 : 2.5;
    draftElementRef.current = {
      id: createElementId(),
      tool,
      color,
      width: strokeWidth,
      points: [pt, pt],
    };
    scheduleRender();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled || activePointerIdRef.current !== e.pointerId) return;
    const draft = draftElementRef.current;
    if (!draft) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (draft.tool === 'pen' || draft.tool === 'eraser') {
      const last = draft.points[draft.points.length - 1];
      const dist = Math.hypot(pt[0] - last[0], pt[1] - last[1]);
      if (dist < 0.004) return;
      if (draft.points.length < SCHEMATIC_MAX_POINTS_PER_STROKE * 2) {
        draft.points.push(pt);
      }
    } else {
      draft.points = [draft.points[0], pt];
    }
    scheduleRender();
  };

  const finalizeStroke = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release errors
    }

    const draft = draftElementRef.current;
    draftElementRef.current = null;
    if (!draft || draft.points.length < 2) {
      scheduleRender();
      return;
    }

    const compactedPoints =
      draft.tool === 'pen' || draft.tool === 'eraser'
        ? compactStrokePoints(draft.points, SCHEMATIC_MAX_POINTS_PER_STROKE)
        : ([draft.points[0], draft.points[draft.points.length - 1]] as [
            number,
            number,
          ][]);

    const finalized: SchematicElement = {
      ...draft,
      points: compactedPoints,
    };

    undoStackRef.current.push(finalized);
    if (undoStackRef.current.length > 60) {
      undoStackRef.current.shift();
    }
    redoStackRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(0);

    enqueueOp({ op: 'add', element: finalized }, false);
    scheduleRender();
  };

  const handleUndo = () => {
    if (disabled || undoStackRef.current.length === 0) return;
    triggerHaptic('tap', hapticsEnabled);
    const popped = undoStackRef.current.pop();
    if (!popped) return;
    redoStackRef.current.push(popped);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    enqueueOp({ op: 'remove', id: popped.id }, true);
  };

  const handleRedo = () => {
    if (disabled || redoStackRef.current.length === 0) return;
    triggerHaptic('tap', hapticsEnabled);
    const restored = redoStackRef.current.pop();
    if (!restored) return;
    undoStackRef.current.push(restored);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    enqueueOp({ op: 'add', element: restored }, true);
  };

  const handleClear = () => {
    if (disabled) return;
    triggerHaptic('tap', hapticsEnabled);
    undoStackRef.current = [];
    redoStackRef.current = [];
    setUndoCount(0);
    setRedoCount(0);
    enqueueOp({ op: 'clear' }, true);
  };

  const handleExportPng = () => {
    triggerHaptic('tap', hapticsEnabled);
    const exportCanvas = document.createElement('canvas');
    const outW = 1280;
    const outH = 800;
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    // Dark-graphite CAD backdrop
    ctx.fillStyle = SCHEMATIC_BG_HEX;
    ctx.fillRect(0, 0, outW, outH);

    if (dotGridOn) {
      drawDotGrid(ctx, outW, outH, 32);
    }

    // Subtle CAD outer hairline frame
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, outW - 36, outH - 36);

    const scaleFactor = 1.6;
    for (const el of elements) {
      drawSchematicElement(ctx, el, outW, outH, scaleFactor);
    }

    // Subtle Hind Siliguri-safe bottom-right corner watermark with generous padding
    ctx.save();
    ctx.font = '600 18px "Hind Siliguri", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(16, 185, 129, 0.72)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('polytechnicstrangers.bd', outW - 36, outH - 30);

    ctx.font = '500 14px "Hind Siliguri", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.textAlign = 'left';
    ctx.fillText(
      lang === 'bn'
        ? 'ব্লুপ্রিন্ট স্কেমেটিক ও চকবোর্ড'
        : 'Blueprint Schematic & Chalkboard',
      36,
      outH - 30,
    );
    ctx.restore();

    try {
      const dataUrl = exportCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `blueprint-schematic-${Date.now()}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportToast(
        lang === 'bn' ? 'স্কেমেটিক PNG সেভ হয়েছে' : 'Schematic PNG exported',
      );
    } catch {
      setExportToast(
        lang === 'bn' ? 'এক্সপোর্ট করা যায়নি' : 'Could not export PNG',
      );
    }
  };

  return (
    <section
      data-testid="blueprint-schematic-canvas"
      aria-label={
        lang === 'bn'
          ? 'ব্লুপ্রিন্ট স্কেমেটিক ও চকবোর্ড ক্যানভাস'
          : 'Blueprint Schematic and Chalkboard Canvas'
      }
      className="animate-bubble-in border-b border-white/[0.08] bg-[#0e131d] text-zinc-100 shrink-0"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2.5 space-y-2">
        {/* Compact CAD Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-semibold text-zinc-100 truncate leading-tight">
                {lang === 'bn'
                  ? 'ব্লুপ্রিন্ট স্কেমেটিক ও চকবোর্ড'
                  : 'Blueprint Schematic'}
              </h2>
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-400">
                {isP2pActive ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Zap className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                    P2P Direct
                  </span>
                ) : isE2eeActive ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    AES-256-GCM WS
                  </span>
                ) : (
                  <span>TLS WS</span>
                )}
                <span aria-hidden="true">·</span>
                <span>{elements.length} vec</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {exportToast && (
              <span
                role="status"
                className="hidden sm:inline text-[11px] font-medium text-emerald-400 mr-1"
              >
                {exportToast}
              </span>
            )}
            <button
              type="button"
              data-testid="schematic-export-btn"
              onClick={handleExportPng}
              aria-label={
                lang === 'bn' ? 'স্কেমেটিক PNG ডাউনলোড' : 'Export Schematic PNG'
              }
              title={
                lang === 'bn' ? 'স্কেমেটিক PNG সেভ' : 'Export Schematic PNG'
              }
              className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">PNG</span>
            </button>
            <button
              type="button"
              data-testid="schematic-close-btn"
              onClick={onClose}
              aria-label={lang === 'bn' ? 'ক্যানভাস বন্ধ করো' : 'Close schematic canvas'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Clean Compact Toolbar (>=44px mobile touch targets, zero clutter) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {/* Vector Tools */}
          <div
            role="group"
            aria-label="Drawing tools"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar"
          >
            {TOOL_ITEMS.map((item) => {
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`schematic-tool-${item.id}`}
                  aria-pressed={active}
                  aria-label={lang === 'bn' ? item.labelBn : item.labelEn}
                  title={lang === 'bn' ? item.labelBn : item.labelEn}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    setTool(item.id);
                  }}
                  className={`min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[36px] px-2 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'border-emerald-500/70 bg-emerald-500/18 text-emerald-300'
                      : 'border-white/[0.08] bg-[#141a26] hover:bg-white/[0.07] text-zinc-300'
                  }`}
                >
                  {renderToolIcon(item.id)}
                </button>
              );
            })}
          </div>

          {/* 5-Color Palette + Grid / Undo / Redo / Clear */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <div
              role="group"
              aria-label="Ink colors"
              className="flex items-center gap-1 pr-1 border-r border-white/[0.08]"
            >
              {SCHEMATIC_COLORS.map((c) => {
                const selected = color === c.id && tool !== 'eraser';
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`schematic-color-${c.id}`}
                    aria-pressed={selected}
                    aria-label={lang === 'bn' ? c.labelBn : c.labelEn}
                    title={lang === 'bn' ? c.labelBn : c.labelEn}
                    onClick={() => {
                      triggerHaptic('tap', hapticsEnabled);
                      setColor(c.id);
                      if (tool === 'eraser') setTool('pen');
                    }}
                    className={`min-h-[44px] min-w-[36px] sm:min-h-[34px] sm:min-w-[30px] rounded-lg flex items-center justify-center transition-transform cursor-pointer shrink-0 ${
                      selected
                        ? 'ring-2 ring-emerald-400/80 bg-white/[0.08]'
                        : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-white/25"
                      style={{ backgroundColor: c.hex }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="schematic-grid-toggle"
              aria-pressed={dotGridOn}
              aria-label={lang === 'bn' ? 'ডট গ্রিড টগল' : 'Toggle dot grid'}
              title={lang === 'bn' ? 'ডট গ্রিড' : 'Dot Grid'}
              onClick={() => {
                triggerHaptic('tap', hapticsEnabled);
                setDotGridOn((prev) => !prev);
              }}
              className={`min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                dotGridOn
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300'
                  : 'border-white/[0.08] bg-[#141a26] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Grid3X3 className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="schematic-undo-btn"
              disabled={disabled || undoCount === 0}
              onClick={handleUndo}
              aria-label={lang === 'bn' ? 'আনডু' : 'Undo'}
              title={lang === 'bn' ? 'আনডু' : 'Undo'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg border border-white/[0.08] bg-[#141a26] hover:bg-white/[0.08] text-zinc-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            >
              <Undo2 className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="schematic-redo-btn"
              disabled={disabled || redoCount === 0}
              onClick={handleRedo}
              aria-label={lang === 'bn' ? 'রিডু' : 'Redo'}
              title={lang === 'bn' ? 'রিডু' : 'Redo'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg border border-white/[0.08] bg-[#141a26] hover:bg-white/[0.08] text-zinc-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            >
              <Redo2 className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="schematic-clear-btn"
              disabled={disabled || elements.length === 0}
              onClick={handleClear}
              aria-label={lang === 'bn' ? 'বোর্ড পরিষ্কার করো' : 'Clear schematic'}
              title={lang === 'bn' ? 'ক্লিয়ার' : 'Clear'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg border border-white/[0.08] bg-[#141a26] hover:border-rose-500/45 hover:text-rose-300 text-zinc-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 60fps CAD Surface (`touch-action: none` strictly on canvas to block page scroll while drawing) */}
        <div
          ref={containerRef}
          className="relative w-full h-[220px] sm:h-[268px] rounded-xl overflow-hidden border border-white/[0.1] bg-[#0b0f17]"
        >
          <canvas
            ref={canvasRef}
            data-testid="schematic-drawing-surface"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finalizeStroke}
            onPointerCancel={finalizeStroke}
            className="block w-full h-full touch-none cursor-crosshair select-none"
          />
          {elements.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
              <p className="text-xs text-zinc-500 leading-relaxed max-w-xs">
                {lang === 'bn'
                  ? 'সার্কিট, ফ্লোচার্ট বা অ্যালগরিদম একসাথে আঁকো — P2P বা E2E এনক্রিপ্টেড সিঙ্ক চালু আছে।'
                  : 'Sketch circuits, flowcharts, or campus memes live together — synced via P2P or E2E WS.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

export default BlueprintSchematicCanvas;
