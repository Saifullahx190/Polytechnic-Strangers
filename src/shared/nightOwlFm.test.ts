import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NIGHT_OWL_FM_PREFS,
  MIN_EXPONENTIAL_GAIN,
  NIGHT_OWL_FM_CHANNELS,
  NIGHT_OWL_FM_PRESETS,
  SLEEP_FADE_WINDOW_MS,
  applyNightOwlFmPreset,
  clampChannelVolume,
  computeSleepTimerFadePlan,
  detectMatchingPreset,
  formatSleepCountdown,
  hasAnyAudibleChannel,
  sanitizeNightOwlFmPrefs,
  sanitizeSleepTimerMinutes,
  volumeToLinearGain,
} from './nightOwlFm.ts';
import { BLUEPRINT_COMMANDS, filterBlueprintCommands } from './blueprintOs.ts';
import { NightOwlFmEngine } from '../utils/nightOwlFmEngine.ts';
import {
  LocalVaultClient,
  type AsyncKvBackend,
  type StorageLike,
} from '../utils/localVault.ts';

interface MockAudioStats {
  createdContexts: number;
  suspendedCount: number;
  resumedCount: number;
  closedCount: number;
  stoppedSources: number;
  disconnectedNodes: number;
  exponentialRamps: Array<{ value: number; endTime: number }>;
  linearRamps: Array<{ value: number; endTime: number }>;
}

function createMockAudioContext(stats: MockAudioStats): AudioContext {
  stats.createdContexts += 1;

  const createParam = (initial = 0) => {
    const p = {
      value: initial,
      cancelScheduledValues: () => {},
      setValueAtTime: (val: number) => {
        p.value = val;
      },
      linearRampToValueAtTime: (val: number, endTime: number) => {
        p.value = val;
        stats.linearRamps.push({ value: val, endTime });
      },
      exponentialRampToValueAtTime: (val: number, endTime: number) => {
        p.value = val;
        stats.exponentialRamps.push({ value: val, endTime });
      },
    };
    return p;
  };

  const makeNode = () => ({
    connect: () => {},
    disconnect: () => {
      stats.disconnectedNodes += 1;
    },
  });

  const ctx = {
    state: 'running' as AudioContextState,
    currentTime: 10,
    sampleRate: 8000,
    destination: makeNode(),
    resume: async () => {
      ctx.state = 'running';
      stats.resumedCount += 1;
    },
    suspend: async () => {
      ctx.state = 'suspended';
      stats.suspendedCount += 1;
    },
    close: async () => {
      ctx.state = 'closed';
      stats.closedCount += 1;
    },
    createBuffer: (channels: number, length: number) => {
      const channelData = Array.from(
        { length: channels },
        () => new Float32Array(length),
      );
      return {
        getChannelData: (idx: number) => channelData[idx],
      };
    },
    createBufferSource: () => ({
      ...makeNode(),
      buffer: null as unknown,
      loop: false,
      start: () => {},
      stop: () => {
        stats.stoppedSources += 1;
      },
    }),
    createOscillator: () => ({
      ...makeNode(),
      type: 'sine' as OscillatorType,
      frequency: createParam(440),
      detune: createParam(0),
      start: () => {},
      stop: () => {
        stats.stoppedSources += 1;
      },
    }),
    createGain: () => ({
      ...makeNode(),
      gain: createParam(1),
    }),
    createBiquadFilter: () => ({
      ...makeNode(),
      type: 'lowpass' as BiquadFilterType,
      frequency: createParam(800),
      Q: createParam(0.7),
    }),
    createConvolver: () => ({
      ...makeNode(),
      buffer: null as unknown,
    }),
    createStereoPanner: () => ({
      ...makeNode(),
      pan: createParam(0),
    }),
    createDynamicsCompressor: () => ({
      ...makeNode(),
      threshold: createParam(-16),
      knee: createParam(18),
      ratio: createParam(3),
      attack: createParam(0.015),
      release: createParam(0.25),
    }),
  };

  return ctx as unknown as AudioContext;
}

