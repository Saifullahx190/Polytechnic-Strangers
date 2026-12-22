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
