/**
 * Client-Side Official BTEB Result PDF Parser (Lazy-Loaded Admin-Only Module)
 *
 * Streams massive 500–2,000+ page official BTEB national PDFs page-by-page inside
 * the admin's browser using `pdfjs-dist` + `BtebStreamParser`, calling `page.cleanup()`
 * after every page so VPS CPU/RAM stays completely unaffected (0 KB downloaded by public users).
 *
 * Also provides a lightweight `extractPdfPage1Text` helper for instant Page-1 header
 * metadata auto-detection across dozens of dropped PDFs without holding them in RAM.
 */

import {
  BtebStreamParser,
  MAX_BTEB_ENTRIES_PER_DATASET,
  type BtebStreamSummary,
} from '../shared/btebResults.ts';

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
  page1Text: string;
}

export interface PdfPage1Inspection {
  page1Text: string;
  totalPages: number;
}

interface TextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

export function reconstructPageLines(items: readonly unknown[]): string {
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

async function loadPdfJs() {
  const [{ getDocument, GlobalWorkerOptions }, workerUrlModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  if (!pdfjsWorkerConfigured) {
    GlobalWorkerOptions.workerSrc = workerUrlModule.default;
    pdfjsWorkerConfigured = true;
  }

  return { getDocument };
}

/**
 * Quickly extracts Page-1 text and total page count from an official BTEB PDF
 * for smart metadata auto-detection, then immediately destroys the PDF document
 * and frees worker memory so dozens of queued PDFs cause zero tab RAM spike.
 */
export async function extractPdfPage1Text(
  file: File,
  options: { signal?: AbortSignal } = {},
): Promise<PdfPage1Inspection> {
  if (options.signal?.aborted) {
    throw new DOMException('PDF inspection cancelled.', 'AbortError');
  }
  const { getDocument } = await loadPdfJs();
  const buffer = await file.arrayBuffer();
  if (options.signal?.aborted) {
    throw new DOMException('PDF inspection cancelled.', 'AbortError');
  }

  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  let page1Text = '';

  try {
    if (totalPages >= 1) {
      const page = await pdfDoc.getPage(1);
      try {
        const textContent = await page.getTextContent();
        page1Text = reconstructPageLines(textContent.items).slice(0, 3000);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await pdfDoc.cleanup().catch(() => {});
    await loadingTask.destroy().catch(() => {});
  }

  return { page1Text, totalPages };
}

export async function parseOfficialBtebPdfFile(
  file: File,
  options: {
    onProgress?: (progress: PdfParseProgress) => void;
    signal?: AbortSignal;
    maxEntries?: number;
  } = {},
): Promise<ParsedBtebPdfResult> {
  const startedAt = performance.now();
  const { getDocument } = await loadPdfJs();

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
  let page1Text = '';

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      if (options.signal?.aborted) {
        throw new DOMException('PDF parsing cancelled.', 'AbortError');
      }

      const page = await pdfDoc.getPage(pageNum);
      try {
        const textContent = await page.getTextContent();
        const pageText = reconstructPageLines(textContent.items);
        if (pageNum === 1) {
          page1Text = pageText.slice(0, 3000);
        }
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

  parser.finalize();
  const summary = parser.getSummary(5);
  return {
    parser,
    summary,
    totalPages,
    fileName: file.name,
    elapsedMs: Math.round(performance.now() - startedAt),
    page1Text,
  };
}
