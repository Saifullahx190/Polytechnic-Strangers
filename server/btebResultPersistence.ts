import fs from 'node:fs';
import path from 'node:path';
import {
  BTEB_BATCH_MAX_INSTITUTES,
  BtebResultStore,
  MAX_BTEB_DATASETS,
  MAX_BTEB_ENTRIES_PER_DATASET,
  isValidBtebExam,
  isValidBtebRegulation,
  isValidBtebRoll,
  isValidDatasetId,
  normalizeBtebSheetVariant,
  parseBtebSemester,
  sanitizeDatasetTitle,
  sanitizeExamYear,
  sanitizeInstituteLabel,
  sanitizePublishedDate,
  type BtebCompactDatasetRecord,
  type BtebDatasetSummary,
} from '../src/shared/btebResults.ts';

const DATA_DIR_NAME = 'data';
const LEGACY_DATA_FILE_NAME = 'bteb-results.json';
const SHEETS_DIR_NAME = 'bteb-sheets';
const INDEX_FILE_NAME = 'index.json';

interface NdjsonHeaderLine {
  v: 2;
  summary: BtebDatasetSummary;
  institutes: string[];
}

interface SheetsIndexFile {
  v: 2;
  datasetIds: string[];
}

function resolveConfinedPaths(baseDir: string = process.cwd()): {
  dataDir: string;
  legacyFilePath: string;
  sheetsDir: string;
  indexPath: string;
  indexTmpPath: string;
} {
  const safeBase = path.resolve(baseDir);
  const dataDir = path.resolve(safeBase, DATA_DIR_NAME);
  const legacyFilePath = path.resolve(dataDir, LEGACY_DATA_FILE_NAME);
  const sheetsDir = path.resolve(dataDir, SHEETS_DIR_NAME);
  const indexPath = path.resolve(sheetsDir, INDEX_FILE_NAME);
  const indexTmpPath = path.resolve(sheetsDir, `${INDEX_FILE_NAME}.tmp`);

  if (
    !legacyFilePath.startsWith(dataDir + path.sep) ||
    !sheetsDir.startsWith(dataDir + path.sep) ||
    !indexPath.startsWith(sheetsDir + path.sep) ||
    !indexTmpPath.startsWith(sheetsDir + path.sep)
  ) {
    throw new Error('Invalid BTEB result store path');
  }

  return { dataDir, legacyFilePath, sheetsDir, indexPath, indexTmpPath };
}

function resolveConfinedSheetFilePath(
  sheetsDir: string,
  datasetId: string,
): { filePath: string; tmpPath: string } {
  if (!isValidDatasetId(datasetId)) {
    throw new Error('Invalid BTEB dataset ID');
  }
  const filePath = path.resolve(sheetsDir, `${datasetId}.ndjson`);
  const tmpPath = path.resolve(sheetsDir, `${datasetId}.ndjson.tmp`);

  if (
    !filePath.startsWith(sheetsDir + path.sep) ||
    !tmpPath.startsWith(sheetsDir + path.sep)
  ) {
    throw new Error('Path traversal rejected for BTEB dataset file');
  }
  return { filePath, tmpPath };
}

