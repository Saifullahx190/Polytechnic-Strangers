import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CampusShowdownStore,
  SHOWDOWN_DEPARTMENTS,
  SHOWDOWN_POINTS,
  SHOWDOWN_RATE_RULES,
  SHOWDOWN_SESSION_DAILY_POINT_CAP,
  formatShowdownCountdown,
  getMsUntilMidnightBst,
  getNextMidnightBstMs,
  getShowdownDayKey,
  mapDepartmentToShowdownId,
  mapInstituteToShowdownSector,
} from './campusShowdown.ts';
import {
  BLUEPRINT_COMMANDS,
  filterBlueprintCommands,
} from './blueprintOs.ts';

describe('CampusShowdown — Department & Sector Mapping', () => {
  it('maps all 8 core Polytechnic departments accurately and ignores Any Department', () => {
    assert.equal(SHOWDOWN_DEPARTMENTS.length, 8);
    assert.equal(mapDepartmentToShowdownId('Computer Science & Tech (CST)'), 'cst');
    assert.equal(mapDepartmentToShowdownId('Civil'), 'civil');
    assert.equal(mapDepartmentToShowdownId('Electrical'), 'eee');
    assert.equal(mapDepartmentToShowdownId('EEE'), 'eee');
    assert.equal(mapDepartmentToShowdownId('Mechanical'), 'mechanical');
    assert.equal(mapDepartmentToShowdownId('Electronics'), 'electronics');
    assert.equal(mapDepartmentToShowdownId('Power'), 'power');
    assert.equal(mapDepartmentToShowdownId('RAC'), 'rac');
    assert.equal(mapDepartmentToShowdownId('Architecture'), 'architecture');
    assert.equal(mapDepartmentToShowdownId('Any Department'), null);
    assert.equal(mapDepartmentToShowdownId(''), null);
    assert.equal(mapDepartmentToShowdownId(undefined), null);
  });

  it('maps Govt and Private polytechnic institutes into tug-of-war sectors', () => {
    assert.equal(
      mapInstituteToShowdownSector('Dhaka Polytechnic Institute'),
      'govt',
    );
    assert.equal(
      mapInstituteToShowdownSector('Chattogram Polytechnic Institute'),
      'govt',
    );
    assert.equal(
      mapInstituteToShowdownSector('Daffodil Polytechnic Institute'),
      'private',
    );
    assert.equal(
      mapInstituteToShowdownSector('Custom Unknown Private Poly'),
      'private',
    );
    assert.equal(mapInstituteToShowdownSector('Any Polytechnic'), null);
    assert.equal(mapInstituteToShowdownSector(''), null);
  });
});

describe('CampusShowdown — UTC+6 (BST) Rollover & Countdown', () => {
  it('computes Bangladesh UTC+6 day keys and exact midnight reset timestamps', () => {
    // 2026-04-12 17:59:59 UTC == 2026-04-12 23:59:59 BST
    const beforeMidnightBst = Date.UTC(2026, 3, 12, 17, 59, 59);
    // 2026-04-12 18:00:00 UTC == 2026-04-13 00:00:00 BST
    const atMidnightBst = Date.UTC(2026, 3, 12, 18, 0, 0);

    assert.equal(getShowdownDayKey(beforeMidnightBst), '2026-04-12');
    assert.equal(getShowdownDayKey(atMidnightBst), '2026-04-13');
    assert.equal(getNextMidnightBstMs(beforeMidnightBst), atMidnightBst);
    assert.equal(getMsUntilMidnightBst(beforeMidnightBst), 1000);
    assert.equal(formatShowdownCountdown(1000), '00:00:01');
    assert.equal(formatShowdownCountdown(3661_000), '01:01:01');
    assert.equal(formatShowdownCountdown(-5000), '00:00:00');
  });

  it('resets daily dept/sector counters, dedupe keys, and daily session caps on UTC+6 rollover', () => {
    const day1 = Date.UTC(2026, 3, 12, 17, 50, 0); // 23:50:00 BST
    const day2 = Date.UTC(2026, 3, 12, 18, 0, 5); // 00:00:05 BST next day

    const store = new CampusShowdownStore(day1);
    const res1 = store.awardPoints({
      sessionKey: 'sess-1',
      reason: 'peaceful_chat_60s',
      department: 'Computer Science & Tech (CST)',
      institute: 'Dhaka Polytechnic Institute',
      dedupeKey: 'room-abc:sess-1',
      nowMs: day1,
    });
    assert.equal(res1.awarded, true);
    assert.equal(res1.points, SHOWDOWN_POINTS.peaceful_chat_60s);

    const snapDay1 = store.getSnapshot([], [], day1);
    assert.equal(snapDay1.dayKey, '2026-04-12');
    assert.equal(snapDay1.totalPoints, 15);
    assert.equal(snapDay1.sectors.govt.points, 15);

    // Rollover at midnight BST resets everything cleanly
    const snapDay2 = store.getSnapshot([], [], day2);
    assert.equal(snapDay2.dayKey, '2026-04-13');
    assert.equal(snapDay2.totalPoints, 0);
    assert.equal(snapDay2.sectors.govt.points, 0);
    assert.equal(snapDay2.sectors.private.points, 0);
    assert.equal(snapDay2.sectors.govt.pct, 50);
    assert.equal(snapDay2.sectors.private.pct, 50);

    // Previously used dedupeKey can be awarded on the new day after cooldown
    const resDay2 = store.awardPoints({
      sessionKey: 'sess-1',
      reason: 'peaceful_chat_60s',
      department: 'Computer Science & Tech (CST)',
      institute: 'Dhaka Polytechnic Institute',
      dedupeKey: 'room-abc:sess-1',
      nowMs: day2,
    });
    assert.equal(resDay2.awarded, true);
  });
});

