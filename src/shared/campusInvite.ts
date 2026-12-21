import type { ChatMode } from './constants.ts';
import {
  ALL_INSTITUTES,
  ANY_INSTITUTE,
  isListedInstitute,
  isValidInstitute,
  validateCustomInstituteName,
} from './institutes.ts';

/**
 * Converts a Polytechnic institute name into a clean, deterministic URL slug.
 * Example: "Dhaka Polytechnic Institute" -> "dhaka-polytechnic-institute"
 * Example: "Cox's Bazar Polytechnic Institute" -> "coxs-bazar-polytechnic-institute"
 */
export function slugifyInstitute(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const INSTITUTE_BY_SLUG = new Map<string, string>();
for (const institute of ALL_INSTITUTES) {
  if (institute === ANY_INSTITUTE) continue;
  INSTITUTE_BY_SLUG.set(slugifyInstitute(institute), institute);
}

/**
 * Resolves a query slug back to a canonical Polytechnic Institute name.
 * Gracefully returns null for empty, invalid, or unknown slugs.
 */
export function resolveInstituteBySlug(
  slug: string | null | undefined,
): string | null {
  if (typeof slug !== 'string') return null;
  const normalized = slugifyInstitute(slug.trim());
  if (!normalized) return null;
  return INSTITUTE_BY_SLUG.get(normalized) ?? null;
}

export interface ParsedCampusInvite {
  institute: string | null;
  chatMode: ChatMode | null;
}

/**
 * Safely parses ?inst=<slug>&mode=<adda|study> (or validated ?customInst=<name>) from a URL query string.
 * Unknown or malformed values are ignored cleanly without throwing.
 */
export function parseCampusInviteParams(search: string): ParsedCampusInvite {
  if (typeof search !== 'string' || !search.trim()) {
    return { institute: null, chatMode: null };
  }
  try {
    const params = new URLSearchParams(search);
    const rawInst = params.get('inst');
    const rawCustomInst = params.get('customInst');
    const rawMode = params.get('mode')?.trim().toLowerCase() ?? '';

    let institute = resolveInstituteBySlug(rawInst);
    if (!institute && rawCustomInst) {
      const validated = validateCustomInstituteName(rawCustomInst);
      if (validated.ok) {
        institute = validated.cleaned;
      }
    }

    const chatMode: ChatMode | null =
      rawMode === 'study' ? 'study' : rawMode === 'adda' ? 'adda' : null;
    return { institute, chatMode };
  } catch {
    return { institute: null, chatMode: null };
  }
}

/**
 * Builds a clean shareable campus invite URL (e.g., https://polytechnicstrangers.bd/?inst=dhaka-polytechnic-institute&mode=study).
 * Supports all 120+ listed Govt & Private Polytechnics via ?inst=<slug> and validated custom Private Polytechnics via ?customInst=.
 * Returns null if institute is Any Polytechnic or invalid.
 */
export function buildCampusInviteUrl(
  origin: string,
  institute: string,
  chatMode?: ChatMode,
): string | null {
  if (!isValidInstitute(institute) || institute === ANY_INSTITUTE) {
    return null;
  }

  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams();

  if (isListedInstitute(institute)) {
    const slug = slugifyInstitute(institute);
    if (!slug) return null;
    params.set('inst', slug);
  } else {
    const validated = validateCustomInstituteName(institute);
    if (!validated.ok) return null;
    params.set('customInst', validated.cleaned);
  }

  if (chatMode === 'study' || chatMode === 'adda') {
    params.set('mode', chatMode);
  }
  return `${cleanOrigin}/?${params.toString()}`;
}

export async function shareOrCopyCampusInvite(params: {
  url: string;
  institute: string;
  chatMode?: ChatMode;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const modeLabel =
    params.chatMode === 'study' ? 'Study / DUET / Career' : 'Adda';
  const shareData = {
    title: `Polytechnic Strangers · ${params.institute}`,
    text: `Join anonymous 1-on-1 ${modeLabel} chat with ${params.institute} & BD Polytechnic students!`,
    url: params.url,
  };

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(shareData);
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard copy on non-abort errors (e.g. desktop restrictions)
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(params.url);
      return 'copied';
    } catch {
      // Fall through to manual textarea fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = params.url;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}
