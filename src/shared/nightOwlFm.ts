/**
 * Pure Domain Core for Procedural "Night Owl FM" Spatial Sound Mixer.
 * - Zero DOM / Web Audio dependencies so all preset math, perceptual volume tapering,
 *   sleep-timer exponential fade-out scheduling, and preference sanitization are
 *   100% deterministic and unit-testable under Node.js (`node:test`).
 * - Strictly on-device preferences (never sent to server; zero PII).
 */

export type NightOwlFmChannelId = 'rain' | 'tong' | 'lofi' | 'fan';

export type NightOwlFmPresetId =
  | 'study_focus'
  | 'chai_adda'
  | 'midnight_sleep'
  | 'custom';

export type SleepTimerMinutes = 0 | 15 | 30 | 60;

export const NIGHT_OWL_FM_CHANNEL_IDS: readonly NightOwlFmChannelId[] = [
  'rain',
  'tong',
  'lofi',
  'fan',
] as const;

export const SLEEP_TIMER_OPTIONS: readonly SleepTimerMinutes[] = [
  0, 15, 30, 60,
] as const;

/** Exponential fade-out window at the end of a sleep timer (30 seconds). */
export const SLEEP_FADE_WINDOW_MS = 30_000;

/** Minimum positive gain floor required by Web Audio `exponentialRampToValueAtTime`. */
export const MIN_EXPONENTIAL_GAIN = 0.0001;

export interface NightOwlFmChannelMeta {
  id: NightOwlFmChannelId;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  /** Calibrated non-fatiguing internal gain ceiling at 100% slider. */
  maxGain: number;
}

export const NIGHT_OWL_FM_CHANNELS: readonly NightOwlFmChannelMeta[] = [
  {
    id: 'rain',
    labelEn: 'Monsoon Rain',
    labelBn: 'বর্ষার বৃষ্টি',
    descEn: 'Filtered pink/brown noise & stereo droplets',
    descBn: 'মৃদু বৃষ্টির শব্দ ও স্টেরিও ফোঁটা',
    maxGain: 0.24,
  },
  {
    id: 'tong',
    labelEn: 'Dhaka Tong Stall',
    labelBn: 'ঢাকার টং দোকান',
    descEn: 'Warm distant murmur & soft teacup clinks',
    descBn: 'দূরের হালকা আড্ডা ও চায়ের কাপের টুংটাং',
    maxGain: 0.2,
  },
  {
    id: 'lofi',
    labelEn: 'Soft Lo-Fi Keys',
    labelBn: 'সফট লো-ফাই কিস',
    descEn: 'Generative pentatonic electric piano & reverb',
    descBn: 'ধীরগতির পেন্টাটোনিক পিয়ানো ও রিভার্ব',
    maxGain: 0.16,
  },
  {
    id: 'fan',
    labelEn: 'Hostel Desk Fan',
    labelBn: 'হোস্টেল ডেস্ক ফ্যান',
    descEn: 'Steady comforting low-frequency airflow hum',
    descBn: 'হোস্টেলের ফ্যানের প্রশান্তিদায়ক বাতাসের শব্দ',
    maxGain: 0.22,
  },
] as const;

export type NightOwlFmVolumes = Record<NightOwlFmChannelId, number>;

export interface NightOwlFmPreset {
  id: Exclude<NightOwlFmPresetId, 'custom'>;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  volumes: NightOwlFmVolumes;
}

