// ---------------------------------------------------------------------------
// BTEB Probidhan 2022 Booklist & Subject Code Directory (Lazy-Loaded Data)
//
// Covers all 8 core Bangladesh Polytechnic departments (CST, Civil, EEE,
// Mechanical, Electronics, Power, RAC, Architecture) across Semesters 1st-8th.
// ---------------------------------------------------------------------------

export type BooklistDeptId =
  | 'cst'
  | 'civil'
  | 'eee'
  | 'mechanical'
  | 'electronics'
  | 'power'
  | 'rac'
  | 'architecture';

export type BooklistSubjectType = 'Theory' | 'Practical' | 'Theory & Practical';

export interface BtebBookEntry {
  code: string;
  titleEn: string;
  titleBn: string;
  department: BooklistDeptId;
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  credits: number;
  type: BooklistSubjectType;
  regulation: '2022';
}

export interface BooklistDeptMeta {
  id: BooklistDeptId;
  shortLabel: string;
  labelEn: string;
  labelBn: string;
  techCode: string;
}

export const BOOKLIST_DEPARTMENTS: readonly BooklistDeptMeta[] = [
  { id: 'cst', shortLabel: 'CST', labelEn: 'Computer Science & Tech', labelBn: 'সিএসটি / কম্পিউটার', techCode: '85' },
  { id: 'civil', shortLabel: 'Civil', labelEn: 'Civil Engineering', labelBn: 'সিভিল ইঞ্জিনিয়ারিং', techCode: '64' },
  { id: 'eee', shortLabel: 'EEE', labelEn: 'Electrical Engineering', labelBn: 'ইইই / ইলেকট্রিক্যাল', techCode: '67' },
  { id: 'mechanical', shortLabel: 'Mechanical', labelEn: 'Mechanical Engineering', labelBn: 'মেকানিক্যাল', techCode: '70' },
  { id: 'electronics', shortLabel: 'Electronics', labelEn: 'Electronics Engineering', labelBn: 'ইলেকট্রনিক্স', techCode: '68' },
  { id: 'power', shortLabel: 'Power', labelEn: 'Power Technology', labelBn: 'পাওয়ার টেকনোলজি', techCode: '71' },
  { id: 'rac', shortLabel: 'RAC', labelEn: 'RAC / Refrigeration', labelBn: 'আরএসি / রেফ্রিজারেশন', techCode: '72' },
  { id: 'architecture', shortLabel: 'Arch', labelEn: 'Architecture', labelBn: 'আর্কিটেকচার', techCode: '61' },
] as const;

type RawBookTuple = readonly [
  code: string,
  titleEn: string,
  titleBn: string,
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  credits: number,
  type: BooklistSubjectType,
];

const COMMON_SEM1_2: readonly RawBookTuple[] = [
  ['25711', 'Bangla-I', 'বাংলা-১', 1, 2, 'Theory'],
  ['25712', 'English-I', 'ইংরেজি-১', 1, 2, 'Theory'],
  ['25911', 'Mathematics-I', 'ম্যাথমেটিক্স-১', 1, 4, 'Theory & Practical'],
  ['25912', 'Physics-I', 'ফিজিক্স-১', 1, 4, 'Theory & Practical'],
  ['25812', 'Physical Education & Life Skills', 'শারীরিক শিক্ষা ও লাইফ স্কিলস', 1, 1, 'Practical'],
  ['25721', 'Bangla-II', 'বাংলা-২', 2, 2, 'Theory'],
  ['25722', 'English-II', 'ইংরেজি-২', 2, 2, 'Theory'],
  ['25921', 'Mathematics-II', 'ম্যাথমেটিক্স-২', 2, 4, 'Theory & Practical'],
  ['25922', 'Physics-II', 'ফিজিক্স-২', 2, 4, 'Theory & Practical'],
  ['25913', 'Chemistry', 'কেমিস্ট্রি', 2, 4, 'Theory & Practical'],
];

const COMMON_UPPER: readonly RawBookTuple[] = [
  ['25931', 'Mathematics-III', 'ম্যাথমেটিক্স-৩', 3, 4, 'Theory & Practical'],
  ['25811', 'Social Science', 'সমাজবিজ্ঞান', 3, 2, 'Theory'],
  ['25841', 'Accounting', 'হিসাববিজ্ঞান', 5, 2, 'Theory'],
  ['25852', 'Industrial Management', 'ইন্ডাস্ট্রিয়াল ম্যানেজমেন্ট', 6, 2, 'Theory'],
  ['25853', 'Innovation & Entrepreneurship', 'উদ্ভাবন ও উদ্যোক্তা উন্নয়ন', 7, 2, 'Theory'],
  ['29011', 'Environmental Studies', 'এনভায়রনমেন্টাল স্টাডিজ', 4, 2, 'Theory'],
];

