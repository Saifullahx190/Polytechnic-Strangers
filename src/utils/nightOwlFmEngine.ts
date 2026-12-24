/**
 * Zero-Download Procedural "Night Owl FM" Spatial Sound Engine (Pure Web Audio API).
 *
 * - 0 KB external audio assets — 100% browser-synthesized in real time:
 *   1. Monsoon Rain: stereo pink/brown noise + subtle spatial water droplets
 *   2. Dhaka Tong Stall Ambience: low-pass breathing distant murmur + soft ceramic teacup clinks
 *   3. Soft Lo-Fi Keys: generative pentatonic Rhodes-style chord progression + procedural reverb
 *   4. Hostel Desk Fan: steady low-frequency airflow hum + subtle 50Hz/100Hz soft motor warmth
 * - Strict battery & CPU hygiene:
 *   - Lazily instantiates AudioContext ONLY on explicit user tap (`start()`)
 *   - Immediately clears procedural timers and calls `ctx.suspend()` on mute, pause, or sleep timer end
 *   - Full node disconnection and `ctx.close()` on `dispose()`
 * - Graceful no-op fallback if `AudioContext` is unavailable or blocked.
 */

import {
  DEFAULT_NIGHT_OWL_FM_PREFS,
  MIN_EXPONENTIAL_GAIN,
  NIGHT_OWL_FM_CHANNELS,
  NIGHT_OWL_FM_CHANNEL_IDS,
  SLEEP_FADE_WINDOW_MS,
  clampChannelVolume,
  computeSleepTimerFadePlan,
  sanitizeSleepTimerMinutes,
  volumeToLinearGain,
  type NightOwlFmChannelId,
  type NightOwlFmVolumes,
  type SleepTimerMinutes,
} from '../shared/nightOwlFm.ts';

type AudioContextCtor = typeof AudioContext;

export interface NightOwlFmEngineCallbacks {
  onSleepTick?: (remainingMs: number, isFading: boolean) => void;
  onSleepEnded?: () => void;
}

export interface NightOwlFmEngineOptions {
  /** Injectable factory for unit testing without browser DOM globals. */
  createAudioContext?: () => AudioContext | null;
  /** Override fade-out window in ms (defaults to 30_000 ms). */
  fadeWindowMs?: number;
  /** Injectable clock for deterministic sleep-timer tests. */
  now?: () => number;
  callbacks?: NightOwlFmEngineCallbacks;
}

function getDefaultAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function defaultCreateAudioContext(): AudioContext | null {
  const Ctor = getDefaultAudioContextCtor();
  if (!Ctor) return null;
  return new Ctor();
}

const CHANNEL_MAX_GAIN: Record<NightOwlFmChannelId, number> = {
  rain: NIGHT_OWL_FM_CHANNELS[0].maxGain,
  tong: NIGHT_OWL_FM_CHANNELS[1].maxGain,
  lofi: NIGHT_OWL_FM_CHANNELS[2].maxGain,
  fan: NIGHT_OWL_FM_CHANNELS[3].maxGain,
};

/** Warm pentatonic-rooted lo-fi Rhodes chord voicings (Hz). */
const LOFI_CHORD_PROGRESSION: readonly (readonly number[])[] = [
  [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
  [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [196.0, 246.94, 293.66, 329.63, 440.0], // G6/9
  [293.66, 349.23, 440.0, 523.25, 659.25], // Dm9
  [220.0, 293.66, 329.63, 392.0, 440.0], // Asus4/9
];

function createSeamlessPinkBrownBuffer(
  ctx: AudioContext,
  seconds: number,
  mode: 'rain' | 'brown',
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1024, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let brown = 0;

    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.02 * white) / 1.02;

      if (mode === 'brown') {
        data[i] = Math.max(-0.92, Math.min(0.92, brown * 2.4));
      } else {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink =
          (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
        data[i] = Math.max(-0.94, Math.min(0.94, pink * 0.65 + brown * 1.35));
      }
    }

    // 140ms crossfade at loop seam so looping is completely click-free
    const fadeSamples = Math.min(
      Math.floor(sampleRate * 0.14),
      Math.floor(length / 8),
    );
    for (let i = 0; i < fadeSamples; i += 1) {
      const t = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      data[i] = data[i] * t + data[tailIdx] * (1 - t);
    }
  }

  return buffer;
}

