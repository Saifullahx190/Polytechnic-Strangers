export interface SponsorConfig {
  name: string;
  url: string | null;
  tagline?: string;
}

/**
 * Parses optional VITE_SPONSOR_NAME, VITE_SPONSOR_URL, and VITE_SPONSOR_TAGLINE
 * environment variables. Returns null when no sponsor name is configured, and
 * strictly restricts URLs to safe http:// or https:// protocols.
 */
export function resolveSponsorConfig(
  rawName: string | undefined,
  rawUrl: string | undefined,
  rawTagline?: string | undefined,
): SponsorConfig | null {
  const name = (rawName ?? '').trim().slice(0, 60);
  if (!name) return null;

  const tagline = (rawTagline ?? '').trim().slice(0, 110);
  const buildResult = (url: string | null): SponsorConfig =>
    tagline ? { name, url, tagline } : { name, url };

  const trimmedUrl = (rawUrl ?? '').trim();
  if (!trimmedUrl) {
    return buildResult(null);
  }

  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return buildResult(parsed.toString());
    }
  } catch {
    // Reject malformed URLs safely
  }

  return buildResult(null);
}

export interface FooterSponsorLink {
  name: string;
  url: string | null;
}

export interface FooterSponsorStripConfig {
  host: FooterSponsorLink | null;
  partner: FooterSponsorLink | null;
}

const PRIVATE_OR_LOCAL_HOST_RE =
  /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\]|172\.(?:1[6-9]|2\d|3[0-1])\.)/i;

/**
 * Strictly validates sponsor/host URLs:
 * - Only `https://` protocol allowed (rejects `http:`, `javascript:`, `data:`, etc.)
 * - Rejects embedded username/password credentials
 * - Rejects localhost and RFC1918/loopback hosts
 */
export function validateStrictHttpsSponsorUrl(rawUrl: string | undefined): string | null {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed || trimmed.length > 300) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    if (PRIVATE_OR_LOCAL_HOST_RE.test(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Resolves the optional "Hosted on [Name]" and "Partner: [Name]" footer strip
 * from environment variables with strict HTTPS-only URL enforcement.
 */
export function resolveFooterSponsorStrip(env: {
  hostName?: string;
  hostUrl?: string;
  partnerName?: string;
  partnerUrl?: string;
}): FooterSponsorStripConfig | null {
  const hostName = (env.hostName ?? '').trim().slice(0, 60);
  const partnerName = (env.partnerName ?? '').trim().slice(0, 60);

  const host: FooterSponsorLink | null = hostName
    ? {
        name: hostName,
        url: validateStrictHttpsSponsorUrl(env.hostUrl),
      }
    : null;

  const partner: FooterSponsorLink | null = partnerName
    ? {
        name: partnerName,
        url: validateStrictHttpsSponsorUrl(env.partnerUrl),
      }
    : null;

  if (!host && !partner) return null;
  return { host, partner };
}

export interface CommunityLinksConfig {
  facebookUrl: string | null;
  telegramUrl: string | null;
}

/**
 * Resolves optional community links (VITE_FACEBOOK_URL / VITE_TELEGRAM_URL)
 * enforcing strict public `https://` URLs via `validateStrictHttpsSponsorUrl`.
 * Returns null when neither link is configured or valid.
 */
export function resolveCommunityLinks(env: {
  facebookUrl?: string;
  telegramUrl?: string;
}): CommunityLinksConfig | null {
  const facebookUrl = validateStrictHttpsSponsorUrl(env.facebookUrl);
  const telegramUrl = validateStrictHttpsSponsorUrl(env.telegramUrl);
  if (!facebookUrl && !telegramUrl) return null;
  return { facebookUrl, telegramUrl };
}
