export const SKETCH_COLORS = [
  { id: 'cyan', label: 'Cyan Ink', hex: '#22d3ee' },
  { id: 'emerald', label: 'Emerald Ink', hex: '#34d399' },
  { id: 'amber', label: 'Amber Ink', hex: '#fbbf24' },
  { id: 'rose', label: 'Rose Ink', hex: '#fb7185' },
] as const;

export type SketchColorId = (typeof SKETCH_COLORS)[number]['id'];

export const MAX_STROKE_POINTS = 80;
export const MAX_ROOM_STROKES = 180;

export interface SketchStroke {
  id: string;
  color: SketchColorId;
  width: number;
  /** Normalized coordinates [x, y] in range [0, 1] so desktop & mobile align 1:1 */
  points: [number, number][];
}

const VALID_COLOR_IDS = new Set<string>(SKETCH_COLORS.map((c) => c.id));

export function getSketchColorHex(colorId: SketchColorId): string {
  const found = SKETCH_COLORS.find((c) => c.id === colorId);
  return found ? found.hex : SKETCH_COLORS[0].hex;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return Math.round(n * 10000) / 10000;
}

export function validateSketchStroke(raw: unknown): SketchStroke | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const color = typeof obj.color === 'string' && VALID_COLOR_IDS.has(obj.color)
    ? (obj.color as SketchColorId)
    : null;
  if (!color) return null;

  const rawWidth = typeof obj.width === 'number' && Number.isFinite(obj.width)
    ? obj.width
    : 2.5;
  const width = Math.min(6, Math.max(1.5, Math.round(rawWidth * 10) / 10));

  if (!Array.isArray(obj.points) || obj.points.length < 2 || obj.points.length > MAX_STROKE_POINTS) {
    return null;
  }

  const points: [number, number][] = [];
  for (const pt of obj.points) {
    if (
      !Array.isArray(pt) ||
      pt.length !== 2 ||
      typeof pt[0] !== 'number' ||
      typeof pt[1] !== 'number' ||
      !Number.isFinite(pt[0]) ||
      !Number.isFinite(pt[1])
    ) {
      return null;
    }
    points.push([clamp01(pt[0]), clamp01(pt[1])]);
  }

  const id =
    typeof obj.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(obj.id)
      ? obj.id
      : `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  return { id, color, width, points };
}
