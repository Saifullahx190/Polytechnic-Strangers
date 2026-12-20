import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBangladeshClock, isNightOwlWindow } from '../shared/nightOwl';
import { LofiRainEngine } from '../utils/lofiRainAudio';

export interface NightOwlState {
  isNightOwl: boolean;
  bstClock: string;
  rainPlaying: boolean;
  toggleRain: () => void;
  stopRain: () => void;
}

/**
 * Automatically tracks Bangladesh Standard Time (UTC+6) Night Owl window (10:00 PM - 3:00 AM BST)
 * and manages opt-in, muted-by-default procedural Web Audio Lo-Fi Rain with strict cleanup.
 */
export function useNightOwl(): NightOwlState {
  const [isNightOwl, setIsNightOwl] = useState<boolean>(() =>
    isNightOwlWindow(),
  );
  const [bstClock, setBstClock] = useState<string>(() =>
    formatBangladeshClock(),
  );
  const [rainPlaying, setRainPlaying] = useState<boolean>(false);
  const engineRef = useRef<LofiRainEngine | null>(null);

  useEffect(() => {
    const refresh = () => {
      const now = Date.now();
      const active = isNightOwlWindow(now);
      setIsNightOwl(active);
      setBstClock(formatBangladeshClock(now));
      if (!active && engineRef.current?.isRunning()) {
        engineRef.current.stop();
        setRainPlaying(false);
      }
    };

    const interval = window.setInterval(refresh, 30_000);
    return () => {
      window.clearInterval(interval);
    };
  }, []);

  // Strict AudioContext teardown on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const stopRain = useCallback(() => {
    engineRef.current?.stop();
    setRainPlaying(false);
  }, []);

  const toggleRain = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new LofiRainEngine();
    }
    if (engineRef.current.isRunning()) {
      engineRef.current.stop();
      setRainPlaying(false);
      return;
    }
    const started = engineRef.current.start();
    setRainPlaying(started);
  }, []);

  return {
    isNightOwl,
    bstClock,
    rainPlaying,
    toggleRain,
    stopRain,
  };
}
