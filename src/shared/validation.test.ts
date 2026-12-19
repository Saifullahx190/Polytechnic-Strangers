import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCountdown,
  isValidEntityId,
  isValidReaction,
  sanitizeNickname,
  sanitizePreferences,
  stripControlAndBidi,
  truncateSnippet,
  validateMessageText,
} from './validation';
import { ANY_INSTITUTE } from './institutes';

test('sanitizes preferences including valid/invalid institute and clamps interests to max 5', () => {
  const prefs = sanitizePreferences({
    matchMode: 'same_institute',
    institute: 'Feni Computer Institute',
    department: 'CST / Computer',
    shift: '1st Shift',
    interests: [
      'Coding',
      'Coding',
      'Gaming',
      'Adda',
      'Cricket',
      'Music',
      'Robotics',
      'NotARealTag',
    ],
  });

  assert.equal(prefs.matchMode, 'same_institute');
  assert.equal(prefs.institute, 'Feni Computer Institute');
  assert.equal(prefs.department, 'CST / Computer');
  assert.equal(prefs.shift, '1st Shift');
  assert.deepEqual(prefs.interests, [
    'Coding',
    'Gaming',
    'Adda',
    'Cricket',
    'Music',
  ]);
});

test('falls back safely on invalid preference payloads', () => {
  const prefs = sanitizePreferences({
    matchMode: 'hacked',
    institute: 'Fake Institute 999',
    department: 'UnknownDept',
    shift: 'Night Shift',
    interests: 'not-an-array',
  });

  assert.equal(prefs.matchMode, 'any');
  assert.equal(prefs.institute, ANY_INSTITUTE);
  assert.equal(prefs.department, 'Any Department');
  assert.equal(prefs.shift, 'Any');
  assert.deepEqual(prefs.interests, []);
});

test('allows clean English, Banglish, Bengali, and normal semester/year numbers', () => {
  const res1 = validateMessageText(
    'Assalamu Alaikum! কেমন আছো ভাই? CST 6th semester 2026',
  );
  assert.equal(res1.ok, true);
  if (res1.ok) {
    assert.equal(
      res1.text,
      'Assalamu Alaikum! কেমন আছো ভাই? CST 6th semester 2026',
    );
  }

  assert.equal(validateMessageText('   ').ok, false);
});

test('validates reactions, truncates snippets, and formats cooldown countdowns', () => {
  assert.equal(isValidReaction('👍'), true);
  assert.equal(isValidReaction('🔥'), true);
  assert.equal(isValidReaction('<script>'), false);

  assert.equal(truncateSnippet('Hello\n   world', 20), 'Hello world');
  assert.equal(truncateSnippet('abcdefghij', 6), 'abcde…');

  assert.equal(formatCountdown(5 * 60 * 1000), '5:00');
  assert.equal(formatCountdown(65_000), '1:05');
  assert.equal(formatCountdown(0), '0:00');
});

test('strips control and bidi override chars, sanitizes nicknames, and validates entity IDs', () => {
  assert.equal(stripControlAndBidi('hi\u202Eevil\u0007', false), 'hievil');
  assert.equal(stripControlAndBidi('line1\n\u0000line2', true), 'line1\nline2');

  assert.equal(
    sanitizeNickname('  রহিম\u202E   ভাই  ', 'Campus Friend'),
    'রহিম ভাই',
  );
  assert.equal(sanitizeNickname('   \u202E\u0000  ', 'Fallback'), 'Fallback');
  assert.equal(sanitizeNickname('x'.repeat(80), 'Fallback').length, 40);

  assert.equal(isValidEntityId('m_1712345_abc12'), true);
  assert.equal(isValidEntityId('ab'), false);
  assert.equal(isValidEntityId('../etc/passwd'), false);
  assert.equal(isValidEntityId('a'.repeat(65)), false);
});
