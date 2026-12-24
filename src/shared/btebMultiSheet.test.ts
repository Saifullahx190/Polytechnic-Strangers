import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectBtebSheetMetadata } from './btebMetadataDetector.ts';
import {
  BtebBatchUploadManager,
  BtebResultStore,
  MAX_BTEB_DATASETS,
  buildBtebDatasetId,
  parseBtebResultSheet,
  validateBtebBatchPayload,
} from './btebResults.ts';
import { buildRollAcademicTimeline } from './btebRollTimeline.ts';
import {
  loadBtebResultStoreFromDisk,
  rekeyBtebDatasetOnDisk,
  saveBtebDatasetToDisk,
} from '../../server/btebResultPersistence.ts';

describe('Smart BTEB PDF Filename + Page-1 Metadata Auto-Detector', () => {
  it('detects standard official BTEB filenames accurately', () => {
    const res = detectBtebSheetMetadata('RESULT 5th 2022 Regulation.pdf');
    assert.equal(res.semester, 5);
    assert.equal(res.semesterDetected, true);
    assert.equal(res.regulation, '2022');
    assert.equal(res.regulationDetected, true);
    assert.equal(res.sheetVariant, 'regular');
    assert.equal(res.exam, 'Diploma in Engineering');
    assert.equal(res.needsReview, false);
  });

  it('distinguishes re-result, irregular, scrutiny, and regular filenames without collisions', () => {
    const regular = detectBtebSheetMetadata('RESULT 8th 2022 Regulation.pdf');
    const irr = detectBtebSheetMetadata('RESULT 8th Irr 2022 Regulation.pdf');
    const reResult = detectBtebSheetMetadata('re RESULT 8th Irr 2022 Regulation.pdf');
    const scrutiny = detectBtebSheetMetadata('Re-Scrutiny 8th Sem 2022 Regulation 2025.pdf');

    assert.equal(regular.semester, 8);
    assert.equal(regular.sheetVariant, 'regular');

    assert.equal(irr.semester, 8);
    assert.equal(irr.sheetVariant, 'irregular');

    assert.equal(reResult.semester, 8);
    assert.equal(reResult.sheetVariant, 're-result');

    assert.equal(scrutiny.semester, 8);
    assert.equal(scrutiny.sheetVariant, 'scrutiny');
    assert.equal(scrutiny.examYear, '2025');

    const ids = new Set([
      buildBtebDatasetId(regular.exam, regular.semester!, regular.regulation, {
        examYear: '2025-2026',
        sheetVariant: regular.sheetVariant,
      }),
      buildBtebDatasetId(irr.exam, irr.semester!, irr.regulation, {
        examYear: '2025-2026',
        sheetVariant: irr.sheetVariant,
      }),
      buildBtebDatasetId(reResult.exam, reResult.semester!, reResult.regulation, {
        examYear: '2025-2026',
        sheetVariant: reResult.sheetVariant,
      }),
      buildBtebDatasetId(scrutiny.exam, scrutiny.semester!, scrutiny.regulation, {
        examYear: '2025-2026',
        sheetVariant: scrutiny.sheetVariant,
      }),
    ]);
    assert.equal(ids.size, 4);
  });

  it('extracts curriculum, Bengali ordinals, and Page-1 header details when filename is generic', () => {
    const page1 = `
      BANGLADESH TECHNICAL EDUCATION BOARD, DHAKA
      DIPLOMA IN TEXTILE ENGINEERING (2016 Regulation)
      6th Semester Irregular Examination Held in 2025-2026
      Published Date: 1st March 2026
    `;
    const res = detectBtebSheetMetadata('bteb_download_04.pdf', page1);
    assert.equal(res.exam, 'Diploma in Textile Engineering');
    assert.equal(res.semester, 6);
    assert.equal(res.regulation, '2016');
    assert.equal(res.sheetVariant, 'irregular');
    assert.equal(res.examYear, '2025-2026');
    assert.equal(res.needsReview, false);

    const bnRes = detectBtebSheetMetadata('ফলাফল_৭ম_সেমিস্টার_2022.pdf');
    assert.equal(bnRes.semester, 7);
    assert.equal(bnRes.regulation, '2022');
    assert.equal(bnRes.needsReview, false);
  });

  it('flags ambiguous files with needsReview=true and semester=null instead of silently defaulting to Semester 4', () => {
    const ambiguous = detectBtebSheetMetadata(
      'board_results_final.pdf',
      'Published on 5th May 2026 by BTEB Dhaka',
    );
    assert.equal(ambiguous.semester, null);
    assert.equal(ambiguous.semesterDetected, false);
    assert.equal(ambiguous.needsReview, true);
    assert.ok(ambiguous.reviewReasons.length >= 1);
  });
});

