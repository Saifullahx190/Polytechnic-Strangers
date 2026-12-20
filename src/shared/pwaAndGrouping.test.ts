import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import type { ChatMessage } from './constants.ts';
import { computeMessageGroupPosition } from './messageGrouping.ts';
import { PWA_THEME_DARK, shouldBypassServiceWorker } from './pwaRules.ts';

function makeMsg(
  overrides: Partial<ChatMessage> & Pick<ChatMessage, 'id' | 'sender' | 'timestamp'>,
): ChatMessage {
  return {
    text: 'hello',
    reactions: {},
    ...overrides,
  };
}

test('computeMessageGroupPosition chains consecutive messages from same sender within 2 minutes', () => {
  const t0 = 1_700_000_000_000;
  const messages: ChatMessage[] = [
    makeMsg({ id: '1', sender: 'you', timestamp: t0 }),
    makeMsg({ id: '2', sender: 'you', timestamp: t0 + 10_000 }),
    makeMsg({ id: '3', sender: 'you', timestamp: t0 + 25_000 }),
    makeMsg({ id: '4', sender: 'stranger', timestamp: t0 + 30_000 }),
    makeMsg({ id: '5', sender: 'stranger', timestamp: t0 + 40_000 }),
  ];

  assert.equal(computeMessageGroupPosition(messages, 0), 'first');
  assert.equal(computeMessageGroupPosition(messages, 1), 'middle');
  assert.equal(computeMessageGroupPosition(messages, 2), 'last');
  assert.equal(computeMessageGroupPosition(messages, 3), 'first');
  assert.equal(computeMessageGroupPosition(messages, 4), 'last');
});

test('computeMessageGroupPosition breaks group on >2m gap, replies, blur shields, stamps, and icebreakers', () => {
  const t0 = 1_700_000_000_000;
  const messages: ChatMessage[] = [
    makeMsg({ id: '1', sender: 'you', timestamp: t0 }),
    makeMsg({ id: '2', sender: 'you', timestamp: t0 + 180_000 }), // > 2 min gap
    makeMsg({
      id: '3',
      sender: 'you',
      timestamp: t0 + 185_000,
      replyTo: { id: '1', sender: 'you', text: 'hello' },
    }),
    makeMsg({ id: '4', sender: 'you', timestamp: t0 + 190_000 }),
    makeMsg({ id: '5', sender: 'system', kind: 'icebreaker', timestamp: t0 + 195_000 }),
    makeMsg({ id: '6', sender: 'stranger', timestamp: t0 + 200_000, flaggedBlur: true }),
    makeMsg({ id: '7', sender: 'stranger', timestamp: t0 + 205_000 }),
  ];

  assert.equal(computeMessageGroupPosition(messages, 0), 'single');
  assert.equal(computeMessageGroupPosition(messages, 1), 'single');
  assert.equal(computeMessageGroupPosition(messages, 2), 'first');
  assert.equal(computeMessageGroupPosition(messages, 3), 'last');
  assert.equal(computeMessageGroupPosition(messages, 4), 'single');
  assert.equal(computeMessageGroupPosition(messages, 5), 'single');
  assert.equal(computeMessageGroupPosition(messages, 6), 'single');
});

test('shouldBypassServiceWorker strictly skips WebSockets, Socket.IO, /api, /health, and non-GET requests', () => {
  const origin = 'https://polytechnicstrangers.bd';

  assert.equal(
    shouldBypassServiceWorker(`${origin}/socket.io/?EIO=4&transport=polling`, 'GET', null, origin),
    true,
  );
  assert.equal(
    shouldBypassServiceWorker(`${origin}/api/admin/overview`, 'GET', null, origin),
    true,
  );
  assert.equal(
    shouldBypassServiceWorker(`${origin}/health`, 'GET', null, origin),
    true,
  );
  assert.equal(
    shouldBypassServiceWorker(`${origin}/`, 'POST', null, origin),
    true,
  );
  assert.equal(
    shouldBypassServiceWorker(`${origin}/chat`, 'GET', 'websocket', origin),
    true,
  );
  assert.equal(
    shouldBypassServiceWorker('https://fonts.googleapis.com/css2', 'GET', null, origin),
    true,
  );

  // Same-origin GET static shell assets should be handled by SW
  assert.equal(shouldBypassServiceWorker(`${origin}/`, 'GET', null, origin), false);
  assert.equal(
    shouldBypassServiceWorker(`${origin}/assets/index-abc123.js`, 'GET', null, origin),
    false,
  );
  assert.equal(
    shouldBypassServiceWorker(`${origin}/manifest.webmanifest`, 'GET', null, origin),
    false,
  );
});

test('public/manifest.webmanifest is valid standalone PWA config with #090d16 dark theme and existing icon assets', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const manifestPath = path.join(publicDir, 'manifest.webmanifest');
  const raw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(raw) as {
    id: string;
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    theme_color: string;
    background_color: string;
    icons: { src: string; sizes: string; type: string; purpose?: string }[];
  };

  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.theme_color, PWA_THEME_DARK);
  assert.equal(manifest.background_color, PWA_THEME_DARK);
  assert.ok(manifest.short_name.length <= 12, 'short_name must be <= 12 chars');

  const has192 = manifest.icons.some((i) => i.sizes === '192x192' && i.type === 'image/png');
  const has512 = manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png');
  const hasMaskable = manifest.icons.some((i) => i.purpose === 'maskable');
  assert.ok(has192, 'must declare 192x192 PNG icon');
  assert.ok(has512, 'must declare 512x512 PNG icon');
  assert.ok(hasMaskable, 'must declare maskable PNG icon');

  for (const icon of manifest.icons) {
    const filePath = path.join(publicDir, icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Icon asset missing on disk: ${icon.src}`);
  }
  assert.ok(
    fs.existsSync(path.join(publicDir, 'apple-touch-icon.png')),
    'apple-touch-icon.png must exist in public/',
  );
  assert.ok(
    fs.existsSync(path.join(publicDir, 'sw.js')),
    'sw.js must exist in public/',
  );
});