function createWarmReverbImpulse(ctx: AudioContext, seconds = 1.8): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(512, Math.floor(sampleRate * seconds));
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const decay = Math.pow(1 - i / length, 2.8);
      const white = Math.random() * 2 - 1;
      // Gently low-pass the impulse tail for warm dark hall decay
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * decay * 0.55;
    }
  }

  return impulse;
}

function safeRampGain(
  param: AudioParam,
  target: number,
  now: number,
  durationSec: number,
): void {
  try {
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(Math.max(0, target), now + durationSec);
  } catch {
    try {
      param.value = Math.max(0, target);
    } catch {
      // Ignore audio param errors in restricted/mock environments
    }
  }
}

export class NightOwlFmEngine {
  private readonly createCtxFn: () => AudioContext | null;
  private readonly fadeWindowMs: number;
  private readonly nowFn: () => number;
  private callbacks: NightOwlFmEngineCallbacks;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sleepFadeGain: GainNode | null = null;
  private channelGains: Partial<Record<NightOwlFmChannelId, GainNode>> = {};
  private lofiInputNode: AudioNode | null = null;
  private managedNodes: AudioNode[] = [];
  private managedSources: Array<{ stop: () => void }> = [];

  private volumes: NightOwlFmVolumes = { ...DEFAULT_NIGHT_OWL_FM_PREFS.volumes };
  private playing = false;
  private muted = false;
  private supported: boolean | null = null;

  private dropletTimer: ReturnType<typeof setTimeout> | null = null;
  private clinkTimer: ReturnType<typeof setTimeout> | null = null;
  private lofiTimer: ReturnType<typeof setInterval> | null = null;
  private lofiChordIndex = 0;

  private sleepTimerMinutes: SleepTimerMinutes = 0;
  private sleepEndsAtMs: number | null = null;
  private sleepInterval: ReturnType<typeof setInterval> | null = null;
  private sleepFadeScheduled = false;

  constructor(options?: NightOwlFmEngineOptions) {
    this.createCtxFn = options?.createAudioContext ?? defaultCreateAudioContext;
    this.fadeWindowMs = options?.fadeWindowMs ?? SLEEP_FADE_WINDOW_MS;
    this.nowFn = options?.now ?? (() => Date.now());
    this.callbacks = options?.callbacks ?? {};
  }