describe('CampusShowdown — Anti-Farming Rate Guards & Daily Caps', () => {
  it('enforces deduplication, per-reason cooldown, and sliding hourly caps', () => {
    const t0 = Date.UTC(2026, 3, 12, 6, 0, 0); // 12:00 BST
    const store = new CampusShowdownStore(t0);

    const first = store.awardPoints({
      sessionKey: 'ip:10.0.0.1',
      reason: 'arcade_win',
      department: 'Civil',
      institute: 'Dhaka Polytechnic Institute',
      dedupeKey: 'arcade:m1:s1',
      nowMs: t0,
    });
    assert.equal(first.awarded, true);

    // Same dedupe key rejected immediately
    const dup = store.awardPoints({
      sessionKey: 'ip:10.0.0.1',
      reason: 'arcade_win',
      department: 'Civil',
      institute: 'Dhaka Polytechnic Institute',
      dedupeKey: 'arcade:m1:s1',
      nowMs: t0 + 60_000,
    });
    assert.equal(dup.awarded, false);
    assert.equal(dup.reasonRejected, 'duplicate');

    // Cooldown rejection before minIntervalMs
    const tooFast = store.awardPoints({
      sessionKey: 'ip:10.0.0.1',
      reason: 'arcade_win',
      department: 'Civil',
      institute: 'Dhaka Polytechnic Institute',
      dedupeKey: 'arcade:m2:s1',
      nowMs: t0 + SHOWDOWN_RATE_RULES.arcade_win.minIntervalMs - 1000,
    });
    assert.equal(tooFast.awarded, false);
    assert.equal(tooFast.reasonRejected, 'cooldown');

    // Fill up remaining hourly quota for arcade_win (maxPerHour = 12, 1 already used)
    let ts = t0;
    for (let i = 2; i <= SHOWDOWN_RATE_RULES.arcade_win.maxPerHour; i += 1) {
      ts += SHOWDOWN_RATE_RULES.arcade_win.minIntervalMs + 1000;
      const ok = store.awardPoints({
        sessionKey: 'ip:10.0.0.1',
        reason: 'arcade_win',
        department: 'Civil',
        institute: 'Dhaka Polytechnic Institute',
        dedupeKey: `arcade:m${i}:s1`,
        nowMs: ts,
      });
      assert.equal(ok.awarded, true, `expected award #${i} to succeed`);
    }

    // Next attempt within same hour hits hourly_cap
    const overHour = store.awardPoints({
      sessionKey: 'ip:10.0.0.1',
      reason: 'arcade_win',
      department: 'Civil',
      institute: 'Dhaka Polytechnic Institute',
      dedupeKey: 'arcade:over-hour',
      nowMs: ts + SHOWDOWN_RATE_RULES.arcade_win.minIntervalMs + 1000,
    });
    assert.equal(overHour.awarded, false);
    assert.equal(overHour.reasonRejected, 'hourly_cap');
  });

  it('enforces the global per-session daily point ceiling to prevent farming', () => {
    let ts = Date.UTC(2026, 3, 12, 0, 10, 0); // 06:10 BST
    const store = new CampusShowdownStore(ts);
    let totalAwarded = 0;
    let hitDailyCap = false;

    // Spread across multiple hours of the same BST day so hourly caps reset,
    // isolating the daily session cap (350 pts).
    for (let hour = 0; hour < 6; hour += 1) {
      for (let i = 0; i < 4; i += 1) {
        ts += 11 * 60_000; // > 10m study_sprint cooldown
        const res = store.awardPoints({
          sessionKey: 'farmer-session',
          reason: 'study_sprint',
          department: 'Electrical',
          institute: 'Rajshahi Polytechnic Institute',
          dedupeKey: `sprint:${hour}:${i}`,
          nowMs: ts,
        });
        if (res.awarded) {
          totalAwarded += res.points;
        } else if (res.reasonRejected === 'daily_cap') {
          hitDailyCap = true;
          break;
        }
      }
      if (hitDailyCap) break;
      ts += 25 * 60_000; // advance sliding hour window
    }

    assert.equal(hitDailyCap, true);
    assert.ok(totalAwarded <= SHOWDOWN_SESSION_DAILY_POINT_CAP);
    assert.ok(
      totalAwarded + SHOWDOWN_POINTS.study_sprint >
        SHOWDOWN_SESSION_DAILY_POINT_CAP,
    );
  });

  it('rejects awards with no valid department or institute target', () => {
    const t0 = Date.UTC(2026, 3, 12, 6, 0, 0);
    const store = new CampusShowdownStore(t0);
    const res = store.awardPoints({
      sessionKey: 'anon-1',
      reason: 'viva_duel',
      department: 'Any Department',
      institute: 'Any Polytechnic',
      nowMs: t0,
    });
    assert.equal(res.awarded, false);
    assert.equal(res.reasonRejected, 'no_target');
  });
});

