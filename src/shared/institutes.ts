export const ANY_INSTITUTE = 'Any Polytechnic' as const;
export const OTHER_INSTITUTE = 'Private / Other Polytechnic Institute' as const;

export const CUSTOM_INSTITUTE_MIN_LEN = 5;
export const CUSTOM_INSTITUTE_MAX_LEN = 70;

export type InstituteType = 'govt' | 'private';
export type InstituteFilterTab = 'all' | 'govt' | 'private';

export interface InstituteDirectoryItem {
  name: string;
  division: string;
  type: InstituteType;
  btebCode?: string;
}

/**
 * Official 5-digit BTEB Institute Codes for all 50 Government Polytechnic Institutes
 * across Bangladesh's 8 divisions.
 */
export const GOVT_POLYTECHNIC_BTEB_CODES: Readonly<Record<string, string>> = {
  'Dhaka Polytechnic Institute': '50117',
  'Dhaka Mohila Polytechnic Institute': '50116',
  'Bangladesh Institute of Glass and Ceramics': '50118',
  'Graphic Arts Institute': '50119',
  'Faridpur Polytechnic Institute': '53057',
  'Tangail Polytechnic Institute': '54049',
  'Narsingdi Polytechnic Institute': '52041',
  'Shariatpur Polytechnic Institute': '48024',
  'Munshiganj Polytechnic Institute': '51053',
  'Kishoreganj Polytechnic Institute': '56051',
  'Gopalganj Polytechnic Institute': '46042',
  'Mymensingh Polytechnic Institute': '57067',
  'Sherpur Polytechnic Institute': '58040',
  'Chattogram Polytechnic Institute': '70048',
  'Chattogram Mohila Polytechnic Institute': '70055',
  'Bangladesh Sweden Polytechnic Institute': '72007',
  "Cox's Bazar Polytechnic Institute": '74009',
  'Cumilla Polytechnic Institute': '65054',
  'Bangladesh Survey Institute (Cumilla)': '65055',
  'Feni Polytechnic Institute': '69015',
  'Feni Computer Institute': '69016',
  'Lakshmipur Polytechnic Institute': '68029',
  'Chandpur Polytechnic Institute': '66035',
  'Brahmanbaria Polytechnic Institute': '64024',
  'Khulna Polytechnic Institute': '35048',
  'Khulna Mohila Polytechnic Institute': '35059',
  'Jashore Polytechnic Institute': '33053',
  'Kushtia Polytechnic Institute': '27041',
  'Satkhira Polytechnic Institute': '34053',
  'Jhenaidah Polytechnic Institute': '30023',
  'Magura Polytechnic Institute': '31036',
  'Rajshahi Polytechnic Institute': '23105',
  'Rajshahi Mohila Polytechnic Institute': '23106',
  'Rajshahi Govt. Survey Institute': '23107',
  'Bogura Polytechnic Institute': '20099',
  'Pabna Polytechnic Institute': '26062',
  'Naogaon Polytechnic Institute': '21061',
  'Sirajganj Polytechnic Institute': '25060',
  'Chapainawabganj Polytechnic Institute': '22040',
  'Rangpur Polytechnic Institute': '16058',
  'Dinajpur Polytechnic Institute': '13079',
  'Kurigram Polytechnic Institute': '17057',
  'Thakurgaon Polytechnic Institute': '12055',
  'Barishal Polytechnic Institute': '42045',
  'Patuakhali Polytechnic Institute': '38050',
  'Bhola Polytechnic Institute': '41038',
  'Barguna Polytechnic Institute': '39040',
  'Sylhet Polytechnic Institute': '61016',
  'Habiganj Polytechnic Institute': '63022',
  'Moulvibazar Polytechnic Institute': '62030',
} as const;

export interface InstituteDivisionGroup {
  division: string;
  institutes: readonly string[];
}

export interface TypedInstituteDivisionGroup {
  division: string;
  entries: readonly InstituteDirectoryItem[];
}

interface RawDivisionSpec {
  division: string;
  govt: readonly string[];
  private: readonly string[];
}