function writeIndexFile(store: BtebResultStore, baseDir?: string): void {
  const { sheetsDir, indexPath, indexTmpPath } = resolveConfinedPaths(baseDir);
  fs.mkdirSync(sheetsDir, { recursive: true });
  const indexData: SheetsIndexFile = {
    v: 2,
    datasetIds: store.listDatasetSummaries().map((s) => s.id),
  };
  fs.writeFileSync(indexTmpPath, JSON.stringify(indexData), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(indexTmpPath, indexPath);
}

function parseHeaderSummary(
  rawHeader: Partial<NdjsonHeaderLine>,
): { summary: BtebDatasetSummary; institutes: string[] } | null {
  if (rawHeader.v !== 2 || !rawHeader.summary || typeof rawHeader.summary !== 'object') {
    return null;
  }
  const s = rawHeader.summary;
  if (
    !isValidDatasetId(s.id) ||
    !isValidBtebExam(s.exam) ||
    !isValidBtebRegulation(s.regulation)
  ) {
    return null;
  }
  const sem = parseBtebSemester(s.semester);
  if (!sem) return null;

  const institutes = Array.isArray(rawHeader.institutes)
    ? rawHeader.institutes
        .slice(0, BTEB_BATCH_MAX_INSTITUTES)
        .map((item) => sanitizeInstituteLabel(item) ?? 'Unknown Institute')
    : [];

  const sheetVariant = normalizeBtebSheetVariant(s.sheetVariant);
  const defaultTitle = `${s.exam} · Sem ${sem} (${s.regulation})`;
  const summary: BtebDatasetSummary = {
    id: s.id,
    exam: s.exam,
    semester: sem,
    regulation: s.regulation,
    sheetVariant,
    title: sanitizeDatasetTitle(s.title, defaultTitle),
    uploadedAt:
      typeof s.uploadedAt === 'number' && Number.isFinite(s.uploadedAt)
        ? s.uploadedAt
        : Date.now(),
    totalRolls:
      typeof s.totalRolls === 'number' && Number.isFinite(s.totalRolls) && s.totalRolls >= 0
        ? Math.floor(s.totalRolls)
        : 0,
    passedCount:
      typeof s.passedCount === 'number' && Number.isFinite(s.passedCount) && s.passedCount >= 0
        ? Math.floor(s.passedCount)
        : 0,
    referredCount:
      typeof s.referredCount === 'number' &&
      Number.isFinite(s.referredCount) &&
      s.referredCount >= 0
        ? Math.floor(s.referredCount)
        : 0,
  };

  const examYear = sanitizeExamYear(s.examYear);
  if (examYear) summary.examYear = examYear;
  const publishedDate = sanitizePublishedDate(s.publishedDate);
  if (publishedDate) summary.publishedDate = publishedDate;
  if (institutes.length > 0) summary.instituteCount = institutes.length;

  return { summary, institutes };
}

/**
 * Hydrates a single `.ndjson` sheet file from disk on demand (called by BtebResultStore's
 * bounded LRU cache when a roll hits a disk-backed sheet).
 */
export function readSingleBtebSheetFromDisk(
  datasetId: string,
  baseDir?: string,
): BtebCompactDatasetRecord | null {
  try {
    if (!isValidDatasetId(datasetId)) return null;
    const { sheetsDir } = resolveConfinedPaths(baseDir);
    const { filePath } = resolveConfinedSheetFilePath(sheetsDir, datasetId);
    if (!fs.existsSync(filePath)) return null;

    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return null;

    const firstNewline = raw.indexOf('\n');
    const headerStr = firstNewline >= 0 ? raw.slice(0, firstNewline) : raw;
    const parsedHeader = parseHeaderSummary(
      JSON.parse(headerStr) as Partial<NdjsonHeaderLine>,
    );
    if (!parsedHeader) return null;

    const entriesMap = new Map<string, string>();
    let passedCount = 0;
    let referredCount = 0;

    if (firstNewline >= 0) {
      let pos = firstNewline + 1;
      const len = raw.length;
      while (pos < len && entriesMap.size < MAX_BTEB_ENTRIES_PER_DATASET) {
        let nextNl = raw.indexOf('\n', pos);
        if (nextNl === -1) nextNl = len;
        if (nextNl > pos) {
          const line = raw.slice(pos, nextNl);
          const tabIdx = line.indexOf('\t');
          if (tabIdx === 6) {
            const roll = line.slice(0, 6);
            const encoded = line.slice(7);
            if (
              isValidBtebRoll(roll) &&
              (encoded.startsWith('P|') ||
                encoded.startsWith('M|') ||
                encoded.startsWith('R|'))
            ) {
              const prev = entriesMap.get(roll);
              if (!prev) {
                if (encoded.startsWith('R|')) referredCount += 1;
                else passedCount += 1;
              }
              entriesMap.set(roll, encoded);
            }
          }
        }
        pos = nextNl + 1;
      }
    }

    if (entriesMap.size === 0) return null;

    const summary: BtebDatasetSummary = {
      ...parsedHeader.summary,
      id: datasetId,
      totalRolls: entriesMap.size,
      passedCount,
      referredCount,
    };

    return {
      summary,
      institutes: parsedHeader.institutes,
      entriesMap,
    };
  } catch {
    return null;
  }
}

/**
 * Boot-time ultra-low-RAM scanner: reads an `.ndjson` sheet once, extracts its
 * lightweight summary + sorted `Uint32Array` roll index (~4 bytes/roll), and
 * discards the raw string immediately so 120+ sheets / 1M+ rolls occupy only ~4–8 MB RAM.
 */
function scanNdjsonSummaryAndRollIndex(
  filePath: string,
  expectedId: string,
): { summary: BtebDatasetSummary; sortedRolls: Uint32Array } | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return null;

    const firstNewline = raw.indexOf('\n');
    const headerStr = firstNewline >= 0 ? raw.slice(0, firstNewline) : raw;
    const parsedHeader = parseHeaderSummary(
      JSON.parse(headerStr) as Partial<NdjsonHeaderLine>,
    );
    if (!parsedHeader) return null;

    const rollsList: number[] = [];
    let passedCount = 0;
    let referredCount = 0;

    if (firstNewline >= 0) {
      let pos = firstNewline + 1;
      const len = raw.length;
      while (pos < len && rollsList.length < MAX_BTEB_ENTRIES_PER_DATASET) {
        let nextNl = raw.indexOf('\n', pos);
        if (nextNl === -1) nextNl = len;
        if (nextNl > pos) {
          const line = raw.slice(pos, nextNl);
          const tabIdx = line.indexOf('\t');
          if (tabIdx === 6) {
            const roll = line.slice(0, 6);
            const encoded = line.slice(7);
            if (
              isValidBtebRoll(roll) &&
              (encoded.startsWith('P|') ||
                encoded.startsWith('M|') ||
                encoded.startsWith('R|'))
            ) {
              rollsList.push(Number.parseInt(roll, 10));
              if (encoded.startsWith('R|')) referredCount += 1;
              else passedCount += 1;
            }
          }
        }
        pos = nextNl + 1;
      }
    }

    if (rollsList.length === 0) return null;

    const sortedRolls = Uint32Array.from(rollsList);
    sortedRolls.sort();

    // Deduplicate sorted rolls in-place if any duplicate lines existed
    let uniqueLen = 1;
    for (let i = 1; i < sortedRolls.length; i += 1) {
      if (sortedRolls[i] !== sortedRolls[uniqueLen - 1]) {
        sortedRolls[uniqueLen] = sortedRolls[i];
        uniqueLen += 1;
      }
    }
    const finalRolls =
      uniqueLen === sortedRolls.length ? sortedRolls : sortedRolls.slice(0, uniqueLen);

    const summary: BtebDatasetSummary = {
      ...parsedHeader.summary,
      id: expectedId,
      totalRolls: finalRolls.length,
      passedCount:
        parsedHeader.summary.totalRolls === finalRolls.length
          ? parsedHeader.summary.passedCount
          : passedCount,
      referredCount:
        parsedHeader.summary.totalRolls === finalRolls.length
          ? parsedHeader.summary.referredCount
          : referredCount,
    };

    return { summary, sortedRolls: finalRolls };
  } catch {
    return null;
  }
}