describe('Night Owl FM preset math, perceptual gain & sanitization', () => {
  it('defines 4 soothing channels and 3 distinct presets with valid 0..100 values', () => {
    assert.equal(NIGHT_OWL_FM_CHANNELS.length, 4);
    assert.equal(NIGHT_OWL_FM_PRESETS.length, 3);

    for (const preset of NIGHT_OWL_FM_PRESETS) {
      const applied = applyNightOwlFmPreset(preset.id);
      assert.equal(detectMatchingPreset(applied), preset.id);
      assert.equal(hasAnyAudibleChannel(applied), true);
      for (const ch of NIGHT_OWL_FM_CHANNELS) {
        assert.ok(applied[ch.id] >= 0 && applied[ch.id] <= 100);
      }
    }
  });

  it('clamps out-of-range and NaN channel inputs safely', () => {
    assert.equal(clampChannelVolume(-15), 0);
    assert.equal(clampChannelVolume(145), 100);
    assert.equal(clampChannelVolume(42.6), 43);
    assert.equal(clampChannelVolume(Number.NaN), 0);
    assert.equal(clampChannelVolume('invalid'), 0);
  });

  it('applies monotonic quadratic perceptual gain tapering capped at maxGain', () => {
    assert.equal(volumeToLinearGain(0, 0.24), 0);
    const low = volumeToLinearGain(25, 0.24);
    const mid = volumeToLinearGain(50, 0.24);
    const full = volumeToLinearGain(100, 0.24);
    assert.ok(low > 0 && low < mid);
    assert.ok(mid < full);
    assert.equal(full, 0.24);
    // 50% slider should be quieter than 50% linear (quadratic perceptual curve -> 25% of max)
    assert.equal(mid, 0.06);
  });

  it('detects custom mixes and sanitizes untrusted preference objects safely', () => {
    const custom = { rain: 33, tong: 12, lofi: 80, fan: 5 };
    assert.equal(detectMatchingPreset(custom), 'custom');

    const sanitized = sanitizeNightOwlFmPrefs({
      preset: 'chai_adda',
      volumes: { rain: 120, tong: -5, lofi: 40, fan: Number.NaN },
      sleepTimerMinutes: 99,
      updatedAt: -10,
    });
    assert.deepEqual(sanitized.volumes, {
      rain: 100,
      tong: 0,
      lofi: 40,
      fan: 0,
    });
    assert.equal(sanitized.preset, 'custom');
    assert.equal(sanitized.sleepTimerMinutes, 0);
    assert.equal(sanitized.updatedAt, 0);

    assert.equal(sanitizeSleepTimerMinutes(15), 15);
    assert.equal(sanitizeSleepTimerMinutes(30), 30);
    assert.equal(sanitizeSleepTimerMinutes(60), 60);
    assert.equal(sanitizeSleepTimerMinutes(45), 0);
    assert.deepEqual(
      sanitizeNightOwlFmPrefs(null).volumes,
      DEFAULT_NIGHT_OWL_FM_PREFS.volumes,
    );
  });
});

