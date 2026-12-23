import {
  computeSmartQuickReplies,
  computeWorkerChemistryState,
  runPreflightSafetyScreen,
  type ChemistryComputeRequest,
  type PreflightSafetyResponse,
  type SmartQuickReplyRequest,
} from '../shared/chatEngineCore';
import type { ChemistryState } from '../shared/chemistry';
import {
  computeVibeMatchPreview,
  type VibeMatchPreview,
  type VibeMatchRequest,
} from '../shared/vibeMatch';
import type {
  ChatEngineWorkerRequest,
  ChatEngineWorkerResponse,
} from '../workers/chatEngine.worker';

export interface WorkerLike {
  postMessage: (message: unknown) => void;
  terminate: () => void;
  onmessage: ((event: { data: ChatEngineWorkerResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

interface PendingJob {
  resolve: (value: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
  fallback: () => unknown;
}

const WORKER_RPC_TIMEOUT_MS = 450;

/**
 * Manages a dedicated Web Worker for off-main-thread smart quick-reply chips,
 * Adda chemistry calculation, and pre-flight abuse/phone/link screening.
 *
 * Automatically falls back to synchronous main-thread execution if Web Workers
 * are unsupported, blocked, or time out, and guarantees strict `worker.terminate()`
 * cleanup on dispose().
 */
export class ChatEngineClient {
  private worker: WorkerLike | null = null;
  private disposed = false;
  private nextId = 1;
  private pending = new Map<number, PendingJob>();
  private readonly usingWorkerFlag: boolean;

  constructor(workerFactory?: () => WorkerLike | null) {
    try {
      if (workerFactory) {
        this.worker = workerFactory();
      } else if (typeof Worker !== 'undefined') {
        this.worker = new Worker(
          new URL('../workers/chatEngine.worker.ts', import.meta.url),
          { type: 'module' },
        ) as unknown as WorkerLike;
      }
    } catch {
      this.worker = null;
    }

    this.usingWorkerFlag = this.worker !== null;

    if (this.worker) {
      this.worker.onmessage = (event) => {
        const msg = event.data;
        if (!msg || typeof msg.id !== 'number') return;
        const job = this.pending.get(msg.id);
        if (!job) return;
        clearTimeout(job.timer);
        this.pending.delete(msg.id);
        if (msg.ok) {
          job.resolve(msg.result);
        } else {
          job.resolve(job.fallback());
        }
      };

      this.worker.onerror = () => {
        // Degrade gracefully to main-thread fallback on any worker runtime failure
        this.fallbackAllPendingAndDetach();
      };
    }
  }

  isUsingWorker(): boolean {
    return this.usingWorkerFlag && this.worker !== null && !this.disposed;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  private fallbackAllPendingAndDetach() {
    if (this.worker) {
      try {
        this.worker.onmessage = null;
        this.worker.onerror = null;
        this.worker.terminate();
      } catch {
        // Ignore terminate errors
      }
      this.worker = null;
    }
    for (const [id, job] of this.pending.entries()) {
      clearTimeout(job.timer);
      this.pending.delete(id);
      job.resolve(job.fallback());
    }
  }

  private dispatch<T>(
    type: ChatEngineWorkerRequest['type'],
    payload: unknown,
    fallback: () => T,
  ): Promise<T> {
    if (this.disposed || !this.worker) {
      return Promise.resolve(fallback());
    }

    const id = this.nextId++;
    return new Promise<T>((resolve) => {
      const timer = setTimeout(() => {
        const job = this.pending.get(id);
        if (!job) return;
        this.pending.delete(id);
        resolve(fallback());
      }, WORKER_RPC_TIMEOUT_MS);

      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        timer,
        fallback,
      });

      try {
        this.worker?.postMessage({ id, type, payload });
      } catch {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(fallback());
      }
    });
  }

  screenMessage(text: string): Promise<PreflightSafetyResponse> {
    return this.dispatch(
      'preflight_safety',
      { text },
      () => runPreflightSafetyScreen(text),
    );
  }

  suggestQuickReplies(req: SmartQuickReplyRequest): Promise<string[]> {
    return this.dispatch(
      'quick_replies',
      req,
      () => computeSmartQuickReplies(req),
    );
  }

  computeChemistry(req: ChemistryComputeRequest): Promise<ChemistryState> {
    return this.dispatch(
      'chemistry',
      req,
      () => computeWorkerChemistryState(req),
    );
  }

  computeVibeMatch(req: VibeMatchRequest): Promise<VibeMatchPreview> {
    return this.dispatch(
      'vibe_match',
      req,
      () => computeVibeMatchPreview(req),
    );
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.fallbackAllPendingAndDetach();
  }
}
