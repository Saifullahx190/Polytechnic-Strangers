/**
 * Canonical SPA Legal & Trust routes required for Google AdSense approval
 * and transparent student privacy disclosures.
 */

export const LEGAL_PAGE_SLUGS = ['about', 'privacy', 'terms', 'contact'] as const;

export type LegalPageSlug = (typeof LEGAL_PAGE_SLUGS)[number];

export interface LegalPageMeta {
  readonly slug: LegalPageSlug;
  readonly path: `/${LegalPageSlug}`;
  readonly titleEn: string;
  readonly titleBn: string;
  readonly documentTitle: string;
  readonly description: string;
  readonly canonicalUrl: string;
}

const SITE_ORIGIN = 'https://polytechnicstrangers.bd';

export const LEGAL_PAGE_META: Record<LegalPageSlug, LegalPageMeta> = {
  about: {
    slug: 'about',
    path: '/about',
    titleEn: 'About Us',
    titleBn: 'আমাদের সম্পর্কে',
    documentTitle: 'About Polytechnic Strangers — Bangladesh BTEB Student Network',
    description:
      'Learn how Polytechnic Strangers connects 127+ Govt and Private Polytechnic students in Bangladesh with privacy-first chat, Tong Adda, and free offline BTEB study tools.',
    canonicalUrl: `${SITE_ORIGIN}/about`,
  },
  privacy: {
    slug: 'privacy',
    path: '/privacy',
    titleEn: 'Privacy Policy',
    titleBn: 'গোপনীয়তা নীতি',
    documentTitle: 'Privacy Policy — Polytechnic Strangers',
    description:
      'Zero-account, zero-history privacy architecture, browser-native E2E encryption, local-only BTEB toolkit calculations, cookies, and Google AdSense disclosures.',
    canonicalUrl: `${SITE_ORIGIN}/privacy`,
  },
  terms: {
    slug: 'terms',
    path: '/terms',
    titleEn: 'Terms of Service',
    titleBn: 'ব্যবহারের শর্তাবলী',
    documentTitle: 'Terms of Service & Community Guidelines — Polytechnic Strangers',
    description:
      '18+ eligibility, respectful campus conduct, anti-harassment enforcement, unofficial BTEB tool disclaimers, and acceptable use terms for Polytechnic Strangers.',
    canonicalUrl: `${SITE_ORIGIN}/terms`,
  },
  contact: {
    slug: 'contact',
    path: '/contact',
    titleEn: 'Contact',
    titleBn: 'যোগাযোগ',
    documentTitle: 'Contact & Campus Support — Polytechnic Strangers',
    description:
      'Reach the Polytechnic Strangers moderation, campus directory, copyright/abuse response, and Bangladesh student sponsorship team.',
    canonicalUrl: `${SITE_ORIGIN}/contact`,
  },
} as const;

/**
 * Strictly parses a pathname into one of the 4 allowlisted legal routes
 * (`/about`, `/privacy`, `/terms`, `/contact`), ignoring trailing slashes
 * and query/hash fragments. Returns `null` for any other path.
 */
export function parseLegalRoute(rawPathname: string): LegalPageSlug | null {
  if (typeof rawPathname !== 'string') return null;
  const cleaned = rawPathname
    .split('?')[0]
    ?.split('#')[0]
    ?.trim()
    .toLowerCase()
    .replace(/\/+$/, '');
  switch (cleaned) {
    case '/about':
      return 'about';
    case '/privacy':
      return 'privacy';
    case '/terms':
      return 'terms';
    case '/contact':
      return 'contact';
    default:
      return null;
  }
}
