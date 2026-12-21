export type HapticKind = 'match' | 'reveal' | 'win' | 'tap';

export const HAPTICS_STORAGE_KEY = 'ps_haptics_enabled_v1';

/**
 * Subtle, native-grade micro-vibration patterns (15ms–30ms pulses)
 * tuned for Android mobile browsers; silently ignored on desktop/iOS.
 */
export const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  match: [18, 35, 22],
  reveal: [20, 30, 28],
  win: [15, 25, 18, 25, 30],
  tap: 15,
};

export interface VibrateNavigatorLike {
  vibrate?: (pattern: number | number[]) => boolean;
}

export function loadHapticsPreference(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveHapticsPreference(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(HAPTICS_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function isHapticsSupported(navOverride?: VibrateNavigatorLike | null): boolean {
  const nav = navOverride !== undefined ? navOverride : typeof navigator !== 'undefined' ? navigator : null;
  return Boolean(nav && typeof nav.vibrate === 'function');
}

export function triggerHaptic(
  kind: HapticKind,
  enabled: boolean,
  navOverride?: VibrateNavigatorLike | null
): boolean {
  if (!enabled) return false;
  const nav = navOverride !== undefined ? navOverride : typeof navigator !== 'undefined' ? navigator : null;
  if (!nav || typeof nav.vibrate !== 'function') return false;
  try {
    const pattern = HAPTIC_PATTERNS[kind];
    return Boolean(nav.vibrate(pattern));
  } catch {
    return false;
  }
}
