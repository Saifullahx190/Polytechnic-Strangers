import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODEPAD_MAX_BYTES,
  CODEPAD_MAX_LINES,
  LOGIC_GATES,
  evaluateLogicGate,
  generateTruthTable,
  getUtf8ByteLength,
  sanitizeCodepadText,
  tokenizeCodeLine,
  validateCodepadPayload,
  validateLogicLabPayload,
  type LogicGateType,
} from './engineeringLab.ts';
import { parseP2pDataPacket } from './webrtcSignaling.ts';

test('evaluateLogicGate matches exact boolean algebra for all 7 gates (2-input & NOT)', () => {
  const cases2: Record<Exclude<LogicGateType, 'NOT'>, [boolean, boolean, boolean, boolean]> = {
    // Inputs order: [00, 01, 10, 11]
    AND: [false, false, false, true],
    OR: [false, true, true, true],
    NAND: [true, true, true, false],
    NOR: [true, false, false, false],
    XOR: [false, true, true, false],
    XNOR: [true, false, false, true],
  };

  const pairs: readonly [boolean, boolean][] = [
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ];

  for (const gate of LOGIC_GATES) {
    if (gate === 'NOT') {
      assert.equal(evaluateLogicGate('NOT', [false, false, false], 2), true);
      assert.equal(evaluateLogicGate('NOT', [true, false, false], 2), false);
      assert.equal(evaluateLogicGate('NOT', [true, true, true], 3), false);
      continue;
    }

    const expected = cases2[gate];
    pairs.forEach(([a, b], idx) => {
      assert.equal(
        evaluateLogicGate(gate, [a, b, false], 2),
        expected[idx],
        `${gate}(${Number(a)}, ${Number(b)}) should equal ${Number(expected[idx])}`,
      );
    });
  }
});

test('evaluateLogicGate matches exact 3-input boolean algebra including odd/even parity XOR & XNOR', () => {
  // Inputs order: 000, 001, 010, 011, 100, 101, 110, 111
  const expected3: Record<Exclude<LogicGateType, 'NOT'>, boolean[]> = {
    AND: [false, false, false, false, false, false, false, true],
    OR: [false, true, true, true, true, true, true, true],
    NAND: [true, true, true, true, true, true, true, false],
    NOR: [true, false, false, false, false, false, false, false],
    XOR: [false, true, true, false, true, false, false, true],
    XNOR: [true, false, false, true, false, true, true, false],
  };

  for (const [gate, outputs] of Object.entries(expected3) as [
    Exclude<LogicGateType, 'NOT'>,
    boolean[],
  ][]) {
    for (let mask = 0; mask < 8; mask += 1) {
      const a = Boolean((mask >> 2) & 1);
      const b = Boolean((mask >> 1) & 1);
      const c = Boolean(mask & 1);
      assert.equal(
        evaluateLogicGate(gate, [a, b, c], 3),
        outputs[mask],
        `3-input ${gate}(${Number(a)},${Number(b)},${Number(c)})`,
      );
    }
  }
});

test('generateTruthTable produces exact row counts and highlights only the active combination', () => {
  const notRows = generateTruthTable('NOT', 2, [true, false, false]);
  assert.equal(notRows.length, 2);
  assert.equal(notRows.filter((r) => r.isActive).length, 1);
  assert.deepEqual(notRows[1], { inputs: [true], output: false, isActive: true });

  const nand2Rows = generateTruthTable('NAND', 2, [true, true, false]);
  assert.equal(nand2Rows.length, 4);
  assert.equal(nand2Rows.filter((r) => r.isActive).length, 1);
  assert.deepEqual(nand2Rows[3], { inputs: [true, true], output: false, isActive: true });

  const xor3Rows = generateTruthTable('XOR', 3, [true, false, true]);
  assert.equal(xor3Rows.length, 8);
  assert.equal(xor3Rows.filter((r) => r.isActive).length, 1);
  // 101 = mask 5 -> even number of 1s -> XOR = 0
  assert.deepEqual(xor3Rows[5], {
    inputs: [true, false, true],
    output: false,
    isActive: true,
  });
});

test('validateLogicLabPayload accepts valid states and rejects invalid gates or inputs', () => {
  const ok = validateLogicLabPayload({
    gate: 'XNOR',
    inputCount: 3,
    inputs: [true, false, true],
    revision: 7,
  });
  assert.deepEqual(ok, {
    gate: 'XNOR',
    inputCount: 3,
    inputs: [true, false, true],
    revision: 7,
  });

  assert.equal(validateLogicLabPayload({ gate: 'BUF', inputCount: 2, inputs: [true, false, false] }), null);
  assert.equal(validateLogicLabPayload({ gate: 'AND', inputCount: 4, inputs: [true, false, false] }), null);
  assert.equal(validateLogicLabPayload({ gate: 'OR', inputCount: 2, inputs: [true, false] }), null);
  assert.equal(validateLogicLabPayload({ gate: 'OR', inputCount: 2, inputs: [1, 0, 0] }), null);
});