export function loadBtebResultStoreFromDisk(
  store: BtebResultStore,
  baseDir?: string,
): void {
  try {
    const { legacyFilePath, sheetsDir, indexPath } = resolveConfinedPaths(baseDir);

    // Attach confined on-demand disk loader so LRU resident cap stays lean on 2 GB VPS
    store.attachSheetLoader((datasetId) =>
      readSingleBtebSheetFromDisk(datasetId, baseDir),
    );

    let loadedAnyNdjson = false;
    if (fs.existsSync(sheetsDir)) {
      let idsToLoad: string[] = [];
      if (fs.existsSync(indexPath)) {
        try {
          const idxParsed = JSON.parse(
            fs.readFileSync(indexPath, 'utf8'),
          ) as Partial<SheetsIndexFile>;
          if (Array.isArray(idxParsed.datasetIds)) {
            idsToLoad = idxParsed.datasetIds.filter((id): id is string =>
              isValidDatasetId(id),
            );
          }
        } catch {
          // Fall back to scanning directory
        }
      }
      if (idsToLoad.length === 0) {
        const files = fs.readdirSync(sheetsDir);
        idsToLoad = files
          .filter((f) => f.endsWith('.ndjson'))
          .map((f) => f.slice(0, -'.ndjson'.length))
          .filter((id) => isValidDatasetId(id));
      }

      for (const id of idsToLoad.slice(0, MAX_BTEB_DATASETS)) {
        const { filePath } = resolveConfinedSheetFilePath(sheetsDir, id);
        const scanned = scanNdjsonSummaryAndRollIndex(filePath, id);
        if (scanned && store.registerDiskBackedSheet(scanned.summary, scanned.sortedRolls)) {
          loadedAnyNdjson = true;
        }
      }
    }

    // Transparent legacy fallback for existing v1 `data/bteb-results.json`
    if (!loadedAnyNdjson && fs.existsSync(legacyFilePath)) {
      const raw = fs.readFileSync(legacyFilePath, 'utf8');
      if (raw.trim()) {
        const parsed: unknown = JSON.parse(raw);
        store.hydrateFromJson(parsed);
      }
    }
  } catch {
    // Gracefully start empty if files are missing or unreadable
  }
}

