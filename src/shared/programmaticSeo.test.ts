import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEPARTMENT_SEO_PAGES,
  POLYTECHNIC_SEO_PAGES,
  getDepartmentSeoPageBySlug,
  getPolytechnicSeoPageBySlug,
  parseProgrammaticRoute,
  slugifyInstituteName,
} from './programmaticSeo.ts';
import {
  SEO_ROUTES,
  buildSitemapXml,
  getSeoSitemapHealthSummary,
  isKnownAppRoute,
  renderRouteHtmlWithStatus,
  resolveSeoRouteMeta,
  serializeSafeJsonLd,
} from './seoRoutes.ts';
import { BTEB_GUIDES } from './btebGuides.ts';
import {
  ASSETS_IMMUTABLE_CACHE_CONTROL,
  HTML_REVALIDATE_CACHE_CONTROL,
  PUBLIC_METADATA_CACHE_CONTROL,
  applyHtmlCacheHeaders,
  applyImmutableAssetCacheHeaders,
  computeWeakEtag,
  isIfNoneMatchHit,
  sendCachedPublicResponse,
} from '../../server/cacheHeaders.ts';
import { rateWebVital } from '../utils/webVitals.ts';

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Default Title</title>
    <meta name="description" content="Default desc" />
    <meta name="keywords" content="default" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://polytechnicstrangers.bd/" />
    <meta property="og:title" content="Default OG" />
    <meta property="og:description" content="Default OG desc" />
    <meta property="og:url" content="https://polytechnicstrangers.bd/" />
    <meta name="twitter:title" content="Default Tw" />
    <meta name="twitter:description" content="Default Tw desc" />
    <script id="route-jsonld" type="application/ld+json">{}</script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

test('programmatic SEO registry generates deterministic, 100% unique slugs for 127+ Polytechnics and 8 Departments', () => {
  assert.ok(
    POLYTECHNIC_SEO_PAGES.length >= 127,
    `Expected >= 127 polytechnic pages, got ${POLYTECHNIC_SEO_PAGES.length}`,
  );
  assert.equal(DEPARTMENT_SEO_PAGES.length, 8);

  const slugSet = new Set<string>();
  for (const page of POLYTECHNIC_SEO_PAGES) {
    assert.match(page.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(page.path, `/polytechnic/${page.slug}`);
    assert.equal(
      slugSet.has(page.slug),
      false,
      `Duplicate polytechnic slug detected: ${page.slug}`,
    );
    slugSet.add(page.slug);
    assert.ok(page.faqs.length >= 2);
    assert.ok(page.division.length > 0);
  }

  assert.equal(
    slugifyInstituteName('Dhaka Polytechnic Institute'),
    'dhaka-polytechnic-institute',
  );
  const dpi = getPolytechnicSeoPageBySlug('dhaka-polytechnic-institute');
  assert.ok(dpi);
  assert.equal(dpi.name, 'Dhaka Polytechnic Institute');
  assert.equal(dpi.type, 'govt');
  assert.ok(dpi.nearbySlugs.length > 0);

  const deptSlugs = DEPARTMENT_SEO_PAGES.map((d) => d.slug);
  assert.deepEqual(deptSlugs, [
    'cst',
    'civil',
    'eee',
    'mechanical',
    'electronics',
    'power',
    'rac',
    'architecture',
  ]);
  const cst = getDepartmentSeoPageBySlug('cst');
  assert.ok(cst);
  assert.equal(cst.path, '/department/cst');
  assert.ok(cst.duetTipsEn.length >= 3);
});

test('renderRouteHtmlWithStatus serves HTTP 200 with EducationalOrganization + BreadcrumbList + FAQPage + SSR fallback for valid Polytechnic slug', () => {
  const { html, status } = renderRouteHtmlWithStatus(
    SAMPLE_HTML,
    '/polytechnic/dhaka-polytechnic-institute',
    'https://polytechnicstrangers.bd',
  );

  assert.equal(status, 200);
  assert.match(html, /Dhaka Polytechnic Institute/);
  assert.match(html, /<meta name="robots" content="index, follow" \/>/);
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/polytechnicstrangers\.bd\/polytechnic\/dhaka-polytechnic-institute" \/>/,
  );
  assert.match(html, /"EducationalOrganization"/);
  assert.match(html, /"BreadcrumbList"/);
  assert.match(html, /"FAQPage"/);
  assert.match(html, /<div id="ssr-seo-fallback"/);
  assert.match(html, /<h1>.*Dhaka Polytechnic Institute.*<\/h1>/);
});