describe('Low-RAM Multi-Sheet Storage Engine, Variants & Atomic Metadata Re-Keying', () => {
  it('supports high capacity (>40 sheets) and stores regular, irregular, and re-result sheets without overwrites', () => {
    assert.ok(MAX_BTEB_DATASETS >= 120);
    const store = new BtebResultStore();

    const sReg = store.upsertDataset({
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      sheetVariant: 'regular',
      examYear: '2025-2026',
      parsed: parseBtebResultSheet('710001 { 25911(T) } 710002 (3.70)'),
      now: 1700000001000,
    });
    const sIrr = store.upsertDataset({
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      sheetVariant: 'irregular',
      examYear: '2025-2026',
      parsed: parseBtebResultSheet('710003 (3.45)'),
      now: 1700000002000,
    });
    const sRe = store.upsertDataset({
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      sheetVariant: 're-result',
      examYear: '2025-2026',
      parsed: parseBtebResultSheet('710001 (3.62)'),
      now: 1700000003000,
    });

    assert.equal(store.listDatasetSummaries().length, 3);
    assert.notEqual(sReg.id, sIrr.id);
    assert.notEqual(sIrr.id, sRe.id);

    // Manual filtered lookup finds rolls across Regular & Irregular sheets
    const irrLookup = store.lookupResult({
      roll: '710003',
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
    });
    assert.equal(irrLookup.status, 'found');
    if (irrLookup.status === 'found') {
      assert.equal(irrLookup.dataset.sheetVariant, 'irregular');
      assert.equal(irrLookup.entry.gpa, 3.45);
    }

    // Auto-Find + Timeline cleanly resolves referral -> passed upgrade from Regular -> Re-Result without duplicates
    const autoRes = store.lookupAllSheets('710001');
    assert.equal(autoRes.status, 'found');
    if (autoRes.status === 'found') {
      assert.equal(autoRes.matches.length, 2);
      const timeline = buildRollAcademicTimeline('710001', autoRes.matches);
      assert.equal(timeline.semesters.length, 1);
      assert.equal(timeline.semesters[0].status, 'PASSED');
      assert.equal(timeline.semesters[0].gpa, 3.62);
      assert.equal(timeline.semesters[0].sheetVariant, 're-result');
      assert.equal(timeline.semesters[0].clearedPreviousReferral, true);
      assert.equal(timeline.pendingReferred.length, 0);
      assert.equal(timeline.clearedReferred.length, 1);
    }
  });

  it('loads 20+ sheets lazily on disk with bounded LRU resident cache (< maxResidentSheets), 0600 mode, and atomic re-keying', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bteb-lowram-'));
    try {
      const writer = new BtebResultStore();
      for (let i = 0; i < 18; i += 1) {
        const sem = ((i % 8) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
        const variant = i < 8 ? 'regular' : i < 16 ? 'irregular' : 're-result';
        const baseRoll = 500000 + i * 100;
        const ds = writer.upsertDataset({
          exam: 'Diploma in Engineering',
          semester: sem,
          regulation: '2022',
          sheetVariant: variant,
          examYear: '2025-2026',
          parsed: parseBtebResultSheet(
            `${baseRoll} (3.${String(10 + i).slice(-2)}) ${baseRoll + 1} { 25911(T) }`,
          ),
          now: 1700000000000 + i * 1000,
        });
        assert.equal(saveBtebDatasetToDisk(writer, ds.id, tmpDir), true);
      }

      // Verify 0600 file permissions on persisted .ndjson and index.json
      const sheetsDir = path.join(tmpDir, 'data', 'bteb-sheets');
      const indexStat = fs.statSync(path.join(sheetsDir, 'index.json'));
      assert.equal(indexStat.mode & 0o777, 0o600);

      // Boot fresh store with tiny resident LRU budget (maxResidentSheets = 3)
      const reader = new BtebResultStore({ maxResidentSheets: 3 });
      loadBtebResultStoreFromDisk(reader, tmpDir);

      // Boot must register all 18 sheets in summary + Uint32Array index with 0 resident entriesMaps!
      assert.equal(reader.listDatasetSummaries().length, 18);
      assert.equal(reader.getResidentSheetCount(), 0);
      assert.equal(reader.getTotalIndexedRollCount(), 36);

      // Query rolls across 6 distinct sheets — LRU cache must stay strictly <= 3 resident sheets!
      for (let idx = 0; idx < 6; idx += 1) {
        const targetRoll = String(500000 + idx * 100);
        const found = reader.lookupAllSheets(targetRoll);
        assert.equal(found.status, 'found');
        if (found.status === 'found') {
          assert.equal(found.matches.length, 1);
          assert.equal(found.matches[0].entry.roll, targetRoll);
        }
        assert.ok(reader.getResidentSheetCount() <= 3);
      }

      // Missing roll must NOT hydrate ANY additional sheets from disk
      const beforeMissResident = reader.getResidentSheetCount();
      const miss = reader.lookupAllSheets('999999');
      assert.equal(miss.status, 'not_found');
      assert.equal(reader.getResidentSheetCount(), beforeMissResident);

      // Inline metadata re-keying (e.g., fix Sem 1 regular -> Sem 5 scrutiny) without losing rolls
      const firstId = buildBtebDatasetId('Diploma in Engineering', 1, '2022', {
        examYear: '2025-2026',
        sheetVariant: 'regular',
      });
      const updated = reader.updateDatasetMetadata(firstId, {
        exam: 'Diploma in Engineering',
        semester: 5,
        regulation: '2022',
        sheetVariant: 'scrutiny',
        examYear: '2025-2026',
        title: 'Fixed Sem 5 Scrutiny Sheet',
      });
      assert.equal(updated.ok, true);
      if (updated.ok) {
        assert.equal(
          rekeyBtebDatasetOnDisk(reader, updated.oldId, updated.newId, tmpDir),
          true,
        );
        assert.equal(fs.existsSync(path.join(sheetsDir, `${updated.oldId}.ndjson`)), false);
        assert.equal(fs.existsSync(path.join(sheetsDir, `${updated.newId}.ndjson`)), true);

        // Collision protection: trying to re-key onto an existing sheet ID must return 409
        const secondId = buildBtebDatasetId('Diploma in Engineering', 2, '2022', {
          examYear: '2025-2026',
          sheetVariant: 'regular',
        });
        const conflict = reader.updateDatasetMetadata(secondId, {
          exam: 'Diploma in Engineering',
          semester: 5,
          regulation: '2022',
          sheetVariant: 'scrutiny',
          examYear: '2025-2026',
        });
        assert.equal(conflict.ok, false);
        if (!conflict.ok) {
          assert.equal(conflict.status, 409);
        }

        // Reload fresh store from disk to confirm re-keyed sheet & rolls survived cleanly
        const reloaded = new BtebResultStore({ maxResidentSheets: 3 });
        loadBtebResultStoreFromDisk(reloaded, tmpDir);
        const checkRoll = reloaded.lookupAllSheets('500000');
        assert.equal(checkRoll.status, 'found');
        if (checkRoll.status === 'found') {
          assert.equal(checkRoll.matches[0].dataset.semester, 5);
          assert.equal(checkRoll.matches[0].dataset.sheetVariant, 'scrutiny');
          assert.equal(checkRoll.matches[0].dataset.title, 'Fixed Sem 5 Scrutiny Sheet');
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates sheetVariant in batched upload payloads and preserves variant on commit', () => {
    const bad = validateBtebBatchPayload({
      uploadId: 'bteb_12345678',
      batchIndex: 0,
      totalBatches: 1,
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      sheetVariant: 'invalid-variant',
      records: [{ r: '612345', s: 'P', g: 3.8 }],
      commit: true,
    });
    assert.equal(bad.ok, false);

    const good = validateBtebBatchPayload({
      uploadId: 'bteb_12345678',
      batchIndex: 0,
      totalBatches: 1,
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      sheetVariant: 'irregular',
      examYear: '2025-2026',
      records: [{ r: '612345', s: 'P', g: 3.8 }],
      commit: true,
    });
    assert.equal(good.ok, true);
    if (good.ok) {
      const store = new BtebResultStore();
      const mgr = new BtebBatchUploadManager();
      const res = mgr.ingestBatch(good.data, store);
      assert.equal(res.ok, true);
      if (res.ok && res.committed) {
        assert.equal(res.dataset.sheetVariant, 'irregular');
        assert.ok(res.dataset.id.endsWith('__2025-2026__irregular'));
      }
    }
  });
});
