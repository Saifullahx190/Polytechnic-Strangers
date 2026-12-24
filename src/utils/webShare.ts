/**
 * Native Web Share API (`navigator.share`) helper with instant clipboard fallback.
 * Never throws; cleanly treats user cancellation (`AbortError`) as a non-error.
 */

export type ShareLinkResult = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface ShareLinkPayload {
  title: string;
  text?: string;
  url: string;
}

export async function shareLinkOrCopy(
  payload: ShareLinkPayload,
): Promise<ShareLinkResult> {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return 'shared';
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        'name' in err &&
        (err as { name?: string }).name === 'AbortError'
      ) {
        return 'cancelled';
      }
      // Fall through cleanly to clipboard copy on unsupported desktop share sheets
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(payload.url);
      return 'copied';
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document !== 'undefined' && document.body) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = payload.url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}
