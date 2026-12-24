import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBangladeshClock, isNightOwlWindow } from '../shared/nightOwl';
import {
  DEFAULT_NIGHT_OWL_FM_PREFS,
  applyNightOwlFmPreset,
  clampChannelVolume,
  detectMatchingPreset,
  hasAnyAudibleChannel,
  sanitizeSleepTimerMinutes,
  type NightOwlFmChannelId,
  type NightOwlFmPresetId,
  type NightOwlFmVolumes,
  type SleepTimerMinutes,
} from '../shared/nightOwlFm';
import { localVault } from '../utils/localVault';
import { NightOwlFmEngine } from '../utils/nightOwlFmEngine';

export interface NightOwlFmController {
  isPlaying: boolean;
  isMuted: boolean;
  isSupported: boolean;
  volumes: NightOwlFmVolumes;
  activePreset: NightOwlFmPresetId;
  sleepTimerMinutes: SleepTimerMinutes;
  sleepRemainingMs: number;
  sleepFading: boolean;
  togglePlay: () => void;
  toggleMute: () => void;
  setChannelVolume: (channelId: NightOwlFmChannelId, volumePct: number) => void;
  applyPreset: (presetId: Exclude<NightOwlFmPresetId, 'custom'>) => void;
  setSleepTimer: (minutes: SleepTimerMinutes) => void;
  stop: () => void;
}

export interface NightOwlState {
  isNightOwl: boolean;
  bstClock: string;
  /** True whenever Night Owl FM is actively playing and unmuted (preserves legacy status cues). */
  rainPlaying: boolean;
  toggleRain: () => void;
  stopRain: () => void;
  fm: NightOwlFmController;
}

/**
 * Tracks Bangladesh Standard Time (UTC+6) Night Owl window (10:00 PM – 3:00 AM BST)
 * and controls the 0 KB Web Audio API procedural "Night Owl FM" 4-channel ambient mixer.
 *
 * - Lazily instantiates AudioContext strictly on explicit user tap (never on load)
 * - Persists preset & channel volumes strictly on-device in IndexedDB (`localVault`)
 * - Cleans up all Web Audio nodes and timers on mute, sleep timer end, or unmount
 */
