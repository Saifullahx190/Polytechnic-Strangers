import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCampusLeaderboard,
  computeCampusPulse,
} from './campusPulse.ts';
import { ANY_INSTITUTE } from './institutes.ts';
import { DEFAULT_PREFERENCES, type MatchPreferences } from './constants.ts';
import { Matchmaker } from './matchmaker.ts';
import { sanitizePreferences } from './validation.ts';
import {
  TYPING_SPRINT_DURATION_MS,
  applyTypingProgress,
  createTypingSprint,
  evaluateTypingInput,
  finalizeTypingSprint,
  serializeTypingForSocket,
} from './miniGames.ts';
import { resolveSponsorConfig } from './sponsor.ts';
import {
  buildStoryCardSummary,
  formatStoryDuration,
} from '../utils/storyCardExport.ts';

describe('Live Top Active Polytechnics Campus Leaderboard', () => {
  it('ranks Top-5 institutes descending, excludes Any Polytechnic, and computes sharePct', () => {
    const sample = [
      ANY_INSTITUTE,
      ANY_INSTITUTE,
      'Dhaka Polytechnic Institute',
      'Dhaka Polytechnic Institute',
      'Dhaka Polytechnic Institute',
      'Chattogram Polytechnic Institute',
      'Chattogram Polytechnic Institute',
      'Rajshahi Polytechnic Institute',
      'Khulna Polytechnic Institute',
      'Sylhet Polytechnic Institute',
      'Bogura Polytechnic Institute',
    ];

    const top5 = computeCampusLeaderboard(sample, 5);
    assert.equal(top5.length, 5);
    assert.equal(top5[0].rank, 1);
    assert.equal(top5[0].institute, 'Dhaka Polytechnic Institute');
    assert.equal(top5[0].count, 3);
    assert.equal(top5[0].sharePct, 100);

    assert.equal(top5[1].rank, 2);
    assert.equal(top5[1].institute, 'Chattogram Polytechnic Institute');
    assert.equal(top5[1].count, 2);
    assert.equal(top5[1].sharePct, 67);

    // Ties at count 1 break alphabetically
    assert.equal(top5[2].institute, 'Bogura Polytechnic Institute');
    assert.equal(top5[3].institute, 'Khulna Polytechnic Institute');
    assert.equal(top5[4].institute, 'Rajshahi Polytechnic Institute');
  });

  it('embeds topInstitutes in computeCampusPulse without any personal identifiers', () => {
    const pulse = computeCampusPulse(
      ['CST / Computer', 'Electrical'],
      12,
      4,
      ['Dhaka Polytechnic Institute', 'Dhaka Polytechnic Institute', ANY_INSTITUTE],
      5,
    );
    assert.equal(pulse.totalActive, 12);
    assert.equal(pulse.topInstitutes.length, 1);
    assert.deepEqual(Object.keys(pulse.topInstitutes[0]).sort(), [
      'count',
      'institute',
      'rank',
      'sharePct',
    ]);
  });
});

describe('Adda Mode vs. Study / DUET / Career Mode Matchmaking', () => {
  it('isolates Study mode from Adda mode initially, matches two Study peers immediately, and falls back cleanly after 8s', () => {
    const mm = new Matchmaker();
    const studyPrefs: MatchPreferences = {
      ...DEFAULT_PREFERENCES,
      chatMode: 'study',
      department: 'CST / Computer',
    };
    const addaPrefs: MatchPreferences = {
      ...DEFAULT_PREFERENCES,
      chatMode: 'adda',
      department: 'CST / Computer',
    };

    // 1. Enqueue an Adda user, then a Study user -> should NOT match immediately
    const r1 = mm.enqueue('sock_adda', addaPrefs, 1000, 'tok_adda');
    assert.equal(r1.matched, false);

    const r2 = mm.enqueue('sock_study_1', studyPrefs, 1100, 'tok_study_1');
    assert.equal(r2.matched, false);

    // 2. Second Study user joins -> matches immediately with sock_study_1 in study mode
    const r3 = mm.enqueue('sock_study_2', studyPrefs, 1200, 'tok_study_2');
    assert.equal(r3.matched, true);
    if (r3.matched) {
      assert.equal(r3.infoForA.chatMode, 'study');
      assert.equal(r3.infoForB.chatMode, 'study');
      assert.equal(r3.infoForA.isFallbackMatch, false);
    }

    // 3. Another Study user waits while sock_adda is still in queue -> after 8s fallback matches with notice
    const r4 = mm.enqueue('sock_study_3', studyPrefs, 2000, 'tok_study_3');
    assert.equal(r4.matched, false);

    const fb = mm.tryMatchWithFallback('sock_study_3', 10_500);
    assert.equal(fb.matched, true);
    if (fb.matched) {
      const studyInfo =
        fb.entryA.socketId === 'sock_study_3' ? fb.infoForA : fb.infoForB;
      assert.equal(studyInfo.isFallbackMatch, true);
      assert.match(studyInfo.fallbackNote ?? '', /Study \/ DUET.*8s/i);
    }
  });

  it('sanitizes invalid chatMode values safely back to adda', () => {
    const clean = sanitizePreferences({ chatMode: 'invalid_mode' });
    assert.equal(clean.chatMode, 'adda');

    const study = sanitizePreferences({ chatMode: 'study' });
    assert.equal(study.chatMode, 'study');
  });
});

