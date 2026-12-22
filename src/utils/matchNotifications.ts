/**
 * Opt-In Background Match Notification Helper (Native `Notification API`)
 *
 * Guarantees:
 * - Strictly opt-in via user toggle on the Waiting/Matching screen.
 * - Fires ONLY when `enabled === true`, `permission === 'granted'`, AND `document.hidden === true`.
 * - Gracefully reports `'unsupported'` or `'denied'` so the UI can hide/disable without errors.
 */

export const MATCH_NOTIFY_STORAGE_KEY = 'ps_match_notify_optin_v1';

export type MatchNotificationPermission = NotificationPermission | 'unsupported';

export interface NotificationInstanceLike {
  onclick: (() => void) | null;
  close?: () => void;
}

export interface NotificationConstructorLike {
  readonly permission: NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
  new (title: string, options?: NotificationOptions): NotificationInstanceLike;
}

export interface NotificationEnv {
  notificationApi?: NotificationConstructorLike | null;
  documentHidden?: boolean;
  onFocusWindow?: () => void;
}

function getNotificationApi(
  override?: NotificationConstructorLike | null,
): NotificationConstructorLike | null {
  if (override !== undefined) return override;
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return window.Notification as unknown as NotificationConstructorLike;
  }
  return null;
}

export function isMatchNotificationSupported(
  override?: NotificationConstructorLike | null,
): boolean {
  const api = getNotificationApi(override);
  return Boolean(api && typeof api.requestPermission === 'function');
}

export function getMatchNotificationPermission(
  override?: NotificationConstructorLike | null,
): MatchNotificationPermission {
  const api = getNotificationApi(override);
  if (!api) return 'unsupported';
  return api.permission;
}

export function loadMatchNotifyPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MATCH_NOTIFY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMatchNotifyPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MATCH_NOTIFY_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export async function requestMatchNotificationPermission(
  override?: NotificationConstructorLike | null,
): Promise<MatchNotificationPermission> {
  const api = getNotificationApi(override);
  if (!api) return 'unsupported';
  if (api.permission === 'granted') return 'granted';
  if (api.permission === 'denied') return 'denied';
  try {
    return await api.requestPermission();
  } catch {
    return 'denied';
  }
}

/**
 * Pure guard: returns true ONLY when user opted in, browser granted permission,
 * and the tab is currently hidden in the background (`document.hidden === true`).
 */
export function shouldFireMatchNotification(params: {
  enabled: boolean;
  permission: MatchNotificationPermission;
  documentHidden: boolean;
}): boolean {
  return (
    params.enabled === true &&
    params.permission === 'granted' &&
    params.documentHidden === true
  );
}

export function fireBackgroundMatchNotification(
  params: {
    enabled: boolean;
    lang: 'en' | 'bn';
    partnerLabel?: string | null;
  },
  env?: NotificationEnv,
): boolean {
  const api = getNotificationApi(env?.notificationApi);
  const permission: MatchNotificationPermission = api ? api.permission : 'unsupported';
  const documentHidden =
    env?.documentHidden !== undefined
      ? env.documentHidden
      : typeof document !== 'undefined'
        ? document.hidden
        : false;

  if (!shouldFireMatchNotification({ enabled: params.enabled, permission, documentHidden })) {
    return false;
  }

  if (!api) return false;

  const title =
    params.lang === 'bn'
      ? 'পলিটেকনিক স্ট্রেঞ্জার্স — ম্যাচ পাওয়া গেছে!'
      : 'Polytechnic Strangers — Stranger Connected!';
  const body =
    params.lang === 'bn'
      ? params.partnerLabel
        ? `${params.partnerLabel} এর সাথে চ্যাট শুরু হয়েছে। ট্যাপ করে ফিরে আসো।`
        : 'তোমার চ্যাট পার্টনার যুক্ত হয়েছে। ট্যাপ করে ফিরে আসো।'
      : params.partnerLabel
        ? `Matched with ${params.partnerLabel}. Click to jump back into your chat.`
        : 'Your study/adda partner just connected. Click to return to chat.';

  try {
    const notif = new api(title, {
      body,
      tag: 'ps-match-connected',
      icon: '/icons/icon-192.png',
    });
    notif.onclick = () => {
      if (env?.onFocusWindow) {
        env.onFocusWindow();
      } else if (typeof window !== 'undefined' && typeof window.focus === 'function') {
        window.focus();
      }
      notif.close?.();
    };
    return true;
  } catch {
    return false;
  }
}
