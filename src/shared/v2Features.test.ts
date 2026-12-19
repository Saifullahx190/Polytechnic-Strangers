import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CampusVibeStore,
  MAX_VIBES,
  MAX_VIBE_LENGTH,
  VIBE_COOLDOWN_MS,
  VIBE_TTL_MS,
  validateVibeText,
} from './vibes.ts';
import {
  MAX_STROKE_POINTS,
  validateSketchStroke,
} from './sketchpad.ts';
import {
  CHEMISTRY_STAMP_UNLOCK_POINTS,
  VIBE_STAMPS,
  computeChemistryState,
  isValidVibeStampId,
} from './chemistry.ts';
import { getUiStrings } from './i18n.ts';
import { resolveInitialTheme } from '../hooks/useTheme.ts';
import { resolveInitialLanguage } from '../hooks/useLanguage.ts';

test('Default Dark Mode strictly defaults to dark unless user explicitly chose light', () => {
  assert.equal(resolveInitialTheme(null), 'dark');
  assert.equal(resolveInitialTheme(''), 'dark');
  assert.equal(resolveInitialTheme('system'), 'dark');
  assert.equal(resolveInitialTheme('dark'), 'dark');
  assert.equal(resolveInitialTheme('light'), 'light');
});

test('Language resolver defaults to en and honors bn', () => {
  assert.equal(resolveInitialLanguage(null), 'en');
  assert.equal(resolveInitialLanguage('en'), 'en');
  assert.equal(resolveInitialLanguage('bn'), 'bn');
  assert.equal(resolveInitialLanguage('invalid'), 'en');
});

test('CampusVibeStore enforces length, bidi stripping, 3m cooldown, 25 cap, and 15m TTL', () => {
  assert.equal(validateVibeText('').ok, false);
  assert.equal(validateVibeText('a').ok, false);
  assert.equal(validateVibeText('x'.repeat(MAX_VIBE_LENGTH + 1)).ok, false);

  const cleaned = validateVibeText('  CST\u202E lab-e   ghum ashche  ');
  assert.equal(cleaned.ok, true);
  if (cleaned.ok) {
    assert.equal(cleaned.text, 'CST lab-e ghum ashche');
  }

  const store = new CampusVibeStore();
  const t0 = 1_700_000_000_000;

  const first = store.addVibe('sock_1', 'Dhaka Polytechnic CST ke acho?', 'CST', t0);
  assert.equal(first.ok, true);
  assert.equal(store.size(), 1);

  // Per-socket 3-minute cooldown enforced
  const tooSoon = store.addVibe('sock_1', 'Another vibe', 'CST', t0 + 10_000);
  assert.equal(tooSoon.ok, false);
  if (!tooSoon.ok) {
    assert.ok(tooSoon.cooldownRemainingMs > 0);
  }

  // Allowed again after 3 minutes
  const afterCooldown = store.addVibe(
    'sock_1',
    'Lab report done!',
    'CST',
    t0 + VIBE_COOLDOWN_MS + 1,
  );
  assert.equal(afterCooldown.ok, true);

  // Capped at latest 25 vibes
  for (let i = 0; i < 30; i++) {
    store.addVibe(`sock_bulk_${i}`, `Campus vibe #${i}`, null, t0 + i * 100);
  }
  assert.equal(store.size(), MAX_VIBES);

  // Auto-expires after 15 minutes
  const activeAfterExpiry = store.getActive(t0 + VIBE_TTL_MS + VIBE_COOLDOWN_MS + 10_000);
  assert.equal(activeAfterExpiry.length, 0);
});

test('validateSketchStroke clamps normalized vector coordinates and rejects malformed strokes', () => {
  const valid = validateSketchStroke({
    id: 'stroke_1',
    color: 'cyan',
    width: 99,
    points: [
      [-0.5, 0.25],
      [1.5, 0.75],
    ],
  });
  assert.ok(valid);
  assert.equal(valid.width, 6);
  assert.deepEqual(valid.points, [
    [0, 0.25],
    [1, 0.75],
  ]);

  assert.equal(validateSketchStroke(null), null);
  assert.equal(
    validateSketchStroke({ color: 'purple', points: [[0, 0], [1, 1]] }),
    null,
  );
  assert.equal(
    validateSketchStroke({ color: 'cyan', points: [[0.5, 0.5]] }),
    null,
  );
  assert.equal(
    validateSketchStroke({
      color: 'cyan',
      points: Array.from({ length: MAX_STROKE_POINTS + 1 }, () => [0.5, 0.5]),
    }),
    null,
  );
  assert.equal(
    validateSketchStroke({ color: 'cyan', points: [[Number.NaN, 0], [1, 1]] }),
    null,
  );
});

test('Adda Chemistry progression and Polytechnic Vibe Stamps validation', () => {
  assert.deepEqual(computeChemistryState(-5), {
    points: 0,
    tier: 'spark',
    stampsUnlocked: false,
  });
  assert.deepEqual(computeChemistryState(CHEMISTRY_STAMP_UNLOCK_POINTS - 1), {
    points: CHEMISTRY_STAMP_UNLOCK_POINTS - 1,
    tier: 'spark',
    stampsUnlocked: false,
  });
  assert.deepEqual(computeChemistryState(CHEMISTRY_STAMP_UNLOCK_POINTS), {
    points: CHEMISTRY_STAMP_UNLOCK_POINTS,
    tier: 'warming',
    stampsUnlocked: true,
  });
  assert.equal(computeChemistryState(50).tier, 'vibing');
  assert.equal(computeChemistryState(999).points, 100);
  assert.equal(computeChemistryState(999).tier, 'legendary');

  assert.equal(VIBE_STAMPS.length, 5);
  for (const stamp of VIBE_STAMPS) {
    assert.equal(isValidVibeStampId(stamp.id), true);
  }
  assert.equal(isValidVibeStampId('unknown_stamp'), false);
});

test('i18n dictionaries for English and Bangla are complete and non-empty', () => {
  const en = getUiStrings('en');
  const bn = getUiStrings('bn');
  const enKeys = Object.keys(en) as (keyof typeof en)[];
  assert.deepEqual(enKeys, Object.keys(bn));
  for (const key of enKeys) {
    assert.ok(en[key].trim().length > 0, `EN missing ${key}`);
    assert.ok(bn[key].trim().length > 0, `BN missing ${key}`);
  }
});
