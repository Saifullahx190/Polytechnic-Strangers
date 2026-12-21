import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSmartQuickReplies,
  computeWorkerChemistryState,
  runPreflightSafetyScreen,
} from '../shared/chatEngineCore.ts';
import { ChatEngineClient, type WorkerLike } from './chatEngineClient.ts';
import {
  HAPTIC_PATTERNS,
  isHapticsSupported,
  triggerHaptic,
} from './haptics.ts';
import {
  prefersReducedMotion,
  runViewTransition,
} from './viewTransitions.ts';
import {
  WakeLockController,
  type VisibilityDocumentLike,
  type WakeLockNavigatorLike,
  type WakeLockSentinelLike,
} from '../hooks/useWakeLock.ts';
import type { ChatEngineWorkerRequest } from '../workers/chatEngine.worker.ts';

test('computeSmartQuickReplies produces context-aware Bangla/Banglish/EN quick-reply chips', () => {
  const addaOpenersEn = computeSmartQuickReplies({
    messages: [],
    lang: 'en',
    chatMode: 'adda',
  });
  assert.equal(addaOpenersEn.length, 4);
  assert.ok(addaOpenersEn[0].includes('Assalamu Alaikum'));

  const studyOpenersBn = computeSmartQuickReplies({
    messages: [],
    lang: 'bn',
    chatMode: 'study',
  });
  assert.equal(studyOpenersBn.length, 4);
  assert.ok(studyOpenersBn[0].includes('DUET'));

  const greetingReply = computeSmartQuickReplies({
    messages: [{ sender: 'stranger', text: 'Assalamu alaikum kemon acho?' }],
    lang: 'en',
    chatMode: 'adda',
    userDepartment: 'Computer Science & Technology (CST)',
  });
  assert.ok(greetingReply[0].includes('Walaikum Assalam'));
  assert.ok(
    greetingReply.some((chip) => chip.includes('CST')),
    'Should personalize greeting chip with user department acronym when set',
  );

  const duetReply = computeSmartQuickReplies({
    messages: [
      { sender: 'you', text: 'Hi!' },
      { sender: 'stranger', text: 'DUET exam ar lab report niye chap e achi' },
    ],
    lang: 'en',
    chatMode: 'study',
  });
  assert.ok(duetReply.some((chip) => /DUET|CGPA|Lab/i.test(chip)));

  const codingReplyBn = computeSmartQuickReplies({
    messages: [
      { sender: 'stranger', text: 'React আর freelancing শিখছি এখন' },
    ],
    lang: 'bn',
    chatMode: 'adda',
  });
  assert.ok(codingReplyBn.some((chip) => chip.includes('টেক স্ট্যাক') || chip.includes('Speed Typing')));

  const gamesReply = computeSmartQuickReplies({
    messages: [{ sender: 'stranger', text: 'So bored, wanna play a game?' }],
    lang: 'en',
    chatMode: 'adda',
  });
  assert.ok(gamesReply.some((chip) => /Truth or Dare|Vibe Check/i.test(chip)));
});

