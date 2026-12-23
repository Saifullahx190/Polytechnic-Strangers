import fs from 'node:fs';
import path from 'node:path';
import { BtebNoticesStore } from '../src/shared/btebNotices.ts';

const DATA_DIR_NAME = 'data';
const NOTICES_FILE_NAME = 'bteb-notices.json';

function resolveConfinedNoticePaths(baseDir: string = process.cwd()): {
  dataDir: string;
  filePath: string;
  tmpPath: string;
} {
  const safeBase = path.resolve(baseDir);
  const dataDir = path.resolve(safeBase, DATA_DIR_NAME);
  const filePath = path.resolve(dataDir, NOTICES_FILE_NAME);
  const tmpPath = path.resolve(dataDir, `${NOTICES_FILE_NAME}.tmp`);

  if (
    !filePath.startsWith(dataDir + path.sep) ||
    !tmpPath.startsWith(dataDir + path.sep)
  ) {
    throw new Error('Invalid BTEB notices storage path');
  }
  return { dataDir, filePath, tmpPath };
}

export function loadBtebNoticesFromDisk(
  store: BtebNoticesStore,
  baseDir?: string,
): number {
  try {
    const { filePath } = resolveConfinedNoticePaths(baseDir);
    if (!fs.existsSync(filePath)) return 0;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return 0;
    store.hydrate(JSON.parse(raw));
    return store.list().length;
  } catch {
    return 0;
  }
}

export function saveBtebNoticesToDisk(
  store: BtebNoticesStore,
  baseDir?: string,
): boolean {
  try {
    const { dataDir, filePath, tmpPath } = resolveConfinedNoticePaths(baseDir);
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(tmpPath, JSON.stringify(store.toSerializable(), null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch {
    return false;
  }
}
