import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDivisionQuickMatchPreferences,
  computeDivisionActivityTier,
  computeDivisionPulse,
  DIVISION_BUZZING_THRESHOLD,
  INSTITUTE_PRIVACY_THRESHOLD,
  normalizeDivisionPulseList,
} from './divisions.ts';
import { computeCampusLeaderboard, computeCampusPulse } from './campusPulse.ts';
import { ANY_INSTITUTE } from './institutes.ts';
import { DEFAULT_PREFERENCES } from './constants.ts';
import { BLUEPRINT_COMMANDS, filterBlueprintCommands } from './blueprintOs.ts';

describe('Zero-PII Division Telemetry & Privacy Bucketing', () => {
  it('assigns coarse activity tiers (quiet | active | buzzing) cleanly across all 8 divisions', () => {
    assert.equal(computeDivisionActivityTier(0), 'quiet');
    assert.equal(computeDivisionActivityTier(-3), 'quiet');
    assert.equal(computeDivisionActivityTier(1), 'active');
    assert.equal(computeDivisionActivityTier(DIVISION_BUZZING_THRESHOLD - 1), 'active');
    assert.equal(computeDivisionActivityTier(DIVISION_BUZZING_THRESHOLD), 'buzzing');
    assert.equal(computeDivisionActivityTier(42), 'buzzing');

    const samples = [
      // 5 students in Dhaka -> buzzing
      { institute: 'Dhaka Polytechnic Institute', division: 'any' as const },
      { institute: 'Dhaka Polytechnic Institute', division: 'any' as const },
      { institute: 'Daffodil Polytechnic Institute', division: 'any' as const },
      { institute: 'Mirpur Polytechnic', division: 'any' as const },
      { institute: 'Any Polytechnic', division: 'dhaka' as const },
      // 2 students in Rajshahi -> active
      { institute: 'Rajshahi Polytechnic Institute', division: 'any' as const },
      { institute: 'Any Polytechnic', division: 'rajshahi' as const },
    ];

    const pulse = computeDivisionPulse(samples);
    assert.equal(pulse.length, 8);

    const dhaka = pulse.find((d) => d.id === 'dhaka')!;
    const rajshahi = pulse.find((d) => d.id === 'rajshahi')!;
    const barishal = pulse.find((d) => d.id === 'barishal')!;

    assert.equal(dhaka.onlineCount, 5);
    assert.equal(dhaka.activityTier, 'buzzing');
    assert.equal(rajshahi.onlineCount, 2);
    assert.equal(rajshahi.activityTier, 'active');
    assert.equal(barishal.onlineCount, 0);
    assert.equal(barishal.activityTier, 'quiet');

    // Zero-PII check: strictly aggregated numeric fields only
    for (const item of pulse) {
      assert.deepEqual(Object.keys(item).sort(), [
        'activeCampusCount',
        'activityTier',
        'directoryCampusCount',
        'id',
        'intensity',
        'nameBn',
        'nameEn',
        'onlineCount',
      ]);
    }
  });

  it('withholds single-student institutes below INSTITUTE_PRIVACY_THRESHOLD in public pulse', () => {
    const institutes = [
      'Dhaka Polytechnic Institute',
      'Dhaka Polytechnic Institute',
      'Sylhet Polytechnic Institute', // only 1 student — must be withheld when threshold=2
      'Khulna Polytechnic Institute', // only 1 student — must be withheld when threshold=2
    ];

    const guarded = computeCampusLeaderboard(
      institutes,
      5,
      INSTITUTE_PRIVACY_THRESHOLD,
    );
    assert.equal(guarded.length, 1);
    assert.equal(guarded[0].institute, 'Dhaka Polytechnic Institute');
    assert.equal(guarded[0].count, 2);

    const pulse = computeCampusPulse(
      ['CST / Computer', 'Electrical'],
      4,
      4,
      institutes,
      5,
      INSTITUTE_PRIVACY_THRESHOLD,
    );
    assert.equal(pulse.topInstitutes.length, 1);
    assert.equal(pulse.topInstitutes[0].institute, 'Dhaka Polytechnic Institute');
  });

  it('bounds unique campus tracking memory per division against adversarial custom strings', () => {
    const flood = Array.from({ length: 400 }, (_, i) => ({
      institute: `Dhaka Custom Technical Institute ${i}`,
      division: 'dhaka' as const,
    }));
    const pulse = computeDivisionPulse(flood);
    const dhaka = pulse.find((d) => d.id === 'dhaka')!;
    assert.equal(dhaka.onlineCount, 400);
    assert.ok(dhaka.activeCampusCount <= 256);
    assert.equal(dhaka.activityTier, 'buzzing');
  });

  it('normalizes partial or legacy divisionPulse arrays cleanly into all 8 divisions', () => {
    const partial = [
      {
        id: 'sylhet' as const,
        nameEn: 'Sylhet',
        nameBn: 'সিলেট',
        onlineCount: 6,
        activeCampusCount: 2,
        directoryCampusCount: 10,
        intensity: 1,
        // intentionally simulate missing activityTier from older cache
        activityTier: undefined as unknown as 'buzzing',
      },
    ];
    const normalized = normalizeDivisionPulseList(partial);
    assert.equal(normalized.length, 8);
    assert.equal(normalized.find((d) => d.id === 'sylhet')?.activityTier, 'buzzing');
    assert.equal(normalized.find((d) => d.id === 'khulna')?.activityTier, 'quiet');
  });
});

describe('1-Tap Division Quick-Match Logic & Command Palette Radar Action', () => {
  it('pre-selects a division, clears conflicting single-institute lock, and preserves department filters', () => {
    const base = {
      ...DEFAULT_PREFERENCES,
      institute: 'Dhaka Polytechnic Institute',
      department: 'CST / Computer' as const,
      matchMode: 'same_institute' as const,
      division: 'any' as const,
    };

    const quick = buildDivisionQuickMatchPreferences(base, 'chattogram');
    assert.equal(quick.division, 'chattogram');
    assert.equal(quick.institute, ANY_INSTITUTE);
    assert.equal(quick.matchMode, 'any');
    assert.equal(quick.department, 'CST / Computer');

    // Preserves same_department mode when switching divisions
    const deptMode = buildDivisionQuickMatchPreferences(
      { ...base, matchMode: 'same_department' as const },
      'rajshahi',
    );
    assert.equal(deptMode.division, 'rajshahi');
    assert.equal(deptMode.matchMode, 'same_department');

    // Resets cleanly to All BD ('any')
    const allBd = buildDivisionQuickMatchPreferences(quick, 'any');
    assert.equal(allBd.division, 'any');
  });

  it('surfaces Campus Pulse Radar via Command Palette EN and Bangla radar queries', () => {
    const enMatch = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'radar');
    assert.ok(enMatch.length > 0);
    assert.equal(enMatch[0].id, 'campus-map');

    const bnMatch = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'রাডার');
    assert.ok(bnMatch.length > 0);
    assert.equal(bnMatch[0].id, 'campus-map');
  });
});
