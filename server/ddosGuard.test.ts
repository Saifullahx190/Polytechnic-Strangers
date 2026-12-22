import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MAX_TOTAL_CONNECTIONS,
  HighShieldController,
  buildSecurityHeaders,
  isAllowedWebSocketOrigin,
  isPreviewIframeHost,
  isRateLimitExemptStaticOrPageRoute,
  parseAllowedOrigins,
  parseMaxTotalConnections,
  shouldServeSpaFallback,
} from './ddosGuard';
import {
  SlidingWindowLimiter,
  extractClientIp,
  normalizeIp,
} from './security';
import { TokenBucketLimiter } from './scaling';

test('extractClientIp prioritizes Cloudflare CF-Connecting-IP and handles bracketed IPv6 and port suffixes', () => {
  assert.equal(
    extractClientIp(
      {
        'cf-connecting-ip': '203.0.113.45',
        'x-forwarded-for': '198.51.100.7, 10.0.0.1',
      },
      '127.0.0.1',
    ),
    '203.0.113.45',
  );

  assert.equal(
    extractClientIp(
      {
        'cf-connecting-ip': '[2001:db8::42]:54321',
      },
      '127.0.0.1',
    ),
    '2001:db8::42',
  );

  assert.equal(normalizeIp('203.0.113.99:8080'), '203.0.113.99');
  assert.equal(normalizeIp('not-an-ip-injection;drop'), null);

  // Malformed CF-Connecting-IP falls back safely to X-Forwarded-For / remoteAddress
  assert.equal(
    extractClientIp(
      {
        'cf-connecting-ip': 'spoofed-garbage-header',
        'x-forwarded-for': '198.51.100.12',
      },
      '127.0.0.1',
    ),
    '198.51.100.12',
  );
});

test('isAllowedWebSocketOrigin permits same-origin and explicit ALLOWED_ORIGINS, and rejects foreign origins', () => {
  const allowed = parseAllowedOrigins(
    'https://polytechnicstrangers.bd, https://www.polytechnicstrangers.bd',
  );

  // Same-origin via Host header
  assert.equal(
    isAllowedWebSocketOrigin({
      originHeader: 'https://polytechnicstrangers.bd',
      hostHeader: 'polytechnicstrangers.bd',
      allowedOrigins: new Set(),
    }).ok,
    true,
  );

  // Same-origin via X-Forwarded-Host behind Cloudflare/Nginx proxy
  assert.equal(
    isAllowedWebSocketOrigin({
      originHeader: 'https://staging.polytechnicstrangers.bd',
      hostHeader: '127.0.0.1:3000',
      forwardedHostHeader: 'staging.polytechnicstrangers.bd',
      allowedOrigins: new Set(),
    }).ok,
    true,
  );

  // Explicitly configured ALLOWED_ORIGINS
  assert.equal(
    isAllowedWebSocketOrigin({
      originHeader: 'https://www.polytechnicstrangers.bd',
      hostHeader: 'polytechnicstrangers.bd',
      allowedOrigins: allowed,
    }).ok,
    true,
  );

  // Unauthorized cross-origin WebSocket flood attempt is blocked
  assert.equal(
    isAllowedWebSocketOrigin({
      originHeader: 'https://evil-botnet.example',
      hostHeader: 'polytechnicstrangers.bd',
      allowedOrigins: allowed,
    }).ok,
    false,
  );

  // Malformed Origin header is rejected
  assert.equal(
    isAllowedWebSocketOrigin({
      originHeader: 'javascript:alert(1)',
      hostHeader: 'polytechnicstrangers.bd',
      allowedOrigins: allowed,
    }).ok,
    false,
  );
});

test('parseMaxTotalConnections enforces safe bounds [10, 200000] and default 10000', () => {
  assert.equal(parseMaxTotalConnections(undefined), DEFAULT_MAX_TOTAL_CONNECTIONS);
  assert.equal(parseMaxTotalConnections(''), 10_000);
  assert.equal(parseMaxTotalConnections('25000'), 25_000);
  assert.equal(parseMaxTotalConnections('3'), 10);
  assert.equal(parseMaxTotalConnections('99999999'), 200_000);
});

