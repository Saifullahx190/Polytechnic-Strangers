let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  durationSec: number,
  gainPeak: number,
  delaySec = 0,
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Audio playback is optional; ignore autoplay restrictions silently.
  }
}

export function playMatchSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.14, 0.06, 0); // D5
  playTone(880.0, 0.2, 0.06, 0.1); // A5
}

export function playMessageSound(enabled: boolean) {
  if (!enabled) return;
  playTone(740.0, 0.1, 0.045, 0); // F#5
}

export function playLeaveSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440.0, 0.14, 0.04, 0);
  playTone(349.23, 0.18, 0.04, 0.09);
}
