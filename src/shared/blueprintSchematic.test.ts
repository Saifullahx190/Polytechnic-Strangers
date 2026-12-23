import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHEMATIC_COLORS,
  SCHEMATIC_MAX_BATCH_OPS,
  SCHEMATIC_MAX_POINTS_PER_STROKE,
  SCHEMATIC_MAX_STROKES,
  SchematicRateLimiter,
  applySchematicDelta,
  compactStrokePoints,
  decodeSchematicDeltaWirePayload,
  encodeSchematicDeltaWirePayload,
  validateSchematicDeltaPacket,
  validateSchematicElement,
  type SchematicDeltaPacket,
  type SchematicElement,
} from './blueprintSchematic';
import {
  decryptSchematicDeltaEnvelope,
  deriveSharedAesKey,
  encryptSchematicDeltaEnvelope,
  generateEphemeralKeyPair,
} from './e2ee';
import { parseP2pDataPacket } from './webrtcSignaling';
import { BLUEPRINT_COMMANDS, filterBlueprintCommands } from './blueprintOs';

test('validateSchematicElement enforces tool, 5-color allowlist, coordinate [0,1] bounds, and max point caps', () => {
  assert.equal(SCHEMATIC_COLORS.length, 5);
  assert.deepEqual(
    SCHEMATIC_COLORS.map((c) => c.hex),
    ['#10b981', '#22d3ee', '#f59e0b', '#f8fafc', '#fb7185'],
  );

  // Valid arrow shape
  const validArrow = validateSchematicElement({
    id: 'sc_arrow_01',
    tool: 'arrow',
    color: 'emerald',
    width: 2.5,
    points: [
      [0.1, 0.2],
      [0.85, 0.75],
    ],
  });
  assert.ok(validArrow);
  assert.equal(validArrow.tool, 'arrow');
  assert.equal(validArrow.color, 'emerald');

  // Reject unknown tool
  assert.equal(
    validateSchematicElement({
      id: 'sc_bad_tool',
      tool: 'spraypaint',
      color: 'cyan',
      width: 2.5,
      points: [
        [0.1, 0.1],
        [0.5, 0.5],
      ],
    }),
    null,
  );

  // Reject unknown color / raw CSS injection
  assert.equal(
    validateSchematicElement({
      id: 'sc_bad_color',
      tool: 'pen',
      color: 'url(javascript:alert(1))',
      width: 2.5,
      points: [
        [0.1, 0.1],
        [0.5, 0.5],
      ],
    }),
    null,
  );

  // Reject out-of-bounds coordinates (<0, >1, NaN, Infinity)
  for (const badPt of [
    [-0.01, 0.5],
    [1.01, 0.5],
    [0.5, Number.NaN],
    [Number.POSITIVE_INFINITY, 0.2],
  ]) {
    assert.equal(
      validateSchematicElement({
        id: 'sc_oob_01',
        tool: 'line',
        color: 'amber',
        width: 2.5,
        points: [[0.2, 0.2], badPt],
      }),
      null,
    );
  }

  // Reject geometric shapes with != 2 points
  assert.equal(
    validateSchematicElement({
      id: 'sc_rect_3pts',
      tool: 'rect',
      color: 'slate',
      width: 2.5,
      points: [
        [0.1, 0.1],
        [0.2, 0.2],
        [0.3, 0.3],
      ],
    }),
    null,
  );

  // Reject freehand strokes exceeding SCHEMATIC_MAX_POINTS_PER_STROKE
  const tooManyPts = Array.from(
    { length: SCHEMATIC_MAX_POINTS_PER_STROKE + 1 },
    (_, i) => [i / 200, i / 200] as [number, number],
  );
  assert.equal(
    validateSchematicElement({
      id: 'sc_huge_pen',
      tool: 'pen',
      color: 'coral',
      width: 2.5,
      points: tooManyPts,
    }),
    null,
  );

  // compactStrokePoints downsamples cleanly preserving exact endpoints
  const compacted = compactStrokePoints(tooManyPts);
  assert.equal(compacted.length, SCHEMATIC_MAX_POINTS_PER_STROKE);
  assert.deepEqual(compacted[0], [0, 0]);
  assert.deepEqual(
    compacted[compacted.length - 1],
    tooManyPts[tooManyPts.length - 1],
  );
});