test('HighShieldController dynamically halves per-IP cap and tightens SlidingWindowLimiter & TokenBucketLimiter by 50%', () => {
  const shield = new HighShieldController({
    baseMaxConnectionsPerIp: 20,
    maxTotalConnections: 10_000,
  });
  assert.equal(shield.isEnabled(), false);
  assert.equal(shield.getEffectiveMaxConnectionsPerIp(), 20);
  assert.equal(shield.scaleLimit(15), 15);

  shield.setEnabled(true, 1_700_000_000_000);
  assert.equal(shield.isEnabled(), true);
  assert.equal(shield.getActivatedAt(), 1_700_000_000_000);
  assert.equal(shield.getEffectiveMaxConnectionsPerIp(), 10);
  assert.equal(shield.scaleLimit(15), 7);

  // SlidingWindowLimiter honors the scaled cap dynamically
  const windowLimiter = new SlidingWindowLimiter(60_000, 10);
  const now = 1_700_000_000_000;
  for (let i = 0; i < 5; i++) {
    assert.equal(
      windowLimiter.allow('ip-a', now + i, shield.scaleLimit(windowLimiter.getBaseMaxEvents())),
      true,
    );
  }
  assert.equal(
    windowLimiter.allow('ip-a', now + 10, shield.scaleLimit(windowLimiter.getBaseMaxEvents())),
    false,
  );

  // TokenBucketLimiter honors 0.5 scale when High-Shield is active (halves effective burst)
  const bucket = new TokenBucketLimiter({ capacity: 10, refillPerSec: 1 });
  const scale = shield.isEnabled() ? 0.5 : 1;
  for (let i = 0; i < 5; i++) {
    assert.equal(bucket.consume('sock-a', 1, now, scale), true);
  }
  assert.equal(bucket.consume('sock-a', 1, now, scale), false);

  shield.setEnabled(false);
  assert.equal(shield.getEffectiveMaxConnectionsPerIp(), 20);
  assert.equal(shield.getActivatedAt(), null);
});

