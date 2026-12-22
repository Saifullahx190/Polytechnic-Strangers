import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADSENSE_GOOGLE_CERT_AUTHORITY_ID,
  buildAdsTxtContent,
  normalizeAdSenseClientId,
  normalizeAdSensePublisherId,
  normalizeAdSenseSlotId,
  resolveAdSenseClientConfig,
} from './adsense';
import { LEGAL_PAGE_META, LEGAL_PAGE_SLUGS, parseLegalRoute } from './legalRoutes';
import { resolveSponsorConfig } from './sponsor';

test('buildAdsTxtContent generates canonical IAB ads.txt when publisher ID is valid and null when unset/malformed', () => {
  assert.equal(buildAdsTxtContent(undefined), null);
  assert.equal(buildAdsTxtContent(''), null);
  assert.equal(buildAdsTxtContent('   '), null);
  assert.equal(buildAdsTxtContent('pub-12345'), null); // too short
  assert.equal(buildAdsTxtContent('pub-1234567890123456\r\nevil.com, pub-1, DIRECT'), null); // CRLF injection rejected
  assert.equal(buildAdsTxtContent('javascript:alert(1)'), null);

  assert.equal(
    buildAdsTxtContent('pub-1234567890123456'),
    `google.com, pub-1234567890123456, DIRECT, ${ADSENSE_GOOGLE_CERT_AUTHORITY_ID}\n`,
  );
  // Also normalizes ca-pub-... gracefully
  assert.equal(
    buildAdsTxtContent('  CA-PUB-9876543210987654  '),
    `google.com, pub-9876543210987654, DIRECT, ${ADSENSE_GOOGLE_CERT_AUTHORITY_ID}\n`,
  );
});

test('AdSense publisher, client, and slot validators reject invalid inputs and resolve cleanly', () => {
  assert.equal(normalizeAdSensePublisherId('ca-pub-1234567890123456'), 'pub-1234567890123456');
  assert.equal(normalizeAdSenseClientId('pub-1234567890123456'), 'ca-pub-1234567890123456');
  assert.equal(normalizeAdSenseSlotId('1234567890'), '1234567890');
  assert.equal(normalizeAdSenseSlotId('123'), null);
  assert.equal(normalizeAdSenseSlotId('1234567890" onclick="x'), null);

  assert.equal(
    resolveAdSenseClientConfig({
      client: '',
      slotWaiting: '1234567890',
    }),
    null,
  );

  const cfg = resolveAdSenseClientConfig({
    client: 'ca-pub-1234567890123456',
    slotWaiting: '1111111111',
    slotToolkit: '2222222222',
    slotConfessions: 'not-a-slot',
    slotCooldown: '',
  });
  assert.ok(cfg);
  assert.equal(cfg.clientId, 'ca-pub-1234567890123456');
  assert.equal(cfg.slots.waiting, '1111111111');
  assert.equal(cfg.slots.toolkit, '2222222222');
  assert.equal(cfg.slots.confessions, null);
  assert.equal(cfg.slots.cooldown, null);
});

test('parseLegalRoute strictly resolves /about, /privacy, /terms, /contact and rejects unknown routes', () => {
  assert.equal(parseLegalRoute('/about'), 'about');
  assert.equal(parseLegalRoute('/about/'), 'about');
  assert.equal(parseLegalRoute('/PRIVACY?lang=bn'), 'privacy');
  assert.equal(parseLegalRoute('/terms#section-2'), 'terms');
  assert.equal(parseLegalRoute('/contact/'), 'contact');

  assert.equal(parseLegalRoute('/'), null);
  assert.equal(parseLegalRoute('/toolkit'), null);
  assert.equal(parseLegalRoute('/admin'), null);
  assert.equal(parseLegalRoute('/ads.txt'), null);
  assert.equal(parseLegalRoute('/about/extra'), null);

  for (const slug of LEGAL_PAGE_SLUGS) {
    assert.equal(LEGAL_PAGE_META[slug].path, `/${slug}`);
    assert.ok(LEGAL_PAGE_META[slug].canonicalUrl.endsWith(`/${slug}`));
    assert.ok(LEGAL_PAGE_META[slug].titleBn.length > 0);
  }
});

test('resolveSponsorConfig supports optional VITE_SPONSOR_TAGLINE and blocks unsafe URLs', () => {
  assert.equal(resolveSponsorConfig('', 'https://example.com', 'Tagline'), null);

  const safe = resolveSponsorConfig(
    'DUET Prep BD',
    'https://duetprep.example.bd/courses',
    'Free Diploma Math & CST Formula Notes for BTEB Students',
  );
  assert.deepEqual(safe, {
    name: 'DUET Prep BD',
    url: 'https://duetprep.example.bd/courses',
    tagline: 'Free Diploma Math & CST Formula Notes for BTEB Students',
  });

  const unsafeUrl = resolveSponsorConfig(
    'Bad Sponsor',
    'javascript:alert(1)',
    'Short tagline',
  );
  assert.deepEqual(unsafeUrl, {
    name: 'Bad Sponsor',
    url: null,
    tagline: 'Short tagline',
  });
});
