export const POMODORO_FOCUS_MS = 25 * 60 * 1000;
export const POMODORO_BREAK_MS = 5 * 60 * 1000;

export type PomodoroPhase = 'focus' | 'break';

export interface PomodoroServerState {
  phase: PomodoroPhase;
  cycle: number;
  startedAt: number;
  endsAt: number;
  durationMs: number;
  startedBySocketId: string;
}

export interface PomodoroClientState {
  phase: PomodoroPhase;
  cycle: number;
  startedAt: number;
  endsAt: number;
  durationMs: number;
  startedBy: 'you' | 'stranger';
  serverNow: number;
}

export function createPomodoroFocus(
  startedBySocketId: string,
  cycle = 1,
  now = Date.now(),
  durationMs = POMODORO_FOCUS_MS,
): PomodoroServerState {
  const safeCycle = Math.max(1, Math.floor(cycle));
  const safeDuration = Math.max(1000, Math.floor(durationMs));
  return {
    phase: 'focus',
    cycle: safeCycle,
    startedAt: now,
    endsAt: now + safeDuration,
    durationMs: safeDuration,
    startedBySocketId,
  };
}

export function transitionPomodoroToBreak(
  state: PomodoroServerState,
  now = Date.now(),
  durationMs = POMODORO_BREAK_MS,
): PomodoroServerState {
  const safeDuration = Math.max(1000, Math.floor(durationMs));
  return {
    phase: 'break',
    cycle: state.cycle,
    startedAt: now,
    endsAt: now + safeDuration,
    durationMs: safeDuration,
    startedBySocketId: state.startedBySocketId,
  };
}

export function serializePomodoroForSocket(
  state: PomodoroServerState | null,
  viewerSocketId: string,
  now = Date.now(),
): PomodoroClientState | null {
  if (!state) return null;
  return {
    phase: state.phase,
    cycle: state.cycle,
    startedAt: state.startedAt,
    endsAt: state.endsAt,
    durationMs: state.durationMs,
    startedBy: state.startedBySocketId === viewerSocketId ? 'you' : 'stranger',
    serverNow: now,
  };
}

export function formatPomodoroClock(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function computePomodoroProgress(
  remainingMs: number,
  durationMs: number,
): number {
  if (durationMs <= 0) return 1;
  const elapsed = durationMs - Math.max(0, remainingMs);
  return Math.min(1, Math.max(0, elapsed / durationMs));
}