test('renderRouteHtmlWithStatus serves HTTP 200 with WebApplication + BreadcrumbList + FAQPage + SSR fallback for valid Department slug', () => {
  const { html, status } = renderRouteHtmlWithStatus(
    SAMPLE_HTML,
    '/department/cst',
    'https://polytechnicstrangers.bd',
  );

  assert.equal(status, 200);
  assert.match(html, /Computer Science &amp; Technology/);
  assert.match(html, /"WebApplication"/);
  assert.match(html, /"BreadcrumbList"/);
  assert.match(html, /"FAQPage"/);
  assert.match(html, /<div id="ssr-seo-fallback"/);
});

test('unknown slugs and invalid paths return genuine HTTP 404 and noindex, nofollow (never soft-404)', () => {
  const invalidPaths = [
    '/polytechnic/non-existent-campus-999',
    '/department/non-existent-dept',
    '/does-not-exist-anywhere',
    '/polytechnic/dhaka-polytechnic-institute/extra-segment',
  ];

  for (const path of invalidPaths) {
    assert.equal(isKnownAppRoute(path), false, `Expected ${path} to be unknown`);
    const meta = resolveSeoRouteMeta(path, 'https://polytechnicstrangers.bd');
    assert.equal(meta.httpStatus, 404);
    assert.equal(meta.robotsContent, 'noindex, nofollow');

    const rendered = renderRouteHtmlWithStatus(
      SAMPLE_HTML,
      path,
      'https://polytechnicstrangers.bd',
    );
    assert.equal(rendered.status, 404);
    assert.match(rendered.html, /<meta name="robots" content="noindex, nofollow" \/>/);
  }

  assert.equal(
    parseProgrammaticRoute('/polytechnic/fake-institute')?.kind,
    'not_found',
  );
  assert.equal(
    parseProgrammaticRoute('/department/fake-dept')?.kind,
    'not_found',
  );
});

test('serializeSafeJsonLd neutralizes script-breakout characters safely', () => {
  const dangerous = {
    name: '</script><script>alert("xss")</script>&foo',
  };
  const serialized = serializeSafeJsonLd(dangerous);
  assert.equal(serialized.includes('</script>'), false);
  assert.equal(serialized.includes('<'), false);
  assert.equal(serialized.includes('>'), false);
  assert.equal(serialized.includes('&'), false);
  assert.match(serialized, /\\u003c\/script\\u003e/);
  assert.deepEqual(JSON.parse(serialized), dangerous);
});

test('buildSitemapXml emits valid XML covering all core, 127+ Polytechnic, and 8 Department URLs', () => {
  const origin = 'https://polytechnicstrangers.bd';
  const xml = buildSitemapXml(origin, '2026-04-12');
  const health = getSeoSitemapHealthSummary(origin);

  const expectedTotal =
    SEO_ROUTES.length +
    POLYTECHNIC_SEO_PAGES.length +
    DEPARTMENT_SEO_PAGES.length +
    BTEB_GUIDES.length;
  assert.equal(health.totalUrls, expectedTotal);
  assert.equal(health.guidesCount, BTEB_GUIDES.length);
  assert.ok(expectedTotal > 145);

  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.trim().endsWith('</urlset>'));

  const urlCount = (xml.match(/<url>/g) ?? []).length;
  const closeUrlCount = (xml.match(/<\/url>/g) ?? []).length;
  assert.equal(urlCount, expectedTotal);
  assert.equal(closeUrlCount, expectedTotal);

  assert.ok(
    xml.includes(
      '<loc>https://polytechnicstrangers.bd/polytechnic/dhaka-polytechnic-institute</loc>',
    ),
  );
  assert.ok(
    xml.includes('<loc>https://polytechnicstrangers.bd/department/cst</loc>'),
  );
  assert.ok(xml.includes('<lastmod>2026-04-12</lastmod>'));
});