export function useNightOwl(): NightOwlState {
  const [isNightOwl, setIsNightOwl] = useState<boolean>(() =>
    isNightOwlWindow(),
  );
  const [bstClock, setBstClock] = useState<string>(() =>
    formatBangladeshClock(),
  );

  const [volumes, setVolumes] = useState<NightOwlFmVolumes>(() => ({
    ...DEFAULT_NIGHT_OWL_FM_PREFS.volumes,
  }));
  const [activePreset, setActivePreset] = useState<NightOwlFmPresetId>(
    DEFAULT_NIGHT_OWL_FM_PREFS.preset,
  );
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<SleepTimerMinutes>(
    DEFAULT_NIGHT_OWL_FM_PREFS.sleepTimerMinutes,
  );
  const [sleepRemainingMs, setSleepRemainingMs] = useState<number>(0);
  const [sleepFading, setSleepFading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSupported, setIsSupported] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      AudioContext?: unknown;
      webkitAudioContext?: unknown;
    };
    return Boolean(w.AudioContext ?? w.webkitAudioContext);
  });

  const engineRef = useRef<NightOwlFmEngine | null>(null);
  const volumesRef = useRef<NightOwlFmVolumes>(volumes);
  const sleepTimerRef = useRef<SleepTimerMinutes>(sleepTimerMinutes);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    volumesRef.current = volumes;
  }, [volumes]);

  useEffect(() => {
    sleepTimerRef.current = sleepTimerMinutes;
  }, [sleepTimerMinutes]);

  const schedulePersist = useCallback(
    (nextVolumes: NightOwlFmVolumes, nextSleep: SleepTimerMinutes) => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        void localVault.saveNightOwlFmPrefs({
          preset: detectMatchingPreset(nextVolumes),
          volumes: nextVolumes,
          sleepTimerMinutes: nextSleep,
        });
      }, 220);
    },
    [],
  );

  const getOrCreateEngine = useCallback((): NightOwlFmEngine => {
    if (!engineRef.current) {
      const engine = new NightOwlFmEngine({
        callbacks: {
          onSleepTick: (remainingMs, fading) => {
            setSleepRemainingMs(remainingMs);
            setSleepFading(fading);
          },
          onSleepEnded: () => {
            setIsPlaying(false);
            setIsMuted(false);
            setSleepTimerMinutes(0);
            setSleepRemainingMs(0);
            setSleepFading(false);
          },
        },
      });
      engine.setVolumes(volumesRef.current);
      engine.setSleepTimer(sleepTimerRef.current);
      engineRef.current = engine;
    }
    return engineRef.current;
  }, []);

  // Hydrate saved mixer preferences strictly on-device from IndexedDB (never auto-plays)
  useEffect(() => {
    let active = true;
    void localVault.loadNightOwlFmPrefs().then((prefs) => {
      if (!active) return;
      setVolumes(prefs.volumes);
      volumesRef.current = prefs.volumes;
      setActivePreset(prefs.preset);
      setSleepTimerMinutes(prefs.sleepTimerMinutes);
      sleepTimerRef.current = prefs.sleepTimerMinutes;
      if (engineRef.current) {
        engineRef.current.setVolumes(prefs.volumes);
        engineRef.current.setSleepTimer(prefs.sleepTimerMinutes);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Refresh BST Night Owl clock indicator every 30 seconds
  useEffect(() => {
    const refresh = () => {
      const now = Date.now();
      setIsNightOwl(isNightOwlWindow(now));
      setBstClock(formatBangladeshClock(now));
    };
    const interval = window.setInterval(refresh, 30_000);
    return () => {
      window.clearInterval(interval);
    };
  }, []);

  // Strict AudioContext & timer teardown on unmount
  useEffect(() => {
    return () => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    engineRef.current?.pause();
    setIsPlaying(false);
    setIsMuted(false);
    setSleepRemainingMs(0);
    setSleepFading(false);
  }, []);

  const togglePlay = useCallback(() => {
    const engine = getOrCreateEngine();
    if (engine.isPlaying()) {
      engine.pause();
      setIsPlaying(false);
      setIsMuted(false);
      setSleepRemainingMs(0);
      setSleepFading(false);
      return;
    }

    // If every channel was turned down to 0%, restore Study Focus so tapping Play is always audible
    let targetVolumes = volumesRef.current;
    if (!hasAnyAudibleChannel(targetVolumes)) {
      targetVolumes = applyNightOwlFmPreset('study_focus');
      setVolumes(targetVolumes);
      volumesRef.current = targetVolumes;
      setActivePreset('study_focus');
      schedulePersist(targetVolumes, sleepTimerRef.current);
    }

    const started = engine.start(targetVolumes);
    setIsSupported(engine.isSupported());
    setIsPlaying(started);
    setIsMuted(false);
  }, [getOrCreateEngine, schedulePersist]);

  const toggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !engine.isPlaying()) return;
    const nextMuted = !engine.isMuted();
    engine.setMuted(nextMuted);
    setIsMuted(nextMuted);
  }, []);

  const setChannelVolume = useCallback(
    (channelId: NightOwlFmChannelId, volumePct: number) => {
      const clamped = clampChannelVolume(volumePct);
      const nextVolumes: NightOwlFmVolumes = {
        ...volumesRef.current,
        [channelId]: clamped,
      };
      volumesRef.current = nextVolumes;
      setVolumes(nextVolumes);
      setActivePreset(detectMatchingPreset(nextVolumes));
      engineRef.current?.setChannelVolume(channelId, clamped);
      schedulePersist(nextVolumes, sleepTimerRef.current);
    },
    [schedulePersist],
  );

  const applyPreset = useCallback(
    (presetId: Exclude<NightOwlFmPresetId, 'custom'>) => {
      const nextVolumes = applyNightOwlFmPreset(presetId);
      volumesRef.current = nextVolumes;
      setVolumes(nextVolumes);
      setActivePreset(presetId);
      engineRef.current?.setVolumes(nextVolumes);
      schedulePersist(nextVolumes, sleepTimerRef.current);
    },
    [schedulePersist],
  );

  const setSleepTimer = useCallback(
    (minutes: SleepTimerMinutes) => {
      const clean = sanitizeSleepTimerMinutes(minutes);
      sleepTimerRef.current = clean;
      setSleepTimerMinutes(clean);
      setSleepFading(false);
      if (engineRef.current) {
        engineRef.current.setSleepTimer(clean);
      } else {
        setSleepRemainingMs(clean > 0 && isPlaying ? clean * 60_000 : 0);
      }
      schedulePersist(volumesRef.current, clean);
    },
    [isPlaying, schedulePersist],
  );

  const rainPlaying = isPlaying && !isMuted;

  return {
    isNightOwl,
    bstClock,
    rainPlaying,
    toggleRain: togglePlay,
    stopRain: stop,
    fm: {
      isPlaying,
      isMuted,
      isSupported,
      volumes,
      activePreset,
      sleepTimerMinutes,
      sleepRemainingMs,
      sleepFading,
      togglePlay,
      toggleMute,
      setChannelVolume,
      applyPreset,
      setSleepTimer,
      stop,
    },
  };
}