describe('CampusShowdown — Deterministic Ranking Tie-Breakers & Tug-of-War', () => {
  it('breaks ties strictly by points -> actionsCount -> activeCount -> canonical order', () => {
    const t0 = Date.UTC(2026, 3, 12, 7, 0, 0);
    const store = new CampusShowdownStore(t0);

    // Power gets 20 pts via 1 action (study_sprint = 20)
    store.awardPoints({
      sessionKey: 's-power',
      reason: 'study_sprint',
      department: 'Power',
      institute: 'Dhaka Polytechnic Institute',
      nowMs: t0,
    });

    // RAC gets 20 pts via 2 actions (2x viva_duel = 20) -> beats Power on actionsCount
    store.awardPoints({
      sessionKey: 's-rac-1',
      reason: 'viva_duel',
      department: 'RAC',
      institute: 'Daffodil Polytechnic Institute',
      nowMs: t0,
    });
    store.awardPoints({
      sessionKey: 's-rac-2',
      reason: 'viva_duel',
      department: 'RAC',
      institute: 'Daffodil Polytechnic Institute',
      nowMs: t0,
    });

    // Mechanical & Electronics tie at 0 points & 0 actions; Electronics has 3 active -> beats Mechanical
    const snap = store.getSnapshot(
      [
        'Dhaka Polytechnic Institute',
        'Daffodil Polytechnic Institute',
        'Daffodil Polytechnic Institute',
      ],
      ['Electronics', 'Electronics', 'Electronics', 'Mechanical'],
      t0,
    );

    assert.equal(snap.departments[0].id, 'rac');
    assert.equal(snap.departments[0].rank, 1);
    assert.equal(snap.departments[0].barScale, 1);
    assert.equal(snap.departments[1].id, 'power');
    assert.equal(snap.departments[1].rank, 2);
    assert.equal(snap.departments[2].id, 'electronics');
    assert.equal(snap.departments[3].id, 'mechanical');
    // Remaining 0-point / 0-active departments follow canonical SHOWDOWN_DEPARTMENTS order
    assert.deepEqual(
      snap.departments.slice(4).map((d) => d.id),
      ['cst', 'civil', 'eee', 'architecture'],
    );

    // Govt vs Private: Govt 20 pts (1 action) vs Private 20 pts (2 actions) -> Private leads on tie-breaker
    assert.equal(snap.sectors.govt.points, 20);
    assert.equal(snap.sectors.private.points, 20);
    assert.equal(snap.sectors.govt.pct + snap.sectors.private.pct, 100);
    assert.equal(snap.sectors.govt.pct, 50);
    assert.equal(snap.sectors.leader, 'private');
  });

  it('replicates verified awards to optional Redis StateAdapter counter sink', () => {
    const t0 = Date.UTC(2026, 3, 12, 8, 0, 0);
    const store = new CampusShowdownStore(t0);
    const calls: Array<{ key: string; delta?: number }> = [];

    const mockSink = {
      async incrementCounter(key: string, delta?: number): Promise<number> {
        calls.push({ key, delta });
        return delta ?? 1;
      },
    };

    const award = store.awardPoints({
      sessionKey: 's-redis',
      reason: 'peaceful_chat_60s',
      department: 'Computer Science & Tech (CST)',
      institute: 'Dhaka Polytechnic Institute',
      nowMs: t0,
    });
    store.replicateAwardToAdapter(mockSink, award);

    assert.equal(calls.length, 2);
    assert.equal(calls[0].key, 'showdown:2026-04-12:dept:cst');
    assert.equal(calls[0].delta, 15);
    assert.equal(calls[1].key, 'showdown:2026-04-12:sector:govt');
    assert.equal(calls[1].delta, 15);
  });

  it('registers Campus Showdown in Blueprint Command Palette for English & Bangla queries', () => {
    const enMatches = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'showdown');
    assert.equal(enMatches[0]?.id, 'campus-showdown');

    const bnMatches = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'শোডাউন');
    assert.equal(bnMatches[0]?.id, 'campus-showdown');
  });
});
