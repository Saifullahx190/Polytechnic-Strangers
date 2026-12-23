/**
 * Express Edge & Core Web Vitals HTTP Cache Headers + Weak ETag Helper.
 *
 * - Hashed Vite assets (`/assets/*`): `public, max-age=31536000, immutable`
 * - HTML shell responses: `public, max-age=0, must-revalidate` + `Vary: Accept-Encoding`
 * - Public read-only BTEB metadata & SEO endpoints (`/api/bteb/sheets`,
 *   `/api/bteb/notices`, `/api/bteb-results/datasets`, `/api/bteb-notices`,
 *   `/sitemap.xml`, `/robots.txt`): `public, max-age=60, stale-while-revalidate=300`
 *   plus deterministic weak `ETag` and `304 Not Modified` handling.
 */

import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export const ASSETS_IMMUTABLE_CACHE_CONTROL =
  'public, max-age=31536000, immutable';
export const HTML_REVALIDATE_CACHE_CONTROL =
  'public, max-age=0, must-revalidate';
export const PUBLIC_METADATA_CACHE_CONTROL =
  'public, max-age=60, stale-while-revalidate=300';

export function computeWeakEtag(payload: string | Buffer): string {
  const buf = typeof payload === 'string' ? Buffer.from(payload, 'utf8') : payload;
  const hash = crypto
    .createHash('sha256')
    .update(buf)
    .digest('base64url')
    .slice(0, 16);
  return `W/"${buf.length.toString(16)}-${hash}"`;
}

export function isIfNoneMatchHit(
  ifNoneMatchHeader: string | string[] | undefined,
  currentEtag: string,
): boolean {
  if (!ifNoneMatchHeader) return false;
  const raw = Array.isArray(ifNoneMatchHeader)
    ? ifNoneMatchHeader.join(',')
    : ifNoneMatchHeader;
  const normalizedTarget = currentEtag.replace(/^W\//, '').trim();
  return raw.split(',').some((candidate) => {
    const trimmed = candidate.trim();
    if (trimmed === '*') return true;
    return trimmed.replace(/^W\//, '') === normalizedTarget;
  });
}

export function applyHtmlCacheHeaders(res: Pick<Response, 'setHeader'>): void {
  res.setHeader('Cache-Control', HTML_REVALIDATE_CACHE_CONTROL);
  res.setHeader('Vary', 'Accept-Encoding');
}

export function applyImmutableAssetCacheHeaders(
  res: Pick<Response, 'setHeader'>,
): void {
  res.setHeader('Cache-Control', ASSETS_IMMUTABLE_CACHE_CONTROL);
}

/**
 * Sends a public read-only payload (JSON, XML, plain text) with SWR cache headers
 * and weak ETag validation (returns `304 Not Modified` when client ETag matches).
 */
export function sendCachedPublicResponse(
  req: Pick<Request, 'headers'>,
  res: Pick<Response, 'setHeader' | 'status' | 'send' | 'end'>,
  options: {
    contentType: string;
    body: string;
    cacheControl?: string;
  },
): '304' | '200' {
  const etag = computeWeakEtag(options.body);
  res.setHeader(
    'Cache-Control',
    options.cacheControl ?? PUBLIC_METADATA_CACHE_CONTROL,
  );
  res.setHeader('ETag', etag);
  res.setHeader('Vary', 'Accept-Encoding');

  if (isIfNoneMatchHit(req.headers['if-none-match'], etag)) {
    res.status(304).end();
    return '304';
  }

  res.setHeader('Content-Type', options.contentType);
  res.status(200).send(options.body);
  return '200';
}
