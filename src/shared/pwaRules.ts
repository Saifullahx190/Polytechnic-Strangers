export const PWA_THEME_DARK = '#090d16';
export const PWA_THEME_LIGHT = '#fafaf9';

export const SW_BYPASS_PREFIXES = [
  '/socket.io',
  '/api/',
  '/health',
  '/@vite',
  '/@react-refresh',
  '/__vite_ping',
] as const;

/**
 * Pure helper determining whether the Service Worker must completely bypass
 * a network request (never intercepting WebSocket upgrades, Socket.IO polling,
 * API routes, health checks, or non-GET mutations).
 */
export function shouldBypassServiceWorker(
  urlString: string,
  method: string = 'GET',
  upgradeHeader?: string | null,
  currentOrigin?: string,
): boolean {
  if (method.toUpperCase() !== 'GET') return true;
  if (upgradeHeader && upgradeHeader.toLowerCase() === 'websocket') return true;

  let parsed: URL;
  try {
    parsed = new URL(urlString, currentOrigin ?? 'https://polytechnicstrangers.bd');
  } catch {
    return true;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return true;
  }

  if (currentOrigin && parsed.origin !== currentOrigin) {
    return true;
  }

  const pathname = parsed.pathname;
  for (const prefix of SW_BYPASS_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(prefix)) {
      return true;
    }
  }

  if (pathname === '/api') return true;

  return false;
}