const RAW_DIVISION_SPECS: readonly RawDivisionSpec[] = [
  {
    division: 'Dhaka Division',
    govt: [
      'Dhaka Polytechnic Institute',
      'Dhaka Mohila Polytechnic Institute',
      'Bangladesh Institute of Glass and Ceramics',
      'Graphic Arts Institute',
      'Faridpur Polytechnic Institute',
      'Tangail Polytechnic Institute',
      'Narsingdi Polytechnic Institute',
      'Shariatpur Polytechnic Institute',
      'Munshiganj Polytechnic Institute',
      'Kishoreganj Polytechnic Institute',
      'Gopalganj Polytechnic Institute',
    ],
    private: [
      'Daffodil Polytechnic Institute',
      'Shyamoli Ideal Polytechnic Institute',
      'Saic Institute of Management & Technology',
      'National Polytechnic Institute',
      'Bangladesh Polytechnic Institute',
      'Ideal Institute of Science & Technology',
      'Dhaka Institute of Technology',
      'Model Polytechnic Institute',
      'Daffodil Technical Institute',
      'National Institute of Engineering & Technology (NIET)',
      'Ahsanullah Institute of Technical & Vocational Education & Training (AITVET)',
      'UCEP Institute of Science & Technology (UIST)',
      'MAWTS Institute of Technology',
      'Institute of Science, Trade & Technology (ISTT)',
      'Dhaka Central Polytechnic Institute',
      'Greenland Polytechnic Institute',
      'Mirpur Polytechnic Institute',
      'Uttara Polytechnic Institute',
      'Metropolitan Polytechnic Institute (Dhaka)',
      'Montage Polytechnic Institute',
      'Prime Polytechnic Institute',
      'Savar Polytechnic Institute',
      'Gazipur Polytechnic Institute',
      'Model Institute of Science & Technology (Gazipur)',
      'Narayanganj Polytechnic Institute',
      'Tangail Ideal Polytechnic Institute',
      'Narsingdi Model Polytechnic Institute',
      'Faridpur Engineering & Polytechnic Institute',
      'Kishoreganj Ideal Polytechnic Institute',
      'Munshiganj Ideal Polytechnic Institute',
      'Manikganj Polytechnic Institute',
    ],
  },
  {
    division: 'Mymensingh Division',
    govt: [
      'Mymensingh Polytechnic Institute',
      'Sherpur Polytechnic Institute',
    ],
    private: [
      'Rumdo Institute of Modern Technology (Mymensingh)',
      'Mymensingh Ideal Polytechnic Institute',
      'Brahmaputra Polytechnic Institute',
      'Jamalpur Private Polytechnic Institute',
      'Netrokona Ideal Polytechnic Institute',
    ],
  },
  {
    division: 'Chattogram Division',
    govt: [
      'Chattogram Polytechnic Institute',
      'Chattogram Mohila Polytechnic Institute',
      'Bangladesh Sweden Polytechnic Institute',
      "Cox's Bazar Polytechnic Institute",
      'Cumilla Polytechnic Institute',
      'Bangladesh Survey Institute (Cumilla)',
      'Feni Polytechnic Institute',
      'Feni Computer Institute',
      'Lakshmipur Polytechnic Institute',
      'Chandpur Polytechnic Institute',
      'Brahmanbaria Polytechnic Institute',
    ],
    private: [
      'Chattogram Science & Technology Institute',
      'National Polytechnic College (Chattogram)',
      'Daffodil Institute of IT (Chattogram)',
      'Shyamoli Ideal Polytechnic Institute (Chattogram)',
      'Agrabad Polytechnic Institute',
      'Cumilla Private Polytechnic Institute',
      'CCN Polytechnic Institute (Cumilla)',
      'Feni Ideal Polytechnic Institute',
      'Compact Polytechnic Institute (Feni)',
      'Noakhali Ideal Polytechnic Institute',
      'Brahmanbaria Ideal Polytechnic Institute',
    ],
  },
  {
    division: 'Khulna Division',
    govt: [
      'Khulna Polytechnic Institute',
      'Khulna Mohila Polytechnic Institute',
      'Jashore Polytechnic Institute',
      'Kushtia Polytechnic Institute',
      'Satkhira Polytechnic Institute',
      'Jhenaidah Polytechnic Institute',
      'Magura Polytechnic Institute',
    ],
    private: [
      'Mangrove Institute of Science & Technology',
      'BCMC College of Engineering & Technology (Jashore)',
      'City Polytechnic Institute (Khulna)',
      'Khan Jahan Ali College of Science & Technology',
      'Sundarban Institute of Technology',
      'Darpon Polytechnic Institute (Kushtia)',
      'Satkhira Ideal Polytechnic Institute',
    ],
  },
  {
    division: 'Rajshahi Division',
    govt: [
      'Rajshahi Polytechnic Institute',
      'Rajshahi Mohila Polytechnic Institute',
      'Rajshahi Govt. Survey Institute',
      'Bogura Polytechnic Institute',
      'Pabna Polytechnic Institute',
      'Naogaon Polytechnic Institute',
      'Sirajganj Polytechnic Institute',
      'Chapainawabganj Polytechnic Institute',
    ],
    private: [
      'TMSS Technical Institute (Bogura)',
      'Bangladesh Institute of Information Technology (Bogura)',
      'Rajshahi Ideal Polytechnic Institute',
      'Varendra Institute of Science & Technology',
      'Pabna Ideal Polytechnic Institute',
      'Sirajganj Ideal Polytechnic Institute',
      'Naogaon Ideal Polytechnic Institute',
      'Natore Institute of Technology',
    ],
  },
  {
    division: 'Rangpur Division',
    govt: [
      'Rangpur Polytechnic Institute',
      'Dinajpur Polytechnic Institute',
      'Kurigram Polytechnic Institute',
      'Thakurgaon Polytechnic Institute',
    ],
    private: [
      'Rangpur Ideal Institute of Technology',
      'Image Polytechnic Institute (Rangpur)',
      'Anjuman Polytechnic Institute (Rangpur)',
      'Dinajpur Ideal Polytechnic Institute',
      'Nilphamari Ideal Polytechnic Institute',
      'Gaibandha Ideal Polytechnic Institute',
    ],
  },
  {
    division: 'Barishal Division',
    govt: [
      'Barishal Polytechnic Institute',
      'Patuakhali Polytechnic Institute',
      'Bhola Polytechnic Institute',
      'Barguna Polytechnic Institute',
    ],
    private: [
      'Infra Polytechnic Institute',
      'Barishal Ideal Polytechnic Institute',
      'Barishal Information Technology College (BITC)',
      'Patuakhali Ideal Polytechnic Institute',
      'Bhola Ideal Polytechnic Institute',
    ],
  },
  {
    division: 'Sylhet Division',
    govt: [
      'Sylhet Polytechnic Institute',
      'Habiganj Polytechnic Institute',
      'Moulvibazar Polytechnic Institute',
    ],
    private: [
      'Sylhet Ideal Polytechnic Institute',
      'Islami Bank Institute of Technology (Sylhet)',
      'Moulvibazar Ideal Polytechnic Institute',
      'Habiganj Ideal Polytechnic Institute',
    ],
  },
] as const;