/**
 * Persists a single updated BTEB dataset as a compact NDJSON file (`<id>.ndjson`)
 * with strict 0600 permissions + atomic temp-file rename, then updates `index.json`.
 */
export function saveBtebDatasetToDisk(
  store: BtebResultStore,
  datasetId: string,
  baseDir?: string,
): boolean {
  try {
    const record = store.getCompactDataset(datasetId);
    if (!record) return false;

    const { sheetsDir } = resolveConfinedPaths(baseDir);
    fs.mkdirSync(sheetsDir, { recursive: true });
    const { filePath, tmpPath } = resolveConfinedSheetFilePath(sheetsDir, datasetId);

    const header: NdjsonHeaderLine = {
      v: 2,
      summary: record.summary,
      institutes: record.institutes,
    };

    const lines: string[] = [JSON.stringify(header)];
    for (const [roll, encoded] of record.entriesMap.entries()) {
      lines.push(`${roll}\t${encoded}`);
    }

    fs.writeFileSync(tmpPath, lines.join('\n') + '\n', {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, filePath);
    writeIndexFile(store, baseDir);
    return true;
  } catch {
    return false;
  }
}

/**
 * Atomically persists a re-keyed / metadata-updated BTEB dataset on disk:
 * writes `<newId>.ndjson` (mode 0600), updates `index.json`, and removes `<oldId>.ndjson`
 * when the ID changed so no orphaned sheet files remain.
 */
export function rekeyBtebDatasetOnDisk(
  store: BtebResultStore,
  oldId: string,
  newId: string,
  baseDir?: string,
): boolean {
  try {
    if (!isValidDatasetId(oldId) || !isValidDatasetId(newId)) return false;
    const saved = saveBtebDatasetToDisk(store, newId, baseDir);
    if (!saved) return false;

    if (oldId !== newId) {
      const { sheetsDir } = resolveConfinedPaths(baseDir);
      if (fs.existsSync(sheetsDir)) {
        const { filePath: oldFilePath } = resolveConfinedSheetFilePath(sheetsDir, oldId);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }
      writeIndexFile(store, baseDir);
    }
    return true;
  } catch {
    return false;
  }
}

export function deleteBtebDatasetFromDisk(
  store: BtebResultStore,
  datasetId: string,
  baseDir?: string,
): boolean {
  try {
    if (!isValidDatasetId(datasetId)) return false;
    const { sheetsDir } = resolveConfinedPaths(baseDir);
    if (fs.existsSync(sheetsDir)) {
      const { filePath } = resolveConfinedSheetFilePath(sheetsDir, datasetId);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      writeIndexFile(store, baseDir);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Persists all currently loaded datasets in compact NDJSON format (backward-compatible helper).
 */
export function saveBtebResultStoreToDisk(
  store: BtebResultStore,
  baseDir?: string,
): boolean {
  try {
    const summaries = store.listDatasetSummaries();
    const { sheetsDir } = resolveConfinedPaths(baseDir);
    fs.mkdirSync(sheetsDir, { recursive: true });

    const activeIds = new Set(summaries.map((s) => s.id));
    for (const summary of summaries) {
      if (!saveBtebDatasetToDisk(store, summary.id, baseDir)) {
        return false;
      }
    }

    // Remove stale .ndjson files for deleted datasets
    for (const file of fs.readdirSync(sheetsDir)) {
      if (!file.endsWith('.ndjson')) continue;
      const id = file.slice(0, -'.ndjson'.length);
      if (isValidDatasetId(id) && !activeIds.has(id)) {
        const { filePath } = resolveConfinedSheetFilePath(sheetsDir, id);
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
      }
    }

    writeIndexFile(store, baseDir);
    return true;
  } catch {
    return false;
  }
}
