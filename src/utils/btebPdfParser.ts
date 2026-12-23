/**
 * Client-Side Official BTEB Result PDF Parser (Lazy-Loaded Admin-Only Module)
 *
 * Streams massive 500–2,000+ page official BTEB national PDFs page-by-page inside
 * the admin's browser using `pdfjs-dist` + `BtebStreamParser`, calling `page.cleanup()`
 * after every page so VPS CPU/RAM stays completely unaffected (0 KB downloaded by public users).
 */

import {
  BtebStreamParser,
  MAX_BTEB_ENTRIES_PER_DATASET,
  type BtebStreamSummary,
} from '../shared/btebResults';

export interface PdfParseProgress {
  currentPage: number;
  totalPages: number;
  rollsDetected: number;
  institutesDetected: number;
}

export interface ParsedBtebPdfResult {
  parser: BtebStreamParser;
  summary: BtebStreamSummary;
  totalPages: number;
  fileName: string;
  elapsedMs: number;
}

interface TextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

function reconstructPageLines(items: readonly unknown[]): string {
  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as TextItemLike;
    const str = typeof item.str === 'string' ? item.str : '';
    const y =
      Array.isArray(item.transform) && typeof item.transform[5] === 'number'
        ? item.transform[5]
        : null;

    if (
      y !== null &&
      lastY !== null &&
      Math.abs(y - lastY) > 2.5 &&
      currentLine.trim().length > 0
    ) {
      lines.push(currentLine.trim());
      currentLine = '';
    }

    if (str) {
      if (currentLine.length > 0 && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
        currentLine += ' ';
      }
      currentLine += str;
    }

    if (item.hasEOL) {
      if (currentLine.trim().length > 0) {
        lines.push(currentLine.trim());
      }
      currentLine = '';
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }

  if (currentLine.trim().length > 0) {
    lines.push(currentLine.trim());
  }

  return lines.join('\n');
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

let pdfjsWorkerConfigured = false;

export async function parseOfficialBtebPdfFile(
  file: File,
  options: {
    onProgress?: (progress: PdfParseProgress) => void;
    signal?: AbortSignal;
    maxEntries?: number;
  } = {},
): Promise<ParsedBtebPdfResult> {
  const startedAt = performance.now();
  const [{ getDocument, GlobalWorkerOptions }, workerUrlModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  if (!pdfjsWorkerConfigured) {
    GlobalWorkerOptions.workerSrc = workerUrlModule.default;
    pdfjsWorkerConfigured = true;
  }

  if (options.signal?.aborted) {
    throw new DOMException('PDF parsing cancelled.', 'AbortError');
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const parser = new BtebStreamParser(
    options.maxEntries ?? MAX_BTEB_ENTRIES_PER_DATASET,
  );

  let lastYieldAt = performance.now();

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      if (options.signal?.aborted) {
        throw new DOMException('PDF parsing cancelled.', 'AbortError');
      }

      const page = await pdfDoc.getPage(pageNum);
      try {
        const textContent = await page.getTextContent();
        const pageText = reconstructPageLines(textContent.items);
        if (pageText) {
          parser.feedPage(pageText);
        }
      } finally {
        page.cleanup();
      }

      const now = performance.now();
      const shouldReport =
        pageNum === 1 ||
        pageNum === totalPages ||
        pageNum % 3 === 0 ||
        now - lastYieldAt >= 32;

      if (shouldReport) {
        options.onProgress?.({
          currentPage: pageNum,
          totalPages,
          rollsDetected: parser.getTotalRolls(),
          institutesDetected: parser.getSummary(0).instituteCount,
        });
        await yieldToMainThread();
        lastYieldAt = performance.now();
      }
    }
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }

  const summary = parser.getSummary(5);
  return {
    parser,
    summary,
    totalPages,
    fileName: file.name,
    elapsedMs: Math.round(performance.now() - startedAt),
  };
}