describe('Night Owl FM sleep timer exponential fade scheduling', () => {
  it('stays steady before the fade window, fades exponentially across the final 30s, and expires cleanly at 0ms', () => {
    const steady = computeSleepTimerFadePlan(120_000, SLEEP_FADE_WINDOW_MS, 1);
    assert.equal(steady.phase, 'steady');
    assert.equal(steady.targetGain, 1);
    assert.equal(steady.fadeProgress, 0);

    const fadeStart = computeSleepTimerFadePlan(29_000, SLEEP_FADE_WINDOW_MS, 1);
    const fadeMid = computeSleepTimerFadePlan(15_000, SLEEP_FADE_WINDOW_MS, 1);
    const fadeNearEnd = computeSleepTimerFadePlan(1_000, SLEEP_FADE_WINDOW_MS, 1);
    assert.equal(fadeStart.phase, 'fading');
    assert.equal(fadeMid.phase, 'fading');
    assert.equal(fadeNearEnd.phase, 'fading');
    assert.ok(fadeStart.targetGain > fadeMid.targetGain);
    assert.ok(fadeMid.targetGain > fadeNearEnd.targetGain);
    assert.ok(fadeNearEnd.targetGain >= MIN_EXPONENTIAL_GAIN);
    // Midpoint of exponential decay to 0.0001 should be sqrt(0.0001) = 0.01
    assert.ok(Math.abs(fadeMid.targetGain - 0.01) < 0.001);

    const expired = computeSleepTimerFadePlan(0, SLEEP_FADE_WINDOW_MS, 1);
    assert.equal(expired.phase, 'expired');
    assert.equal(expired.targetGain, 0);
    assert.equal(expired.remainingSec, 0);

    assert.equal(formatSleepCountdown(900_000), '15:00');
    assert.equal(formatSleepCountdown(61_000), '01:01');
    assert.equal(formatSleepCountdown(0), '00:00');
  });

  it('schedules an exponential ramp and auto-suspends cleanly when sleep timer ends', () => {
    let fakeNow = 1_000_000;
    let sleepEndedCalls = 0;
    const stats: MockAudioStats = {
      createdContexts: 0,
      suspendedCount: 0,
      resumedCount: 0,
      closedCount: 0,
      stoppedSources: 0,
      disconnectedNodes: 0,
      exponentialRamps: [],
      linearRamps: [],
    };

    const engine = new NightOwlFmEngine({
      createAudioContext: () => createMockAudioContext(stats),
      fadeWindowMs: 30_000,
      now: () => fakeNow,
      callbacks: {
        onSleepEnded: () => {
          sleepEndedCalls += 1;
        },
      },
    });

    // Lazy AudioContext: must NOT be instantiated before user tap (`start()`)
    assert.equal(stats.createdContexts, 0);

    assert.equal(engine.start(applyNightOwlFmPreset('midnight_sleep')), true);
    assert.equal(stats.createdContexts, 1);
    assert.equal(engine.isPlaying(), true);

    engine.setSleepTimer(15); // 15 minutes = 900_000 ms
    const steadyCheck = engine.evaluateSleepTimer();
    assert.equal(steadyCheck.phase, 'steady');

    // Jump to 10 seconds before timer ends -> enters exponential fade window
    fakeNow += 15 * 60_000 - 10_000;
    const fadingCheck = engine.evaluateSleepTimer();
    assert.equal(fadingCheck.phase, 'fading');
    assert.ok(
      stats.exponentialRamps.some(
        (r) => r.value === MIN_EXPONENTIAL_GAIN && r.endTime > 10,
      ),
    );

    // Jump past timer end -> cleanly pauses, suspends AudioContext, and fires callback
    fakeNow += 12_000;
    const expiredCheck = engine.evaluateSleepTimer();
    assert.equal(expiredCheck.phase, 'expired');
    assert.equal(engine.isPlaying(), false);
    assert.equal(sleepEndedCalls, 1);
    assert.ok(stats.suspendedCount >= 1);

    // Dispose tears down all nodes & closes AudioContext
    engine.dispose();
    assert.equal(stats.closedCount, 1);
    assert.ok(stats.stoppedSources >= 4);
    assert.ok(stats.disconnectedNodes >= 10);
  });
});

