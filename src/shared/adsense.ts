/**
 * Policy-safe Google AdSense configuration & `/ads.txt` generator helpers.
 *
 * Security & policy invariants:
 * - Publisher IDs are strictly validated (`pub-` + 10..20 digits) before
 *   emitting `/ads.txt` or injecting client scripts — preventing CRLF/header
 *   injection or malformed directives.
 * - Ad slots are strictly numeric (`6..16` digits). When unset or invalid,
 *   `<AdSlot />` renders nothing (zero DOM clutter, zero network overhead).
 */

export const ADSENSE_GOOGLE_CERT_AUTHORITY_ID = 'f08c47fec0942fa0';

const PUB_ID_RE = /^pub-\d{10,20}$/;
const CA_PUB_ID_RE = /^ca-pub-\d{10,20}$/;
const SLOT_ID_RE = /^\d{6,16}$/;

export type AdSlotPlacement =
  | 'waiting'
  | 'toolkit'
  | 'confessions'
  | 'cooldown';

export interface AdSenseClientConfig {
  clientId: string;
  slots: Record<AdSlotPlacement, string | null>;
}

/**
 * Normalizes `ADSENSE_PUBLISHER_ID` (accepts either `pub-XXXXXXXXXXXXXXXX` or
 * `ca-pub-XXXXXXXXXXXXXXXX`) into the canonical `pub-...` form required by
 * IAB `ads.txt`. Returns `null` if unset or malformed.
 */
export function normalizeAdSensePublisherId(
  rawValue: string | undefined | null,
): string | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim().toLowerCase();
  if (!trimmed) return null;
  if (PUB_ID_RE.test(trimmed)) return trimmed;
  if (CA_PUB_ID_RE.test(trimmed)) return trimmed.slice(3);
  return null;
}

/**
 * Validates `VITE_ADSENSE_CLIENT` (accepts `ca-pub-XXXXXXXXXXXXXXXX` or
 * `pub-XXXXXXXXXXXXXXXX` and normalizes to `ca-pub-XXXXXXXXXXXXXXXX`).
 */
export function normalizeAdSenseClientId(
  rawValue: string | undefined | null,
): string | null {
  const pubId = normalizeAdSensePublisherId(rawValue);
  return pubId ? `ca-${pubId}` : null;
}

/**
 * Validates an AdSense numeric slot ID (`6..16` ASCII digits).
 */
export function normalizeAdSenseSlotId(
  rawValue: string | undefined | null,
): string | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!SLOT_ID_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Builds the exact IAB `/ads.txt` body when `ADSENSE_PUBLISHER_ID` is valid,
 * or returns `null` when unset/invalid (so Express returns a clean 404).
 */
export function buildAdsTxtContent(
  rawPublisherId: string | undefined | null,
): string | null {
  const pubId = normalizeAdSensePublisherId(rawPublisherId);
  if (!pubId) return null;
  return `google.com, ${pubId}, DIRECT, ${ADSENSE_GOOGLE_CERT_AUTHORITY_ID}\n`;
}

/**
 * Resolves the optional client-side AdSense configuration from Vite env vars.
 * Returns `null` when `VITE_ADSENSE_CLIENT` is unset or invalid.
 */
export function resolveAdSenseClientConfig(env: {
  client?: string;
  slotWaiting?: string;
  slotToolkit?: string;
  slotConfessions?: string;
  slotCooldown?: string;
}): AdSenseClientConfig | null {
  const clientId = normalizeAdSenseClientId(env.client);
  if (!clientId) return null;
  return {
    clientId,
    slots: {
      waiting: normalizeAdSenseSlotId(env.slotWaiting),
      toolkit: normalizeAdSenseSlotId(env.slotToolkit),
      confessions: normalizeAdSenseSlotId(env.slotConfessions),
      cooldown: normalizeAdSenseSlotId(env.slotCooldown),
    },
  };
}