const DEPT_SPECIFIC_BOOKS: Record<BooklistDeptId, readonly RawBookTuple[]> = {
  cst: [
    ['28511', 'Computer Office Application', 'কম্পিউটার অফিস অ্যাপ্লিকেশন', 1, 2, 'Practical'],
    ['26711', 'Basic Electricity', 'বেসিক ইলেকট্রিসিটি', 1, 4, 'Theory & Practical'],
    ['28521', 'Python Programming', 'পাইথন প্রোগ্রামিং', 2, 3, 'Theory & Practical'],
    ['28522', 'Computer Graphics Design-I', 'কম্পিউটার গ্রাফিক্স ডিজাইন-১', 2, 2, 'Practical'],
    ['26811', 'Basic Electronics', 'বেসিক ইলেকট্রনিক্স', 2, 3, 'Theory & Practical'],
    ['28531', 'Application Development Using Python', 'পাইথন অ্যাপ্লিকেশন ডেভেলপমেন্ট', 3, 4, 'Theory & Practical'],
    ['28532', 'Computer Graphics Design-II', 'কম্পিউটার গ্রাফিক্স ডিজাইন-২', 3, 2, 'Practical'],
    ['28533', 'IT Support Services', 'আইটি সাপোর্ট সার্ভিসেস', 3, 2, 'Practical'],
    ['26831', 'Digital Electronics-I', 'ডিজিটাল ইলেকট্রনিক্স-১', 3, 3, 'Theory & Practical'],
    ['28541', 'Java Programming', 'জাভা প্রোগ্রামিং', 4, 3, 'Theory & Practical'],
    ['28542', 'Data Structure & Algorithm', 'ডেটা স্ট্রাকচার ও অ্যালগরিদম', 4, 3, 'Theory & Practical'],
    ['28543', 'Computer Peripherals & Interfacing', 'কম্পিউটার পেরিফেরালস ও ইন্টারফেসিং', 4, 3, 'Theory & Practical'],
    ['28544', 'Web Design & Development-I', 'ওয়েব ডিজাইন ও ডেভেলপমেন্ট-১', 4, 2, 'Practical'],
    ['28551', 'Application Development Using Java', 'জাভা অ্যাপ্লিকেশন ডেভেলপমেন্ট', 5, 3, 'Theory & Practical'],
    ['28552', 'Web Design & Development-II', 'ওয়েব ডিজাইন ও ডেভেলপমেন্ট-২', 5, 2, 'Practical'],
    ['28553', 'Computer Architecture & Microprocessor', 'কম্পিউটার আর্কিটেকচার ও মাইক্রোপ্রসেসর', 5, 3, 'Theory & Practical'],
    ['28554', 'Data Communication', 'ডেটা কমিউনিকেশন', 5, 3, 'Theory & Practical'],
    ['28555', 'Operating System', 'অপারেটিং সিস্টেম', 5, 3, 'Theory & Practical'],
    ['28561', 'Principles of Software Engineering', 'সফটওয়্যার ইঞ্জিনিয়ারিং নীতিমালা', 6, 3, 'Theory'],
    ['28562', 'Microcontroller Based System Design', 'মাইক্রোকন্ট্রোলার সিস্টেম ডিজাইন', 6, 3, 'Theory & Practical'],
    ['28565', 'Database Management System', 'ডেটাবেস ম্যানেজমেন্ট সিস্টেম', 6, 3, 'Theory & Practical'],
    ['28566', 'Computer Networking', 'কম্পিউটার নেটওয়ার্কিং', 6, 3, 'Theory & Practical'],
    ['28571', 'Cyber Security & Ethics', 'সাইবার সিকিউরিটি ও এথিক্স', 7, 3, 'Theory & Practical'],
    ['28572', 'Apps Development Project', 'অ্যাপস ডেভেলপমেন্ট প্রজেক্ট', 7, 3, 'Practical'],
    ['28573', 'Multimedia & Animation', 'মাল্টিমিডিয়া ও অ্যানিমেশন', 7, 3, 'Theory & Practical'],
    ['28574', 'Network Administration & Services', 'নেটওয়ার্ক অ্যাডমিনিস্ট্রেশন', 7, 3, 'Theory & Practical'],
    ['28581', 'Industrial Attachment & Project', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট ও প্রজেক্ট', 8, 12, 'Practical'],
  ],
  civil: [
    ['26411', 'Civil Engineering Materials', 'সিভিল ইঞ্জিনিয়ারিং ম্যাটেরিয়ালস', 1, 3, 'Theory & Practical'],
    ['21011', 'Engineering Drawing', 'ইঞ্জিনিয়ারিং ড্রয়িং', 1, 2, 'Practical'],
    ['26421', 'Civil Engineering Drawing-I', 'সিভিল ইঞ্জিনিয়ারিং ড্রয়িং-১', 2, 2, 'Practical'],
    ['26611', 'Computer Application', 'কম্পিউটার অ্যাপ্লিকেশন', 2, 2, 'Practical'],
    ['26431', 'Structural Mechanics', 'স্ট্রাকচারাল মেকানিক্স', 3, 4, 'Theory & Practical'],
    ['26432', 'Surveying-I', 'সার্ভেয়িং-১', 3, 4, 'Theory & Practical'],
    ['26433', 'Construction Process-I', 'কনস্ট্রাকশন প্রসেস-১', 3, 3, 'Theory & Practical'],
    ['26441', 'Estimating & Costing-I', 'এস্টিমেটিং ও কস্টিং-১', 4, 3, 'Theory & Practical'],
    ['26442', 'Surveying-II', 'সার্ভেয়িং-২', 4, 4, 'Theory & Practical'],
    ['26443', 'Geotechnical Engineering', 'জিওটেকনিক্যাল ইঞ্জিনিয়ারিং', 4, 3, 'Theory & Practical'],
    ['26451', 'Theory of Structure', 'থিওরি অব স্ট্রাকচার', 5, 4, 'Theory & Practical'],
    ['26452', 'Hydraulics', 'হাইড্রোলিক্স', 5, 4, 'Theory & Practical'],
    ['26453', 'Estimating & Costing-II', 'এস্টিমেটিং ও কস্টিং-২', 5, 3, 'Theory & Practical'],
    ['26461', 'Design of Structure-I', 'ডিজাইন অব স্ট্রাকচার-১', 6, 4, 'Theory & Practical'],
    ['26462', 'Transportation Engineering-I', 'ট্রান্সপোর্টেশন ইঞ্জিনিয়ারিং-১', 6, 3, 'Theory & Practical'],
    ['26471', 'Design of Structure-II', 'ডিজাইন অব স্ট্রাকচার-২', 7, 4, 'Theory & Practical'],
    ['26472', 'Water Supply & Sanitary Engineering', 'পানি সরবরাহ ও স্যানিটারি ইঞ্জিনিয়ারিং', 7, 4, 'Theory & Practical'],
    ['26481', 'Industrial Attachment & Field Survey', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
  eee: [
    ['26711', 'Basic Electricity', 'বেসিক ইলেকট্রিসিটি', 1, 4, 'Theory & Practical'],
    ['26712', 'Electrical Engineering Materials', 'ইলেকট্রিক্যাল ম্যাটেরিয়ালস', 1, 2, 'Theory'],
    ['26721', 'Electrical Circuits-I', 'ইলেকট্রিক্যাল সার্কিটস-১', 2, 4, 'Theory & Practical'],
    ['26722', 'Electrical Appliances', 'ইলেকট্রিক্যাল অ্যাপ্লায়েন্সেস', 2, 3, 'Theory & Practical'],
    ['26731', 'Electrical Circuits-II', 'ইলেকট্রিক্যাল সার্কিটস-২', 3, 4, 'Theory & Practical'],
    ['26732', 'Electrical Engineering Drawing', 'ইলেকট্রিক্যাল ড্রয়িং', 3, 2, 'Practical'],
    ['26811', 'Basic Electronics', 'বেসিক ইলেকট্রনিক্স', 3, 3, 'Theory & Practical'],
    ['26741', 'Electrical Installation Planning & Estimating', 'ইলেকট্রিক্যাল ইনস্টলেশন ও এস্টিমেটিং', 4, 4, 'Theory & Practical'],
    ['26742', 'DC Machines', 'ডিসি মেশিনস', 4, 4, 'Theory & Practical'],
    ['26751', 'Electrical & Electronic Measurements-I', 'ইলেকট্রিক্যাল মেজারমেন্টস-১', 5, 4, 'Theory & Practical'],
    ['26752', 'Generation of Electrical Power', 'ইলেকট্রিক্যাল পাওয়ার জেনারেশন', 5, 4, 'Theory & Practical'],
    ['26761', 'AC Machines-I', 'এসি মেশিনস-১', 6, 4, 'Theory & Practical'],
    ['26762', 'Transmission & Distribution of Electrical Power-I', 'ট্রান্সমিশন ও ডিস্ট্রিবিউশন-১', 6, 4, 'Theory & Practical'],
    ['26771', 'AC Machines-II', 'এসি মেশিনস-২', 7, 4, 'Theory & Practical'],
    ['26772', 'Switchgear & Protection', 'সুইচগিয়ার ও প্রোটেকশন', 7, 4, 'Theory & Practical'],
    ['26781', 'Industrial Attachment & Substation Training', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
  mechanical: [
    ['27011', 'Basic Workshop Practice', 'বেসিক ওয়ার্কশপ প্র্যাকটিস', 1, 2, 'Practical'],
    ['21011', 'Engineering Drawing', 'ইঞ্জিনিয়ারিং ড্রয়িং', 1, 2, 'Practical'],
    ['27021', 'Mechanical Engineering Materials', 'মেকানিক্যাল ম্যাটেরিয়ালস', 2, 3, 'Theory & Practical'],
    ['26711', 'Basic Electricity', 'বেসিক ইলেকট্রিসিটি', 2, 4, 'Theory & Practical'],
    ['27031', 'Machine Shop Practice-I', 'মেশিন শপ প্র্যাকটিস-১', 3, 3, 'Theory & Practical'],
    ['27041', 'Engineering Mechanics', 'ইঞ্জিনিয়ারিং মেকানিক্স', 4, 4, 'Theory & Practical'],
    ['27051', 'Fluid Mechanics & Machineries', 'ফ্লুইড মেকানিক্স ও মেশিনারিজ', 5, 4, 'Theory & Practical'],
    ['27061', 'Thermodynamics & Heat Engine', 'থার্মোডাইনামিক্স ও হিট ইঞ্জিন', 6, 4, 'Theory & Practical'],
    ['27071', 'Design of Machine Elements', 'ডিজাইন অব মেশিন এলিমেন্টস', 7, 4, 'Theory & Practical'],
    ['27081', 'Industrial Attachment & Workshop Project', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
  electronics: [
    ['26811', 'Basic Electronics', 'বেসিক ইলেকট্রনিক্স', 1, 3, 'Theory & Practical'],
    ['26711', 'Basic Electricity', 'বেসিক ইলেকট্রিসিটি', 1, 4, 'Theory & Practical'],
    ['26821', 'Electronic Devices & Circuits', 'ইলেকট্রনিক ডিভাইস ও সার্কিটস', 2, 4, 'Theory & Practical'],
    ['26831', 'Digital Electronics-I', 'ডিজিটাল ইলেকট্রনিক্স-১', 3, 4, 'Theory & Practical'],
    ['26841', 'Networks, Filters & Transmission Lines', 'নেটওয়ার্ক ও ফিল্টারস', 4, 4, 'Theory & Practical'],
    ['26851', 'Digital Electronics-II', 'ডিজিটাল ইলেকট্রনিক্স-২', 5, 4, 'Theory & Practical'],
    ['26861', 'Microcontroller & PLC', 'মাইক্রোকন্ট্রোলার ও পিএলসি', 6, 4, 'Theory & Practical'],
    ['26871', 'Communication Engineering', 'কমিউনিকেশন ইঞ্জিনিয়ারিং', 7, 4, 'Theory & Practical'],
    ['26881', 'Industrial Attachment & Embedded Project', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
  power: [
    ['27111', 'Power Engineering Fundamentals', 'পাওয়ার ইঞ্জিনিয়ারিং ফান্ডামেন্টালস', 1, 3, 'Theory & Practical'],
    ['27011', 'Basic Workshop Practice', 'বেসিক ওয়ার্কশপ প্র্যাকটিস', 2, 2, 'Practical'],
    ['27131', 'IC Engines-I', 'আইসি ইঞ্জিনস-১', 3, 4, 'Theory & Practical'],
    ['27041', 'Engineering Mechanics', 'ইঞ্জিনিয়ারিং মেকানিক্স', 4, 4, 'Theory & Practical'],
    ['27151', 'Steam Power Plant', 'স্টিম পাওয়ার প্ল্যান্ট', 5, 4, 'Theory & Practical'],
    ['27161', 'Automobile Chassis & Suspension', 'অটোমোবাইল চ্যাসিস ও সাসপেনশন', 6, 4, 'Theory & Practical'],
    ['26772', 'Switchgear & Protection', 'সুইচগিয়ার ও প্রোটেকশন', 7, 4, 'Theory & Practical'],
    ['27181', 'Industrial Attachment & Power Plant Training', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
  rac: [
    ['27211', 'Refrigeration Fundamentals', 'রেফ্রিজারেশন ফান্ডামেন্টালস', 1, 3, 'Theory & Practical'],
    ['26711', 'Basic Electricity', 'বেসিক ইলেকট্রিসিটি', 2, 4, 'Theory & Practical'],
    ['27231', 'Domestic Refrigeration', 'ডোমেস্টিক রেফ্রিজারেশন', 3, 4, 'Theory & Practical'],
    ['27051', 'Fluid Mechanics & Machineries', 'ফ্লুইড মেকানিক্স', 4, 4, 'Theory & Practical'],
    ['27251', 'Air Conditioning System-I', 'এয়ার কন্ডিশনিং সিস্টেম-১', 5, 4, 'Theory & Practical'],
    ['27261', 'HVAC Load Calculation & Design', 'এইচভিএসি লোড ও ডিজাইন', 6, 4, 'Theory & Practical'],
    ['27061', 'Thermodynamics & Heat Engine', 'থার্মোডাইনামিক্স', 7, 4, 'Theory & Practical'],
    ['27281', 'Industrial Attachment & HVAC Field Training', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
  architecture: [
    ['26111', 'Architectural Graphics-I', 'আর্কিটেকচারাল গ্রাফিক্স-১', 1, 3, 'Practical'],
    ['21011', 'Engineering Drawing', 'ইঞ্জিনিয়ারিং ড্রয়িং', 2, 2, 'Practical'],
    ['26131', 'Architectural Design-I', 'আর্কিটেকচারাল ডিজাইন-১', 3, 4, 'Theory & Practical'],
    ['26411', 'Civil Engineering Materials', 'সিভিল ইঞ্জিনিয়ারিং ম্যাটেরিয়ালস', 4, 3, 'Theory & Practical'],
    ['26151', 'History of Architecture', 'আর্কিটেকচারের ইতিহাস', 5, 3, 'Theory'],
    ['26161', 'Building Services & Acoustics', 'বিল্ডিং সার্ভিসেস ও অ্যাকোস্টিকস', 6, 3, 'Theory & Practical'],
    ['26471', 'Design of Structure-II', 'ডিজাইন অব স্ট্রাকচার-২', 7, 4, 'Theory & Practical'],
    ['26181', 'Industrial Attachment & Studio Thesis', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট', 8, 12, 'Practical'],
  ],
};

function buildFullBooklist(): readonly BtebBookEntry[] {
  const entries: BtebBookEntry[] = [];
  for (const dept of BOOKLIST_DEPARTMENTS) {
    const seenForDept = new Set<string>();
    const addTuples = (tuples: readonly RawBookTuple[]) => {
      for (const [code, titleEn, titleBn, semester, credits, type] of tuples) {
        const key = `${code}:${semester}`;
        if (seenForDept.has(key)) continue;
        seenForDept.add(key);
        entries.push({
          code,
          titleEn,
          titleBn,
          department: dept.id,
          semester,
          credits,
          type,
          regulation: '2022',
        });
      }
    };
    addTuples(COMMON_SEM1_2);
    addTuples(COMMON_UPPER);
    addTuples(DEPT_SPECIFIC_BOOKS[dept.id]);
  }
  return entries.sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code));
}

export const BTEB_PROBIDHAN_2022_BOOKLIST: readonly BtebBookEntry[] = buildFullBooklist();

export interface BooklistFilterOptions {
  department: BooklistDeptId | 'all';
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 'all';
  query: string;
}

/**
 * Instant search and filter across the Probidhan 2022 Booklist & Subject Code Directory.
 * When `department === 'all'` and a search query is active, deduplicates shared common
 * subjects (like 25911 Mathematics-I) so results stay crisp and scannable.
 */
export function filterBtebBooklist(options: BooklistFilterOptions): BtebBookEntry[] {
  const q = options.query.trim().toLowerCase();
  const out: BtebBookEntry[] = [];
  const seenCodesWhenAll = new Set<string>();

  for (const item of BTEB_PROBIDHAN_2022_BOOKLIST) {
    if (options.department !== 'all' && item.department !== options.department) {
      continue;
    }
    if (options.semester !== 'all' && item.semester !== options.semester) {
      continue;
    }
    if (q) {
      const matchesCode = item.code.toLowerCase().includes(q);
      const matchesEn = item.titleEn.toLowerCase().includes(q);
      const matchesBn = item.titleBn.toLowerCase().includes(q);
      if (!matchesCode && !matchesEn && !matchesBn) {
        continue;
      }
    }
    if (options.department === 'all') {
      const dedupeKey = `${item.code}:${item.semester}`;
      if (seenCodesWhenAll.has(dedupeKey)) continue;
      seenCodesWhenAll.add(dedupeKey);
    }
    out.push(item);
  }

  return out;
}