test('applySchematicDelta handles batched add, undo remove, clear, and SCHEMATIC_MAX_STROKES FIFO eviction', () => {
  const el1: SchematicElement = {
    id: 'sc_el_001',
    tool: 'rect',
    color: 'emerald',
    width: 2.5,
    points: [
      [0.1, 0.1],
      [0.4, 0.4],
    ],
  };
  const el2: SchematicElement = {
    id: 'sc_el_002',
    tool: 'circle',
    color: 'cyan',
    width: 2.5,
    points: [
      [0.5, 0.5],
      [0.8, 0.8],
    ],
  };

  let board = applySchematicDelta([], {
    v: 1,
    ops: [
      { op: 'add', element: el1 },
      { op: 'add', element: el2 },
    ],
  });
  assert.equal(board.length, 2);

  // Undo (remove by id)
  board = applySchematicDelta(board, {
    v: 1,
    ops: [{ op: 'remove', id: 'sc_el_001' }],
  });
  assert.deepEqual(
    board.map((e) => e.id),
    ['sc_el_002'],
  );

  // Session clear
  board = applySchematicDelta(board, { v: 1, ops: [{ op: 'clear' }] });
  assert.equal(board.length, 0);

  // Enforce FIFO cap at SCHEMATIC_MAX_STROKES
  const existing: SchematicElement[] = Array.from(
    { length: SCHEMATIC_MAX_STROKES },
    (_, i) => ({
      id: `sc_fill_${i}`,
      tool: 'line',
      color: 'slate',
      width: 2,
      points: [
        [0, 0],
        [0.5, 0.5],
      ],
    }),
  );
  const capped = applySchematicDelta(existing, {
    v: 1,
    ops: [{ op: 'add', element: el1 }],
  });
  assert.equal(capped.length, SCHEMATIC_MAX_STROKES);
  assert.equal(capped[0].id, 'sc_fill_1');
  assert.equal(capped[capped.length - 1].id, 'sc_el_001');

  // Batch exceeding SCHEMATIC_MAX_BATCH_OPS rejected
  const oversizedBatch = {
    v: 1,
    ops: Array.from({ length: SCHEMATIC_MAX_BATCH_OPS + 1 }, () => ({
      op: 'clear',
    })),
  };
  assert.equal(validateSchematicDeltaPacket(oversizedBatch), null);
});

test('SchematicRateLimiter tightens allowance by 50% under High-Shield mode and clears cleanly on session cleanup', () => {
  const limiter = new SchematicRateLimiter({ windowMs: 10_000, maxPackets: 10 });
  const t0 = 1_000_000;

  assert.equal(limiter.getEffectiveLimit(false), 10);
  assert.equal(limiter.getEffectiveLimit(true), 5);

  // Normal mode permits 10 packets then blocks 11th
  for (let i = 0; i < 10; i++) {
    assert.equal(limiter.allow('sockA', t0 + i * 10, false), true);
  }
  assert.equal(limiter.allow('sockA', t0 + 200, false), false);

  // High-Shield mode permits strictly 5 packets then blocks 6th
  for (let i = 0; i < 5; i++) {
    assert.equal(limiter.allow('sockB', t0 + i * 10, true), true);
  }
  assert.equal(limiter.allow('sockB', t0 + 100, true), false);

  // Window recovery after 10s
  assert.equal(limiter.allow('sockB', t0 + 10_500, true), true);

  // Session cleanup wipes state completely
  limiter.clearAll();
  assert.equal(limiter.allow('sockA', t0 + 250, false), true);
});

test('AES-256-GCM schematic envelope & WebRTC P2P packet parser protect vector deltas and reject tampering', async () => {
  const roomId = 'room_schematic_e2ee_42';
  const alice = await generateEphemeralKeyPair();
  const bob = await generateEphemeralKeyPair();

  const aliceKey = await deriveSharedAesKey(
    alice.keyPair.privateKey,
    bob.publicJwk,
    roomId,
  );
  const bobKey = await deriveSharedAesKey(
    bob.keyPair.privateKey,
    alice.publicJwk,
    roomId,
  );

  const packet: SchematicDeltaPacket = {
    v: 1,
    ops: [
      {
        op: 'add',
        element: {
          id: 'sc_circuit_01',
          tool: 'arrow',
          color: 'emerald',
          width: 2.5,
          points: [
            [0.15, 0.25],
            [0.75, 0.65],
          ],
        },
      },
    ],
  };

  // Wire round-trip
  const bytes = encodeSchematicDeltaWirePayload(packet);
  assert.deepEqual(decodeSchematicDeltaWirePayload(bytes), packet);

  // AES-256-GCM room-bound round-trip
  const envelope = await encryptSchematicDeltaEnvelope(aliceKey, packet, roomId);
  const decOk = await decryptSchematicDeltaEnvelope(bobKey, envelope, roomId);
  assert.equal(decOk.ok, true);
  if (decOk.ok) {
    assert.deepEqual(decOk.packet, packet);
  }

  // Cross-room replay rejected via AAD
  const wrongRoom = await decryptSchematicDeltaEnvelope(
    bobKey,
    envelope,
    'room_different_99',
  );
  assert.equal(wrongRoom.ok, false);

  // WebRTC P2P DataChannel packet validation
  const p2pOk = parseP2pDataPacket(
    JSON.stringify({ kind: 'schematic_delta', packet }),
  );
  assert.ok(p2pOk && p2pOk.kind === 'schematic_delta');

  const p2pBad = parseP2pDataPacket(
    JSON.stringify({
      kind: 'schematic_delta',
      packet: {
        v: 1,
        ops: [
          {
            op: 'add',
            element: {
              id: 'sc_bad',
              tool: 'pen',
              color: 'magenta',
              width: 2,
              points: [
                [0, 0],
                [2, 2],
              ],
            },
          },
        ],
      },
    }),
  );
  assert.equal(p2pBad, null);

  // Command Palette bilingual lookup
  assert.equal(
    filterBlueprintCommands(BLUEPRINT_COMMANDS, 'schematic')[0]?.id,
    'schematic-canvas',
  );
  assert.equal(
    filterBlueprintCommands(BLUEPRINT_COMMANDS, 'চকবোর্ড')[0]?.id,
    'schematic-canvas',
  );
});
