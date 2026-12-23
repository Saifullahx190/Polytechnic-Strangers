/// <reference lib="webworker" />
import {
  computeSmartQuickReplies,
  computeWorkerChemistryState,
  runPreflightSafetyScreen,
  type ChemistryComputeRequest,
  type SmartQuickReplyRequest,
} from '../shared/chatEngineCore';
import {
  computeVibeMatchPreview,
  type VibeMatchRequest,
} from '../shared/vibeMatch';

export type ChatEngineWorkerRequest =
  | { id: number; type: 'preflight_safety'; payload: { text: string } }
  | { id: number; type: 'quick_replies'; payload: SmartQuickReplyRequest }
  | { id: number; type: 'chemistry'; payload: ChemistryComputeRequest }
  | { id: number; type: 'vibe_match'; payload: VibeMatchRequest };

export type ChatEngineWorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

const ctx: DedicatedWorkerGlobalScope =
  self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<ChatEngineWorkerRequest>) => {
  const req = event.data;
  if (!req || typeof req.id !== 'number') return;
  const requestId = req.id;

  try {
    if (req.type === 'preflight_safety') {
      const result = runPreflightSafetyScreen(req.payload.text);
      const response: ChatEngineWorkerResponse = {
        id: requestId,
        ok: true,
        result,
      };
      ctx.postMessage(response);
      return;
    }

    if (req.type === 'quick_replies') {
      const result = computeSmartQuickReplies(req.payload);
      const response: ChatEngineWorkerResponse = {
        id: requestId,
        ok: true,
        result,
      };
      ctx.postMessage(response);
      return;
    }

    if (req.type === 'chemistry') {
      const result = computeWorkerChemistryState(req.payload);
      const response: ChatEngineWorkerResponse = {
        id: requestId,
        ok: true,
        result,
      };
      ctx.postMessage(response);
      return;
    }

    if (req.type === 'vibe_match') {
      const result = computeVibeMatchPreview(req.payload);
      const response: ChatEngineWorkerResponse = {
        id: requestId,
        ok: true,
        result,
      };
      ctx.postMessage(response);
      return;
    }

    const unknownResp: ChatEngineWorkerResponse = {
      id: requestId,
      ok: false,
      error: 'Unknown worker request type',
    };
    ctx.postMessage(unknownResp);
  } catch (err) {
    const errorResp: ChatEngineWorkerResponse = {
      id: requestId,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker execution failed',
    };
    ctx.postMessage(errorResp);
  }
};