describe('Night Owl FM battery hygiene & safe fallback without AudioContext', () => {
  it('suspends AudioContext on mute and resumes on unmute without leaking contexts', () => {
    const stats: MockAudioStats = {
      createdContexts: 0,
      suspendedCount: 0,
      resumedCount: 0,
      closedCount: 0,
      stoppedSources: 0,
      disconnectedNodes: 0,
      exponentialRamps: [],
      linearRamps: [],
    };
    const engine = new NightOwlFmEngine({
      createAudioContext: () => createMockAudioContext(stats),
    });

    assert.equal(engine.start(), true);
    engine.setMuted(true);
    assert.equal(engine.isMuted(), true);
    assert.equal(stats.suspendedCount, 1);

    engine.setMuted(false);
    assert.equal(engine.isMuted(), false);
    assert.equal(stats.resumedCount, 1);
    assert.equal(stats.createdContexts, 1);

    engine.dispose();
    assert.equal(stats.closedCount, 1);
  });

  it('degrades gracefully without throwing when AudioContext is unavailable or throws', () => {
    const engineNull = new NightOwlFmEngine({
      createAudioContext: () => null,
    });
    assert.equal(engineNull.start(), false);
    assert.equal(engineNull.isSupported(), false);
    assert.equal(engineNull.isPlaying(), false);
    assert.doesNotThrow(() => {
      engineNull.setVolumes(applyNightOwlFmPreset('chai_adda'));
      engineNull.setChannelVolume('rain', 80);
      engineNull.setMuted(true);
      engineNull.setSleepTimer(30);
      engineNull.evaluateSleepTimer();
      engineNull.pause();
      engineNull.dispose();
    });

    const engineThrows = new NightOwlFmEngine({
      createAudioContext: () => {
        throw new Error('AudioContext blocked by policy');
      },
    });
    assert.equal(engineThrows.start(), false);
    assert.equal(engineThrows.isSupported(), false);
    engineThrows.dispose();
  });
});

describe('Night Owl FM local IndexedDB persistence & Command Palette integration', () => {
  it('persists mixer preset & volumes in IndexedDB vault and falls back cleanly on IDB error', async () => {
    const idbStore = new Map<string, unknown>();
    const mockIdb: AsyncKvBackend = {
      async get<T>(key: string) {
        return idbStore.get(key) as T | undefined;
      },
      async set<T>(key: string, value: T) {
        idbStore.set(key, value);
      },
      async delete(key: string) {
        idbStore.delete(key);
      },
    };

    const vault = new LocalVaultClient({
      backendOverride: mockIdb,
      localStorage: null,
    });

    const saved = await vault.saveNightOwlFmPrefs({
      preset: 'chai_adda',
      volumes: applyNightOwlFmPreset('chai_adda'),
      sleepTimerMinutes: 30,
      updatedAt: 1_700_000_000_000,
    });
    assert.equal(saved.preset, 'chai_adda');
    assert.equal(saved.sleepTimerMinutes, 30);

    const loaded = await vault.loadNightOwlFmPrefs();
    assert.deepEqual(loaded.volumes, applyNightOwlFmPreset('chai_adda'));
    assert.equal(loaded.preset, 'chai_adda');
    assert.equal(loaded.sleepTimerMinutes, 30);

    // Fallback test when IndexedDB rejects
    const memStorageMap = new Map<string, string>();
    const mockLocalStorage: StorageLike = {
      getItem: (k) => memStorageMap.get(k) ?? null,
      setItem: (k, v) => {
        memStorageMap.set(k, v);
      },
    };
    const failingIdb: AsyncKvBackend = {
      async get() {
        throw new Error('IDB quota denied');
      },
      async set() {
        throw new Error('IDB quota denied');
      },
      async delete() {
        throw new Error('IDB quota denied');
      },
    };

    const fallbackVault = new LocalVaultClient({
      backendOverride: failingIdb,
      localStorage: mockLocalStorage,
    });
    await fallbackVault.saveNightOwlFmPrefs({
      preset: 'custom',
      volumes: { rain: 60, tong: 20, lofi: 40, fan: 10 },
      sleepTimerMinutes: 60,
    });
    const fromFallback = await fallbackVault.loadNightOwlFmPrefs();
    assert.deepEqual(fromFallback.volumes, {
      rain: 60,
      tong: 20,
      lofi: 40,
      fan: 10,
    });
    assert.equal(fromFallback.sleepTimerMinutes, 60);
  });

  it('exposes Night Owl FM in the Blueprint OS ⌘K Command Palette in English and Bangla', () => {
    const enMatches = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'night owl fm');
    assert.ok(enMatches.length > 0);
    assert.equal(enMatches[0].id, 'night-owl-fm');

    const bnMatches = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'বৃষ্টি');
    assert.ok(bnMatches.some((cmd) => cmd.id === 'night-owl-fm'));
  });
});