export const TYPED_INSTITUTE_DIVISIONS: readonly TypedInstituteDivisionGroup[] =
  RAW_DIVISION_SPECS.map((spec) => ({
    division: spec.division,
    entries: [
      ...spec.govt.map((name): InstituteDirectoryItem => ({
        name,
        division: spec.division,
        type: 'govt',
        btebCode: GOVT_POLYTECHNIC_BTEB_CODES[name],
      })),
      ...spec.private.map((name): InstituteDirectoryItem => ({
        name,
        division: spec.division,
        type: 'private',
      })),
    ],
  }));

export const INSTITUTE_DIVISIONS: readonly InstituteDivisionGroup[] =
  TYPED_INSTITUTE_DIVISIONS.map((group) => ({
    division: group.division,
    institutes: group.entries.map((e) => e.name),
  }));

export const ALL_DIRECTORY_ITEMS: readonly InstituteDirectoryItem[] =
  TYPED_INSTITUTE_DIVISIONS.flatMap((group) => group.entries);

export const GOVT_INSTITUTE_COUNT = ALL_DIRECTORY_ITEMS.filter(
  (item) => item.type === 'govt',
).length;

export const PRIVATE_INSTITUTE_COUNT = ALL_DIRECTORY_ITEMS.filter(
  (item) => item.type === 'private',
).length;

