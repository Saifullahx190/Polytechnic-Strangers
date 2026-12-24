import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BTEB_NAV_GROUPS,
  createOfflineStatusState,
  getActiveNavGroupForTarget,
  getOfflineBannerModel,
  isNavItemActive,
  reduceOfflineStatusState,
  resolveNavItemRoute,
  sanitizePastedRoll,
} from './btebNavUx.ts';
import { isKnownAppRoute } from './seoRoutes.ts';

test('Grouped BTEB Top Navigation exposes exactly 3 clean groups and resolves every item to a valid route', () => {
  assert.equal(BTEB_NAV_GROUPS.length, 3);
  assert.deepEqual(
    BTEB_NAV_GROUPS.map((g) => g.id),
    ['results', 'calculators', 'study'],
  );

  // Verify every single item maps to a known app route and has bilingual labels
  const allItems = BTEB_NAV_GROUPS.flatMap((g) => g.items);
  assert.ok(allItems.length >= 13);

  for (const item of allItems) {
    assert.equal(isKnownAppRoute(item.path), true, `route=${item.path}`);
    assert.ok(item.labelEn.trim().length > 0);
    assert.ok(item.labelBn.trim().length > 0);
    assert.equal(resolveNavItemRoute(item.id)?.path, item.path);
  }

  // Verify Results group includes both Individual Result & Squad Check (10 Rolls)
  const individual = resolveNavItemRoute('individual-result');
  const squad = resolveNavItemRoute('squad-check');
  assert.equal(individual?.toolkitTab, 'results');
  assert.equal(individual?.resultSubMode, 'single');
  assert.equal(squad?.toolkitTab, 'results');
  assert.equal(squad?.resultSubMode, 'batch');

  // Verify active group detection for every toolkit tab and /guides
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'results' }),
    'results',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'latest-results' }),
    'results',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'institutes' }),
    'results',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'point-results' }),
    'results',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'gpa' }),
    'calculators',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'cgpa' }),
    'calculators',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'fee' }),
    'calculators',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'calculators' }),
    'calculators',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'rescue' }),
    'study',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'notices' }),
    'study',
  );
  assert.equal(
    getActiveNavGroupForTarget({ kind: 'toolkit', tab: 'booklist' }),
    'study',
  );
  assert.equal(getActiveNavGroupForTarget({ kind: 'guides' }), 'study');

  // Active item distinguishes Individual Result vs Squad Check cleanly
  assert.equal(
    isNavItemActive(squad!, {
      kind: 'toolkit',
      tab: 'results',
      resultSubMode: 'batch',
    }),
    true,
  );
  assert.equal(
    isNavItemActive(individual!, {
      kind: 'toolkit',
      tab: 'results',
      resultSubMode: 'batch',
    }),
    false,
  );
});

test('6-digit paste sanitizer extracts clean BTEB roll numbers from messy Messenger/WhatsApp/Bangla text', () => {
  const cases: Array<[string, string]> = [
    ['Roll: 874-009', '874009'],
    ['রোলঃ ৮৭৪-০০৯', '874009'],
    ['My roll is 654 321 (4th Sem)', '654321'],
    ['654321', '654321'],
    ['  87-40-09  ', '874009'],
    ['https://polytechnicstrangers.bd/bteb-result?roll=551234', '551234'],
    ['Check mine bro: 402_918 pls', '402918'],
    ['12-34', '1234'],
    ['No digits here!', ''],
    ['   ', ''],
  ];

  for (const [input, expected] of cases) {
    assert.equal(sanitizePastedRoll(input), expected, `input="${input}"`);
  }
});

test('Offline status reducer shows calm bilingual banner when offline, dismisses cleanly, and re-appears on new drops', () => {
  const initialOnline = createOfflineStatusState(true);
  assert.equal(getOfflineBannerModel(initialOnline, 'en').visible, false);

  // Drop offline -> banner appears in EN and BN
  const wentOffline = reduceOfflineStatusState(initialOnline, {
    type: 'offline',
  });
  const enBanner = getOfflineBannerModel(wentOffline, 'en');
  const bnBanner = getOfflineBannerModel(wentOffline, 'bn');
  assert.equal(enBanner.visible, true);
  assert.ok(enBanner.message.includes("You're offline"));
  assert.ok(enBanner.message.includes('Pass Rescue'));
  assert.equal(bnBanner.visible, true);
  assert.ok(bnBanner.message.includes('অফলাইনে'));

  // Dismiss while offline -> hides banner
  const dismissed = reduceOfflineStatusState(wentOffline, { type: 'dismiss' });
  assert.equal(getOfflineBannerModel(dismissed, 'en').visible, false);

  // Reconnect online -> stays hidden, resets dismissed flag
  const backOnline = reduceOfflineStatusState(dismissed, { type: 'online' });
  assert.equal(backOnline.isOnline, true);
  assert.equal(backOnline.dismissed, false);
  assert.equal(getOfflineBannerModel(backOnline, 'en').visible, false);

  // Drop offline again later -> banner shows again!
  const droppedAgain = reduceOfflineStatusState(backOnline, {
    type: 'offline',
  });
  assert.equal(getOfflineBannerModel(droppedAgain, 'en').visible, true);
});
