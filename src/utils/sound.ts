let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  startFreq: number,
  durationSec: number,
  gainPeak: number,
  delaySec = 0,
  options?: {
    endFreq?: number;
    type?: OscillatorType;
    attackSec?: number;
  },
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const attack = options?.attackSec ?? 0.012;

    osc.type = options?.type ?? 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    if (options?.endFreq && options.endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        options.endFreq,
        now + durationSec * 0.85,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected audio nodes
      }
    };

    osc.start(now);
    osc.stop(now + durationSec + 0.025);
  } catch {
    // Audio playback is optional; ignore autoplay restrictions silently.
  }
}

/** Soft radar ping with harmonic fifth shimmer on match */
export function playMatchSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.16, 0.05, 0, { type: 'sine' }); // D5
  playTone(880.0, 0.24, 0.055, 0.085, { type: 'triangle' }); // A5
  playTone(1174.66, 0.28, 0.03, 0.14, { type: 'sine' }); // D6 harmonic tail
}

/** Crisp tactile pop on incoming message */
export function playMessageSound(enabled: boolean) {
  if (!enabled) return;
  playTone(520.0, 0.085, 0.042, 0, {
    endFreq: 780.0,
    type: 'sine',
    attackSec: 0.006,
  });
}

/** Celebratory bright chime on Polytechnic Vibe Stamp */
export function playStampSound(enabled: boolean) {
  if (!enabled) return;
  playTone(659.25, 0.14, 0.045, 0, { type: 'triangle' }); // E5
  playTone(987.77, 0.18, 0.048, 0.065, { type: 'sine' }); // B5
  playTone(1318.51, 0.26, 0.038, 0.13, { type: 'sine' }); // E6
}

/** Soft descending two-note leave cue */
export function playLeaveSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440.0, 0.14, 0.038, 0, { endFreq: 415.0, type: 'sine' });
  playTone(329.63, 0.2, 0.035, 0.085, { endFreq: 293.66, type: 'sine' });
}