export const ALL_INSTITUTES: readonly string[] = [
  ANY_INSTITUTE,
  ...ALL_DIRECTORY_ITEMS.map((item) => item.name),
  OTHER_INSTITUTE,
];

const DIRECTORY_BY_NAME = new Map<string, InstituteDirectoryItem>();
const DIRECTORY_BY_LOWER = new Map<string, InstituteDirectoryItem>();
for (const item of ALL_DIRECTORY_ITEMS) {
  DIRECTORY_BY_NAME.set(item.name, item);
  DIRECTORY_BY_LOWER.set(item.name.toLowerCase(), item);
}

const LISTED_INSTITUTE_SET = new Set<string>(ALL_INSTITUTES);

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function normalizeCampusDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BENGALI_DIGITS[ch] ?? ch);
}

function stripUnsafeControlChars(text: string): string {
  return text.replace(/[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '');
}

const CUSTOM_INSTITUTE_ALLOWED_CHARS_RE =
  /^[\p{L}\p{M}0-9০-৯\s&.,\-''’()]+$/u;

const CUSTOM_INSTITUTE_URL_OR_HANDLE_RE =
  /(?:https?:\/\/|www\.|@|[a-z0-9-]+\.(?:com|net|org|bd|edu|xyz|io|me|tk|ly|gg|co|info|biz|top|live|site|online|app|link)\b|\b(?:fb|facebook|insta|instagram|whatsapp|telegram|snapchat|tiktok|messenger|imo|discord)\b)/i;

const CUSTOM_INSTITUTE_SLUR_RE =
  /\b(?:sex|sexy|sext|sexting|sexchat|porn|porno|nude|nudes|horny|fuck|fucker|fucking|motherfucker|bitch|bastard|asshole|dick|pussy|cunt|slut|whore|boobs|tits|blowjob|handjob|masturbate|camgirl|onlyfans|escort|magi|khanki|madarchod|madarchot|choda|chudi|chuda|chod|chudbo|chudbi|bokachoda|bainchod|harami|besha|beshya|nengta|nangta|randi|hot\s*(?:girl|boy|chat|call|vc|cam|adda)|paid\s*(?:sex|fun|chat|call|vc|girl|meet|video|adda))\b|মাগী|খানকি|মাদারচোদ|চোদা|চুদ|বেশ্যা|রান্ডি|ন্যাংটা|সেক্স/i;

export type CustomInstituteValidationResult =
  | { ok: true; cleaned: string; matchedListed: boolean }
  | {
      ok: false;
      reason: 'empty' | 'length' | 'chars' | 'phone' | 'link' | 'blocked';
      errorEn: string;
      errorBn: string;
    };

/**
 * Strictly validates a custom Private Polytechnic campus name (5–70 chars)
 * against phone numbers, URLs, @handles, social contacts, HTML/script chars,
 * and English/Banglish/Bengali slurs or sexual solicitation.
 */
export function validateCustomInstituteName(
  raw: unknown,
): CustomInstituteValidationResult {
  if (typeof raw !== 'string') {
    return {
      ok: false,
      reason: 'empty',
      errorEn: 'Enter your Private Polytechnic campus name.',
      errorBn: 'আপনার প্রাইভেট পলিটেকনিক ক্যাম্পাসের নাম লিখুন।',
    };
  }

  const cleaned = stripUnsafeControlChars(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return {
      ok: false,
      reason: 'empty',
      errorEn: 'Enter your Private Polytechnic campus name.',
      errorBn: 'আপনার প্রাইভেট পলিটেকনিক ক্যাম্পাসের নাম লিখুন।',
    };
  }

  // If it matches an existing listed institute case-insensitively, canonicalize it
  const listedMatch = DIRECTORY_BY_LOWER.get(cleaned.toLowerCase());
  if (listedMatch) {
    return { ok: true, cleaned: listedMatch.name, matchedListed: true };
  }

  if (
    cleaned.length < CUSTOM_INSTITUTE_MIN_LEN ||
    cleaned.length > CUSTOM_INSTITUTE_MAX_LEN
  ) {
    return {
      ok: false,
      reason: 'length',
      errorEn: `Campus name must be ${CUSTOM_INSTITUTE_MIN_LEN} to ${CUSTOM_INSTITUTE_MAX_LEN} characters.`,
      errorBn: `ক্যাম্পাসের নাম ${CUSTOM_INSTITUTE_MIN_LEN} থেকে ${CUSTOM_INSTITUTE_MAX_LEN} অক্ষরের মধ্যে হতে হবে।`,
    };
  }

  if (CUSTOM_INSTITUTE_URL_OR_HANDLE_RE.test(cleaned)) {
    return {
      ok: false,
      reason: 'link',
      errorEn: 'Links, @handles, and social IDs are not allowed in campus names.',
      errorBn: 'ক্যাম্পাসের নামে লিংক, @হ্যান্ডেল বা সোশ্যাল আইডি দেওয়া নিষিদ্ধ।',
    };
  }

  // Block phone numbers, obfuscated mobile digits, and numeric spam (e.g. 017..., 999)
  const normalizedDigits = normalizeCampusDigits(cleaned);
  const digitsOnly = normalizedDigits.replace(/\D/g, '');
  if (
    /\d{3,}/.test(normalizedDigits) ||
    digitsOnly.length >= 4 ||
    /01[3-9]/.test(digitsOnly)
  ) {
    return {
      ok: false,
      reason: 'phone',
      errorEn: 'Phone numbers or digit strings are not allowed in campus names.',
      errorBn: 'ক্যাম্পাসের নামে ফোন নম্বর বা সংখ্যা দেওয়া নিষিদ্ধ।',
    };
  }

  if (!CUSTOM_INSTITUTE_ALLOWED_CHARS_RE.test(cleaned)) {
    return {
      ok: false,
      reason: 'chars',
      errorEn: 'Use letters and standard campus punctuation only.',
      errorBn: 'শুধুমাত্র অক্ষর এবং সাধারণ চিহ্ন ব্যবহার করুন।',
    };
  }

  // Must contain at least 3 actual letters (Latin or Bengali)
  const letterCount = (cleaned.match(/\p{L}/gu) ?? []).length;
  if (letterCount < 3) {
    return {
      ok: false,
      reason: 'chars',
      errorEn: 'Enter a real Polytechnic Institute name.',
      errorBn: 'সঠিক পলিটেকনিক ইনস্টিটিউটের নাম লিখুন।',
    };
  }

  const deobfuscated = cleaned
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/3/g, 'e')
    .replace(/[1!]/g, 'i')
    .replace(/0/g, 'o')
    .replace(/\$/g, 's')
    .replace(/[._*\-]+/g, '');

  if (
    CUSTOM_INSTITUTE_SLUR_RE.test(cleaned) ||
    CUSTOM_INSTITUTE_SLUR_RE.test(deobfuscated)
  ) {
    return {
      ok: false,
      reason: 'blocked',
      errorEn: 'Please enter a respectful, genuine campus name.',
      errorBn: 'দয়া করে শালীন ও সঠিক ক্যাম্পাসের নাম লিখুন।',
    };
  }

  return { ok: true, cleaned, matchedListed: false };
}

