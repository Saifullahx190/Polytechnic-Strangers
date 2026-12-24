import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BTEB_BATCH_MAX_RECORDS,
  BtebBatchUploadManager,
  BtebResultStore,
  BtebStreamParser,
  extractOrderedSemesterGpaChips,
  isOfficialCgpaEntry,
  isValidBtebRegulation,
  parseBtebResultSheet,
  parseMultiSemesterGpas,
  parseReferredSubjectBadge,
  validateBtebBatchPayload,
} from './btebResults.ts';
import {
  detectBtebSheetMetadata,
  detectPublishedDateInText,
} from './btebMetadataDetector.ts';
import { buildRollAcademicTimeline } from './btebRollTimeline.ts';
import { reconstructPageLines } from '../utils/btebPdfParser.ts';
import {
  deleteBtebDatasetFromDisk,
  loadBtebResultStoreFromDisk,
  saveBtebDatasetToDisk,
} from '../../server/btebResultPersistence.ts';
import { AdminAuthManager } from '../../server/moderation.ts';

describe('Direct BTEB Official PDF Auto-Parser & Multi-Format Support', () => {
  it('parses single-GPA passed rolls, multi-semester GPA rolls, and referred (T)/(P) subject codes', () => {
    const raw = `
      BANGLADESH TECHNICAL EDUCATION BOARD
      Diploma in Engineering — 4th Semester (Probidhan 2022)
      50116 - Dhaka Polytechnic Institute
      612345 (3.75)   612346 (gpa1: 3.45, gpa2: 3.60, gpa3: 3.80)
      612347 { 25911(T), 26611(P) }
      612348 { 66611(T) }
      612349 { 25912(T, P), 25913(P) }
    `;

    const parsed = parseBtebResultSheet(raw);
    assert.equal(parsed.totalRolls, 5);
    assert.equal(parsed.passedCount, 2);
    assert.equal(parsed.referredCount, 3);
    assert.deepEqual(parsed.institutes, ['50116 - Dhaka Polytechnic Institute']);

    assert.deepEqual(parsed.entries['612345'], {
      roll: '612345',
      status: 'PASSED',
      gpa: 3.75,
      referredSubjects: [],
      instituteCode: '50116',
      instituteName: 'Dhaka Polytechnic Institute',
    });

    assert.deepEqual(parsed.entries['612346'], {
      roll: '612346',
      status: 'PASSED',
      gpa: 3.8,
      semesterGpas: { gpa1: 3.45, gpa2: 3.6, gpa3: 3.8 },
      referredSubjects: [],
      instituteCode: '50116',
      instituteName: 'Dhaka Polytechnic Institute',
    });

    assert.deepEqual(parsed.entries['612347'], {
      roll: '612347',
      status: 'REFERRED',
      gpa: null,
      referredSubjects: ['25911(T)', '26611(P)'],
      instituteCode: '50116',
      instituteName: 'Dhaka Polytechnic Institute',
    });

    assert.deepEqual(parsed.entries['612348'].referredSubjects, ['66611(T)']);
    assert.deepEqual(parsed.entries['612349'].referredSubjects, [
      '25912(T,P)',
      '25913(P)',
    ]);

    assert.deepEqual(parseReferredSubjectBadge('25911(T)'), {
      code: '25911',
      tags: ['T'],
      raw: '25911(T)',
    });
    assert.deepEqual(parseReferredSubjectBadge('26611(P)'), {
      code: '26611',
      tags: ['P'],
      raw: '26611(P)',
    });
    assert.deepEqual(parseReferredSubjectBadge('25912(T,P)'), {
      code: '25912',
      tags: ['T', 'P'],
      raw: '25912(T,P)',
    });
  });

  it('associates institute headers cleanly across multiple PDF pages and split code/name headers', () => {
    const parser = new BtebStreamParser();

    // Page 1 starts Dhaka Polytechnic Institute
    parser.feedPage(`
      50116 - Dhaka Polytechnic Institute
      700001 (3.88)
      700002 { 25911(T) }
    `);

    // Page 2 continues Dhaka Polytechnic without repeating header, then switches via Institute Code
    parser.feedPage(`
      700003 (3.92)
      Institute Code: 70048
      Institute Name: Chattogram Polytechnic Institute
      700004 (gpa1: 3.20, gpa2: 3.55)
      700005 { 66611(T), 66612(P) }
    `);

    // Page 3 switches via inline Institute Code header
    parser.feedPage(`
      Institute Code: 23051 - Rajshahi Polytechnic Institute
      700006 (3.64)
    `);

    const summary = parser.getSummary(5);
    assert.equal(summary.totalRolls, 6);
    assert.equal(summary.passedCount, 4);
    assert.equal(summary.referredCount, 2);
    assert.equal(summary.sampleEntries.length, 5);
    assert.ok(summary.instituteCount >= 3);

    const full = parser.toParseResult();
    assert.equal(full.entries['700001'].instituteCode, '50116');
    assert.equal(
      full.entries['700001'].instituteName,
      'Dhaka Polytechnic Institute',
    );
    // Carried across page 1 -> page 2
    assert.equal(full.entries['700003'].instituteCode, '50116');
    assert.equal(
      full.entries['700003'].instituteName,
      'Dhaka Polytechnic Institute',
    );
    // Switched to Chattogram Polytechnic Institute
    assert.equal(full.entries['700004'].instituteCode, '70048');
    assert.equal(
      full.entries['700004'].instituteName,
      'Chattogram Polytechnic Institute',
    );
    assert.equal(full.entries['700005'].instituteCode, '70048');
    // Switched to Rajshahi Polytechnic Institute
    assert.equal(full.entries['700006'].instituteCode, '23051');
    assert.equal(
      full.entries['700006'].instituteName,
      'Rajshahi Polytechnic Institute',
    );
  });

  it('survives malformed PDF text, broken brackets, out-of-range GPAs, and Probidhan 2010', () => {
    assert.equal(isValidBtebRegulation('2022'), true);
    assert.equal(isValidBtebRegulation('2016'), true);
    assert.equal(isValidBtebRegulation('2010'), true);
    assert.equal(isValidBtebRegulation('2005'), false);

    assert.equal(parseMultiSemesterGpas('gpa1: 4.95, gpa2: 3.10'), null);
    assert.equal(parseMultiSemesterGpas('junk text'), null);

    const malformed = `
      \u0000\u0007 CORRUPT HEADER ((((((
      812345 (4.95)
      812346 (-1.20)
      812347 (unclosed 3.50
      812348 { no-subject-codes-here }
      12345 (3.50)
      1234567 (3.50)
      ${'('.repeat(200)}
      812349 (3.55)
      812350 { 25911(T), \u0000 26611(P) }
    `;

    const start = performance.now();
    const parsed = parseBtebResultSheet(malformed);
    const elapsed = performance.now() - start;

    assert.ok(elapsed < 250, `Linear parser took too long: ${elapsed}ms`);
    assert.equal(parsed.totalRolls, 2);
    assert.equal(parsed.entries['812349']?.gpa, 3.55);
    assert.deepEqual(parsed.entries['812350']?.referredSubjects, [
      '25911(T)',
      '26611(P)',
    ]);
    assert.equal(parsed.entries['812345'], undefined);
    assert.equal(parsed.entries['812347'], undefined);
    assert.equal(parsed.entries['812348'], undefined);
  });
});

