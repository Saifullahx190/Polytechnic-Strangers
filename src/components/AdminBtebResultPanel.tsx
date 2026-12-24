import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileUp,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BTEB_BATCH_MAX_RECORDS,
  BTEB_EXAMS,
  BTEB_REGULATIONS,
  BTEB_SEMESTERS,
  BTEB_SHEET_VARIANTS,
  formatBtebSheetVariantLabel,
  normalizeBtebSheetVariant,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebRegulation,
  type BtebSemester,
  type BtebSheetVariant,
} from '../shared/btebResults';
import { detectBtebSheetMetadata } from '../shared/btebMetadataDetector';

interface AdminBtebResultPanelProps {
  sessionToken: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

type UploadMode = 'pdf' | 'text';

type QueueItemStatus =
  | 'inspecting'
  | 'queued'
  | 'parsing'
  | 'uploading'
  | 'published'
  | 'error';

interface PdfQueueItem {
  id: string;
  file: File;
  fileName: string;
  fileSizeBytes: number;
  totalPages: number | null;
  exam: BtebExam;
  semester: BtebSemester | null;
  regulation: BtebRegulation;
  sheetVariant: BtebSheetVariant;
  examYear: string;
  publishedDate: string;
  title: string;
  needsReview: boolean;
  reviewReason?: string;
  userEdited: boolean;
  status: QueueItemStatus;
  progressPct: number;
  statusDetail: string;
  publishedSummary?: BtebDatasetSummary;
  errorMsg?: string;
}

interface InlineEditDraft {
  datasetId: string;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  sheetVariant: BtebSheetVariant;
  examYear: string;
  publishedDate: string;
  title: string;
}

function generateClientId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1_048_576) {
    return `${(bytes / 1_048_576).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Cancelled', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function getVariantBadgeClass(variant?: BtebSheetVariant): string {
  switch (normalizeBtebSheetVariant(variant)) {
    case 'irregular':
      return 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300';
    case 're-result':
      return 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300';
    case 'scrutiny':
      return 'border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-300';
    default:
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  }
}

export function AdminBtebResultPanel({
  sessionToken,
  onNotice,
  onError,
}: AdminBtebResultPanelProps) {
  const [datasets, setDatasets] = useState<BtebDatasetSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [mode, setMode] = useState<UploadMode>('pdf');

  // Text/CSV fallback metadata state
  const [exam, setExam] = useState<BtebExam>('Diploma in Engineering');
  const [semester, setSemester] = useState<BtebSemester>(4);
  const [regulation, setRegulation] = useState<BtebRegulation>('2022');
  const [sheetVariant, setSheetVariant] = useState<BtebSheetVariant>('regular');
  const [examYear, setExamYear] = useState('2025-2026');
  const [publishedDate, setPublishedDate] = useState('');
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [uploadingText, setUploadingText] = useState(false);

  // Multi-PDF Bulk Upload Queue state
  const [isDragging, setIsDragging] = useState(false);
  const [pdfQueue, setPdfQueue] = useState<PdfQueueItem[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [processingQueue, setProcessingQueue] = useState(false);
  const queueAbortRef = useRef<AbortController | null>(null);
  const inspectAbortRef = useRef<AbortController | null>(null);
  const pdfQueueRef = useRef<PdfQueueItem[]>([]);
  pdfQueueRef.current = pdfQueue;

  // Published Sheets inline edit & delete state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<InlineEditDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [sheetSearch, setSheetSearch] = useState('');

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
      queueAbortRef.current?.abort();
      inspectAbortRef.current?.abort();
    };
  }, [fetchDatasets]);

  const updateQueueItem = useCallback(
    (id: string, updater: (item: PdfQueueItem) => PdfQueueItem) => {
      setPdfQueue((prev) =>
        prev.map((item) => (item.id === id ? updater(item) : item)),
      );
    },
    [],
  );

  // Sequentially inspect Page 1 of newly added PDFs to refine auto-detected metadata without tab RAM spikes
  const inspectAddedPdfsSequentially = useCallback(
    async (items: Array<{ id: string; file: File }>) => {
      if (items.length === 0) return;
      const abortCtrl = new AbortController();
      inspectAbortRef.current = abortCtrl;

      try {
        const { extractPdfPage1Text } = await import('../utils/btebPdfParser');
        for (const entry of items) {
          if (abortCtrl.signal.aborted) break;
          // Skip if user already removed or started processing this row
          const current = pdfQueueRef.current.find((q) => q.id === entry.id);
          if (!current || current.status !== 'inspecting') continue;

          try {
            const { page1Text, totalPages } = await extractPdfPage1Text(entry.file, {
              signal: abortCtrl.signal,
            });
            const detected = detectBtebSheetMetadata(entry.file.name, page1Text);

            updateQueueItem(entry.id, (prev) => {
              // Preserve any manual tweaks the admin already made while Page 1 was inspecting
              if (prev.userEdited) {
                return {
                  ...prev,
                  totalPages,
                  status: prev.status === 'inspecting' ? 'queued' : prev.status,
                  statusDetail:
                    prev.status === 'inspecting'
                      ? `${totalPages.toLocaleString()} pages · Ready`
                      : prev.statusDetail,
                };
              }
              return {
                ...prev,
                totalPages,
                exam: detected.exam,
                semester: detected.semester,
                regulation: detected.regulation,
                sheetVariant: detected.sheetVariant,
                examYear: detected.examYear ?? prev.examYear,
                publishedDate: detected.publishedDate ?? prev.publishedDate,
                title: detected.suggestedTitle,
                needsReview: detected.needsReview,
                reviewReason: detected.reviewReasons[0],
                status: 'queued',
                statusDetail: detected.needsReview
                  ? `${totalPages.toLocaleString()} pages · Select semester`
                  : detected.publishedDate
                    ? `${totalPages.toLocaleString()} pages · Auto-detected · ${detected.publishedDate}`
                    : `${totalPages.toLocaleString()} pages · Auto-detected`,
              };
            });
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') break;
            updateQueueItem(entry.id, (prev) => ({
              ...prev,
              status: 'queued',
              statusDetail: prev.needsReview
                ? 'Select semester before publishing'
                : 'Ready (filename detected)',
            }));
          }
        }
      } finally {
        if (inspectAbortRef.current === abortCtrl) {
          inspectAbortRef.current = null;
        }
      }
    },
    [updateQueueItem],
  );

  const enqueuePdfFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const validPdfs: File[] = [];
      let rejectedCount = 0;

      for (const file of files) {
        const isPdf =
          file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf || file.size === 0) {
          rejectedCount += 1;
          continue;
        }
        validPdfs.push(file);
      }

      if (rejectedCount > 0) {
        setQueueError(
          `Skipped ${rejectedCount} non-PDF or empty file${rejectedCount === 1 ? '' : 's'}. Only official BTEB .pdf files are queued.`,
        );
      } else {
        setQueueError(null);
      }

      if (validPdfs.length === 0) return;

      const newItems: PdfQueueItem[] = validPdfs.map((file) => {
        const initial = detectBtebSheetMetadata(file.name);
        return {
          id: generateClientId('qpdf'),
          file,
          fileName: file.name,
          fileSizeBytes: file.size,
          totalPages: null,
          exam: initial.exam,
          semester: initial.semester,
          regulation: initial.regulation,
          sheetVariant: initial.sheetVariant,
          examYear: initial.examYear ?? '2025-2026',
          publishedDate: initial.publishedDate ?? '',
          title: initial.suggestedTitle,
          needsReview: initial.needsReview,
          reviewReason: initial.reviewReasons[0],
          userEdited: false,
          status: 'inspecting',
          progressPct: 0,
          statusDetail: 'Inspecting Page 1…',
        };
      });

      setPdfQueue((prev) => [...prev, ...newItems]);
      void inspectAddedPdfsSequentially(
        newItems.map((item) => ({ id: item.id, file: item.file })),
      );
    },
    [inspectAddedPdfsSequentially],
  );

  const handlePdfInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      enqueuePdfFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDropPdfs = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      enqueuePdfFiles(e.dataTransfer.files);
    }
  };

  // Sequential single-item parse + rate-limit-aware batch publish pipeline
  const processSingleQueueItem = useCallback(
    async (
      itemId: string,
      signal: AbortSignal,
    ): Promise<'published' | 'skipped' | 'error' | 'aborted'> => {
      const current = pdfQueueRef.current.find((q) => q.id === itemId);
      if (!current) return 'skipped';

      if (current.semester === null) {
        updateQueueItem(itemId, (prev) => ({
          ...prev,
          needsReview: true,
          reviewReason: 'Select Semester (1–8) before publishing.',
          status: 'queued',
          statusDetail: 'Paused — select semester',
        }));
        return 'skipped';
      }

      updateQueueItem(itemId, (prev) => ({
        ...prev,
        status: 'parsing',
        progressPct: 3,
        errorMsg: undefined,
        statusDetail: 'Loading PDF parser…',
      }));

      try {
        const { parseOfficialBtebPdfFile } = await import('../utils/btebPdfParser');
        const parsed = await parseOfficialBtebPdfFile(current.file, {
          signal,
          onProgress: (prog) => {
            const pct =
              prog.totalPages > 0
                ? Math.min(60, Math.max(4, Math.round((prog.currentPage / prog.totalPages) * 60)))
                : 8;
            updateQueueItem(itemId, (prev) => ({
              ...prev,
              totalPages: prog.totalPages || prev.totalPages,
              progressPct: pct,
              statusDetail: `Parsing page ${prog.currentPage.toLocaleString()}/${prog.totalPages > 0 ? prog.totalPages.toLocaleString() : '…'} · ${prog.rollsDetected.toLocaleString()} rolls`,
            }));
          },
        });

        if (parsed.summary.totalRolls === 0) {
          updateQueueItem(itemId, (prev) => ({
            ...prev,
            status: 'error',
            progressPct: 0,
            errorMsg: `0 BTEB rolls found across ${parsed.totalPages} pages (ensure selectable text, not scanned image).`,
            statusDetail: '0 rolls detected',
          }));
          return 'error';
        }

        const batches = parsed.parser.buildUploadBatches(BTEB_BATCH_MAX_RECORDS);
        const totalRolls = parsed.summary.totalRolls;

        // Re-read latest metadata right before upload in case admin tweaked it while parsing
        const latestMeta = pdfQueueRef.current.find((q) => q.id === itemId) ?? current;
        const targetSemester = latestMeta.semester ?? current.semester;
        const uploadId = generateClientId('bteb');

        updateQueueItem(itemId, (prev) => ({
          ...prev,
          status: 'uploading',
          progressPct: 62,
          statusDetail: `Uploading batch 0/${batches.length} (${totalRolls.toLocaleString()} rolls)…`,
        }));

        let publishedDataset: BtebDatasetSummary | undefined;

        for (let i = 0; i < batches.length; i += 1) {
          if (signal.aborted) {
            throw new DOMException('Cancelled', 'AbortError');
          }
          const batch = batches[i];
          const isLast = i === batches.length - 1;

          // Automatic polite retry with Retry-After support on HTTP 429
          let attempt = 0;
          let batchDone = false;

          while (!batchDone) {
            const res = await fetch('/api/admin/bteb-results/batch', {
              method: 'POST',
              signal,
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${sessionToken}`,
              },
              body: JSON.stringify({
                uploadId,
                batchIndex: i,
                totalBatches: batches.length,
                exam: latestMeta.exam,
                semester: targetSemester,
                regulation: latestMeta.regulation,
                sheetVariant: latestMeta.sheetVariant,
                examYear: latestMeta.examYear.trim() || undefined,
                publishedDate:
                  latestMeta.publishedDate.trim() ||
                  publishedDate.trim() ||
                  undefined,
                title: latestMeta.title.trim() || undefined,
                institutes: batch.institutes,
                records: batch.records,
                commit: isLast,
              }),
            });

            if (res.status === 429 && attempt < 4) {
              attempt += 1;
              const retryAfterRaw = Number.parseInt(
                res.headers.get('Retry-After') ?? '6',
                10,
              );
              const waitSec = Math.max(
                2,
                Math.min(30, Number.isFinite(retryAfterRaw) ? retryAfterRaw : 6),
              );
              updateQueueItem(itemId, (prev) => ({
                ...prev,
                statusDetail: `Rate limit pause · retrying batch ${i + 1}/${batches.length} in ${waitSec}s…`,
              }));
              await sleepWithAbort(waitSec * 1000, signal);
              continue;
            }

            const body = (await res.json().catch(() => ({}))) as {
              error?: string;
              dataset?: BtebDatasetSummary;
            };

            if (!res.ok) {
              updateQueueItem(itemId, (prev) => ({
                ...prev,
                status: 'error',
                errorMsg:
                  body.error ?? `Batch ${i + 1}/${batches.length} rejected (${res.status}).`,
                statusDetail: `Upload failed at batch ${i + 1}/${batches.length}`,
              }));
              return 'error';
            }

            if (isLast && body.dataset) {
              publishedDataset = body.dataset;
            }
            batchDone = true;
          }

          const uploadPct = 62 + Math.round(((i + 1) / batches.length) * 38);
          updateQueueItem(itemId, (prev) => ({
            ...prev,
            progressPct: Math.min(99, uploadPct),
            statusDetail: `Uploaded batch ${i + 1}/${batches.length} (${totalRolls.toLocaleString()} rolls)`,
          }));

          // Polite 120ms pacing between batches to stay gentle on 1-Core VPS
          if (!isLast) {
            await sleepWithAbort(120, signal);
          }
        }

        updateQueueItem(itemId, (prev) => ({
          ...prev,
          status: 'published',
          progressPct: 100,
          needsReview: false,
          reviewReason: undefined,
          errorMsg: undefined,
          publishedSummary: publishedDataset,
          statusDetail: `Published · ${(publishedDataset?.totalRolls ?? totalRolls).toLocaleString()} rolls`,
        }));

        await fetchDatasets();
        return 'published';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          updateQueueItem(itemId, (prev) => ({
            ...prev,
            status: 'queued',
            progressPct: 0,
            statusDetail: 'Stopped — ready to resume',
          }));
          return 'aborted';
        }
        updateQueueItem(itemId, (prev) => ({
          ...prev,
          status: 'error',
          progressPct: 0,
          errorMsg: 'Could not read or upload this PDF file.',
          statusDetail: 'Failed',
        }));
        return 'error';
      }
    },
    [fetchDatasets, publishedDate, sessionToken, updateQueueItem],
  );

  const handlePublishAllQueued = async () => {
    if (processingQueue) return;

    const runnable = pdfQueueRef.current.filter(
      (item) =>
        (item.status === 'queued' || item.status === 'inspecting' || item.status === 'error') &&
        item.semester !== null,
    );

    const needsReviewCount = pdfQueueRef.current.filter(
      (item) => item.status !== 'published' && item.semester === null,
    ).length;

    if (runnable.length === 0) {
      if (needsReviewCount > 0) {
        onError(
          `Select a semester (1st–8th) on the ${needsReviewCount} "Needs review" file${needsReviewCount === 1 ? '' : 's'} before publishing.`,
        );
      } else {
        onError('Add one or more official BTEB .pdf files to the queue first.');
      }
      return;
    }

    // Cancel any background Page-1 inspection so parsing gets full worker focus
    inspectAbortRef.current?.abort();
    const abortCtrl = new AbortController();
    queueAbortRef.current = abortCtrl;
    setProcessingQueue(true);
    setQueueError(null);

    let publishedCount = 0;
    let errorCount = 0;

    try {
      for (let idx = 0; idx < runnable.length; idx += 1) {
        if (abortCtrl.signal.aborted) break;
        const outcome = await processSingleQueueItem(runnable[idx].id, abortCtrl.signal);
        if (outcome === 'published') publishedCount += 1;
        else if (outcome === 'error') errorCount += 1;
        else if (outcome === 'aborted') break;

        // Brief 220ms GC breath between sequential PDFs
        if (idx < runnable.length - 1 && !abortCtrl.signal.aborted) {
          await sleepWithAbort(220, abortCtrl.signal).catch(() => {});
        }
      }

      if (publishedCount > 0) {
        onNotice(
          `Bulk queue finished: published ${publishedCount} BTEB result sheet${publishedCount === 1 ? '' : 's'}${errorCount > 0 ? ` (${errorCount} failed — use Retry)` : ''}${needsReviewCount > 0 ? ` · ${needsReviewCount} skipped pending semester review` : ''}.`,
        );
      } else if (errorCount > 0) {
        onError(`Could not publish ${errorCount} queued PDF file${errorCount === 1 ? '' : 's'}. Check row errors and retry.`);
      }
    } finally {
      setProcessingQueue(false);
      queueAbortRef.current = null;
    }
  };

  const handleRetrySingleItem = async (itemId: string) => {
    if (processingQueue) return;
    const abortCtrl = new AbortController();
    queueAbortRef.current = abortCtrl;
    setProcessingQueue(true);
    try {
      const outcome = await processSingleQueueItem(itemId, abortCtrl.signal);
      if (outcome === 'published') {
        onNotice('Published retried BTEB result sheet successfully.');
      }
    } finally {
      setProcessingQueue(false);
      queueAbortRef.current = null;
    }
  };

  const handleRemoveQueueItem = (itemId: string) => {
    setPdfQueue((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleClearPublishedFromQueue = () => {
    setPdfQueue((prev) => prev.filter((item) => item.status !== 'published'));
  };

  // Text/CSV fallback handlers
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
          sheetVariant,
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

  // Inline Edit Metadata on Published Sheets
  const handleStartEditDataset = (ds: BtebDatasetSummary) => {
    setEditDraft({
      datasetId: ds.id,
      exam: ds.exam,
      semester: ds.semester,
      regulation: ds.regulation,
      sheetVariant: normalizeBtebSheetVariant(ds.sheetVariant),
      examYear: ds.examYear ?? '',
      publishedDate: ds.publishedDate ?? '',
      title: ds.title,
    });
  };

  const handleSaveEditDataset = async () => {
    if (!editDraft || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch(
        `/api/admin/bteb-results/${encodeURIComponent(editDraft.datasetId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            exam: editDraft.exam,
            semester: editDraft.semester,
            regulation: editDraft.regulation,
            sheetVariant: editDraft.sheetVariant,
            examYear: editDraft.examYear.trim() || undefined,
            publishedDate: editDraft.publishedDate.trim() || undefined,
            title: editDraft.title.trim() || undefined,
          }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        dataset?: BtebDatasetSummary;
      };
      if (!res.ok || !body.dataset) {
        onError(body.error ?? 'Could not update BTEB sheet metadata.');
        return;
      }
      onNotice(
        `Updated metadata for "${body.dataset.title}" (Sem ${body.dataset.semester} · ${body.dataset.regulation} · ${formatBtebSheetVariantLabel(body.dataset.sheetVariant)}).`,
      );
      setEditDraft(null);
      await fetchDatasets();
    } catch {
      onError('Network error while saving BTEB metadata update.');
    } finally {
      setSavingEdit(false);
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
      if (editDraft?.datasetId === datasetId) {
        setEditDraft(null);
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
    setSheetVariant(normalizeBtebSheetVariant(ds.sheetVariant));
    if (ds.examYear) setExamYear(ds.examYear);
    if (ds.publishedDate) setPublishedDate(ds.publishedDate);
    setTitle(ds.title);
    onNotice(
      `Loaded metadata for ${ds.exam} · Sem ${ds.semester} (${ds.regulation} · ${formatBtebSheetVariantLabel(ds.sheetVariant)}).`,
    );
  };

  const queueStats = useMemo(() => {
    let ready = 0;
    let needsReview = 0;
    let published = 0;
    let failed = 0;
    for (const item of pdfQueue) {
      if (item.status === 'published') published += 1;
      else if (item.status === 'error') failed += 1;
      else if (item.semester === null) needsReview += 1;
      else ready += 1;
    }
    return { total: pdfQueue.length, ready, needsReview, published, failed };
  }, [pdfQueue]);

  const totalIndexedRolls = useMemo(
    () => datasets.reduce((sum, ds) => sum + ds.totalRolls, 0),
    [datasets],
  );

  const filteredDatasets = useMemo(() => {
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return datasets;
    return datasets.filter((ds) =>
      `${ds.title} ${ds.exam} sem ${ds.semester} ${ds.regulation} ${formatBtebSheetVariantLabel(ds.sheetVariant)} ${ds.examYear ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [datasets, sheetSearch]);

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
            BTEB Result Sheets (Multi-PDF Auto-Detect Queue)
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
              Bulk Official PDFs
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
            {loadingList
              ? 'Syncing…'
              : `${datasets.length} sheets · ${totalIndexedRolls.toLocaleString()} rolls`}
          </span>
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 cols: Multi-PDF Dropzone & Bulk Queue OR Text/CSV Form */}
        <div className="lg:col-span-7 space-y-4">
          {mode === 'pdf' ? (
            <div className="space-y-3.5">
              {/* Official Multi-PDF Drag-and-Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropPdfs}
                data-testid="admin-bteb-pdf-dropzone"
                className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-500/8'
                    : 'border-zinc-300 dark:border-white/[0.14] bg-stone-50/70 dark:bg-[#0b0e14]'
                }`}
              >
                <FileUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Drop Multiple Official BTEB Result PDFs Here
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 max-w-lg mx-auto leading-relaxed">
                  Drop 1 or 30+ official PDFs at once. Auto-detects Semester (1st–8th), Probidhan (2022/2016/2010), Regular/Irregular/Re-Result/Scrutiny, and Exam Year from filenames &amp; Page 1 — then parses sequentially in your browser with zero VPS RAM spikes.
                </p>

                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                  <label className="min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Multiple .pdf Files</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      multiple
                      onChange={handlePdfInputChange}
                      data-testid="admin-bteb-pdf-input"
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {queueError && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{queueError}</span>
                </div>
              )}

              {/* Bulk Upload Queue Panel */}
              {pdfQueue.length > 0 && (
                <div
                  data-testid="admin-bteb-bulk-queue"
                  className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50/60 dark:bg-[#0b0e14] overflow-hidden"
                >
                  {/* Queue Toolbar */}
                  <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Bulk Upload Queue ({queueStats.total})
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {queueStats.ready} ready
                        {queueStats.needsReview > 0
                          ? ` · ${queueStats.needsReview} needs review`
                          : ''}
                        {queueStats.published > 0
                          ? ` · ${queueStats.published} published`
                          : ''}
                        {queueStats.failed > 0 ? ` · ${queueStats.failed} failed` : ''}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {queueStats.published > 0 && !processingQueue && (
                        <button
                          type="button"
                          onClick={handleClearPublishedFromQueue}
                          className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Clear Published
                        </button>
                      )}

                      {processingQueue ? (
                        <button
                          type="button"
                          onClick={() => queueAbortRef.current?.abort()}
                          data-testid="admin-bteb-stop-queue-btn"
                          className="min-h-[40px] px-3.5 rounded-lg border border-rose-400/50 bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Square className="w-3.5 h-3.5" />
                          <span>Stop Queue</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={queueStats.ready === 0 && queueStats.failed === 0}
                          onClick={() => void handlePublishAllQueued()}
                          data-testid="admin-bteb-publish-all-btn"
                          className="min-h-[40px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            Parse &amp; Publish All ({queueStats.ready + queueStats.failed})
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Queue Rows */}
                  <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] max-h-[540px] overflow-y-auto">
                    {pdfQueue.map((item) => {
                      const isRowLocked =
                        item.status === 'parsing' ||
                        item.status === 'uploading' ||
                        item.status === 'published';

                      return (
                        <div
                          key={item.id}
                          data-testid={`admin-bteb-queue-row-${item.id}`}
                          className="p-3.5 space-y-2.5 bg-white/70 dark:bg-[#12161f]/70"
                        >
                          {/* Top File Line */}
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[280px]">
                                  {item.fileName}
                                </span>
                                <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                  {formatFileSize(item.fileSizeBytes)}
                                  {item.totalPages
                                    ? ` · ${item.totalPages.toLocaleString()}p`
                                    : ''}
                                </span>
                                {item.status === 'published' ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-semibold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Published
                                  </span>
                                ) : item.needsReview || item.semester === null ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold">
                                    <AlertTriangle className="w-3 h-3" />
                                    Needs review
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-medium">
                                    <Sparkles className="w-3 h-3" />
                                    Auto-detected
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.status === 'error' && !processingQueue && (
                                <button
                                  type="button"
                                  onClick={() => void handleRetrySingleItem(item.id)}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Retry</span>
                                </button>
                              )}
                              {item.status !== 'parsing' && item.status !== 'uploading' && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${item.fileName}`}
                                  onClick={() => handleRemoveQueueItem(item.id)}
                                  className="min-h-[34px] min-w-[34px] px-2 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Compact Inline Editable Metadata Grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                            <select
                              aria-label="Exam"
                              disabled={isRowLocked}
                              value={item.exam}
                              onChange={(e) =>
                                updateQueueItem(item.id, (prev) => ({
                                  ...prev,
                                  exam: e.target.value as BtebExam,
                                  userEdited: true,
                                }))
                              }
                              className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-[11px] text-zinc-900 dark:text-zinc-100 disabled:opacity-60"
                            >
                              {BTEB_EXAMS.map((ex) => (
                                <option key={ex} value={ex}>
                                  {ex.replace('Diploma in ', '')}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="Semester"
                              disabled={isRowLocked}
                              value={item.semester === null ? '' : String(item.semester)}
                              onChange={(e) => {
                                const val = e.target.value;
                                const parsedSem = val
                                  ? (Number(val) as BtebSemester)
                                  : null;
                                updateQueueItem(item.id, (prev) => ({
                                  ...prev,
                                  semester: parsedSem,
                                  needsReview: parsedSem === null,
                                  reviewReason:
                                    parsedSem === null
                                      ? 'Select Semester (1–8)'
                                      : undefined,
                                  userEdited: true,
                                  statusDetail:
                                    parsedSem !== null && prev.status === 'queued'
                                      ? 'Ready to publish'
                                      : prev.statusDetail,
                                }));
                              }}
                              className={`min-h-[38px] rounded-lg border px-2 text-[11px] disabled:opacity-60 ${
                                item.semester === null
                                  ? 'border-amber-500/70 bg-amber-500/10 text-amber-800 dark:text-amber-200 font-semibold'
                                  : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100'
                              }`}
                            >
                              <option value="">Select sem…</option>
                              {BTEB_SEMESTERS.map((s) => (
                                <option key={s} value={s}>
                                  Sem {s}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="Regulation"
                              disabled={isRowLocked}
                              value={item.regulation}
                              onChange={(e) =>
                                updateQueueItem(item.id, (prev) => ({
                                  ...prev,
                                  regulation: e.target.value as BtebRegulation,
                                  userEdited: true,
                                }))
                              }
                              className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-[11px] text-zinc-900 dark:text-zinc-100 disabled:opacity-60"
                            >
                              {BTEB_REGULATIONS.map((reg) => (
                                <option key={reg} value={reg}>
                                  Reg {reg}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="Sheet Variant"
                              disabled={isRowLocked}
                              value={item.sheetVariant}
                              onChange={(e) =>
                                updateQueueItem(item.id, (prev) => ({
                                  ...prev,
                                  sheetVariant: e.target.value as BtebSheetVariant,
                                  userEdited: true,
                                }))
                              }
                              className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-[11px] text-zinc-900 dark:text-zinc-100 disabled:opacity-60"
                            >
                              {BTEB_SHEET_VARIANTS.map((v) => (
                                <option key={v} value={v}>
                                  {formatBtebSheetVariantLabel(v)}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              aria-label="Exam Year"
                              disabled={isRowLocked}
                              value={item.examYear}
                              placeholder="2025-2026"
                              onChange={(e) =>
                                updateQueueItem(item.id, (prev) => ({
                                  ...prev,
                                  examYear: e.target.value.slice(0, 24),
                                  userEdited: true,
                                }))
                              }
                              className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-[11px] font-mono text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 disabled:opacity-60"
                            />

                            <input
                              type="text"
                              aria-label="Published Date"
                              disabled={isRowLocked}
                              value={item.publishedDate}
                              placeholder="YYYY-MM-DD"
                              onChange={(e) =>
                                updateQueueItem(item.id, (prev) => ({
                                  ...prev,
                                  publishedDate: e.target.value.slice(0, 24),
                                  userEdited: true,
                                }))
                              }
                              className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-[11px] font-mono text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 disabled:opacity-60"
                            />
                          </div>

                          {/* Individual Live Progress Bar & Status Line */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                              <span
                                className={
                                  item.status === 'error'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : item.status === 'published'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : item.status === 'parsing' ||
                                          item.status === 'uploading'
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-zinc-500 dark:text-zinc-400'
                                }
                              >
                                {item.errorMsg ?? item.statusDetail}
                              </span>
                              {(item.status === 'parsing' ||
                                item.status === 'uploading' ||
                                item.status === 'published') && (
                                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">
                                  {item.progressPct}%
                                </span>
                              )}
                            </div>

                            {(item.status === 'parsing' ||
                              item.status === 'uploading' ||
                              item.status === 'published') && (
                              <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                                <div
                                  className={`h-full transition-[width] duration-150 ${
                                    item.status === 'published'
                                      ? 'bg-emerald-500'
                                      : 'bg-emerald-500/85'
                                  }`}
                                  style={{ width: `${Math.max(4, item.progressPct)}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Legacy Paste Text / CSV Form */
            <form onSubmit={handleTextUploadSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                    Regulation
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

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Sheet Type
                  </span>
                  <select
                    value={sheetVariant}
                    onChange={(e) =>
                      setSheetVariant(e.target.value as BtebSheetVariant)
                    }
                    data-testid="admin-bteb-variant-select"
                    className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                  >
                    {BTEB_SHEET_VARIANTS.map((v) => (
                      <option key={v} value={v}>
                        {formatBtebSheetVariantLabel(v)}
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
                    placeholder="Auto-generated if blank"
                    className="w-full min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500"
                  />
                </label>
              </div>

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

        {/* Right 5 cols: Published Result Sheets List + Inline Edit Metadata */}
        <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0b0e14] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-emerald-500" />
              <span>Published Result Sheets</span>
            </div>
            <span className="font-mono text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
              Low-RAM Disk Indexed
            </span>
          </div>

          {datasets.length > 4 && (
            <div className="px-3 py-2 border-b border-zinc-200 dark:border-white/[0.06]">
              <input
                type="search"
                value={sheetSearch}
                onChange={(e) => setSheetSearch(e.target.value)}
                placeholder="Filter sheets by sem, reg, irregular, year…"
                className="w-full min-h-[36px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] px-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {datasets.length === 0 ? (
            <div className="p-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No BTEB sheets published yet. Drop one or dozens of official BTEB PDFs on the left to auto-detect and index them instantaneously.
            </div>
          ) : filteredDatasets.length === 0 ? (
            <div className="p-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No published sheets match "{sheetSearch}".
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] max-h-[540px] overflow-y-auto">
              {filteredDatasets.map((ds) => {
                const isEditing = editDraft?.datasetId === ds.id;
                const variant = normalizeBtebSheetVariant(ds.sheetVariant);

                return (
                  <div
                    key={ds.id}
                    data-testid={`admin-bteb-dataset-${ds.id}`}
                    className="p-3.5 space-y-2.5"
                  >
                    {isEditing && editDraft ? (
                      <div className="space-y-2.5 rounded-lg border border-emerald-500/35 bg-white dark:bg-[#12161f] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Edit Sheet Metadata (no PDF re-upload)
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditDraft(null)}
                            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            aria-label="Edit Exam"
                            value={editDraft.exam}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                exam: e.target.value as BtebExam,
                              })
                            }
                            className="col-span-2 min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-xs text-zinc-900 dark:text-zinc-100"
                          >
                            {BTEB_EXAMS.map((ex) => (
                              <option key={ex} value={ex}>
                                {ex}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="Edit Semester"
                            value={editDraft.semester}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                semester: Number(e.target.value) as BtebSemester,
                              })
                            }
                            className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-xs text-zinc-900 dark:text-zinc-100"
                          >
                            {BTEB_SEMESTERS.map((s) => (
                              <option key={s} value={s}>
                                Semester {s}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="Edit Regulation"
                            value={editDraft.regulation}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                regulation: e.target.value as BtebRegulation,
                              })
                            }
                            className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-xs text-zinc-900 dark:text-zinc-100"
                          >
                            {BTEB_REGULATIONS.map((reg) => (
                              <option key={reg} value={reg}>
                                Probidhan {reg}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="Edit Sheet Variant"
                            value={editDraft.sheetVariant}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                sheetVariant: e.target.value as BtebSheetVariant,
                              })
                            }
                            className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-xs text-zinc-900 dark:text-zinc-100"
                          >
                            {BTEB_SHEET_VARIANTS.map((v) => (
                              <option key={v} value={v}>
                                {formatBtebSheetVariantLabel(v)}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            aria-label="Edit Exam Year"
                            value={editDraft.examYear}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                examYear: e.target.value.slice(0, 24),
                              })
                            }
                            placeholder="Year (e.g. 2025-2026)"
                            className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                          />

                          <input
                            type="text"
                            aria-label="Edit Title"
                            value={editDraft.title}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                title: e.target.value.slice(0, 96),
                              })
                            }
                            placeholder="Sheet title"
                            className="col-span-2 min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={savingEdit}
                            data-testid="admin-bteb-save-edit-btn"
                            onClick={() => void handleSaveEditDataset()}
                            className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{savingEdit ? 'Saving…' : 'Save Metadata'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => setEditDraft(null)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[230px]">
                              {ds.title}
                            </p>
                            <span
                              className={`inline-flex px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${getVariantBadgeClass(
                                variant,
                              )}`}
                            >
                              {formatBtebSheetVariantLabel(variant)}
                            </span>
                          </div>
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

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`admin-bteb-edit-${ds.id}`}
                            onClick={() => handleStartEditDataset(ds)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit Metadata</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setMode('text');
                              handlePrefillForReplace(ds);
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] text-zinc-600 dark:text-zinc-300 hover:border-emerald-500/40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Replace</span>
                          </button>

                          <button
                            type="button"
                            disabled={deletingId === ds.id}
                            onClick={() => handleDelete(ds.id, ds.title)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
