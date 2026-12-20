import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBangladeshClock,
  getBangladeshHour,
  isNightOwlWindow,
} from './nightOwl.ts';
import {
  buildCampusInviteUrl,
  parseCampusInviteParams,
  resolveInstituteBySlug,
  slugifyInstitute,
} from './campusInvite.ts';
import { ALL_INSTITUTES, ANY_INSTITUTE } from './institutes.ts';
import {
  PRIVACY_BANNER_TEXT,
  SafetyTransparencyTracker,
} from './transparency.ts';

describe('Night Owl Lab (BST UTC+6 window)', () => {
  it('activates strictly between 22:00 and 02:59 Bangladesh Standard Time', () => {
    // 21:59 BST = 15:59 UTC
    const beforeWindow = Date.parse('2026-05-10T15:59:00Z');
    assert.equal(getBangladeshHour(beforeWindow), 21);
    assert.equal(isNightOwlWindow(beforeWindow), false);

    // 22:00 BST = 16:00 UTC (start of Night Owl Lab)
    const startWindow = Date.parse('2026-05-10T16:00:00Z');
    assert.equal(getBangladeshHour(startWindow), 22);
    assert.equal(isNightOwlWindow(startWindow), true);

    // 00:30 BST = 18:30 UTC (midnight late-night adda)
    const midnightBst = Date.parse('2026-05-10T18:30:00Z');
    assert.equal(getBangladeshHour(midnightBst), 0);
    assert.equal(isNightOwlWindow(midnightBst), true);

    // 02:59 BST = 20:59 UTC (last minute of window)
    const endMinute = Date.parse('2026-05-10T20:59:00Z');
    assert.equal(getBangladeshHour(endMinute), 2);
    assert.equal(isNightOwlWindow(endMinute), true);

    // 03:00 BST = 21:00 UTC (window ends)
    const afterWindow = Date.parse('2026-05-10T21:00:00Z');
    assert.equal(getBangladeshHour(afterWindow), 3);
    assert.equal(isNightOwlWindow(afterWindow), false);
  });

  it('formats BST 12-hour clock labels cleanly', () => {
    assert.equal(
      formatBangladeshClock(Date.parse('2026-05-10T16:05:00Z')),
      '10:05 PM BST',
    );
    assert.equal(
      formatBangladeshClock(Date.parse('2026-05-10T18:00:00Z')),
      '12:00 AM BST',
    );
    assert.equal(
      formatBangladeshClock(Date.parse('2026-05-10T20:45:00Z')),
      '2:45 AM BST',
    );
  });
});

describe('Smart Campus Invite Links (?inst= & mode=)', () => {
  it('round-trips every single Polytechnic Institute in ALL_INSTITUTES without collision', () => {
    const specificInstitutes = ALL_INSTITUTES.filter(
      (inst) => inst !== ANY_INSTITUTE,
    );
    assert.ok(specificInstitutes.length >= 50);

    const seenSlugs = new Set<string>();
    for (const institute of specificInstitutes) {
      const slug = slugifyInstitute(institute);
      assert.ok(slug.length > 0, `Empty slug for ${institute}`);
      assert.equal(seenSlugs.has(slug), false, `Duplicate slug: ${slug}`);
      seenSlugs.add(slug);
      assert.equal(resolveInstituteBySlug(slug), institute);
    }

    // Spot-check special punctuation institutes
    assert.equal(
      resolveInstituteBySlug('coxs-bazar-polytechnic-institute'),
      "Cox's Bazar Polytechnic Institute",
    );
    assert.equal(
      resolveInstituteBySlug('bangladesh-survey-institute-cumilla'),
      'Bangladesh Survey Institute (Cumilla)',
    );
  });

  it('parses valid ?inst= and &mode= params and builds clean share URLs', () => {
    const parsed = parseCampusInviteParams(
      '?inst=dhaka-polytechnic-institute&mode=study',
    );
    assert.deepEqual(parsed, {
      institute: 'Dhaka Polytechnic Institute',
      chatMode: 'study',
    });

    const url = buildCampusInviteUrl(
      'https://polytechnicstrangers.bd/',
      'Dhaka Polytechnic Institute',
      'study',
    );
    assert.equal(
      url,
      'https://polytechnicstrangers.bd/?inst=dhaka-polytechnic-institute&mode=study',
    );

    assert.equal(
      buildCampusInviteUrl('https://polytechnicstrangers.bd', ANY_INSTITUTE),
      null,
    );
  });

  it('gracefully ignores invalid, unknown, or malicious slugs without throwing', () => {
    assert.deepEqual(
      parseCampusInviteParams('?inst=<script>alert(1)</script>&mode=hack'),
      { institute: null, chatMode: null },
    );
    assert.deepEqual(
      parseCampusInviteParams('?inst=nonexistent-campus-999&mode='),
      { institute: null, chatMode: null },
    );
    assert.deepEqual(parseCampusInviteParams(''), {
      institute: null,
      chatMode: null,
    });
  });
});

describe('SafetyTransparencyTracker (Live Public Non-PII Counter)', () => {
  it('tracks blocked and auto-blurred counts and resets daily totals at 00:00 BST', () => {
    const day1Late = Date.parse('2026-05-10T17:55:00Z'); // 23:55 BST May 10
    const day2Early = Date.parse('2026-05-10T18:05:00Z'); // 00:05 BST May 11

    const tracker = new SafetyTransparencyTracker(day1Late);
    tracker.recordMessageAutoBlocked(day1Late);
    tracker.recordMessageAutoBlocked(day1Late);
    tracker.recordMessageAutoBlurred(day1Late);

    const snap1 = tracker.getSnapshot({
      activeAutomatedShields: 3,
      serverUptimeSec: 120,
      nowMs: day1Late,
    });
    assert.equal(snap1.dateKey, '2026-05-10');
    assert.equal(snap1.messagesAutoBlockedToday, 2);
    assert.equal(snap1.messagesAutoBlockedSinceStart, 2);
    assert.equal(snap1.autoBlurredToday, 1);
    assert.equal(snap1.autoBlurredSinceStart, 1);
    assert.equal(snap1.activeAutomatedShields, 3);
    assert.equal(snap1.privacyBanner, PRIVACY_BANNER_TEXT);

    // Cross BST midnight: daily resets, sinceStart persists
    tracker.recordMessageAutoBlocked(day2Early);
    const snap2 = tracker.getSnapshot({
      activeAutomatedShields: 2,
      serverUptimeSec: 720,
      nowMs: day2Early,
    });
    assert.equal(snap2.dateKey, '2026-05-11');
    assert.equal(snap2.messagesAutoBlockedToday, 1);
    assert.equal(snap2.messagesAutoBlockedSinceStart, 3);
    assert.equal(snap2.autoBlurredToday, 0);
    assert.equal(snap2.autoBlurredSinceStart, 1);

    // Ensure strictly non-PII payload (no IP, token, snippet, or admin fields)
    const keys = Object.keys(snap2);
    for (const forbidden of ['ip', 'ips', 'messages', 'snippets', 'bans', 'tokens']) {
      assert.equal(keys.includes(forbidden), false);
    }
  });
});