export const NIGHT_OWL_FM_PRESETS: readonly NightOwlFmPreset[] = [
  {
    id: 'study_focus',
    labelEn: 'Study Focus',
    labelBn: 'স্টাডি ফোকাস',
    descEn: 'Rain + soft keys + gentle fan for deep DUET & exam focus',
    descBn: 'ডুয়েট ও পরীক্ষার গভীর মনোযোগের জন্য বৃষ্টি ও লো-ফাই কিস',
    volumes: {
      rain: 45,
      tong: 0,
      lofi: 55,
      fan: 30,
    },
  },
  {
    id: 'chai_adda',
    labelEn: 'Chai Adda',
    labelBn: 'চা ও আড্ডা',
    descEn: 'Warm Dhaka tong ambience with light rain & keys',
    descBn: 'হালকা বৃষ্টি ও ঢাকার টং দোকানের উষ্ণ আড্ডার আবহ',
    volumes: {
      rain: 25,
      tong: 65,
      lofi: 35,
      fan: 15,
    },
  },
  {
    id: 'midnight_sleep',
    labelEn: 'Midnight Sleep',
    labelBn: 'মিডনাইট স্লিপ',
    descEn: 'Deep monsoon rain & hostel fan hum with minimal keys',
    descBn: 'গভীর রাতের বৃষ্টি ও হোস্টেল ফ্যানের প্রশান্ত শব্দ',
    volumes: {
      rain: 70,
      tong: 0,
      lofi: 15,
      fan: 55,
    },
  },
] as const;

export interface NightOwlFmPreferences {
  preset: NightOwlFmPresetId;
  volumes: NightOwlFmVolumes;
  sleepTimerMinutes: SleepTimerMinutes;
  updatedAt: number;
}

export const DEFAULT_NIGHT_OWL_FM_PREFS: NightOwlFmPreferences = {
  preset: 'study_focus',
  volumes: { ...NIGHT_OWL_FM_PRESETS[0].volumes },
  sleepTimerMinutes: 0,
  updatedAt: 0,
};

/**
 * Clamps any numeric channel slider input cleanly to an integer in [0, 100].
 */
export function clampChannelVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Perceptual volume taper (quadratic curve) mapping 0..100% slider to linear Web Audio gain.
 * - 0% returns exact 0 (silent)
 * - Lower slider positions feel finely controllable and non-fatiguing
 * - 100% caps strictly at `maxGain` (defaults to 1.0)
 */
export function volumeToLinearGain(volumePct: number, maxGain = 1): number {
  const clamped = clampChannelVolume(volumePct);
  if (clamped <= 0) return 0;
  const safeMax = Number.isFinite(maxGain) && maxGain > 0 ? maxGain : 1;
  const normalized = clamped / 100;
  return Number((normalized * normalized * safeMax).toFixed(6));
}

/**
 * Returns a fresh cloned volume map for a named preset.
 */
export function applyNightOwlFmPreset(
  presetId: Exclude<NightOwlFmPresetId, 'custom'>,
): NightOwlFmVolumes {
  const found =
    NIGHT_OWL_FM_PRESETS.find((p) => p.id === presetId) ??
    NIGHT_OWL_FM_PRESETS[0];
  return { ...found.volumes };
}

/**
 * Detects whether the current channel volumes exactly match one of the 3 presets,
 * otherwise returns `'custom'`.
 */
export function detectMatchingPreset(
  volumes: NightOwlFmVolumes,
): NightOwlFmPresetId {
  for (const preset of NIGHT_OWL_FM_PRESETS) {
    const matches = NIGHT_OWL_FM_CHANNEL_IDS.every(
      (id) => clampChannelVolume(volumes[id]) === preset.volumes[id],
    );
    if (matches) return preset.id;
  }
  return 'custom';
}

/**
 * Returns true if at least one channel has volume > 0.
 */
export function hasAnyAudibleChannel(volumes: NightOwlFmVolumes): boolean {
  return NIGHT_OWL_FM_CHANNEL_IDS.some((id) => clampChannelVolume(volumes[id]) > 0);
}

/**
 * Normalizes a sleep timer option to one of the supported values (0, 15, 30, 60).
 */
export function sanitizeSleepTimerMinutes(raw: unknown): SleepTimerMinutes {
  if (raw === 15 || raw === 30 || raw === 60) return raw;
  return 0;
}

/**
 * Sanitizes persisted or untrusted mixer preferences safely.
 */
