import test from 'node:test';
import assert from 'node:assert/strict';
import { filterMessageWithServerRules } from './safetyFilter';

test('leaves clean English, Banglish, Bengali, and semester/roll numbers untouched', () => {
  const input = 'Assalamu Alaikum! কেমন আছো? Board roll 452100, CGPA 3.85';
  const result = filterMessageWithServerRules(input);
  assert.equal(result.triggered, false);
  assert.equal(result.sanitizedText, input);
  assert.deepEqual(result.reasons, []);
});

test('masks Bangladeshi phone numbers written in Bengali digits', () => {
  const result = filterMessageWithServerRules('কল দাও ০১৭১২৩৪৫৬৭৮ এখন');
  assert.equal(result.triggered, true);
  assert.ok(result.reasons.includes('phone'));
  assert.equal(result.sanitizedText, 'কল দাও *** এখন');
});

test('masks obfuscated phone numbers with spaces, dashes, dots, and +8801 prefix', () => {
  const r1 = filterMessageWithServerRules('Call 0 1 7 12-345678 bro');
  assert.equal(r1.triggered, true);
  assert.equal(r1.sanitizedText, 'Call *** bro');

  const r2 = filterMessageWithServerRules('WhatsApp +8801812.345.678');
  assert.equal(r2.triggered, true);
  assert.equal(r2.sanitizedText, 'WhatsApp ***');

  const r3 = filterMessageWithServerRules('নম্বর ০ ১ ৯ ১২-৩৪৫৬৭৮');
  assert.equal(r3.triggered, true);
  assert.equal(r3.sanitizedText, 'নম্বর ***');
});

test('masks @handles and disguised links like fb . com, t . me, wa . me, and insta', () => {
  const r1 = filterMessageWithServerRules('Add me @rahim_cst on insta');
  assert.equal(r1.triggered, true);
  assert.ok(r1.reasons.includes('handle'));
  assert.ok(r1.reasons.includes('link'));
  assert.equal(r1.sanitizedText, 'Add me *** on ***');

  const r2 = filterMessageWithServerRules('join fb . com/group or t . me/abc');
  assert.equal(r2.triggered, true);
  assert.equal(r2.sanitizedText, 'join *** or ***');

  const r3 = filterMessageWithServerRules('ping wa . me/88017');
  assert.equal(r3.triggered, true);
  assert.equal(r3.sanitizedText, 'ping ***');
});

test('masks English, Banglish, Bengali, betting/spam words and repeated-letter variants', () => {
  const r1 = filterMessageWithServerRules('What the fuuuuck bro');
  assert.equal(r1.triggered, true);
  assert.ok(r1.reasons.includes('abuse'));
  assert.equal(r1.sanitizedText, 'What the *** bro');

  const r2 = filterMessageWithServerRules('ei bessa / মাদারচোদ');
  assert.equal(r2.triggered, true);
  assert.equal(r2.sanitizedText, 'ei *** / ***');

  const r3 = filterMessageWithServerRules('Play 1xbet casino today জুয়া');
  assert.equal(r3.triggered, true);
  assert.equal(r3.sanitizedText, 'Play *** *** today ***');
});