test('ChatEngineClient dispatches tasks to Web Worker and strictly terminates worker on dispose()', async () => {
  let terminatedCount = 0;
  const postedTypes: string[] = [];

  const mockWorker: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(raw: unknown) {
      const req = raw as ChatEngineWorkerRequest;
      postedTypes.push(req.type);
      queueMicrotask(() => {
        if (!mockWorker.onmessage) return;
        if (req.type === 'preflight_safety') {
          mockWorker.onmessage({
            data: {
              id: req.id,
              ok: true,
              result: runPreflightSafetyScreen(req.payload.text),
            },
          });
        } else if (req.type === 'quick_replies') {
          mockWorker.onmessage({
            data: {
              id: req.id,
              ok: true,
              result: computeSmartQuickReplies(req.payload),
            },
          });
        } else if (req.type === 'chemistry') {
          mockWorker.onmessage({
            data: {
              id: req.id,
              ok: true,
              result: computeWorkerChemistryState(req.payload),
            },
          });
        }
      });
    },
    terminate() {
      terminatedCount += 1;
    },
  };

  const client = new ChatEngineClient(() => mockWorker);
  assert.equal(client.isUsingWorker(), true);

  const safety = await client.screenMessage('Call me at 01712345678 bro');
  assert.equal(safety.result.triggered, true);
  assert.ok(!safety.result.sanitizedText.includes('01712345678'));

  const replies = await client.suggestQuickReplies({
    messages: [{ sender: 'stranger', text: 'Kon department ar shift?' }],
    lang: 'en',
    chatMode: 'adda',
  });
  assert.equal(replies.length, 4);
  assert.ok(replies.some((c) => /Shift|Reveal/i.test(c)));

  const chem = await client.computeChemistry({ points: 35, delta: 10 });
  assert.equal(chem.points, 45);
  assert.equal(chem.stampsUnlocked, true);

  assert.deepEqual(postedTypes, ['preflight_safety', 'quick_replies', 'chemistry']);

  client.dispose();
  assert.equal(client.isDisposed(), true);
  assert.equal(client.isUsingWorker(), false);
  assert.equal(terminatedCount, 1);

  // Idempotent second dispose does not double-terminate
  client.dispose();
  assert.equal(terminatedCount, 1);
});

test('ChatEngineClient falls back gracefully to main thread when Worker is unavailable or errors', async () => {
  // 1. Worker unavailable
  const fallbackClient = new ChatEngineClient(() => null);
  assert.equal(fallbackClient.isUsingWorker(), false);

  const screened = await fallbackClient.screenMessage('Join t.me/spamchannel now');
  assert.equal(screened.result.triggered, true);
  assert.ok(!screened.result.sanitizedText.includes('t.me/spamchannel'));

  const chips = await fallbackClient.suggestQuickReplies({
    messages: [],
    lang: 'bn',
    chatMode: 'adda',
  });
  assert.equal(chips.length, 4);
  fallbackClient.dispose();

  // 2. Worker throws onerror while request is in flight -> degrades cleanly & terminates
  let terminated = false;
  const crashingWorker: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage() {
      queueMicrotask(() => {
        crashingWorker.onerror?.(new Error('Simulated worker crash'));
      });
    },
    terminate() {
      terminated = true;
    },
  };

  const client = new ChatEngineClient(() => crashingWorker);
  const chem = await client.computeChemistry({ points: 20, delta: 15 });
  assert.equal(chem.points, 35);
  assert.equal(terminated, true);
  assert.equal(client.isUsingWorker(), false);
  client.dispose();
});

test('Haptic feedback utility respects opt-in flag, patterns, and unsupported browsers', () => {
  const calls: Array<number | number[]> = [];
  const mockNav = {
    vibrate(pattern: number | number[]) {
      calls.push(pattern);
      return true;
    },
  };

  assert.equal(isHapticsSupported(mockNav), true);
  assert.equal(isHapticsSupported({}), false);

  // Disabled -> no vibration
  assert.equal(triggerHaptic('match', false, mockNav), false);
  assert.equal(calls.length, 0);

  // Enabled -> subtle 15-30ms micro-vibration patterns
  assert.equal(triggerHaptic('match', true, mockNav), true);
  assert.equal(triggerHaptic('reveal', true, mockNav), true);
  assert.equal(triggerHaptic('win', true, mockNav), true);
  assert.equal(triggerHaptic('tap', true, mockNav), true);
  assert.deepEqual(calls, [
    HAPTIC_PATTERNS.match,
    HAPTIC_PATTERNS.reveal,
    HAPTIC_PATTERNS.win,
    HAPTIC_PATTERNS.tap,
  ]);

  // Unsupported browser -> silently ignored
  assert.equal(triggerHaptic('match', true, {}), false);

  // Throwing vibrate implementation -> safely swallowed
  assert.equal(
    triggerHaptic('win', true, {
      vibrate() {
        throw new Error('Blocked');
      },
    }),
    false,
  );
});