test('buildSecurityHeaders enforces strict anti-clickjacking & CSP headers on production and API routes', () => {
  assert.equal(isPreviewIframeHost('ais-dev-abc123.us-west2.run.app'), true);
  assert.equal(isPreviewIframeHost('polytechnicstrangers.bd'), false);
  assert.equal(isPreviewIframeHost('localhost:3000'), false);

  const prodHeaders = buildSecurityHeaders({
    isApiRoute: false,
    allowPreviewIframe: false,
  });
  assert.equal(prodHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(prodHeaders['X-Frame-Options'], 'DENY');
  assert.equal(
    prodHeaders['Referrer-Policy'],
    'strict-origin-when-cross-origin',
  );
  assert.ok(prodHeaders['Permissions-Policy'].includes('camera=()'));
  assert.ok(prodHeaders['Content-Security-Policy'].includes('fonts.googleapis.com'));
  assert.ok(prodHeaders['Content-Security-Policy'].includes('challenges.cloudflare.com'));
  assert.ok(prodHeaders['Content-Security-Policy'].includes("worker-src 'self' blob:"));
  assert.ok(prodHeaders['Content-Security-Policy'].includes("object-src 'none'"));
  assert.ok(prodHeaders['Content-Security-Policy'].includes("frame-ancestors 'none'"));

  // API routes always send X-Frame-Options: DENY even on preview hosts
  const previewApiHeaders = buildSecurityHeaders({
    isApiRoute: true,
    allowPreviewIframe: true,
  });
  assert.equal(previewApiHeaders['X-Frame-Options'], 'DENY');

  // Preview HTML allows AI Studio host iframe so preview never breaks
  const previewHtmlHeaders = buildSecurityHeaders({
    isApiRoute: false,
    allowPreviewIframe: true,
  });
  assert.equal(previewHtmlHeaders['X-Frame-Options'], undefined);
  assert.ok(
    previewHtmlHeaders['Content-Security-Policy'].includes(
      'https://aistudio.google.com',
    ),
  );
});

test('isRateLimitExemptStaticOrPageRoute exempts static/SEO/PWA/HTML routes and covers only /api and /socket.io', () => {
  const exemptPaths = [
    '/',
    '/toolkit',
    '/toolkit/',
    '/admin',
    '/assets/index-abc123.js',
    '/assets/BtebToolkitScreen-xyz.js',
    '/manifest.webmanifest',
    '/sw.js',
    '/robots.txt',
    '/sitemap.xml',
    '/icon.svg',
    '/favicon.svg',
    '/pwa-192x192.png',
    '/apple-touch-icon.png',
  ];
  for (const p of exemptPaths) {
    assert.equal(
      isRateLimitExemptStaticOrPageRoute(p),
      true,
      `Expected ${p} to be strictly exempt from HTTP rate limiters`,
    );
  }

  const rateLimitedPaths = [
    '/api',
    '/api/health',
    '/api/poll',
    '/api/confessions',
    '/api/admin/login',
    '/socket.io',
    '/socket.io/?EIO=4&transport=websocket',
  ];
  for (const p of rateLimitedPaths) {
    assert.equal(
      isRateLimitExemptStaticOrPageRoute(p),
      false,
      `Expected ${p} to remain under strict rate limiting`,
    );
  }
});

test('shouldServeSpaFallback serves HTML only for SPA page routes and returns false for missing chunks, static files, and /api', () => {
  assert.equal(shouldServeSpaFallback('/'), true);
  assert.equal(shouldServeSpaFallback('/toolkit'), true);
  assert.equal(shouldServeSpaFallback('/toolkit?view=flex'), true);
  assert.equal(shouldServeSpaFallback('/admin'), true);
  assert.equal(shouldServeSpaFallback('/about'), true);
  assert.equal(shouldServeSpaFallback('/privacy'), true);
  assert.equal(shouldServeSpaFallback('/terms'), true);
  assert.equal(shouldServeSpaFallback('/contact'), true);

  assert.equal(shouldServeSpaFallback('/assets/missing-chunk.js'), false);
  assert.equal(shouldServeSpaFallback('/assets/style.css'), false);
  assert.equal(shouldServeSpaFallback('/api/unknown'), false);
  assert.equal(shouldServeSpaFallback('/socket.io/'), false);
  assert.equal(shouldServeSpaFallback('/robots.txt'), false);
  assert.equal(shouldServeSpaFallback('/ads.txt'), false);
  assert.equal(shouldServeSpaFallback('/sitemap.xml'), false);
  assert.equal(shouldServeSpaFallback('/sw.js'), false);
  assert.equal(shouldServeSpaFallback('/favicon.ico'), false);
});

test('buildSecurityHeaders gates Google AdSense CSP strictly behind enableAdsense and never weakens API/XSS rules', () => {
  const defaultHtml = buildSecurityHeaders({ isApiRoute: false });
  assert.equal(
    defaultHtml['Content-Security-Policy'].includes('googlesyndication.com'),
    false,
  );

  const adsenseHtml = buildSecurityHeaders({
    isApiRoute: false,
    enableAdsense: true,
  });
  assert.ok(
    adsenseHtml['Content-Security-Policy'].includes(
      'https://pagead2.googlesyndication.com',
    ),
  );
  assert.ok(
    adsenseHtml['Content-Security-Policy'].includes(
      'https://googleads.g.doubleclick.net',
    ),
  );
  assert.ok(adsenseHtml['Content-Security-Policy'].includes("object-src 'none'"));
  assert.ok(adsenseHtml['Content-Security-Policy'].includes("base-uri 'self'"));
  assert.equal(
    adsenseHtml['Content-Security-Policy'].includes('unsafe-eval'),
    false,
  );

  const adsenseApi = buildSecurityHeaders({
    isApiRoute: true,
    enableAdsense: true,
  });
  assert.equal(
    adsenseApi['Content-Security-Policy'].includes('googlesyndication.com'),
    false,
  );
  assert.equal(adsenseApi['X-Frame-Options'], 'DENY');
});

test('SEO release certification: robots.txt, sitemap.xml, and index.html JSON-LD WebApplication are valid', () => {
  const root = process.cwd();
  const robots = fs.readFileSync(path.join(root, 'public/robots.txt'), 'utf8');
  assert.ok(robots.includes('Allow: /'));
  assert.ok(robots.includes('Allow: /toolkit'));
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://polytechnicstrangers.bd/sitemap.xml'));

  const sitemap = fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('<loc>https://polytechnicstrangers.bd/</loc>'));
  assert.ok(sitemap.includes('<loc>https://polytechnicstrangers.bd/toolkit</loc>'));
  assert.ok(sitemap.includes('<loc>https://polytechnicstrangers.bd/about</loc>'));
  assert.ok(sitemap.includes('<loc>https://polytechnicstrangers.bd/privacy</loc>'));
  assert.ok(sitemap.includes('<loc>https://polytechnicstrangers.bd/terms</loc>'));
  assert.ok(sitemap.includes('<loc>https://polytechnicstrangers.bd/contact</loc>'));

  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('<link rel="canonical" href="https://polytechnicstrangers.bd/" />'));
  assert.ok(html.includes('property="og:url" content="https://polytechnicstrangers.bd/"'));
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));

  const ldMatch = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  assert.ok(ldMatch && ldMatch[1], 'index.html must include JSON-LD structured data');
  const jsonLd = JSON.parse(ldMatch[1]) as {
    '@type'?: string;
    name?: string;
    url?: string;
    description?: string;
    inLanguage?: string[];
  };
  assert.equal(jsonLd['@type'], 'WebApplication');
  assert.equal(jsonLd.name, 'Polytechnic Strangers');
  assert.equal(jsonLd.url, 'https://polytechnicstrangers.bd/');
  assert.ok(jsonLd.description?.includes('Probidhan 2022'));
  assert.ok(jsonLd.inLanguage?.includes('bn'));
});

