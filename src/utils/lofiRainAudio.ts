/**
 * Pure Web Audio API procedural Lo-Fi Rain engine.
 * - Zero external audio files (0 KB asset overhead)
 * - Soft pink/brown filtered noise loop with seamless crossfaded edges
 * - Gentle fade-in / fade-out via GainNode
 * - Strict AudioContext & node teardown on stop/dispose to prevent memory or audio leaks
 */

const TARGET_GAIN = 0.15;
const FADE_IN_SEC = 0.65;
const FADE_OUT_SEC = 0.35;
const BUFFER_SECONDS = 4;

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function createSeamlessRainBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * BUFFER_SECONDS;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    // Paul Kellet pink-noise approximation blended with gentle brown warmth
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
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;

      brown = (brown + 0.02 * white) / 1.02;
      data[i] = Math.max(-0.95, Math.min(0.95, pink * 0.65 + brown * 1.45));
    }

    // 120ms crossfade at loop seam so looping is completely click-free
    const fadeSamples = Math.min(Math.floor(sampleRate * 0.12), Math.floor(length / 8));
    for (let i = 0; i < fadeSamples; i += 1) {
      const t = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      data[i] = data[i] * t + data[tailIdx] * (1 - t);
    }
  }

  return buffer;
}

export class LofiRainEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private highpass: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  public isRunning(): boolean {
    return this.active;
  }

  public start(): boolean {
    if (this.active) return true;
    this.cleanupImmediate();

    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;

    try {
      const ctx = new Ctor();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const source = ctx.createBufferSource();
      source.buffer = createSeamlessRainBuffer(ctx);
      source.loop = true;

      // Soft rooftop rain tonal shaping (warm lows, gentle air, zero harsh hiss)
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 140;
      highpass.Q.value = 0.6;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 920;
      lowpass.Q.value = 0.7;

      const gainNode = ctx.createGain();
      const now = ctx.currentTime;
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(TARGET_GAIN, now + FADE_IN_SEC);

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(gainNode);
      gainNode.connect(ctx.destination);
      source.start(now);

      this.ctx = ctx;
      this.source = source;
      this.highpass = highpass;
      this.lowpass = lowpass;
      this.gainNode = gainNode;
      this.active = true;
      return true;
    } catch {
      this.cleanupImmediate();
      return false;
    }
  }

  public stop(): void {
    if (!this.active && !this.ctx) return;
    this.active = false;

    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    const ctx = this.ctx;
    const gainNode = this.gainNode;

    if (ctx && gainNode && ctx.state === 'running') {
      try {
        const now = ctx.currentTime;
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
      } catch {
        // Fall through to immediate cleanup
      }

      this.stopTimer = setTimeout(() => {
        this.stopTimer = null;
        this.cleanupImmediate();
      }, Math.ceil(FADE_OUT_SEC * 1000) + 40);
      return;
    }

    this.cleanupImmediate();
  }

  public dispose(): void {
    this.active = false;
    this.cleanupImmediate();
  }

  private cleanupImmediate(): void {
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        this.source.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.source = null;
    }
    for (const node of [this.highpass, this.lowpass, this.gainNode]) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect error
        }
      }
    }
    this.highpass = null;
    this.lowpass = null;
    this.gainNode = null;

    if (this.ctx) {
      const toClose = this.ctx;
      this.ctx = null;
      if (toClose.state !== 'closed') {
        void toClose.close().catch(() => {});
      }
    }
  }
}
