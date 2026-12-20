/* Polytechnic Strangers — Lightweight Offline-Shell Service Worker */
const SHELL_CACHE = 'ps-shell-v1';
const STATIC_CACHE = 'ps-static-v1';

const APP_SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const BYPASS_PREFIXES = [
  '/socket.io',
  '/api/',
  '/health',
  '/@vite',
  '/@react-refresh',
  '/__vite_ping',
];

function shouldBypass(request) {
  if (request.method !== 'GET') return true;

  const upgrade = request.headers.get('upgrade');
  if (upgrade && upgrade.toLowerCase() === 'websocket') return true;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  if (url.origin !== self.location.origin) return true;

  const pathname = url.pathname;
  if (pathname === '/api') return true;
  for (let i = 0; i < BYPASS_PREFIXES.length; i += 1) {
    const prefix = BYPASS_PREFIXES[i];
    if (pathname === prefix || pathname.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_URLS.map((assetUrl) =>
            cache.add(new Request(assetUrl, { cache: 'reload' })),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([SHELL_CACHE, STATIC_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (validCaches.has(key) ? null : caches.delete(key))),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (shouldBypass(request)) return;

  // Navigation requests: Network-first with cached app-shell offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="en" style="background:#090d16;color:#f4f4f5;font-family:system-ui,sans-serif"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — Polytechnic Strangers</title></head><body style="display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;text-align:center"><div><h1 style="margin:0 0 8px;font-size:20px">You are offline</h1><p style="margin:0;color:#a1a1aa;font-size:14px">Reconnect to mobile data or Wi-Fi to chat with Polytechnic students.</p></div></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
          );
        }),
    );
    return;
  }

  // Same-origin static assets (JS, CSS, images, manifest, fonts): Stale-while-revalidate
  const url = new URL(request.url);
  const isCacheableStatic =
    url.pathname.startsWith('/assets/') ||
    /\.(?:js|css|svg|png|webp|ico|woff2|webmanifest)$/i.test(url.pathname);

  if (!isCacheableStatic) return;

  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkPromise;
    }),
  );
});