test('validateCodepadPayload and sanitizeCodepadText enforce 4 KB UTF-8 ceiling and strip dangerous control chars', () => {
  const exactMax = 'a'.repeat(CODEPAD_MAX_BYTES);
  const validExact = validateCodepadPayload({
    language: 'c',
    code: exactMax,
    revision: 3,
  });
  assert.ok(validExact);
  assert.equal(getUtf8ByteLength(validExact.code), CODEPAD_MAX_BYTES);

  // Rejects 4,097 UTF-8 bytes
  assert.equal(
    validateCodepadPayload({
      language: 'python',
      code: 'a'.repeat(CODEPAD_MAX_BYTES + 1),
      revision: 4,
    }),
    null,
  );

  // Rejects multi-byte Bangla snippet exceeding 4,096 UTF-8 bytes even when UTF-16 length < 4,096
  const banglaOver = 'ব'.repeat(1_500); // 1500 * 3 = 4500 UTF-8 bytes
  assert.ok(banglaOver.length < CODEPAD_MAX_BYTES);
  assert.ok(getUtf8ByteLength(banglaOver) > CODEPAD_MAX_BYTES);
  assert.equal(
    validateCodepadPayload({ language: 'javascript', code: banglaOver, revision: 1 }),
    null,
  );

  // sanitizeCodepadText clamps cleanly within <= 4096 UTF-8 bytes and removes NUL / BiDi chars
  const sanitized = sanitizeCodepadText(`hello\x00\u202Eworld\r\n${banglaOver}`);
  assert.ok(getUtf8ByteLength(sanitized) <= CODEPAD_MAX_BYTES);
  assert.equal(sanitized.includes('\x00'), false);
  assert.equal(sanitized.includes('\u202E'), false);
  assert.equal(sanitized.includes('\r'), false);

  // Rejects unsupported languages and excessive line counts
  assert.equal(validateCodepadPayload({ language: 'bash', code: 'ls', revision: 0 }), null);
  assert.equal(
    validateCodepadPayload({
      language: 'c',
      code: '\n'.repeat(CODEPAD_MAX_LINES + 5),
      revision: 0,
    }),
    null,
  );
});

test('tokenizeCodeLine preserves exact text across all languages and keeps XSS strings strictly as literal tokens', () => {
  const samples: Array<[ 'c' | 'python' | 'javascript' | 'html', string ]> = [
    ['c', '#include <stdio.h> // BTEB lab 42'],
    ['python', 'def calc(x): return x + 3.14 # বাংলা কমেন্ট'],
    ['javascript', 'const msg = "hello"; // no eval() here'],
    ['html', '<script data-x="1">alert("xss")</script><!-- safe -->'],
  ];

  for (const [lang, line] of samples) {
    const tokens = tokenizeCodeLine(line, lang);
    assert.equal(
      tokens.map((t) => t.text).join(''),
      line,
      `lossless round-trip failed for ${lang}`,
    );
    assert.ok(tokens.length >= 2, `${lang} line should emit syntax tokens`);
  }

  const htmlTokens = tokenizeCodeLine('<script>alert(1)</script>', 'html');
  assert.ok(htmlTokens.some((t) => t.kind === 'tag' && t.text === 'script'));
});

test('parseP2pDataPacket accepts valid codepad_sync and logic_sync packets and rejects oversized ones', () => {
  const validCode = parseP2pDataPacket(
    JSON.stringify({
      kind: 'codepad_sync',
      state: { language: 'python', code: 'print(42)', revision: 2 },
    }),
  );
  assert.ok(validCode && validCode.kind === 'codepad_sync');
  if (validCode && validCode.kind === 'codepad_sync') {
    assert.equal(validCode.state.language, 'python');
    assert.equal(validCode.state.code, 'print(42)');
  }

  const validLogic = parseP2pDataPacket(
    JSON.stringify({
      kind: 'logic_sync',
      state: { gate: 'XOR', inputCount: 3, inputs: [true, false, true], revision: 5 },
    }),
  );
  assert.ok(validLogic && validLogic.kind === 'logic_sync');
  if (validLogic && validLogic.kind === 'logic_sync') {
    assert.equal(validLogic.state.gate, 'XOR');
  }

  // Reject oversized codepad packet (> 4 KB)
  assert.equal(
    parseP2pDataPacket(
      JSON.stringify({
        kind: 'codepad_sync',
        state: { language: 'c', code: 'x'.repeat(CODEPAD_MAX_BYTES + 10), revision: 1 },
      }),
    ),
    null,
  );
});