test('Express cache headers set immutable assets, HTML must-revalidate, and weak ETag + 304 for public endpoints', () => {
  // Mock Express req/res objects
  function createMockRes() {
    const headers: Record<string, string> = {};
    let statusCode = 200;
    let body: unknown = null;
    let ended = false;
    return {
      headers,
      get statusCode() {
        return statusCode;
      },
      get body() {
        return body;
      },
      get ended() {
        return ended;
      },
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = value;
      },
      type(contentType: string) {
        headers['content-type'] = contentType;
        return this;
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      send(payload: unknown) {
        body = payload;
        ended = true;
        return this;
      },
      end() {
        ended = true;
        return this;
      },
    };
  }

  const assetRes = createMockRes();
  applyImmutableAssetCacheHeaders(assetRes as never);
  assert.equal(
    assetRes.headers['cache-control'],
    ASSETS_IMMUTABLE_CACHE_CONTROL,
  );

  const htmlRes = createMockRes();
  applyHtmlCacheHeaders(htmlRes as never);
  assert.equal(htmlRes.headers['cache-control'], HTML_REVALIDATE_CACHE_CONTROL);
  assert.equal(htmlRes.headers['vary'], 'Accept-Encoding');

  const payload = JSON.stringify({ sheets: ['sem-1', 'sem-2'] });
  const etag = computeWeakEtag(payload);
  assert.match(etag, /^W\/"[0-9a-f]+-[A-Za-z0-9_-]+"$/);
  assert.equal(isIfNoneMatchHit(etag, etag), true);
  assert.equal(isIfNoneMatchHit('*', etag), true);
  assert.equal(isIfNoneMatchHit('W/"other"', etag), false);

  // Fresh request -> 200 + Cache-Control + ETag
  const freshRes = createMockRes();
  const freshStatus = sendCachedPublicResponse(
    { headers: {} } as never,
    freshRes as never,
    {
      body: payload,
      contentType: 'application/json; charset=utf-8',
    },
  );
  assert.equal(freshStatus, '200');
  assert.equal(freshRes.statusCode, 200);
  assert.equal(freshRes.headers['cache-control'], PUBLIC_METADATA_CACHE_CONTROL);
  assert.equal(freshRes.headers['etag'], etag);
  assert.equal(freshRes.body, payload);

  // Revalidated request with matching If-None-Match -> 304 Not Modified
  const cachedRes = createMockRes();
  const cachedStatus = sendCachedPublicResponse(
    { headers: { 'if-none-match': etag } } as never,
    cachedRes as never,
    {
      body: payload,
      contentType: 'application/json; charset=utf-8',
    },
  );
  assert.equal(cachedStatus, '304');
  assert.equal(cachedRes.statusCode, 304);
  assert.equal(cachedRes.body, null);
  assert.equal(cachedRes.ended, true);
});

test('Core Web Vitals threshold ratings match Google LCP, CLS, and INP standards', () => {
  assert.equal(rateWebVital('lcp', null), 'pending');
  assert.equal(rateWebVital('lcp', 1800), 'good');
  assert.equal(rateWebVital('lcp', 2500), 'good');
  assert.equal(rateWebVital('lcp', 3200), 'needs-improvement');
  assert.equal(rateWebVital('lcp', 4500), 'poor');

  assert.equal(rateWebVital('cls', 0), 'good');
  assert.equal(rateWebVital('cls', 0.08), 'good');
  assert.equal(rateWebVital('cls', 0.18), 'needs-improvement');
  assert.equal(rateWebVital('cls', 0.35), 'poor');

  assert.equal(rateWebVital('inp', 120), 'good');
  assert.equal(rateWebVital('inp', 200), 'good');
  assert.equal(rateWebVital('inp', 350), 'needs-improvement');
  assert.equal(rateWebVital('inp', 620), 'poor');
});
