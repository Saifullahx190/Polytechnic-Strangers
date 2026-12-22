import fs from 'node:fs';
import path from 'node:path';
import { BtebResultStore } from '../src/shared/btebResults.ts';

const DATA_DIR_NAME = 'data';
const DATA_FILE_NAME = 'bteb-results.json';

function resolveConfinedStorePath(baseDir: string = process.cwd()): {
  dirPath: string;
  filePath: string;
  tmpPath: string;
} {
  const safeBase = path.resolve(baseDir);
  const dirPath = path.resolve(safeBase, DATA_DIR_NAME);
  const filePath = path.resolve(dirPath, DATA_FILE_NAME);
  const tmpPath = path.resolve(dirPath, `${DATA_FILE_NAME}.tmp`);

  // Strict path confinement: ensure target files stay inside <baseDir>/data/
  if (
    !filePath.startsWith(dirPath + path.sep) ||
    !tmpPath.startsWith(dirPath + path.sep)
  ) {
    throw new Error('Invalid BTEB result store path');
  }

  return { dirPath, filePath, tmpPath };
}

export function loadBtebResultStoreFromDisk(
  store: BtebResultStore,
  baseDir?: string,
): void {
  try {
    const { filePath } = resolveConfinedStorePath(baseDir);
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return;
    const parsed: unknown = JSON.parse(raw);
    store.hydrateFromJson(parsed);
  } catch {
    // Gracefully start empty if file is missing or unreadable
  }
}

export function saveBtebResultStoreToDisk(
  store: BtebResultStore,
  baseDir?: string,
): boolean {
  try {
    const { dirPath, filePath, tmpPath } = resolveConfinedStorePath(baseDir);
    fs.mkdirSync(dirPath, { recursive: true });
    const serialized = JSON.stringify(store.toSerializablePayload());
    fs.writeFileSync(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch {
    return false;
  }
}