  public setCallbacks(callbacks: NightOwlFmEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  public isSupported(): boolean {
    if (this.supported !== null) return this.supported;
    if (this.createCtxFn !== defaultCreateAudioContext) {
      return true;
    }
    return getDefaultAudioContextCtor() !== null;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolumes(): NightOwlFmVolumes {
    return { ...this.volumes };
  }

  public getSleepRemainingMs(): number {
    if (!this.sleepEndsAtMs || !this.playing) return 0;
    return Math.max(0, this.sleepEndsAtMs - this.nowFn());
  }

  public setVolumes(next: NightOwlFmVolumes): void {
    this.volumes = {
      rain: clampChannelVolume(next.rain),
      tong: clampChannelVolume(next.tong),
      lofi: clampChannelVolume(next.lofi),
      fan: clampChannelVolume(next.fan),
    };
    this.applyChannelGains(0.14);
  }

  public setChannelVolume(channelId: NightOwlFmChannelId, volumePct: number): void {
    this.volumes = {
      ...this.volumes,
      [channelId]: clampChannelVolume(volumePct),
    };
    this.applySingleChannelGain(channelId, 0.12);
  }

  /**
   * Lazily initializes Web Audio graph strictly on explicit user tap.
   * Returns false safely if AudioContext is unavailable or fails.
   */
  public start(initialVolumes?: NightOwlFmVolumes): boolean {
    if (initialVolumes) {
      this.volumes = {
        rain: clampChannelVolume(initialVolumes.rain),
        tong: clampChannelVolume(initialVolumes.tong),
        lofi: clampChannelVolume(initialVolumes.lofi),
        fan: clampChannelVolume(initialVolumes.fan),
      };
    }

    if (!this.ctx) {
      const ok = this.initAudioGraph();
      if (!ok) return false;
    }

    const ctx = this.ctx;
    if (!ctx) return false;

    this.playing = true;
    this.muted = false;

    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      if (this.sleepFadeGain) {
        this.sleepFadeScheduled = false;
        safeRampGain(this.sleepFadeGain.gain, 1, now, 0.15);
      }
      if (this.masterGain) {
        safeRampGain(this.masterGain.gain, 1, now, 0.45);
      }
      this.applyChannelGains(0.35);
      this.startProceduralSchedulers();
      if (this.sleepTimerMinutes > 0) {
        this.armSleepTimer(this.sleepTimerMinutes);
      }
      return true;
    } catch {
      this.playing = false;
      this.stopProceduralSchedulers();
      return false;
    }
  }

  /**
   * Pauses playback and suspends AudioContext + clears all timers to save CPU/battery.
   */
  public pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.stopProceduralSchedulers();
    this.clearSleepIntervalOnly();
    this.sleepEndsAtMs = null;
    this.sleepFadeScheduled = false;

    const ctx = this.ctx;
    if (ctx && this.masterGain) {
      const now = ctx.currentTime;
      safeRampGain(this.masterGain.gain, 0, now, 0.12);
    }
    if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
      void ctx.suspend().catch(() => {});
    }
  }

  /**
   * Master Mute toggle — immediately clears procedural timers & suspends AudioContext
   * while muted so zero background battery is consumed.
   */
  public setMuted(mute: boolean): void {
    this.muted = mute;
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;

    const now = ctx.currentTime;
    if (mute) {
      this.stopProceduralSchedulers();
      if (this.masterGain) {
        safeRampGain(this.masterGain.gain, 0, now, 0.1);
      }
      if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
        void ctx.suspend().catch(() => {});
      }
    } else {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {});
      }
      if (this.masterGain) {
        safeRampGain(this.masterGain.gain, 1, now, 0.2);
      }
      this.startProceduralSchedulers();
    }
  }

  /**
   * Arms or clears the Sleep Timer (`0 | 15 | 30 | 60` minutes).
   */
  public setSleepTimer(minutes: SleepTimerMinutes): void {
    const clean = sanitizeSleepTimerMinutes(minutes);
    this.sleepTimerMinutes = clean;
    this.clearSleepIntervalOnly();
    this.sleepFadeScheduled = false;

    if (clean === 0) {
      this.sleepEndsAtMs = null;
      if (this.ctx && this.sleepFadeGain && this.playing) {
        safeRampGain(this.sleepFadeGain.gain, 1, this.ctx.currentTime, 0.25);
      }
      this.callbacks.onSleepTick?.(0, false);
      return;
    }

    if (this.playing) {
      this.armSleepTimer(clean);
    } else {
      this.sleepEndsAtMs = null;
      this.callbacks.onSleepTick?.(clean * 60_000, false);
    }
  }

  /**
   * Advances / evaluates the active sleep timer immediately (also useful in deterministic tests).
   */
  public evaluateSleepTimer(): {
    phase: 'off' | 'steady' | 'fading' | 'expired';
    remainingMs: number;
  } {
    if (!this.sleepEndsAtMs || !this.playing) {
      return { phase: 'off', remainingMs: 0 };
    }

    const remainingMs = Math.max(0, this.sleepEndsAtMs - this.nowFn());
    const effectiveWindow = Math.min(
      this.fadeWindowMs,
      Math.max(1000, this.sleepTimerMinutes * 60_000),
    );
    const plan = computeSleepTimerFadePlan(remainingMs, effectiveWindow, 1);

    if (plan.phase === 'expired') {
      this.sleepTimerMinutes = 0;
      this.sleepEndsAtMs = null;
      this.sleepFadeScheduled = false;
      this.clearSleepIntervalOnly();
      this.pause();
      this.callbacks.onSleepTick?.(0, false);
      this.callbacks.onSleepEnded?.();
      return { phase: 'expired', remainingMs: 0 };
    }

    if (plan.phase === 'fading' && !this.sleepFadeScheduled && this.ctx && this.sleepFadeGain) {
      this.sleepFadeScheduled = true;
      try {
        const now = this.ctx.currentTime;
        const fadeSec = Math.max(0.05, remainingMs / 1000);
        const startVal = Math.max(MIN_EXPONENTIAL_GAIN, this.sleepFadeGain.gain.value || 1);
        this.sleepFadeGain.gain.cancelScheduledValues(now);
        this.sleepFadeGain.gain.setValueAtTime(startVal, now);
        if (typeof this.sleepFadeGain.gain.exponentialRampToValueAtTime === 'function') {
          this.sleepFadeGain.gain.exponentialRampToValueAtTime(
            MIN_EXPONENTIAL_GAIN,
            now + fadeSec,
          );
        } else {
          this.sleepFadeGain.gain.linearRampToValueAtTime(0, now + fadeSec);
        }
      } catch {
        // Fallback to stepped gain updates below if AudioParam throws
      }
    }

    this.callbacks.onSleepTick?.(remainingMs, plan.phase === 'fading');
    return { phase: plan.phase, remainingMs };
  }

  /**
   * Full cleanup on unmount: stops all timers, disconnects every node, closes AudioContext.
   */
  public dispose(): void {
    this.playing = false;
    this.muted = false;
    this.stopProceduralSchedulers();
    this.clearSleepIntervalOnly();
    this.sleepEndsAtMs = null;
    this.sleepFadeScheduled = false;

    for (const src of this.managedSources) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
    }
    this.managedSources = [];

    for (const node of this.managedNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.managedNodes = [];
    this.channelGains = {};
    this.masterGain = null;
    this.sleepFadeGain = null;
    this.lofiInputNode = null;

    if (this.ctx) {
      const toClose = this.ctx;
      this.ctx = null;
      if (toClose.state !== 'closed' && typeof toClose.close === 'function') {
        void toClose.close().catch(() => {});
      }
    }
  }

  private armSleepTimer(minutes: SleepTimerMinutes): void {
    this.clearSleepIntervalOnly();
    const durationMs = minutes * 60_000;
    this.sleepEndsAtMs = this.nowFn() + durationMs;
    this.sleepFadeScheduled = false;

    if (this.ctx && this.sleepFadeGain) {
      safeRampGain(this.sleepFadeGain.gain, 1, this.ctx.currentTime, 0.12);
    }

    this.callbacks.onSleepTick?.(durationMs, false);
    this.sleepInterval = setInterval(() => {
      this.evaluateSleepTimer();
    }, 500);
  }

  private clearSleepIntervalOnly(): void {
    if (this.sleepInterval) {
      clearInterval(this.sleepInterval);
      this.sleepInterval = null;
    }
  }

  private initAudioGraph(): boolean {
    let ctx: AudioContext | null = null;
    try {
      ctx = this.createCtxFn();
    } catch {
      ctx = null;
    }

    if (!ctx) {
      this.supported = false;
      return false;
    }

    this.supported = true;

    try {
      const now = ctx.currentTime;

      // Master Bus: channelGains -> masterGain -> sleepFadeGain -> (compressor) -> destination
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0, now);

      const sleepFadeGain = ctx.createGain();
      sleepFadeGain.gain.setValueAtTime(1, now);

      masterGain.connect(sleepFadeGain);
      this.managedNodes.push(masterGain, sleepFadeGain);

      if (typeof ctx.createDynamicsCompressor === 'function') {
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.015;
        compressor.release.value = 0.25;
        sleepFadeGain.connect(compressor);
        compressor.connect(ctx.destination);
        this.managedNodes.push(compressor);
      } else {
        sleepFadeGain.connect(ctx.destination);
      }

      // 1. Monsoon Rain channel
      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0, now);
      rainGain.connect(masterGain);

      const rainSource = ctx.createBufferSource();
      rainSource.buffer = createSeamlessPinkBrownBuffer(ctx, 4, 'rain');
      rainSource.loop = true;

      const rainHp = ctx.createBiquadFilter();
      rainHp.type = 'highpass';
      rainHp.frequency.value = 150;
      rainHp.Q.value = 0.6;

      const rainLp = ctx.createBiquadFilter();
      rainLp.type = 'lowpass';
      rainLp.frequency.value = 1050;
      rainLp.Q.value = 0.65;

      rainSource.connect(rainHp);
      rainHp.connect(rainLp);
      rainLp.connect(rainGain);
      rainSource.start(now);

      this.managedSources.push(rainSource);
      this.managedNodes.push(rainSource, rainHp, rainLp, rainGain);

      // 2. Dhaka Tong Stall Ambience channel (warm breathing murmur + clinks routed to tongGain)
      const tongGain = ctx.createGain();
      tongGain.gain.setValueAtTime(0, now);
      tongGain.connect(masterGain);

      const tongSource = ctx.createBufferSource();
      tongSource.buffer = createSeamlessPinkBrownBuffer(ctx, 4, 'brown');
      tongSource.loop = true;

      const tongHp = ctx.createBiquadFilter();
      tongHp.type = 'highpass';
      tongHp.frequency.value = 110;

      const tongLp = ctx.createBiquadFilter();
      tongLp.type = 'lowpass';
      tongLp.frequency.value = 340;
      tongLp.Q.value = 0.9;

      // Subtle breathing LFO on murmur filter frequency
      const murmurLfo = ctx.createOscillator();
      murmurLfo.type = 'sine';
      murmurLfo.frequency.value = 0.18;
      const murmurLfoDepth = ctx.createGain();
      murmurLfoDepth.gain.value = 65;
      murmurLfo.connect(murmurLfoDepth);
      murmurLfoDepth.connect(tongLp.frequency);
      murmurLfo.start(now);

      tongSource.connect(tongHp);
      tongHp.connect(tongLp);
      tongLp.connect(tongGain);
      tongSource.start(now);

      this.managedSources.push(tongSource, murmurLfo);
      this.managedNodes.push(
        tongSource,
        tongHp,
        tongLp,
        murmurLfo,
        murmurLfoDepth,
        tongGain,
      );

      // 3. Soft Lo-Fi Keys channel (warm filter + procedural hall reverb)
      const lofiGain = ctx.createGain();
      lofiGain.gain.setValueAtTime(0, now);
      lofiGain.connect(masterGain);

      const lofiFilter = ctx.createBiquadFilter();
      lofiFilter.type = 'lowpass';
      lofiFilter.frequency.value = 1150;
      lofiFilter.Q.value = 0.55;

      const lofiDry = ctx.createGain();
      lofiDry.gain.value = 0.68;
      lofiFilter.connect(lofiDry);
      lofiDry.connect(lofiGain);
      this.managedNodes.push(lofiFilter, lofiDry, lofiGain);

      if (typeof ctx.createConvolver === 'function') {
        const convolver = ctx.createConvolver();
        convolver.buffer = createWarmReverbImpulse(ctx, 1.85);
        const lofiWet = ctx.createGain();
        lofiWet.gain.value = 0.36;
        lofiFilter.connect(convolver);
        convolver.connect(lofiWet);
        lofiWet.connect(lofiGain);
        this.managedNodes.push(convolver, lofiWet);
      }

      // 4. Hostel Desk Fan channel (low-frequency airflow + subtle 50Hz/100Hz motor hum)
      const fanGain = ctx.createGain();
      fanGain.gain.setValueAtTime(0, now);
      fanGain.connect(masterGain);

      const fanSource = ctx.createBufferSource();
      fanSource.buffer = createSeamlessPinkBrownBuffer(ctx, 4, 'brown');
      fanSource.loop = true;

      const fanHp = ctx.createBiquadFilter();
      fanHp.type = 'highpass';
      fanHp.frequency.value = 42;

      const fanLp = ctx.createBiquadFilter();
      fanLp.type = 'lowpass';
      fanLp.frequency.value = 165;
      fanLp.Q.value = 0.8;

      fanSource.connect(fanHp);
      fanHp.connect(fanLp);
      fanLp.connect(fanGain);
      fanSource.start(now);

      const fanHum50 = ctx.createOscillator();
      fanHum50.type = 'sine';
      fanHum50.frequency.value = 50;
      const fanHum50Gain = ctx.createGain();
      fanHum50Gain.gain.value = 0.08;
      fanHum50.connect(fanHum50Gain);
      fanHum50Gain.connect(fanGain);
      fanHum50.start(now);

      const fanHum100 = ctx.createOscillator();
      fanHum100.type = 'sine';
      fanHum100.frequency.value = 100;
      const fanHum100Gain = ctx.createGain();
      fanHum100Gain.gain.value = 0.025;
      fanHum100.connect(fanHum100Gain);
      fanHum100Gain.connect(fanGain);
      fanHum100.start(now);

      this.managedSources.push(fanSource, fanHum50, fanHum100);
      this.managedNodes.push(
        fanSource,
        fanHp,
        fanLp,
        fanHum50,
        fanHum50Gain,
        fanHum100,
        fanHum100Gain,
        fanGain,
      );

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.sleepFadeGain = sleepFadeGain;
      this.channelGains = {
        rain: rainGain,
        tong: tongGain,
        lofi: lofiGain,
        fan: fanGain,
      };
      this.lofiInputNode = lofiFilter;
      return true;
    } catch {
      this.ctx = ctx;
      this.dispose();
      this.supported = false;
      return false;
    }
  }

  private applyChannelGains(rampSec: number): void {
    for (const id of NIGHT_OWL_FM_CHANNEL_IDS) {
      this.applySingleChannelGain(id, rampSec);
    }
  }

  private applySingleChannelGain(
    channelId: NightOwlFmChannelId,
    rampSec: number,
  ): void {
    const ctx = this.ctx;
    const node = this.channelGains[channelId];
    if (!ctx || !node) return;
    const linear = volumeToLinearGain(
      this.volumes[channelId],
      CHANNEL_MAX_GAIN[channelId],
    );
    safeRampGain(node.gain, linear, ctx.currentTime, rampSec);
  }

  private startProceduralSchedulers(): void {
    this.stopProceduralSchedulers();
    if (!this.playing || this.muted || !this.ctx) return;

    this.scheduleNextDroplet();
    this.scheduleNextTongClink();

    // Play an immediate gentle lo-fi chord if volume > 0, then continue every 4.6s
    if (this.volumes.lofi > 0) {
      this.triggerLofiChord();
    }
    this.lofiTimer = setInterval(() => {
      if (this.playing && !this.muted && this.volumes.lofi > 0) {
        this.triggerLofiChord();
      }
    }, 4600);
  }

  private stopProceduralSchedulers(): void {
    if (this.dropletTimer) {
      clearTimeout(this.dropletTimer);
      this.dropletTimer = null;
    }
    if (this.clinkTimer) {
      clearTimeout(this.clinkTimer);
      this.clinkTimer = null;
    }
    if (this.lofiTimer) {
      clearInterval(this.lofiTimer);
      this.lofiTimer = null;
    }
  }

  private scheduleNextDroplet(): void {
    if (!this.playing || this.muted) return;
    const delayMs = 420 + Math.floor(Math.random() * 820);
    this.dropletTimer = setTimeout(() => {
      this.dropletTimer = null;
      if (!this.playing || this.muted) return;
      if (this.volumes.rain > 0) {
        this.triggerRainDroplet();
      }
      this.scheduleNextDroplet();
    }, delayMs);
  }

  private triggerRainDroplet(): void {
    const ctx = this.ctx;
    const dest = this.channelGains.rain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const baseFreq = 1250 + Math.random() * 1350;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.055);

      const env = ctx.createGain();
      env.gain.setValueAtTime(MIN_EXPONENTIAL_GAIN, now);
      env.gain.linearRampToValueAtTime(0.055 + Math.random() * 0.04, now + 0.008);
      env.gain.exponentialRampToValueAtTime(MIN_EXPONENTIAL_GAIN, now + 0.075);

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = (Math.random() * 2 - 1) * 0.78;
        osc.connect(env);
        env.connect(panner);
        panner.connect(dest);
      } else {
        osc.connect(env);
        env.connect(dest);
      }

      osc.start(now);
      osc.stop(now + 0.085);
    } catch {
      // Ignore transient droplet scheduling error
    }
  }

  private scheduleNextTongClink(): void {
    if (!this.playing || this.muted) return;
    const delayMs = 2400 + Math.floor(Math.random() * 3400);
    this.clinkTimer = setTimeout(() => {
      this.clinkTimer = null;
      if (!this.playing || this.muted) return;
      if (this.volumes.tong > 0) {
        this.triggerCeramicClink();
      }
      this.scheduleNextTongClink();
    }, delayMs);
  }

  private triggerCeramicClink(): void {
    const ctx = this.ctx;
    const dest = this.channelGains.tong;
    if (!ctx || !dest || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const f1 = 2380 + Math.random() * 340;
      const f2 = 3780 + Math.random() * 440;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(f1, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(f2, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(MIN_EXPONENTIAL_GAIN, now);
      env.gain.linearRampToValueAtTime(0.045 + Math.random() * 0.025, now + 0.004);
      env.gain.exponentialRampToValueAtTime(MIN_EXPONENTIAL_GAIN, now + 0.085);

      osc1.connect(env);
      osc2.connect(env);

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = (Math.random() * 2 - 1) * 0.6;
        env.connect(panner);
        panner.connect(dest);
      } else {
        env.connect(dest);
      }

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.095);
      osc2.stop(now + 0.095);
    } catch {
      // Ignore transient clink error
    }
  }

  private triggerLofiChord(): void {
    const ctx = this.ctx;
    const dest = this.lofiInputNode;
    if (!ctx || !dest || ctx.state !== 'running') return;

    try {
      const chord =
        LOFI_CHORD_PROGRESSION[this.lofiChordIndex % LOFI_CHORD_PROGRESSION.length];
      this.lofiChordIndex += 1;

      const baseNow = ctx.currentTime;
      const noteWeight = 0.22 / Math.max(1, chord.length);

      chord.forEach((freq, idx) => {
        // Gentle strummed Rhodes feel (25ms offset per note)
        const startAt = baseNow + idx * 0.028;
        const stopAt = startAt + 4.1;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);

        const overtone = ctx.createOscillator();
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, startAt);
        // Slight warm detune
        overtone.detune.setValueAtTime(idx % 2 === 0 ? 4 : -4, startAt);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.16, startAt);

        const env = ctx.createGain();
        env.gain.setValueAtTime(MIN_EXPONENTIAL_GAIN, startAt);
        env.gain.linearRampToValueAtTime(noteWeight, startAt + 0.075);
        env.gain.exponentialRampToValueAtTime(MIN_EXPONENTIAL_GAIN, stopAt - 0.05);

        osc.connect(env);
        overtone.connect(overtoneGain);
        overtoneGain.connect(env);
        env.connect(dest);

        osc.start(startAt);
        overtone.start(startAt);
        osc.stop(stopAt);
        overtone.stop(stopAt);
      });
    } catch {
      // Ignore transient chord synthesis error
    }
  }
}