export function sanitizeNightOwlFmPrefs(raw: unknown): NightOwlFmPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      preset: DEFAULT_NIGHT_OWL_FM_PREFS.preset,
      volumes: { ...DEFAULT_NIGHT_OWL_FM_PREFS.volumes },
      sleepTimerMinutes: DEFAULT_NIGHT_OWL_FM_PREFS.sleepTimerMinutes,
      updatedAt: 0,
    };
  }

  const obj = raw as Partial<NightOwlFmPreferences>;
  const rawVolumes =
    obj.volumes && typeof obj.volumes === 'object' && !Array.isArray(obj.volumes)
      ? (obj.volumes as Partial<Record<NightOwlFmChannelId, unknown>>)
      : null;

  const fallbackVolumes =
    obj.preset === 'chai_adda' || obj.preset === 'midnight_sleep'
      ? applyNightOwlFmPreset(obj.preset)
      : applyNightOwlFmPreset('study_focus');

  const volumes: NightOwlFmVolumes = {
    rain: rawVolumes && 'rain' in rawVolumes ? clampChannelVolume(rawVolumes.rain) : fallbackVolumes.rain,
    tong: rawVolumes && 'tong' in rawVolumes ? clampChannelVolume(rawVolumes.tong) : fallbackVolumes.tong,
    lofi: rawVolumes && 'lofi' in rawVolumes ? clampChannelVolume(rawVolumes.lofi) : fallbackVolumes.lofi,
    fan: rawVolumes && 'fan' in rawVolumes ? clampChannelVolume(rawVolumes.fan) : fallbackVolumes.fan,
  };

  const detectedPreset = detectMatchingPreset(volumes);
  const sleepTimerMinutes = sanitizeSleepTimerMinutes(obj.sleepTimerMinutes);
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0
      ? obj.updatedAt
      : 0;

  return {
    preset: detectedPreset,
    volumes,
    sleepTimerMinutes,
    updatedAt,
  };
}

export interface SleepTimerFadePlan {
  phase: 'steady' | 'fading' | 'expired';
  /** Target multiplier in [MIN_EXPONENTIAL_GAIN, 1] (or 0 when expired). */
  targetGain: number;
  remainingSec: number;
  /** 0 before fade begins, smoothly 0..1 across the fade window, 1 when expired. */
  fadeProgress: number;
}

/**
 * Computes the exponential fade-out multiplier for a sleep timer.
 * - While `remainingMs > effectiveFadeWindowMs`: steady gain = 1.0
 * - During the final `effectiveFadeWindowMs` (default 30s): smooth exponential decay
 *   `startGain * (MIN_EXPONENTIAL_GAIN / startGain) ^ progress`
 * - At `remainingMs <= 0`: expired with targetGain = 0
 */
export function computeSleepTimerFadePlan(
  remainingMs: number,
  fadeWindowMs = SLEEP_FADE_WINDOW_MS,
  startGain = 1,
): SleepTimerFadePlan {
  const safeStart =
    Number.isFinite(startGain) && startGain > MIN_EXPONENTIAL_GAIN
      ? Math.min(1, startGain)
      : 1;
  const safeWindow =
    Number.isFinite(fadeWindowMs) && fadeWindowMs > 0
      ? fadeWindowMs
      : SLEEP_FADE_WINDOW_MS;

  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return {
      phase: 'expired',
      targetGain: 0,
      remainingSec: 0,
      fadeProgress: 1,
    };
  }

  const remainingSec = Math.ceil(remainingMs / 1000);
  if (remainingMs >= safeWindow) {
    return {
      phase: 'steady',
      targetGain: safeStart,
      remainingSec,
      fadeProgress: 0,
    };
  }

  const fadeProgress = Math.max(0, Math.min(1, 1 - remainingMs / safeWindow));
  const ratio = MIN_EXPONENTIAL_GAIN / safeStart;
  const targetGain = Math.max(
    MIN_EXPONENTIAL_GAIN,
    Number((safeStart * Math.pow(ratio, fadeProgress)).toFixed(6)),
  );

  return {
    phase: 'fading',
    targetGain,
    remainingSec,
    fadeProgress: Number(fadeProgress.toFixed(4)),
  };
}

/**
 * Formats remaining sleep timer milliseconds as a clean tabular `MM:SS` string.
 */
export function formatSleepCountdown(remainingMs: number): string {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return '00:00';
  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
