import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  FileUp,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BTEB_BATCH_MAX_RECORDS,
  BTEB_EXAMS,
  BTEB_REGULATIONS,
  BTEB_SEMESTERS,
  BtebStreamParser,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebRegulation,
  type BtebSemester,
  type BtebStreamSummary,
} from '../shared/btebResults';

interface AdminBtebResultPanelProps {
  sessionToken: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

type UploadMode = 'pdf' | 'text';

interface ParsedPdfPreviewState {
  parser: BtebStreamParser;
  summary: BtebStreamSummary;
  totalPages: number;
  fileName: string;
  elapsedMs: number;
}

function generateUploadId(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return `bteb_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function AdminBtebResultPanel({
  sessionToken,
  onNotice,
  onError,
}: AdminBtebResultPanelProps) {
  const [datasets, setDatasets] = useState<BtebDatasetSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [mode, setMode] = useState<UploadMode>('pdf');
  const [exam, setExam] = useState<BtebExam>('Diploma in Engineering');
  const [semester, setSemester] = useState<BtebSemester>(4);
  const [regulation, setRegulation] = useState<BtebRegulation>('2022');
  const [examYear, setExamYear] = useState('2025-2026');
  const [publishedDate, setPublishedDate] = useState('');
  const [title, setTitle] = useState('');

  // PDF parsing state
  const [isDragging, setIsDragging] = useState(false);
  const [parsingPdf, setParsingPdf] = useState(false);
  const [parseProgress, setParseProgress] = useState<{
    currentPage: number;
    totalPages: number;
    rollsDetected: number;
    institutesDetected: number;
  } | null>(null);
  const [pdfPreview, setPdfPreview] = useState<ParsedPdfPreviewState | null>(null);
  const [pdfLocalError, setPdfLocalError] = useState<string | null>(null);
  const parseAbortRef = useRef<AbortController | null>(null);

  // Batch upload progress state
  const [publishingBatches, setPublishingBatches] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    sentBatches: number;
    totalBatches: number;
    uploadedRolls: number;
    totalRolls: number;
  } | null>(null);

  // Legacy paste / CSV state
  const [rawText, setRawText] = useState('');
  const [uploadingText, setUploadingText] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchDatasets = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/admin/bteb-results', {
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { datasets?: BtebDatasetSummary[] };
      if (Array.isArray(data.datasets)) {
        setDatasets(data.datasets);
      }
    } catch {
      // Ignore silent refresh failure
    } finally {
      setLoadingList(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void fetchDatasets();
    return () => {
      parseAbortRef.current?.abort();
    };
  }, [fetchDatasets]);

  const handleStartPdfParse = useCallback(
    async (file: File) => {
      const isPdf =
        file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (!isPdf) {
        setPdfLocalError('Please select an official BTEB .pdf result file.');
        return;
      }
      if (file.size === 0) {
        setPdfLocalError('Selected PDF file is empty.');
        return;
      }

      parseAbortRef.current?.abort();
      const abortCtrl = new AbortController();
      parseAbortRef.current = abortCtrl;

      setPdfLocalError(null);
      setPdfPreview(null);
      setParsingPdf(true);
      setParseProgress({
        currentPage: 0,
        totalPages: 0,
        rollsDetected: 0,
        institutesDetected: 0,
      });

      try {
        const { parseOfficialBtebPdfFile } = await import(
          '../utils/btebPdfParser'
        );
        const result = await parseOfficialBtebPdfFile(file, {
          signal: abortCtrl.signal,
          onProgress: (prog) => {
            setParseProgress(prog);
          },
        });

        if (result.summary.totalRolls === 0) {
          setPdfLocalError(
            `Parsed ${result.totalPages} pages but found 0 BTEB rolls. Make sure the PDF has selectable text (not a scanned image) in standard BTEB format.`,
          );
          return;
        }

        setPdfPreview(result);
        if (!title.trim()) {
          setTitle(
            file.name
              .replace(/\.pdf$/i, '')
              .replace(/[_-]+/g, ' ')
              .trim()
              .slice(0, 88),
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setPdfLocalError('PDF parsing cancelled.');
        } else {
          setPdfLocalError(
            'Could not read this PDF file. Check that it is a valid, unencrypted official BTEB result PDF.',
          );
        }
      } finally {
        setParsingPdf(false);
        parseAbortRef.current = null;
      }
    },
    [title],
  );

  const handlePdfInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void handleStartPdfParse(file);
    }
  };

  const handleDropPdf = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (parsingPdf || publishingBatches) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleStartPdfParse(file);
    }
  };

  const handlePublishParsedPdf = async () => {
    if (!pdfPreview || publishingBatches) return;
    const batches = pdfPreview.parser.buildUploadBatches(BTEB_BATCH_MAX_RECORDS);
    if (batches.length === 0) {
      onError('No parsed roll records ready to publish.');
      return;
    }

    const uploadId = generateUploadId();
    const totalRolls = pdfPreview.summary.totalRolls;

    setPublishingBatches(true);
    setBatchProgress({
      sentBatches: 0,
      totalBatches: batches.length,
      uploadedRolls: 0,
      totalRolls,
    });

    try {
      let uploadedRolls = 0;
      let publishedDataset: BtebDatasetSummary | undefined;

      for (let i = 0; i < batches.length; i += 1) {
        const batch = batches[i];
        const isLast = i === batches.length - 1;

        const res = await fetch('/api/admin/bteb-results/batch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            uploadId,
            batchIndex: i,
            totalBatches: batches.length,
            exam,
            semester,
            regulation,
            examYear: examYear.trim() || undefined,
            publishedDate: publishedDate.trim() || undefined,
            title: title.trim() || undefined,
            institutes: batch.institutes,
            records: batch.records,
            commit: isLast,
          }),
        });

        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
          dataset?: BtebDatasetSummary;
        };

        if (!res.ok) {
          onError(
            body.error ??
              `Batch ${i + 1}/${batches.length} rejected by server.`,
          );
          return;
        }

        uploadedRolls += batch.records.length;
        setBatchProgress({
          sentBatches: i + 1,
          totalBatches: batches.length,
          uploadedRolls: Math.min(uploadedRolls, totalRolls),
          totalRolls,
        });

        if (isLast && body.dataset) {
          publishedDataset = body.dataset;
        }
      }

      if (publishedDataset) {
        onNotice(
          `Published "${publishedDataset.title}": ${publishedDataset.totalRolls.toLocaleString()} rolls (${publishedDataset.passedCount.toLocaleString()} passed, ${publishedDataset.referredCount.toLocaleString()} referred).`,
        );
      } else {
        onNotice(`Published ${totalRolls.toLocaleString()} BTEB rolls successfully.`);
      }

      setPdfPreview(null);
      setParseProgress(null);
      setTitle('');
      await fetchDatasets();
    } catch {
      onError('Network error while uploading parsed BTEB result batches.');
    } finally {
      setPublishingBatches(false);
      setBatchProgress(null);
    }
  };

  const handleTextFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      onError('File exceeds 1.5 MB text limit. For large sheets, drop the official .pdf instead.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.(txt|csv|tsv)$/i, '').slice(0, 80));
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTextUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    setUploadingText(true);
    try {
      const res = await fetch('/api/admin/bteb-results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          exam,
          semester,
          regulation,
          examYear: examYear.trim() || undefined,
          publishedDate: publishedDate.trim() || undefined,
          title: title.trim() || undefined,
          rawText,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        dataset?: BtebDatasetSummary;
      };
      if (!res.ok || !body.dataset) {
        onError(body.error ?? 'Could not parse BTEB result sheet.');
        return;
      }
      onNotice(
        `Published "${body.dataset.title}": ${body.dataset.totalRolls.toLocaleString()} rolls (${body.dataset.passedCount.toLocaleString()} passed, ${body.dataset.referredCount.toLocaleString()} referred).`,
      );
      setRawText('');
      setTitle('');
      await fetchDatasets();
    } catch {
      onError('Network error while uploading BTEB result sheet.');
    } finally {
      setUploadingText(false);
    }
  };

  const handleDelete = async (datasetId: string, label: string) => {
    setDeletingId(datasetId);
    try {
      const res = await fetch(
        `/api/admin/bteb-results/${encodeURIComponent(datasetId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${sessionToken}` },
        },
      );
      if (!res.ok) {
        onError('Could not delete BTEB result dataset.');
        return;
      }
      onNotice(`Deleted BTEB result sheet: ${label}.`);
      await fetchDatasets();
    } catch {
      onError('Network error while deleting dataset.');
    } finally {
      setDeletingId(null);
    }
  };

  const handlePrefillForReplace = (ds: BtebDatasetSummary) => {
    setExam(ds.exam);
    setSemester(ds.semester);
    setRegulation(ds.regulation);
    if (ds.examYear) setExamYear(ds.examYear);
    if (ds.publishedDate) setPublishedDate(ds.publishedDate);
    setTitle(ds.title);
    onNotice(
      `Loaded metadata for ${ds.exam} · Sem ${ds.semester} (Probidhan ${ds.regulation}). Drop a new PDF to replace it.`,
    );
  };

  const parsePercent =
    parseProgress && parseProgress.totalPages > 0
      ? Math.min(
          100,
          Math.round((parseProgress.currentPage / parseProgress.totalPages) * 100),
        )
      : 0;

  const batchPercent =
    batchProgress && batchProgress.totalBatches > 0
      ? Math.min(
          100,
          Math.round((batchProgress.sentBatches / batchProgress.totalBatches) * 100),
        )
      : 0;

  return (
    <section
      aria-label="BTEB Official PDF Result Manager"
      data-testid="admin-bteb-results-section"
      className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-50 truncate">
            BTEB Result Sheets (Official PDF Auto-Parser)
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div
            role="tablist"
            aria-label="Upload mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-[#0b0e14] border border-zinc-200 dark:border-white/[0.08]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'pdf'}
              data-testid="admin-bteb-mode-pdf"
              onClick={() => setMode('pdf')}
              className={`min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'pdf'
                  ? 'bg-white dark:bg-[#191e2a] text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Official PDF
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'text'}
              data-testid="admin-bteb-mode-text"
              onClick={() => setMode('text')}
              className={`min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                mode === 'text'
                  ? 'bg-white dark:bg-[#191e2a] text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Text / CSV
            </button>
          </div>

          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
            {loadingList ? 'Syncing…' : `${datasets.length} sheets`}
          </span>
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 cols: Metadata + PDF Dropzone / Text Form */}
        <div className="lg:col-span-7 space-y-4">
          {/* Metadata Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Exam
              </span>
              <select
                value={exam}
                onChange={(e) => setExam(e.target.value as BtebExam)}
                data-testid="admin-bteb-exam-select"
                className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {BTEB_EXAMS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Regulation (Probidhan)
              </span>
              <select
                value={regulation}
                onChange={(e) =>
                  setRegulation(e.target.value as BtebRegulation)
                }
                data-testid="admin-bteb-reg-select"
                className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {BTEB_REGULATIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    Probidhan {reg}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Semester
              </span>
              <select
                value={semester}
                onChange={(e) =>
                  setSemester(Number(e.target.value) as BtebSemester)
                }
                data-testid="admin-bteb-semester-select"
                className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {BTEB_SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Exam Year / Session
              </span>
              <input
                type="text"
                value={examYear}
                onChange={(e) => setExamYear(e.target.value.slice(0, 24))}
                data-testid="admin-bteb-year-input"
                placeholder="e.g. 2025-2026"
                className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Published Date (optional)
              </span>
              <input
                type="date"
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value.slice(0, 24))}
                data-testid="admin-bteb-date-input"
                className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Sheet Label (optional)
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, 96))}
                placeholder="Auto-filled from PDF"
                className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500"
              />
            </label>
          </div>

          {mode === 'pdf' ? (
            <div className="space-y-3.5">
              {/* Official PDF Drag-and-Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!parsingPdf && !publishingBatches) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropPdf}
                data-testid="admin-bteb-pdf-dropzone"
                className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-500/8'
                    : 'border-zinc-300 dark:border-white/[0.14] bg-stone-50/70 dark:bg-[#0b0e14]'
                }`}
              >
                <FileUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Drop Official BTEB Result PDF Here
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
                  Parsed page-by-page inside your browser (handles 500–2,000+ page national PDFs with zero VPS RAM spike). Auto-detects institutes, single &amp; multi-semester GPAs, and referred subject codes.
                </p>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  <label className="min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Official .pdf</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={parsingPdf || publishingBatches}
                      onChange={handlePdfInputChange}
                      data-testid="admin-bteb-pdf-input"
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Live Page-by-Page Parsing Progress */}
              {parsingPdf && parseProgress && (
                <div
                  data-testid="admin-bteb-pdf-progress"
                  className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
                      Parsing page {parseProgress.currentPage.toLocaleString()} /{' '}
                      {parseProgress.totalPages > 0
                        ? parseProgress.totalPages.toLocaleString()
                        : '…'}{' '}
                      · {parseProgress.rollsDetected.toLocaleString()} rolls detected
                    </span>
                    <button
                      type="button"
                      onClick={() => parseAbortRef.current?.abort()}
                      className="min-h-[32px] px-2.5 rounded-md border border-zinc-300 dark:border-white/[0.12] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-[width] duration-150"
                      style={{ width: `${Math.max(4, parsePercent)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Local PDF Error */}
              {pdfLocalError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pdfLocalError}</span>
                </div>
              )}

              {/* Pre-Publish Summary Preview */}
              {pdfPreview && !parsingPdf && (
                <div
                  data-testid="admin-bteb-pdf-preview"
                  className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0b0e14] overflow-hidden"
                >
                  <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        Pre-Publish Preview · {pdfPreview.fileName}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {pdfPreview.totalPages.toLocaleString()} pages ·{' '}
                      {(pdfPreview.elapsedMs / 1000).toFixed(1)}s
                    </span>
                  </div>

                  {/* Compact Metric Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-white/[0.06] border-b border-zinc-200 dark:border-white/[0.06]">
                    <div className="p-3">
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Total Rolls
                      </p>
                      <p className="font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {pdfPreview.summary.totalRolls.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Passed
                      </p>
                      <p className="font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {pdfPreview.summary.passedCount.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Referred
                      </p>
                      <p className="font-mono text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {pdfPreview.summary.referredCount.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Institutes
                      </p>
                      <p className="font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {pdfPreview.summary.instituteCount.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Sample 5 Parsed Rolls Table */}
                  <div className="p-3.5 space-y-3">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-200 dark:border-white/[0.06] text-[11px] text-zinc-500 dark:text-zinc-400">
                            <th className="py-1.5 pr-3 font-medium">Roll</th>
                            <th className="py-1.5 pr-3 font-medium">Status</th>
                            <th className="py-1.5 pr-3 font-medium">
                              GPA / Referred Codes
                            </th>
                            <th className="py-1.5 font-medium">Institute</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.05]">
                          {pdfPreview.summary.sampleEntries.map((entry) => (
                            <tr key={entry.roll}>
                              <td className="py-2 pr-3 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                                {entry.roll}
                              </td>
                              <td className="py-2 pr-3 whitespace-nowrap">
                                <span
                                  className={`font-mono text-[11px] font-semibold ${
                                    entry.status === 'PASSED'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {entry.status}
                                </span>
                              </td>
                              <td className="py-2 pr-3 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                                {entry.status === 'PASSED'
                                  ? entry.semesterGpas
                                    ? Object.entries(entry.semesterGpas)
                                        .map(([k, v]) => `${k}: ${v.toFixed(2)}`)
                                        .join(', ')
                                    : entry.gpa !== null
                                      ? `GPA ${entry.gpa.toFixed(2)}`
                                      : '—'
                                  : entry.referredSubjects.join(', ')}
                              </td>
                              <td className="py-2 text-[11px] text-zinc-500 dark:text-zinc-400 max-w-[180px] truncate">
                                {entry.instituteName
                                  ? entry.instituteCode
                                    ? `${entry.instituteCode} · ${entry.instituteName}`
                                    : entry.instituteName
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {pdfPreview.summary.detectedInstitutes.length > 0 && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          Detected institutes:{' '}
                        </span>
                        {pdfPreview.summary.detectedInstitutes
                          .slice(0, 4)
                          .join(' · ')}
                        {pdfPreview.summary.detectedInstitutes.length > 4
                          ? ` · +${(pdfPreview.summary.detectedInstitutes.length - 4).toLocaleString()} more`
                          : ''}
                      </p>
                    )}

                    {/* Batched Upload Progress */}
                    {publishingBatches && batchProgress && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                          <span>
                            Uploading batch {batchProgress.sentBatches} /{' '}
                            {batchProgress.totalBatches}
                          </span>
                          <span>
                            {batchProgress.uploadedRolls.toLocaleString()} /{' '}
                            {batchProgress.totalRolls.toLocaleString()} rolls ({batchPercent}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-[width] duration-150"
                            style={{ width: `${Math.max(5, batchPercent)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={publishingBatches}
                        data-testid="admin-bteb-publish-pdf-btn"
                        onClick={() => void handlePublishParsedPdf()}
                        className="min-h-[44px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {publishingBatches
                            ? 'Publishing Batches…'
                            : 'Publish Result Sheet'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={publishingBatches}
                        onClick={() => {
                          setPdfPreview(null);
                          setParseProgress(null);
                          setPdfLocalError(null);
                        }}
                        className="min-h-[44px] px-3.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer disabled:opacity-50"
                      >
                        Discard Preview
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Legacy Paste Text / CSV Form */
            <form onSubmit={handleTextUploadSubmit} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Paste raw PDF text or load a .txt / .csv file
                </span>
                <label className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Load .txt / .csv</span>
                  <input
                    type="file"
                    accept=".txt,.csv,.tsv,text/plain,text/csv"
                    onChange={handleTextFilePick}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <textarea
                  rows={5}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  data-testid="admin-bteb-raw-textarea"
                  placeholder={
                    'Paste official BTEB text or CSV here…\n50116 - Dhaka Polytechnic Institute\n612345 (3.75)  612346 (gpa1: 3.45, gpa2: 3.60)\n612347 { 25911(T), 26611(P) }'
                  }
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3 font-mono text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Supports institute headers, single &amp; multi-semester GPAs, referred subject codes, and CSV rows (up to 1.5 MB).
                </p>
              </div>

              <button
                type="submit"
                disabled={uploadingText || rawText.trim().length === 0}
                data-testid="admin-bteb-upload-submit"
                className="min-h-[44px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {uploadingText
                    ? 'Parsing & Saving…'
                    : 'Parse & Publish Result Sheet'}
                </span>
              </button>
            </form>
          )}
        </div>

        {/* Right 5 cols: Published Result Sheets List */}
        <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0b0e14] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-emerald-500" />
              <span>Published Result Sheets</span>
            </div>
            <span className="font-mono text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
              O(1) Indexed
            </span>
          </div>

          {datasets.length === 0 ? (
            <div className="p-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No BTEB sheets published yet. Drop an official BTEB PDF on the left to index rolls instantaneously.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] max-h-[420px] overflow-y-auto">
              {datasets.map((ds) => (
                <div
                  key={ds.id}
                  data-testid={`admin-bteb-dataset-${ds.id}`}
                  className="p-3.5 space-y-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {ds.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {ds.exam} · Sem {ds.semester} · Probidhan {ds.regulation}
                      {ds.examYear ? ` · ${ds.examYear}` : ''}
                      {ds.publishedDate ? ` · ${ds.publishedDate}` : ''}
                    </p>
                    <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {ds.totalRolls.toLocaleString()} rolls ({ds.passedCount.toLocaleString()}{' '}
                      pass · {ds.referredCount.toLocaleString()} ref
                      {ds.instituteCount
                        ? ` · ${ds.instituteCount.toLocaleString()} inst`
                        : ''}
                      )
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePrefillForReplace(ds)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Replace</span>
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === ds.id}
                      onClick={() => handleDelete(ds.id, ds.title)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