export function isListedInstitute(value: unknown): value is string {
  return typeof value === 'string' && LISTED_INSTITUTE_SET.has(value);
}

/**
 * Returns `true` for Any Polytechnic, Other Polytechnic, all 120+ listed
 * Govt & Private Polytechnics, OR any custom Private Polytechnic name that
 * passes strict anti-spam, anti-phone/URL, and anti-slur validation.
 */
export function isValidInstitute(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (LISTED_INSTITUTE_SET.has(value)) return true;
  return validateCustomInstituteName(value).ok;
}

/**
 * Sanitizes any incoming institute string to a canonical listed name, a clean
 * validated custom Private Polytechnic name, or `ANY_INSTITUTE`.
 */
export function sanitizeInstituteName(value: unknown): string {
  if (typeof value !== 'string') return ANY_INSTITUTE;
  const trimmed = stripUnsafeControlChars(value).replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed === ANY_INSTITUTE) return ANY_INSTITUTE;
  if (trimmed === OTHER_INSTITUTE) return OTHER_INSTITUTE;
  const exactListed = DIRECTORY_BY_LOWER.get(trimmed.toLowerCase());
  if (exactListed) return exactListed.name;
  const customCheck = validateCustomInstituteName(trimmed);
  return customCheck.ok ? customCheck.cleaned : ANY_INSTITUTE;
}

