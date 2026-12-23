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
  parseBtebSemester,
  sanitizeDatasetTitle,
  sanitizeExamYear,
  sanitizeInstituteLabel,
  sanitizePublishedDate,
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

function loadSingleNdjsonSheet(
  store: BtebResultStore,
  filePath: string,
): boolean {
  try {
    if (!fs.existsSync(filePath)) return false;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return false;

    const firstNewline = raw.indexOf('\n');
    const headerStr = firstNewline >= 0 ? raw.slice(0, firstNewline) : raw;
    const header = JSON.parse(headerStr) as Partial<NdjsonHeaderLine>;
    if (header.v !== 2 || !header.summary || typeof header.summary !== 'object') {
      return false;
    }

    const s = header.summary;
    if (
      !isValidDatasetId(s.id) ||
      !isValidBtebExam(s.exam) ||
      !isValidBtebRegulation(s.regulation)
    ) {
      return false;
    }
    const sem = parseBtebSemester(s.semester);
    if (!sem) return false;

    const institutes = Array.isArray(header.institutes)
      ? header.institutes
          .slice(0, BTEB_BATCH_MAX_INSTITUTES)
          .map((item) => sanitizeInstituteLabel(item) ?? 'Unknown Institute')
      : [];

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

    if (entriesMap.size === 0) return false;

    const defaultTitle = `${s.exam} · Sem ${sem} (${s.regulation})`;
    store.upsertCompactDataset({
      exam: s.exam,
      semester: sem,
      regulation: s.regulation,
      examYear: sanitizeExamYear(s.examYear),
      publishedDate: sanitizePublishedDate(s.publishedDate),
      title: sanitizeDatasetTitle(s.title, defaultTitle),
      institutes,
      entriesMap,
      passedCount,
      referredCount,
      uploadedAt:
        typeof s.uploadedAt === 'number' && Number.isFinite(s.uploadedAt)
          ? s.uploadedAt
          : Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

export function loadBtebResultStoreFromDisk(
  store: BtebResultStore,
  baseDir?: string,
): void {
  try {
    const { legacyFilePath, sheetsDir, indexPath } = resolveConfinedPaths(baseDir);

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
        if (loadSingleNdjsonSheet(store, filePath)) {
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
 * plus updates the tiny `index.json` manifest — avoids re-serializing unrelated 100k-roll sheets.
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