describe('20-Second Speed Typing / Tech Sprint Mini-Game', () => {
  it('computes progressPct, WPM, accuracy, blocks large pastes, and crowns the faster typist', () => {
    const startMs = 100_000;
    const sprint = createTypingSprint(
      'sockA',
      'sockB',
      undefined,
      startMs,
      () => 0,
    );
    assert.equal(sprint.durationMs, TYPING_SPRINT_DURATION_MS);
    assert.equal(sprint.finished, false);

    // Anti-paste guard rejects a sudden >28 character jump
    const pasteAttempt = applyTypingProgress(
      sprint,
      'sockA',
      sprint.prompt.text,
      ['sockA', 'sockB'],
      startMs + 2000,
    );
    assert.equal(pasteAttempt.ok, false);

    // Realistic chunked typing for sockA until completion
    let state = sprint;
    const fullText = sprint.prompt.text;
    let cursor = 0;
    let tick = startMs + 1000;
    while (cursor < fullText.length) {
      cursor = Math.min(fullText.length, cursor + 14);
      tick += 900;
      const step = applyTypingProgress(
        state,
        'sockA',
        fullText.slice(0, cursor),
        ['sockA', 'sockB'],
        tick,
      );
      assert.equal(step.ok, true);
      if (step.ok) {
        state = step.state;
      }
    }

    assert.equal(state.players.sockA.progressPct, 100);
    assert.ok(state.players.sockA.finishedAt !== null);
    assert.ok(state.players.sockA.wpm > 0);
    assert.equal(state.finished, false); // Waiting for sockB or 20s timer

    // Partial typing for sockB
    const bStep = applyTypingProgress(
      state,
      'sockB',
      fullText.slice(0, 12),
      ['sockA', 'sockB'],
      tick + 400,
    );
    assert.equal(bStep.ok, true);
    if (bStep.ok) state = bStep.state;

    // Timer expires -> finalizeTypingSprint crowns sockA
    const finalized = finalizeTypingSprint(
      state,
      ['sockA', 'sockB'],
      startMs + TYPING_SPRINT_DURATION_MS,
    );
    assert.equal(finalized.finished, true);
    assert.equal(finalized.winnerSocketId, 'sockA');
    assert.equal(finalized.scoresBySocket.sockA, 1);
    assert.equal(finalized.scoresBySocket.sockB, 0);

    const viewA = serializeTypingForSocket(finalized, 'sockA', 'sockB');
    const viewB = serializeTypingForSocket(finalized, 'sockB', 'sockA');
    assert.equal(viewA.status, 'won');
    assert.equal(viewB.status, 'lost');
    assert.equal(viewA.you.progressPct, 100);
    assert.equal(viewB.stranger.progressPct, 100);
  });

  it('evaluates prefix accuracy cleanly when a typo occurs', () => {
    const ev = evaluateTypingInput('git commit -m "fix"', 'git xommit', 4000);
    assert.equal(ev.completed, false);
    assert.ok(ev.progressPct < 50);
    assert.ok(ev.accuracy < 100);
  });
});

describe('9:16 Adda Summary Story Card & Sponsor Hook Validation', () => {
  it('formats durations and builds strictly anonymous summary metrics', () => {
    assert.equal(formatStoryDuration(42_000), '42s');
    assert.equal(formatStoryDuration(185_000), '3m 05s');
    assert.equal(formatStoryDuration(3_720_000), '1h 2m');

    const summary = buildStoryCardSummary({
      durationMs: 245_000,
      messagesExchanged: 38,
      chemistryPoints: 74,
      miniGameWins: 2,
      chatMode: 'study',
      departmentLabel: 'CST',
    });
    assert.equal(summary.durationLabel, '4m 05s');
    assert.equal(summary.messagesLabel, '38');
    assert.equal(summary.chemistryPct, 74);
    assert.equal(summary.miniGameWinsLabel, '2');
    assert.equal(summary.modeLabel, 'STUDY / DUET MODE');
    assert.equal(summary.departmentBadge, 'CST');
  });

  it('returns null when sponsor env is empty, accepts https links, and strips unsafe protocols', () => {
    assert.equal(resolveSponsorConfig('', 'https://example.com'), null);
    assert.equal(resolveSponsorConfig(undefined, undefined), null);

    const valid = resolveSponsorConfig(
      'BTEB Tech Academy',
      'https://btebtech.example.com/courses',
    );
    assert.deepEqual(valid, {
      name: 'BTEB Tech Academy',
      url: 'https://btebtech.example.com/courses',
    });

    const unsafe = resolveSponsorConfig(
      'Sponsor Name',
      'javascript:alert(1)',
    );
    assert.deepEqual(unsafe, {
      name: 'Sponsor Name',
      url: null,
    });
  });
});