test('runViewTransition uses document.startViewTransition when supported and respects prefers-reduced-motion', () => {
  let updated = 0;
  let startedTransitions = 0;

  const mockDoc = {
    startViewTransition(cb: () => void) {
      startedTransitions += 1;
      cb();
      return { finished: Promise.resolve() };
    },
  };

  const normalWin = {
    matchMedia: () => ({ matches: false }),
  };
  const reducedMotionWin = {
    matchMedia: () => ({ matches: true }),
  };

  assert.equal(prefersReducedMotion(normalWin), false);
  assert.equal(prefersReducedMotion(reducedMotionWin), true);

  // Supported browser + normal motion -> uses View Transitions API
  const usedApi = runViewTransition(() => {
    updated += 1;
  }, mockDoc, normalWin);
  assert.equal(usedApi, true);
  assert.equal(startedTransitions, 1);
  assert.equal(updated, 1);

  // prefers-reduced-motion -> bypasses transition animation but runs update immediately
  const usedReduced = runViewTransition(() => {
    updated += 1;
  }, mockDoc, reducedMotionWin);
  assert.equal(usedReduced, false);
  assert.equal(startedTransitions, 1);
  assert.equal(updated, 2);

  // Unsupported browser -> runs update directly
  const usedUnsupported = runViewTransition(() => {
    updated += 1;
  }, {}, normalWin);
  assert.equal(usedUnsupported, false);
  assert.equal(updated, 3);
});

test('WakeLockController acquires, releases on tab hidden, re-acquires on visible, and cleans up on dispose()', async () => {
  let requestCount = 0;
  let releaseCount = 0;
  let visibilityState: 'visible' | 'hidden' = 'visible';
  const docListeners = new Set<() => void>();

  const mockDoc: VisibilityDocumentLike = {
    get visibilityState() {
      return visibilityState;
    },
    addEventListener(_type, listener) {
      docListeners.add(listener);
    },
    removeEventListener(_type, listener) {
      docListeners.delete(listener);
    },
  };

  const mockNav: WakeLockNavigatorLike = {
    wakeLock: {
      async request(type: 'screen'): Promise<WakeLockSentinelLike> {
        assert.equal(type, 'screen');
        requestCount += 1;
        let released = false;
        const releaseListeners = new Set<() => void>();
        return {
          get released() {
            return released;
          },
          async release() {
            if (released) return;
            released = true;
            releaseCount += 1;
            for (const fn of releaseListeners) fn();
          },
          addEventListener(_t, fn) {
            releaseListeners.add(fn);
          },
          removeEventListener(_t, fn) {
            releaseListeners.delete(fn);
          },
        };
      },
    },
  };

  const states: boolean[] = [];
  const controller = new WakeLockController({
    navigatorLike: mockNav,
    documentLike: mockDoc,
    onChange: (active) => states.push(active),
  });

  assert.equal(controller.isSupported(), true);
  assert.equal(await controller.setActive(true), true);
  assert.equal(controller.isActive(), true);
  assert.equal(requestCount, 1);

  // Tab hidden -> auto-releases wake lock
  visibilityState = 'hidden';
  await controller.handleVisibilityChange();
  assert.equal(controller.isActive(), false);
  assert.equal(releaseCount, 1);

  // Tab visible again while still desired -> auto-reacquires wake lock
  visibilityState = 'visible';
  await controller.handleVisibilityChange();
  assert.equal(controller.isActive(), true);
  assert.equal(requestCount, 2);

  // Dispose -> releases wake lock & removes visibility listener
  await controller.dispose();
  assert.equal(controller.isActive(), false);
  assert.equal(releaseCount, 2);
  assert.equal(docListeners.size, 0);
  assert.ok(states.includes(true));
  assert.equal(states[states.length - 1], false);

  // Graceful no-op when navigator.wakeLock is unsupported
  const unsupported = new WakeLockController({
    navigatorLike: {},
    documentLike: mockDoc,
  });
  assert.equal(unsupported.isSupported(), false);
  assert.equal(await unsupported.setActive(true), false);
  await unsupported.dispose();
});
