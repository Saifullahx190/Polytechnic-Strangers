import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Trash2, X, Zap } from 'lucide-react';
import {
  SKETCH_COLORS,
  getSketchColorHex,
  type SketchColorId,
  type SketchStroke,
} from '../shared/sketchpad';
import { getUiStrings, type UiLanguage } from '../shared/i18n';

interface BlueprintSketchpadProps {
  strokes: SketchStroke[];
  disabled: boolean;
  lang: UiLanguage;
  readOnly?: boolean;
  isP2pActive?: boolean;
  remoteCursor?: { x: number; y: number } | null;
  embedded?: boolean;
  placeholderText?: string;
  onEmitStroke: (stroke: SketchStroke) => void;
  onEmitCursor?: (cursor: { x: number; y: number } | null) => void;
  onClearBoard: () => void;
  onClose?: () => void;
}

function drawStrokeOnCtx(
  ctx: CanvasRenderingContext2D,
  stroke: { color: SketchColorId; width: number; points: [number, number][] },
  width: number,
  height: number,
) {
  if (stroke.points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = getSketchColorHex(stroke.color);
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = getSketchColorHex(stroke.color);
  ctx.shadowBlur = 4;

  ctx.beginPath();
  ctx.moveTo(stroke.points[0][0] * width, stroke.points[0][1] * height);
  for (let i = 1; i < stroke.points.length; i++) {
    ctx.lineTo(stroke.points[i][0] * width, stroke.points[i][1] * height);
  }
  ctx.stroke();
  ctx.restore();
}

export const BlueprintSketchpad: React.FC<BlueprintSketchpadProps> = ({
  strokes,
  disabled,
  lang,
  readOnly = false,
  isP2pActive = false,
  remoteCursor = null,
  embedded = false,
  placeholderText,
  onEmitStroke,
  onEmitCursor,
  onClearBoard,
  onClose,
}) => {
  const s = getUiStrings(lang);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedColor, setSelectedColor] = useState<SketchColorId>('cyan');
  const [canvasSize, setCanvasSize] = useState({ width: 320, height: 180 });

  const isDrawingRef = useRef(false);
  const activePointsRef = useRef<[number, number][]>([]);
  const lastFlushAtRef = useRef(0);
  const lastCursorAtRef = useRef(0);
  const strokeSeqRef = useRef(0);

  const canDraw = !disabled && !readOnly;

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvasSize;
    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    for (const stroke of strokes) {
      drawStrokeOnCtx(ctx, stroke, width, height);
    }

    if (activePointsRef.current.length >= 2) {
      drawStrokeOnCtx(
        ctx,
        { color: selectedColor, width: 2.6, points: activePointsRef.current },
        width,
        height,
      );
    }
  }, [canvasSize, selectedColor, strokes]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    redraw();
  }, [redraw]);

  // Release canvas backing store and drawing refs on unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      isDrawingRef.current = false;
      activePointsRef.current = [];
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  const flushChunk = useCallback(
    (keepOverlapPoint: boolean) => {
      const pts = activePointsRef.current;
      if (pts.length < 2) return;
      strokeSeqRef.current += 1;
      const stroke: SketchStroke = {
        id: `loc_${Date.now()}_${strokeSeqRef.current}`,
        color: selectedColor,
        width: 2.6,
        points: pts.slice(0, 48),
      };
      onEmitStroke(stroke);
      if (keepOverlapPoint) {
        const last = pts[pts.length - 1];
        activePointsRef.current = [last];
      } else {
        activePointsRef.current = [];
      }
      lastFlushAtRef.current = Date.now();
    },
    [onEmitStroke, selectedColor],
  );

  const getNormalizedPoint = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    isDrawingRef.current = true;
    activePointsRef.current = [pt];
    lastFlushAtRef.current = Date.now();
    if (onEmitCursor) {
      lastCursorAtRef.current = Date.now();
      onEmitCursor({ x: pt[0], y: pt[1] });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canDraw) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    const pts = activePointsRef.current;
    const prev = pts[pts.length - 1];
    if (prev) {
      const dx = pt[0] - prev[0];
      const dy = pt[1] - prev[1];
      if (dx * dx + dy * dy < 0.000018) return;
    }

    pts.push(pt);
    redraw();

    const now = Date.now();
    if (onEmitCursor && now - lastCursorAtRef.current >= 42) {
      lastCursorAtRef.current = now;
      onEmitCursor({ x: pt[0], y: pt[1] });
    }

    if (pts.length >= 24 || (pts.length >= 4 && now - lastFlushAtRef.current >= 55)) {
      flushChunk(true);
    }
  };

  const finishDrawing = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (activePointsRef.current.length >= 2) {
      flushChunk(false);
    } else {
      activePointsRef.current = [];
    }
    onEmitCursor?.(null);
    redraw();
  };

  const emptyHint =
    placeholderText ??
    (readOnly
      ? lang === 'bn'
        ? 'সঙ্গীর লাইভ স্কেচ এখানে দেখা যাবে…'
        : 'Live sketch appears here as partner draws…'
      : s.sketchpadSubtitle);

  return (
    <div
      data-testid="blueprint-sketchpad"
      data-stroke-count={strokes.length}
      data-p2p-active={isP2pActive ? 'true' : 'false'}
      className={
        embedded
          ? 'space-y-2'
          : 'animate-bubble-in border-b border-zinc-200/80 bg-zinc-50/95 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/95 sm:px-4'
      }
    >
      <div className={embedded ? 'w-full' : 'mx-auto max-w-3xl'}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {!embedded && (
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">
                <Pencil className="h-3.5 w-3.5" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {!embedded && (
                  <h2 className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {s.sketchpadTitle}
                  </h2>
                )}
                {isP2pActive ? (
                  <span
                    data-testid="sketchpad-p2p-badge"
                    title="Direct WebRTC Peer-to-Peer DataChannel active (zero server relay)"
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                  >
                    <Zap className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    <span>P2P</span>
                  </span>
                ) : (
                  <span className="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    LIVE SYNC
                  </span>
                )}
                {readOnly && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    {lang === 'bn' ? 'দেখছো' : 'WATCHING'}
                  </span>
                )}
              </div>
              {!embedded && (
                <p className="hidden truncate text-[11px] text-zinc-500 dark:text-zinc-400 sm:block">
                  {s.sketchpadSubtitle}
                </p>
              )}
            </div>
          </div>

          {!readOnly && (
            <div className="ml-auto flex shrink-0 flex-wrap items-center gap-1.5">
              <div
                role="radiogroup"
                aria-label="Blueprint ink color"
                className="flex items-center gap-0.5 rounded-xl border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-950"
              >
                {SKETCH_COLORS.map((c) => {
                  const active = selectedColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={c.label}
                      onClick={() => setSelectedColor(c.id)}
                      className={`flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] items-center justify-center rounded-lg transition-transform active:scale-95 cursor-pointer ${
                        active
                          ? 'bg-zinc-100 ring-2 ring-inset ring-zinc-800 dark:bg-zinc-800/90 dark:ring-white/85'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <span
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 rounded-full"
                        style={{ backgroundColor: c.hex }}
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onClearBoard}
                disabled={!canDraw || strokes.length === 0}
                data-testid="sketchpad-clear-btn"
                title={s.clearBoard}
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:border-rose-400 hover:text-rose-600 disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-rose-500/60 dark:hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">{s.clearBoard}</span>
              </button>

              {!embedded && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Sketchpad"
                  data-testid="sketchpad-close-btn"
                  className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* High-contrast dark drafting blueprint surface */}
        <div
          ref={containerRef}
          className={`relative w-full overflow-hidden rounded-xl border border-slate-700/80 bg-[#081220] shadow-inner ${
            embedded ? 'h-44 sm:h-52' : 'h-40 sm:h-48'
          }`}
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(56, 189, 248, 0.22) 1px, transparent 1px), linear-gradient(to right, rgba(56, 189, 248, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.08) 1px, transparent 1px)',
            backgroundSize: '20px 20px, 80px 80px, 80px 80px',
          }}
        >
          <canvas
            ref={canvasRef}
            data-testid="sketchpad-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrawing}
            onPointerCancel={finishDrawing}
            className={`block h-full w-full touch-none ${
              canDraw ? 'cursor-crosshair' : 'cursor-default'
            }`}
          />

          {/* Live Remote Peer Drawing Cursor (P2P DataChannel zero-lag indicator) */}
          {remoteCursor && (
            <span
              data-testid="sketchpad-remote-cursor"
              aria-hidden="true"
              className="pointer-events-none absolute -ml-2 -mt-2 h-4 w-4 rounded-full border-2 border-emerald-300 bg-cyan-400/50 shadow-[0_0_12px_rgba(34,211,238,0.9)] transition-transform duration-75"
              style={{
                left: `${Math.round(remoteCursor.x * 1000) / 10}%`,
                top: `${Math.round(remoteCursor.y * 1000) / 10}%`,
              }}
            />
          )}

          {strokes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-3">
              <span className="max-w-full rounded-md bg-slate-950/75 px-3 py-1 text-center font-mono text-[11px] text-cyan-200/80">
                {emptyHint}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