export function getInstituteType(
  institute: string,
): InstituteType | 'custom' | null {
  if (!institute || institute === ANY_INSTITUTE) return null;
  const listed = DIRECTORY_BY_NAME.get(institute);
  if (listed) return listed.type;
  if (institute === OTHER_INSTITUTE) return 'private';
  return validateCustomInstituteName(institute).ok ? 'custom' : null;
}

export function findInstituteDivision(institute: string): string | null {
  return DIRECTORY_BY_NAME.get(institute)?.division ?? null;
}

const DIRECTORY_BY_BTEB_CODE = new Map<string, InstituteDirectoryItem>(
  ALL_DIRECTORY_ITEMS.filter((item) => Boolean(item.btebCode)).map((item) => [
    item.btebCode as string,
    item,
  ]),
);

export function findInstituteByBtebCode(
  rawCode: string,
): InstituteDirectoryItem | null {
  const digits = rawCode.trim().replace(/\D/g, '');
  if (!/^\d{5}$/.test(digits)) return null;
  return DIRECTORY_BY_BTEB_CODE.get(digits) ?? null;
}

export function getInstituteBtebCode(instituteName: string): string | undefined {
  return DIRECTORY_BY_NAME.get(instituteName)?.btebCode;
}

export function searchInstitutesByCodeOrName(
  rawQuery: string,
  limit = 10,
): readonly InstituteDirectoryItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const exactCode = DIRECTORY_BY_BTEB_CODE.get(q);
  if (exactCode) return [exactCode];
  const scored: Array<{ item: InstituteDirectoryItem; score: number }> = [];
  for (const item of ALL_DIRECTORY_ITEMS) {
    let score = 0;
    if (item.btebCode) {
      if (item.btebCode === q) score = 100;
      else if (item.btebCode.startsWith(q)) score = 85;
      else if (item.btebCode.includes(q)) score = 60;
    }
    const lowerName = item.name.toLowerCase();
    if (lowerName === q) score = Math.max(score, 95);
    else if (lowerName.startsWith(q)) score = Math.max(score, 75);
    else if (lowerName.includes(q)) score = Math.max(score, 50);
    else if (item.division.toLowerCase().includes(q)) score = Math.max(score, 25);

    if (score > 0) {
      scored.push({ item, score });
    }
  }
  scored.sort(
    (a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name),
  );
  return scored.slice(0, Math.max(1, limit)).map((s) => s.item);
}

/**
 * Pure filter helper for the searchable `All | Govt | Private` InstituteSelector.
 * Supports searching by institute name, division, sector, or 5-digit BTEB code.
 */
export function filterInstitutesByQueryAndType(params: {
  query: string;
  typeFilter: InstituteFilterTab;
}): readonly TypedInstituteDivisionGroup[] {
  const normalizedQuery = params.query.trim().toLowerCase();
  const { typeFilter } = params;

  return TYPED_INSTITUTE_DIVISIONS.map((group) => {
    const byType =
      typeFilter === 'all'
        ? group.entries
        : group.entries.filter((entry) => entry.type === typeFilter);

    if (!normalizedQuery) {
      return {
        division: group.division,
        entries: byType,
      };
    }

    const divisionMatches = group.division
      .toLowerCase()
      .includes(normalizedQuery);
    const matchesTypeKeyword =
      (normalizedQuery === 'govt' || normalizedQuery === 'government') &&
      typeFilter !== 'private'
        ? byType.filter((entry) => entry.type === 'govt')
        : normalizedQuery === 'private' && typeFilter !== 'govt'
          ? byType.filter((entry) => entry.type === 'private')
          : null;

    const entries = matchesTypeKeyword
      ? matchesTypeKeyword
      : divisionMatches
        ? byType
        : byType.filter(
            (entry) =>
              entry.name.toLowerCase().includes(normalizedQuery) ||
              Boolean(entry.btebCode && entry.btebCode.includes(normalizedQuery)),
          );

    return {
      division: group.division,
      entries,
    };
  }).filter((group) => group.entries.length > 0);
}
