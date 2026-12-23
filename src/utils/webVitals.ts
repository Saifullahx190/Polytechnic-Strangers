// Zero-dependency browser-native Core Web Vitals telemetry (LCP, CLS, INP).
// Strictly privacy-safe (zero PII, zero external library) and surfaced ONLY inside /admin.

export type WebVitalMetricKey = 'lcp' | 'cls' | 'inp';
export type WebVitalRating = 'good' | 'needs-improvement' | 'poor' | 'pending';

export interface WebVitalsSnapshot {
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
  lcpRating: WebVitalRating;
  clsRating: WebVitalRating;
  inpRating: WebVitalRating;
  updatedAt: number;
  supported: boolean;
}

const STORAGE_KEY = 'ps_cwv_metrics_v1';

export function rateWebVital(
  metric: WebVitalMetricKey,
  value: number | null
): WebVitalRating {
  if (value === null || !Number.isFinite(value) || value < 0) {
    return 'pending';
  }
  if (metric === 'lcp') {
    if (value <= 2500) return 'good';
    if (value <= 4000) return 'needs-improvement';
    return 'poor';
  }
  if (metric === 'cls') {
    if (value <= 0.1) return 'good';
    if (value <= 0.25) return 'needs-improvement';
    return 'poor';
  }
  // INP
  if (value <= 200) return 'good';
  if (value <= 500) return 'needs-improvement';
  return 'poor';
}

function buildSnapshot(
  lcpMs: number | null,
  cls: number | null,
  inpMs: number | null,
  supported: boolean
): WebVitalsSnapshot {
  const roundedLcp = lcpMs === null ? null : Math.round(lcpMs);
  const roundedCls = cls === null ? null : Math.round(cls * 10000) / 10000;
  const roundedInp = inpMs === null ? null : Math.round(inpMs);
  return {
    lcpMs: roundedLcp,
    cls: roundedCls,
    inpMs: roundedInp,
    lcpRating: rateWebVital('lcp', roundedLcp),
    clsRating: rateWebVital('cls', roundedCls),
    inpRating: rateWebVital('inp', roundedInp),
    updatedAt: Date.now(),
    supported,
  };
}

function loadInitialMetrics(): {
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
} {
  if (typeof window === 'undefined') {
    return { lcpMs: null, cls: null, inpMs: null };
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { lcpMs: null, cls: null, inpMs: null };
    const parsed = JSON.parse(raw) as Partial<{
      lcpMs: number | null;
      cls: number | null;
      inpMs: number | null;
    }>;
    return {
      lcpMs: typeof parsed.lcpMs === 'number' ? parsed.lcpMs : null,
      cls: typeof parsed.cls === 'number' ? parsed.cls : null,
      inpMs: typeof parsed.inpMs === 'number' ? parsed.inpMs : null,
    };
  } catch {
    return { lcpMs: null, cls: null, inpMs: null };
  }
}

let started = false;
let currentLcpMs: number | null = null;
let currentCls = 0;
let hasClsObservation = false;
let currentInpMs: number | null = null;

const listeners = new Set<(snapshot: WebVitalsSnapshot) => void>();

function persistSnapshot(snapshot: WebVitalsSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        lcpMs: snapshot.lcpMs,
        cls: snapshot.cls,
        inpMs: snapshot.inpMs,
      })
    );
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function notifyListeners(): void {
  const snapshot = getWebVitalsSnapshot();
  persistSnapshot(snapshot);
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Isolate subscriber errors.
    }
  }
}

export function getWebVitalsSnapshot(): WebVitalsSnapshot {
  const supported =
    typeof window !== 'undefined' && typeof PerformanceObserver !== 'undefined';
  return buildSnapshot(
    currentLcpMs,
    hasClsObservation ? currentCls : null,
    currentInpMs,
    supported
  );
}

export function subscribeWebVitals(
  listener: (snapshot: WebVitalsSnapshot) => void
): () => void {
  listeners.add(listener);
  listener(getWebVitalsSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

interface LayoutShiftEntry extends PerformanceEntry {
  value?: number;
  hadRecentInput?: boolean;
}

interface EventTimingEntry extends PerformanceEntry {
  interactionId?: number;
}

export function startWebVitalsObserver(): void {
  if (started) return;
  started = true;

  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') {
    return;
  }

  const restored = loadInitialMetrics();
  if (restored.lcpMs !== null) currentLcpMs = restored.lcpMs;
  if (restored.cls !== null) {
    currentCls = restored.cls;
    hasClsObservation = true;
  }
  if (restored.inpMs !== null) currentInpMs = restored.inpMs;

  const supportedTypes = PerformanceObserver.supportedEntryTypes ?? [];

  if (supportedTypes.includes('largest-contentful-paint')) {
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const latest = entries[entries.length - 1];
        if (latest && Number.isFinite(latest.startTime)) {
          currentLcpMs = latest.startTime;
          notifyListeners();
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // Browser rejected observer config.
    }
  }

  if (supportedTypes.includes('layout-shift')) {
    try {
      let sessionCls = 0;
      const clsObserver = new PerformanceObserver((list) => {
        let changed = false;
        for (const rawEntry of list.getEntries()) {
          const entry = rawEntry as LayoutShiftEntry;
          if (!entry.hadRecentInput && typeof entry.value === 'number' && entry.value >= 0) {
            sessionCls += entry.value;
            changed = true;
          }
        }
        if (changed) {
          currentCls = Math.max(currentCls, sessionCls);
          hasClsObservation = true;
          notifyListeners();
        }
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch {
      // Browser rejected observer config.
    }
  }

  if (supportedTypes.includes('event')) {
    try {
      const inpObserver = new PerformanceObserver((list) => {
        let changed = false;
        for (const rawEntry of list.getEntries()) {
          const entry = rawEntry as EventTimingEntry;
          if (typeof entry.duration === 'number' && entry.duration > 0) {
            // Track worst observed interaction latency across real user events.
            if (entry.interactionId === undefined || entry.interactionId > 0) {
              if (currentInpMs === null || entry.duration > currentInpMs) {
                currentInpMs = entry.duration;
                changed = true;
              }
            }
          }
        }
        if (changed) {
          notifyListeners();
        }
      });
      inpObserver.observe({
        type: 'event',
        buffered: true,
        durationThreshold: 16,
      } as PerformanceObserverInit);
    } catch {
      // Browser rejected observer config.
    }
  }
}
