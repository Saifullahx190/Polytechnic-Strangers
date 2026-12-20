export interface SponsorConfig {
  name: string;
  url: string | null;
}

/**
 * Parses optional VITE_SPONSOR_NAME and VITE_SPONSOR_URL environment variables.
 * Returns null when no sponsor name is configured, and strictly restricts URLs
 * to safe http:// or https:// protocols.
 */
export function resolveSponsorConfig(
  rawName: string | undefined,
  rawUrl: string | undefined,
): SponsorConfig | null {
  const name = (rawName ?? '').trim().slice(0, 60);
  if (!name) return null;

  const trimmedUrl = (rawUrl ?? '').trim();
  if (!trimmedUrl) {
    return { name, url: null };
  }

  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { name, url: parsed.toString() };
    }
  } catch {
    // Reject malformed URLs safely
  }

  return { name, url: null };
}
