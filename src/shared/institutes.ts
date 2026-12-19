export const ANY_INSTITUTE = 'Any Polytechnic' as const;
export const OTHER_INSTITUTE = 'Private / Other Polytechnic Institute' as const;

export interface InstituteDivisionGroup {
  division: string;
  institutes: readonly string[];
}

export const INSTITUTE_DIVISIONS: readonly InstituteDivisionGroup[] = [
  {
    division: 'Dhaka Division',
    institutes: [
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
  },
  {
    division: 'Mymensingh Division',
    institutes: [
      'Mymensingh Polytechnic Institute',
      'Sherpur Polytechnic Institute',
    ],
  },
  {
    division: 'Chattogram Division',
    institutes: [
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
  },
  {
    division: 'Khulna Division',
    institutes: [
      'Khulna Polytechnic Institute',
      'Khulna Mohila Polytechnic Institute',
      'Jashore Polytechnic Institute',
      'Kushtia Polytechnic Institute',
      'Satkhira Polytechnic Institute',
      'Jhenaidah Polytechnic Institute',
      'Magura Polytechnic Institute',
    ],
  },
  {
    division: 'Rajshahi Division',
    institutes: [
      'Rajshahi Polytechnic Institute',
      'Rajshahi Mohila Polytechnic Institute',
      'Rajshahi Govt. Survey Institute',
      'Bogura Polytechnic Institute',
      'Pabna Polytechnic Institute',
      'Naogaon Polytechnic Institute',
      'Sirajganj Polytechnic Institute',
      'Chapainawabganj Polytechnic Institute',
    ],
  },
  {
    division: 'Rangpur Division',
    institutes: [
      'Rangpur Polytechnic Institute',
      'Dinajpur Polytechnic Institute',
      'Kurigram Polytechnic Institute',
      'Thakurgaon Polytechnic Institute',
    ],
  },
  {
    division: 'Barishal Division',
    institutes: [
      'Barishal Polytechnic Institute',
      'Patuakhali Polytechnic Institute',
      'Bhola Polytechnic Institute',
      'Barguna Polytechnic Institute',
    ],
  },
  {
    division: 'Sylhet Division',
    institutes: [
      'Sylhet Polytechnic Institute',
      'Habiganj Polytechnic Institute',
      'Moulvibazar Polytechnic Institute',
    ],
  },
] as const;

export const ALL_INSTITUTES: readonly string[] = [
  ANY_INSTITUTE,
  ...INSTITUTE_DIVISIONS.flatMap((group) => group.institutes),
  OTHER_INSTITUTE,
];

const INSTITUTE_SET = new Set<string>(ALL_INSTITUTES);

export function isValidInstitute(value: unknown): value is string {
  return typeof value === 'string' && INSTITUTE_SET.has(value);
}

export function findInstituteDivision(institute: string): string | null {
  for (const group of INSTITUTE_DIVISIONS) {
    if (group.institutes.includes(institute)) {
      return group.division;
    }
  }
  return null;
}