describe('Batched /admin Auth, Schema Validation, O(1) Lookup & Compact NDJSON Disk Persistence', () => {
  it('enforces fail-closed constant-time admin secret auth and rejects malformed batch payloads', () => {
    // Fail-closed when ADMIN_SECRET is empty
    const unconfiguredAuth = new AdminAuthManager('');
    assert.equal(unconfiguredAuth.isConfigured(), false);
    assert.equal(
      unconfiguredAuth.authenticateHeaders({ authorization: 'Bearer anything' })
        .ok,
      false,
    );

    const auth = new AdminAuthManager('super-strong-bteb-admin-secret-2026');
    assert.equal(auth.isConfigured(), true);
    assert.equal(
      auth.authenticateHeaders({ authorization: 'Bearer wrong-token' }).ok,
      false,
    );

    assert.equal(auth.verifySecret('wrong-secret'), false);
    assert.equal(auth.verifySecret('super-strong-bteb-admin-secret-2026'), true);
    const session = auth.createSession();
    assert.equal(
      auth.authenticateHeaders({ authorization: `Bearer ${session.token}` }).ok,
      true,
    );
    assert.equal(
      auth.authenticateHeaders({
        'x-admin-secret': 'super-strong-bteb-admin-secret-2026',
      }).ok,
      true,
    );

    // Batch payload schema validation checks
    assert.equal(validateBtebBatchPayload(null).ok, false);
    assert.equal(
      validateBtebBatchPayload({
        uploadId: '../bad',
        batchIndex: 0,
        totalBatches: 1,
        exam: 'Diploma in Engineering',
        semester: 4,
        regulation: '2022',
        records: [{ r: '612345', s: 'P', g: 3.75 }],
        commit: true,
      }).ok,
      false,
    );

    // Invalid GPA (>4.00) must fail
    assert.equal(
      validateBtebBatchPayload({
        uploadId: 'bteb_valid_12345',
        batchIndex: 0,
        totalBatches: 1,
        exam: 'Diploma in Engineering',
        semester: 4,
        regulation: '2022',
        records: [{ r: '612345', s: 'P', g: 4.5 }],
        commit: true,
      }).ok,
      false,
    );

    // Exceeding BTEB_BATCH_MAX_RECORDS must fail
    const oversizedRecords = Array.from(
      { length: BTEB_BATCH_MAX_RECORDS + 1 },
      (_, idx) => ({
        r: String(100000 + idx),
        s: 'P',
        g: 3.5,
      }),
    );
    assert.equal(
      validateBtebBatchPayload({
        uploadId: 'bteb_oversize_1234',
        batchIndex: 0,
        totalBatches: 1,
        exam: 'Diploma in Engineering',
        semester: 4,
        regulation: '2022',
        records: oversizedRecords,
        commit: true,
      }).ok,
      false,
    );
  });

  it('commits multi-batch uploads, supports <10ms O(1) lookup at scale, and round-trips compact NDJSON disk persistence', () => {
    const parser = new BtebStreamParser();
    const lines: string[] = ['50116 - Dhaka Polytechnic Institute'];
    for (let i = 0; i < 12_000; i += 1) {
      const roll = String(500000 + i);
      if (i % 5 === 0) {
        lines.push(`${roll} { 25911(T), 26611(P) }`);
      } else if (i % 3 === 0) {
        lines.push(`${roll} (gpa1: 3.45, gpa2: 3.60, gpa3: 3.80)`);
      } else {
        lines.push(`${roll} (3.75)`);
      }
    }
    parser.feedPage(lines.join('\n'));

    const batches = parser.buildUploadBatches(5_000);
    assert.equal(batches.length, 3); // 5k + 5k + 2k

    const store = new BtebResultStore();
    const manager = new BtebBatchUploadManager();
    const uploadId = 'bteb_national_2026_test';

    for (let i = 0; i < batches.length; i += 1) {
      const validated = validateBtebBatchPayload({
        uploadId,
        batchIndex: i,
        totalBatches: batches.length,
        exam: 'Diploma in Engineering',
        semester: 6,
        regulation: '2010',
        examYear: '2025-2026',
        publishedDate: '2026-03-22',
        title: 'National 6th Sem 2026',
        institutes: batches[i].institutes,
        records: batches[i].records,
        commit: i === batches.length - 1,
      });
      assert.equal(validated.ok, true);
      if (!validated.ok) return;

      const res = manager.ingestBatch(validated.data, store, 1_750_000_000_000);
      assert.equal(res.ok, true);
      if (res.ok && i < batches.length - 1) {
        assert.equal(res.committed, false);
      }
      if (res.ok && i === batches.length - 1) {
        assert.equal(res.committed, true);
        if (res.committed) {
          assert.equal(res.dataset.totalRolls, 12_000);
          assert.equal(res.dataset.examYear, '2025-2026');
          assert.equal(res.dataset.publishedDate, '2026-03-22');
          assert.equal(res.dataset.instituteCount, 1);
        }
      }
    }

    // O(1) lookup speed check (<10ms for lookup)
    const t0 = performance.now();
    const hit = store.lookupResult({
      roll: '511997', // i = 11997 -> 11997 % 3 === 0 -> multi-GPA
      exam: 'Diploma in Engineering',
      semester: 6,
      regulation: '2010',
    });
    const lookupMs = performance.now() - t0;
    assert.ok(lookupMs < 10, `Expected <10ms lookup, got ${lookupMs}ms`);
    assert.equal(hit.status, 'found');
    if (hit.status === 'found') {
      assert.equal(hit.entry.status, 'PASSED');
      assert.equal(hit.entry.gpa, 3.8);
      assert.deepEqual(hit.entry.semesterGpas, {
        gpa1: 3.45,
        gpa2: 3.6,
        gpa3: 3.8,
      });
      assert.equal(hit.entry.instituteCode, '50116');
      assert.equal(hit.entry.instituteName, 'Dhaka Polytechnic Institute');
      assert.equal(hit.dataset.examYear, '2025-2026');
    }

    // Compact NDJSON disk persistence round-trip in isolated temp directory
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bteb-ndjson-test-'));
    try {
      const dsId = store.listDatasetSummaries()[0].id;
      assert.equal(saveBtebDatasetToDisk(store, dsId, tmpDir), true);

      const reloaded = new BtebResultStore();
      loadBtebResultStoreFromDisk(reloaded, tmpDir);

      const reloadedRef = reloaded.lookupResult({
        roll: '500005', // i = 5 -> referred
        exam: 'Diploma in Engineering',
        semester: 6,
        regulation: '2010',
      });
      assert.equal(reloadedRef.status, 'found');
      if (reloadedRef.status === 'found') {
        assert.equal(reloadedRef.entry.status, 'REFERRED');
        assert.deepEqual(reloadedRef.entry.referredSubjects, [
          '25911(T)',
          '26611(P)',
        ]);
        assert.equal(reloadedRef.entry.instituteName, 'Dhaka Polytechnic Institute');
      }

      // Delete dataset from store + disk cleanly
      assert.equal(reloaded.deleteDataset(dsId), true);
      assert.equal(deleteBtebDatasetFromDisk(reloaded, dsId, tmpDir), true);

      const afterDelete = new BtebResultStore();
      loadBtebResultStoreFromDisk(afterDelete, tmpDir);
      assert.equal(afterDelete.listDatasetSummaries().length, 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('8th Semester Final CGPA Multiline Format & Page-1 Published Date Auto-Detection', () => {
  it('parses the exact official multiline 8th-semester CGPA sample, institute, and published date without phone/memo false positives', () => {
    const page1Text = `
      BANGLADESH TECHNICAL EDUCATION BOARD
      Agargaon, Sher-E-Bangla Nagar, Dhaka-1207
      Phone: 02-55006525
      Memo No: 57.17.0000.301.31.012.24-123456
      Date : 15-12-2026
      Result of Diploma-in-Engineering 8th Semester Examination, 2026 (2022 Regulation)
      22052 - Chapai Nawabganj Govt. Polytechnic Institute, Chapai Nawabganj
      519271 cgpa: 2.80 (gpa8: 4.00, gpa7: 3.02, gpa6:
      2.23, gpa5: 2.50, gpa4: 2.21)
      519272 (cgpa: 3.15)
      519273 cgpa: 2.95
      519274 ref_sub: 25911(T),
      26611(P)
      519275 { 25912(T, P),
      26612(P) }
      519276 [ 66671(T),
      66672(P) ]
      519277 { ref_sub: 66681(T), 66682(P) }
    `;

    // 1. Metadata & Published Date auto-detection
    const meta = detectBtebSheetMetadata(
      'RESULT_8th_2022_Regulation.pdf',
      page1Text,
    );
    assert.equal(meta.exam, 'Diploma in Engineering');
    assert.equal(meta.semester, 8);
    assert.equal(meta.regulation, '2022');
    assert.equal(meta.publishedDate, '2026-12-15');
    assert.equal(meta.publishedDateDetected, true);
    assert.equal(meta.needsReview, false);

    // Additional BTEB date header formats
    assert.equal(detectPublishedDateInText('Date: 15/12/2026'), '2026-12-15');
    assert.equal(detectPublishedDateInText('Date: 2026-12-15'), '2026-12-15');
    assert.equal(detectPublishedDateInText('Date: 5-3-2026'), '2026-03-05');
    assert.equal(detectPublishedDateInText('Date: 15 December 2026'), '2026-12-15');
    assert.equal(detectPublishedDateInText('তারিখ : ১৫-১২-২০২৬'), '2026-12-15');
    assert.equal(detectPublishedDateInText('Date: 31-02-2026'), undefined);

    // 2. Roll & Institute extraction
    const parsed = parseBtebResultSheet(page1Text);
    assert.equal(parsed.totalRolls, 7);
    assert.equal(parsed.passedCount, 3);
    assert.equal(parsed.referredCount, 4);
    assert.deepEqual(parsed.institutes, [
      '22052 - Chapai Nawabganj Govt. Polytechnic Institute, Chapai Nawabganj',
    ]);

    // Never parse phone numbers, memo numbers, or institute codes as rolls
    assert.equal(parsed.entries['550065'], undefined);
    assert.equal(parsed.entries['006525'], undefined);
    assert.equal(parsed.entries['123456'], undefined);
    assert.equal(parsed.entries['22052'], undefined);

    // Exact 8th-semester multiline CGPA + semester GPAs verification
    const target = parsed.entries['519271'];
    assert.deepEqual(target, {
      roll: '519271',
      status: 'PASSED',
      gpa: 2.8,
      semesterGpas: {
        cgpa: 2.8,
        gpa8: 4.0,
        gpa7: 3.02,
        gpa6: 2.23,
        gpa5: 2.5,
        gpa4: 2.21,
      },
      referredSubjects: [],
      instituteCode: '22052',
      instituteName:
        'Chapai Nawabganj Govt. Polytechnic Institute, Chapai Nawabganj',
    });

    // Official CGPA display helpers
    assert.equal(isOfficialCgpaEntry(target, 8), true);
    assert.deepEqual(extractOrderedSemesterGpaChips(target.semesterGpas), [
      { key: 'gpa8', semester: 8, label: 'Sem 8', gpa: 4.0 },
      { key: 'gpa7', semester: 7, label: 'Sem 7', gpa: 3.02 },
      { key: 'gpa6', semester: 6, label: 'Sem 6', gpa: 2.23 },
      { key: 'gpa5', semester: 5, label: 'Sem 5', gpa: 2.5 },
      { key: 'gpa4', semester: 4, label: 'Sem 4', gpa: 2.21 },
    ]);

    // Single-line parenthesized and bare CGPA variants
    assert.equal(parsed.entries['519272']?.status, 'PASSED');
    assert.equal(parsed.entries['519272']?.gpa, 3.15);
    assert.equal(parsed.entries['519272']?.semesterGpas?.cgpa, 3.15);
    assert.equal(isOfficialCgpaEntry(parsed.entries['519272'], 8), true);
    assert.deepEqual(
      extractOrderedSemesterGpaChips(parsed.entries['519272'].semesterGpas),
      [],
    );

    assert.equal(parsed.entries['519273']?.status, 'PASSED');
    assert.equal(parsed.entries['519273']?.gpa, 2.95);
    assert.equal(parsed.entries['519273']?.semesterGpas?.cgpa, 2.95);

    // Referred variants (ref_sub:, {...}, [...], { ref_sub: ... })
    assert.equal(parsed.entries['519274']?.status, 'REFERRED');
    assert.deepEqual(parsed.entries['519274']?.referredSubjects, [
      '25911(T)',
      '26611(P)',
    ]);
    assert.deepEqual(parsed.entries['519275']?.referredSubjects, [
      '25912(T,P)',
      '26612(P)',
    ]);
    assert.deepEqual(parsed.entries['519276']?.referredSubjects, [
      '66671(T)',
      '66672(P)',
    ]);
    assert.deepEqual(parsed.entries['519277']?.referredSubjects, [
      '66681(T)',
      '66682(P)',
    ]);
  });

  it('reconstructs wrapped PDF.js text items, handles cross-page 8th-sem wraps, and preserves Sem 8 GPA on Academic Timeline', () => {
    const reconstructed = reconstructPageLines([
      {
        str: '22052 - Chapai Nawabganj Govt. Polytechnic Institute, Chapai Nawabganj',
        transform: [1, 0, 0, 1, 40, 740],
        hasEOL: true,
      },
      {
        str: '519271 cgpa: 2.80 (gpa8: 4.00, gpa7: 3.02, gpa6:',
        transform: [1, 0, 0, 1, 40, 710],
        hasEOL: true,
      },
      {
        str: '2.23, gpa5: 2.50, gpa4: 2.21)',
        transform: [1, 0, 0, 1, 40, 696],
        hasEOL: true,
      },
    ]);

    const parser = new BtebStreamParser();
    // Feed reconstructed page 1 with a cross-page split roll at the bottom
    parser.feedPage(
      `${reconstructed}\n519280 cgpa: 3.45 (gpa8: 3.90, gpa7:`,
    );
    // Mid-stream progress read must NOT prematurely flush pending cross-page fragment
    assert.equal(parser.getTotalRolls(), 1);
    // Feed page 2 continuation + trailing bare CGPA roll at EOF
    parser.feedPage(`3.40, gpa6: 3.10)\n519281 cgpa: 3.12`);

    const batches = parser.buildUploadBatches(100);
    const store = new BtebResultStore();
    const manager = new BtebBatchUploadManager();
    const validated = validateBtebBatchPayload({
      uploadId: 'bteb_8th_sem_cgpa_test',
      batchIndex: 0,
      totalBatches: 1,
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      examYear: '2026',
      publishedDate: '2026-12-15',
      title: '8th Sem Final 2026',
      institutes: batches[0].institutes,
      records: batches[0].records,
      commit: true,
    });
    assert.equal(validated.ok, true);
    if (!validated.ok) return;

    const commitRes = manager.ingestBatch(validated.data, store, 1_760_000_000_000);
    assert.equal(commitRes.ok, true);

    const autoHit = store.lookupAllSheets('519271');
    assert.equal(autoHit.status, 'found');
    if (autoHit.status === 'found') {
      assert.equal(autoHit.matches[0].entry.gpa, 2.8);
      assert.equal(autoHit.matches[0].dataset.publishedDate, '2026-12-15');
      const timeline = buildRollAcademicTimeline('519271', autoHit.matches);
      const sem8 = timeline.semesters.find((s) => s.semester === 8);
      assert.equal(sem8?.gpa, 4.0);
      assert.equal(timeline.semesters.find((s) => s.semester === 6)?.gpa, 2.23);
    }

    const crossPageHit = store.lookupAllSheets('519280');
    assert.equal(crossPageHit.status, 'found');
    if (crossPageHit.status === 'found') {
      assert.equal(crossPageHit.matches[0].entry.gpa, 3.45);
      assert.deepEqual(crossPageHit.matches[0].entry.semesterGpas, {
        cgpa: 3.45,
        gpa8: 3.9,
        gpa7: 3.4,
        gpa6: 3.1,
      });
    }

    const eofHit = store.lookupAllSheets('519281');
    assert.equal(eofHit.status, 'found');
    if (eofHit.status === 'found') {
      assert.equal(eofHit.matches[0].entry.gpa, 3.12);
    }
  });
});
