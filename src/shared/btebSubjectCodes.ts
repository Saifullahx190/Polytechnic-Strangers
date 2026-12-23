// ---------------------------------------------------------------------------
// BTEB Probidhan 2022 & 2016 Subject Code Decoder (Zero-bloat O(1) Lookup)
//
// Used directly inside BTEB Result Cards to auto-decode referred subject codes
// like `25911(T)`, `28511(P)`, `66651(T)`, etc. into clear human-readable names.
// ---------------------------------------------------------------------------

export interface DecodedBtebSubject {
  code: string;
  nameEn: string;
  nameBn?: string;
  regulation: '2022' | '2016';
  category: 'common' | 'cst' | 'civil' | 'eee' | 'mechanical' | 'electronics' | 'power' | 'rac' | 'architecture';
}

export const BTEB_SUBJECT_CODE_MAP: Readonly<Record<string, DecodedBtebSubject>> = {
  // === Probidhan 2022 Common / Non-Tech Core ===
  '25711': { code: '25711', nameEn: 'Bangla-I', nameBn: 'বাংলা-১', regulation: '2022', category: 'common' },
  '25712': { code: '25712', nameEn: 'English-I', nameBn: 'ইংরেজি-১', regulation: '2022', category: 'common' },
  '25721': { code: '25721', nameEn: 'Bangla-II', nameBn: 'বাংলা-২', regulation: '2022', category: 'common' },
  '25722': { code: '25722', nameEn: 'English-II', nameBn: 'ইংরেজি-২', regulation: '2022', category: 'common' },
  '25811': { code: '25811', nameEn: 'Social Science', nameBn: 'সমাজবিজ্ঞান', regulation: '2022', category: 'common' },
  '25812': { code: '25812', nameEn: 'Physical Education & Life Skills', nameBn: 'শারীরিক শিক্ষা', regulation: '2022', category: 'common' },
  '25831': { code: '25831', nameEn: 'Business Communication', nameBn: 'বিজনেস কমিউনিকেশন', regulation: '2022', category: 'common' },
  '25841': { code: '25841', nameEn: 'Accounting', nameBn: 'হিসাববিজ্ঞান', regulation: '2022', category: 'common' },
  '25851': { code: '25851', nameEn: 'Principles of Marketing', nameBn: 'মার্কেটিং নীতিমালা', regulation: '2022', category: 'common' },
  '25852': { code: '25852', nameEn: 'Industrial Management', nameBn: 'ইন্ডাস্ট্রিয়াল ম্যানেজমেন্ট', regulation: '2022', category: 'common' },
  '25853': { code: '25853', nameEn: 'Innovation & Entrepreneurship', nameBn: 'উদ্ভাবন ও উদ্যোক্তা উন্নয়ন', regulation: '2022', category: 'common' },
  '25911': { code: '25911', nameEn: 'Mathematics-I', nameBn: 'ম্যাথমেটিক্স-১', regulation: '2022', category: 'common' },
  '25912': { code: '25912', nameEn: 'Physics-I', nameBn: 'ফিজিক্স-১', regulation: '2022', category: 'common' },
  '25913': { code: '25913', nameEn: 'Chemistry', nameBn: 'কেমিস্ট্রি', regulation: '2022', category: 'common' },
  '25921': { code: '25921', nameEn: 'Mathematics-II', nameBn: 'ম্যাথমেটিক্স-২', regulation: '2022', category: 'common' },
  '25922': { code: '25922', nameEn: 'Physics-II', nameBn: 'ফিজিক্স-২', regulation: '2022', category: 'common' },
  '25931': { code: '25931', nameEn: 'Mathematics-III', nameBn: 'ম্যাথমেটিক্স-৩', regulation: '2022', category: 'common' },
  '29011': { code: '29011', nameEn: 'Environmental Studies', nameBn: 'এনভায়রনমেন্টাল স্টাডিজ', regulation: '2022', category: 'common' },
  '21011': { code: '21011', nameEn: 'Engineering Drawing', nameBn: 'ইঞ্জিনিয়ারিং ড্রয়িং', regulation: '2022', category: 'common' },

  // === Probidhan 2022 Computer Science & Technology (CST - 285xx / 266xx) ===
  '28511': { code: '28511', nameEn: 'Computer Office Application', nameBn: 'কম্পিউটার অফিস অ্যাপ্লিকেশন', regulation: '2022', category: 'cst' },
  '28521': { code: '28521', nameEn: 'Python Programming', nameBn: 'পাইথন প্রোগ্রামিং', regulation: '2022', category: 'cst' },
  '28522': { code: '28522', nameEn: 'Computer Graphics Design-I', nameBn: 'কম্পিউটার গ্রাফিক্স ডিজাইন-১', regulation: '2022', category: 'cst' },
  '28531': { code: '28531', nameEn: 'Application Development Using Python', nameBn: 'পাইথন অ্যাপ্লিকেশন ডেভেলপমেন্ট', regulation: '2022', category: 'cst' },
  '28532': { code: '28532', nameEn: 'Computer Graphics Design-II', nameBn: 'কম্পিউটার গ্রাফিক্স ডিজাইন-২', regulation: '2022', category: 'cst' },
  '28533': { code: '28533', nameEn: 'IT Support Services', nameBn: 'আইটি সাপোর্ট সার্ভিসেস', regulation: '2022', category: 'cst' },
  '28541': { code: '28541', nameEn: 'Java Programming', nameBn: 'জাভা প্রোগ্রামিং', regulation: '2022', category: 'cst' },
  '28542': { code: '28542', nameEn: 'Data Structure & Algorithm', nameBn: 'ডেটা স্ট্রাকচার ও অ্যালগরিদম', regulation: '2022', category: 'cst' },
  '28543': { code: '28543', nameEn: 'Computer Peripherals & Interfacing', nameBn: 'কম্পিউটার পেরিফেরালস', regulation: '2022', category: 'cst' },
  '28544': { code: '28544', nameEn: 'Web Design & Development-I', nameBn: 'ওয়েব ডিজাইন ও ডেভেলপমেন্ট-১', regulation: '2022', category: 'cst' },
  '28551': { code: '28551', nameEn: 'Application Development Using Java', nameBn: 'জাভা অ্যাপ্লিকেশন ডেভেলপমেন্ট', regulation: '2022', category: 'cst' },
  '28552': { code: '28552', nameEn: 'Web Design & Development-II', nameBn: 'ওয়েব ডিজাইন ও ডেভেলপমেন্ট-২', regulation: '2022', category: 'cst' },
  '28553': { code: '28553', nameEn: 'Computer Architecture & Microprocessor', nameBn: 'কম্পিউটার আর্কিটেকচার ও মাইক্রোপ্রসেসর', regulation: '2022', category: 'cst' },
  '28554': { code: '28554', nameEn: 'Data Communication', nameBn: 'ডেটা কমিউনিকেশন', regulation: '2022', category: 'cst' },
  '28555': { code: '28555', nameEn: 'Operating System', nameBn: 'অপারেটিং সিস্টেম', regulation: '2022', category: 'cst' },
  '28561': { code: '28561', nameEn: 'Principles of Software Engineering', nameBn: 'সফটওয়্যার ইঞ্জিনিয়ারিং নীতিমালা', regulation: '2022', category: 'cst' },
  '28562': { code: '28562', nameEn: 'Microcontroller Based System Design', nameBn: 'মাইক্রোকন্ট্রোলার সিস্টেম ডিজাইন', regulation: '2022', category: 'cst' },
  '28563': { code: '28563', nameEn: 'Surveillance Security System', nameBn: 'সার্ভেইল্যান্স সিকিউরিটি সিস্টেম', regulation: '2022', category: 'cst' },
  '28564': { code: '28564', nameEn: 'Web Development Project', nameBn: 'ওয়েব ডেভেলপমেন্ট প্রজেক্ট', regulation: '2022', category: 'cst' },
  '28565': { code: '28565', nameEn: 'Database Management System', nameBn: 'ডেটাবেস ম্যানেজমেন্ট সিস্টেম', regulation: '2022', category: 'cst' },
  '28566': { code: '28566', nameEn: 'Computer Networking', nameBn: 'কম্পিউটার নেটওয়ার্কিং', regulation: '2022', category: 'cst' },
  '28571': { code: '28571', nameEn: 'Cyber Security & Ethics', nameBn: 'সাইবার সিকিউরিটি ও এথিক্স', regulation: '2022', category: 'cst' },
  '28572': { code: '28572', nameEn: 'Apps Development Project', nameBn: 'অ্যাপস ডেভেলপমেন্ট প্রজেক্ট', regulation: '2022', category: 'cst' },
  '28573': { code: '28573', nameEn: 'Multimedia & Animation', nameBn: 'মাল্টিমিডিয়া ও অ্যানিমেশন', regulation: '2022', category: 'cst' },
  '28574': { code: '28574', nameEn: 'Network Administration & Services', nameBn: 'নেটওয়ার্ক অ্যাডমিনিস্ট্রেশন', regulation: '2022', category: 'cst' },
  '26611': { code: '26611', nameEn: 'Computer Application', nameBn: 'কম্পিউটার অ্যাপ্লিকেশন', regulation: '2022', category: 'cst' },

  // === Probidhan 2022 Civil Engineering (264xx) ===
  '26411': { code: '26411', nameEn: 'Civil Engineering Materials', nameBn: 'সিভিল ইঞ্জিনিয়ারিং ম্যাটেরিয়ালস', regulation: '2022', category: 'civil' },
  '26421': { code: '26421', nameEn: 'Civil Engineering Drawing-I', nameBn: 'সিভিল ইঞ্জিনিয়ারিং ড্রয়িং-১', regulation: '2022', category: 'civil' },
  '26431': { code: '26431', nameEn: 'Structural Mechanics', nameBn: 'স্ট্রাকচারাল মেকানিক্স', regulation: '2022', category: 'civil' },
  '26432': { code: '26432', nameEn: 'Surveying-I', nameBn: 'সার্ভেয়িং-১', regulation: '2022', category: 'civil' },
  '26433': { code: '26433', nameEn: 'Construction Process-I', nameBn: 'কনস্ট্রাকশন প্রসেস-১', regulation: '2022', category: 'civil' },
  '26441': { code: '26441', nameEn: 'Estimating & Costing-I', nameBn: 'এস্টিমেটিং ও কস্টিং-১', regulation: '2022', category: 'civil' },
  '26442': { code: '26442', nameEn: 'Surveying-II', nameBn: 'সার্ভেয়িং-২', regulation: '2022', category: 'civil' },
  '26443': { code: '26443', nameEn: 'Geotechnical Engineering', nameBn: 'জিওটেকনিক্যাল ইঞ্জিনিয়ারিং', regulation: '2022', category: 'civil' },
  '26451': { code: '26451', nameEn: 'Theory of Structure', nameBn: 'থিওরি অব স্ট্রাকচার', regulation: '2022', category: 'civil' },
  '26452': { code: '26452', nameEn: 'Hydraulics', nameBn: 'হাইড্রোলিক্স', regulation: '2022', category: 'civil' },
  '26453': { code: '26453', nameEn: 'Estimating & Costing-II', nameBn: 'এস্টিমেটিং ও কস্টিং-২', regulation: '2022', category: 'civil' },
  '26461': { code: '26461', nameEn: 'Design of Structure-I', nameBn: 'ডিজাইন অব স্ট্রাকচার-১', regulation: '2022', category: 'civil' },
  '26462': { code: '26462', nameEn: 'Transportation Engineering-I', nameBn: 'ট্রান্সপোর্টেশন ইঞ্জিনিয়ারিং-১', regulation: '2022', category: 'civil' },
  '26471': { code: '26471', nameEn: 'Design of Structure-II', nameBn: 'ডিজাইন অব স্ট্রাকচার-২', regulation: '2022', category: 'civil' },
  '26472': { code: '26472', nameEn: 'Water Supply & Sanitary Engineering', nameBn: 'পানি সরবরাহ ও স্যানিটারি', regulation: '2022', category: 'civil' },

  // === Probidhan 2022 Electrical Engineering (EEE - 267xx) ===
  '26711': { code: '26711', nameEn: 'Basic Electricity', nameBn: 'বেসিক ইলেকট্রিসিটি', regulation: '2022', category: 'eee' },
  '26712': { code: '26712', nameEn: 'Electrical Engineering Materials', nameBn: 'ইলেকট্রিক্যাল ম্যাটেরিয়ালস', regulation: '2022', category: 'eee' },
  '26721': { code: '26721', nameEn: 'Electrical Circuits-I', nameBn: 'ইলেকট্রিক্যাল সার্কিটস-১', regulation: '2022', category: 'eee' },
  '26722': { code: '26722', nameEn: 'Electrical Appliances', nameBn: 'ইলেকট্রিক্যাল অ্যাপ্লায়েন্সেস', regulation: '2022', category: 'eee' },
  '26731': { code: '26731', nameEn: 'Electrical Circuits-II', nameBn: 'ইলেকট্রিক্যাল সার্কিটস-২', regulation: '2022', category: 'eee' },
  '26732': { code: '26732', nameEn: 'Electrical Engineering Drawing', nameBn: 'ইলেকট্রিক্যাল ড্রয়িং', regulation: '2022', category: 'eee' },
  '26741': { code: '26741', nameEn: 'Electrical Installation Planning & Estimating', nameBn: 'ইলেকট্রিক্যাল ইনস্টলেশন ও এস্টিমেটিং', regulation: '2022', category: 'eee' },
  '26742': { code: '26742', nameEn: 'DC Machines', nameBn: 'ডিসি মেশিনস', regulation: '2022', category: 'eee' },
  '26751': { code: '26751', nameEn: 'Electrical & Electronic Measurements-I', nameBn: 'ইলেকট্রিক্যাল মেজারমেন্টস-১', regulation: '2022', category: 'eee' },
  '26752': { code: '26752', nameEn: 'Generation of Electrical Power', nameBn: 'ইলেকট্রিক্যাল পাওয়ার জেনারেশন', regulation: '2022', category: 'eee' },
  '26761': { code: '26761', nameEn: 'AC Machines-I', nameBn: 'এসি মেশিনস-১', regulation: '2022', category: 'eee' },
  '26762': { code: '26762', nameEn: 'Transmission & Distribution of Electrical Power-I', nameBn: 'ট্রান্সমিশন ও ডিস্ট্রিবিউশন-১', regulation: '2022', category: 'eee' },
  '26771': { code: '26771', nameEn: 'AC Machines-II', nameBn: 'এসি মেশিনস-২', regulation: '2022', category: 'eee' },
  '26772': { code: '26772', nameEn: 'Switchgear & Protection', nameBn: 'সুইচগিয়ার ও প্রোটেকশন', regulation: '2022', category: 'eee' },

  // === Probidhan 2022 Mechanical (270xx) ===
  '27011': { code: '27011', nameEn: 'Basic Workshop Practice', nameBn: 'বেসিক ওয়ার্কশপ প্র্যাকটিস', regulation: '2022', category: 'mechanical' },
  '27021': { code: '27021', nameEn: 'Mechanical Engineering Materials', nameBn: 'মেকানিক্যাল ম্যাটেরিয়ালস', regulation: '2022', category: 'mechanical' },
  '27031': { code: '27031', nameEn: 'Machine Shop Practice-I', nameBn: 'মেশিন শপ প্র্যাকটিস-১', regulation: '2022', category: 'mechanical' },
  '27041': { code: '27041', nameEn: 'Engineering Mechanics', nameBn: 'ইঞ্জিনিয়ারিং মেকানিক্স', regulation: '2022', category: 'mechanical' },
  '27051': { code: '27051', nameEn: 'Fluid Mechanics & Machineries', nameBn: 'ফ্লুইড মেকানিক্স', regulation: '2022', category: 'mechanical' },
  '27061': { code: '27061', nameEn: 'Thermodynamics & Heat Engine', nameBn: 'থার্মোডাইনামিক্স ও হিট ইঞ্জিন', regulation: '2022', category: 'mechanical' },
  '27071': { code: '27071', nameEn: 'Design of Machine Elements', nameBn: 'ডিজাইন অব মেশিন এলিমেন্টস', regulation: '2022', category: 'mechanical' },

  // === Probidhan 2022 Electronics (268xx) ===
  '26811': { code: '26811', nameEn: 'Basic Electronics', nameBn: 'বেসিক ইলেকট্রনিক্স', regulation: '2022', category: 'electronics' },
  '26821': { code: '26821', nameEn: 'Electronic Devices & Circuits', nameBn: 'ইলেকট্রনিক ডিভাইস ও সার্কিটস', regulation: '2022', category: 'electronics' },
  '26831': { code: '26831', nameEn: 'Digital Electronics-I', nameBn: 'ডিজিটাল ইলেকট্রনিক্স-১', regulation: '2022', category: 'electronics' },
  '26841': { code: '26841', nameEn: 'Networks, Filters & Transmission Lines', nameBn: 'নেটওয়ার্ক ও ফিল্টারস', regulation: '2022', category: 'electronics' },
  '26851': { code: '26851', nameEn: 'Digital Electronics-II', nameBn: 'ডিজিটাল ইলেকট্রনিক্স-২', regulation: '2022', category: 'electronics' },
  '26861': { code: '26861', nameEn: 'Microcontroller & PLC', nameBn: 'মাইক্রোকন্ট্রোলার ও পিএলসি', regulation: '2022', category: 'electronics' },
  '26871': { code: '26871', nameEn: 'Communication Engineering', nameBn: 'কমিউনিকেশন ইঞ্জিনিয়ারিং', regulation: '2022', category: 'electronics' },

  // === Probidhan 2022 Power (271xx), RAC (272xx), Architecture (261xx) ===
  '27111': { code: '27111', nameEn: 'Power Engineering Fundamentals', nameBn: 'পাওয়ার ইঞ্জিনিয়ারিং ফান্ডামেন্টালস', regulation: '2022', category: 'power' },
  '27131': { code: '27131', nameEn: 'IC Engines-I', nameBn: 'আইসি ইঞ্জিনস-১', regulation: '2022', category: 'power' },
  '27151': { code: '27151', nameEn: 'Steam Power Plant', nameBn: 'স্টিম পাওয়ার প্ল্যান্ট', regulation: '2022', category: 'power' },
  '27161': { code: '27161', nameEn: 'Automobile Chassis & Suspension', nameBn: 'অটোমোবাইল চ্যাসিস', regulation: '2022', category: 'power' },
  '27211': { code: '27211', nameEn: 'Refrigeration Fundamentals', nameBn: 'রেফ্রিজারেশন ফান্ডামেন্টালস', regulation: '2022', category: 'rac' },
  '27231': { code: '27231', nameEn: 'Domestic Refrigeration', nameBn: 'ডোমেস্টিক রেফ্রিজারেশন', regulation: '2022', category: 'rac' },
  '27251': { code: '27251', nameEn: 'Air Conditioning System-I', nameBn: 'এয়ার কন্ডিশনিং সিস্টেম-১', regulation: '2022', category: 'rac' },
  '27261': { code: '27261', nameEn: 'HVAC Load Calculation & Design', nameBn: 'এইচভিএসি লোড ও ডিজাইন', regulation: '2022', category: 'rac' },
  '26111': { code: '26111', nameEn: 'Architectural Graphics-I', nameBn: 'আর্কিটেকচারাল গ্রাফিক্স-১', regulation: '2022', category: 'architecture' },
  '26131': { code: '26131', nameEn: 'Architectural Design-I', nameBn: 'আর্কিটেকচারাল ডিজাইন-১', regulation: '2022', category: 'architecture' },
  '26151': { code: '26151', nameEn: 'History of Architecture', nameBn: 'আর্কিটেকচারের ইতিহাস', regulation: '2022', category: 'architecture' },
  '26161': { code: '26161', nameEn: 'Building Services & Acoustics', nameBn: 'বিল্ডিং সার্ভিসেস', regulation: '2022', category: 'architecture' },

  // === Probidhan 2016 Common & Tech Codes (65xxx / 66xxx / 67xxx) ===
  '65711': { code: '65711', nameEn: 'Bangla', nameBn: 'বাংলা', regulation: '2016', category: 'common' },
  '65712': { code: '65712', nameEn: 'English', nameBn: 'ইংরেজি', regulation: '2016', category: 'common' },
  '65811': { code: '65811', nameEn: 'Social Science', nameBn: 'সমাজবিজ্ঞান', regulation: '2016', category: 'common' },
  '65852': { code: '65852', nameEn: 'Industrial Management', nameBn: 'ইন্ডাস্ট্রিয়াল ম্যানেজমেন্ট', regulation: '2016', category: 'common' },
  '65911': { code: '65911', nameEn: 'Mathematics-I', nameBn: 'ম্যাথমেটিক্স-১', regulation: '2016', category: 'common' },
  '65912': { code: '65912', nameEn: 'Physics-I', nameBn: 'ফিজিক্স-১', regulation: '2016', category: 'common' },
  '65913': { code: '65913', nameEn: 'Chemistry', nameBn: 'কেমিস্ট্রি', regulation: '2016', category: 'common' },
  '65921': { code: '65921', nameEn: 'Mathematics-II', nameBn: 'ম্যাথমেটিক্স-২', regulation: '2016', category: 'common' },
  '65922': { code: '65922', nameEn: 'Physics-II', nameBn: 'ফিজিক্স-২', regulation: '2016', category: 'common' },
  '65931': { code: '65931', nameEn: 'Mathematics-III', nameBn: 'ম্যাথমেটিক্স-৩', regulation: '2016', category: 'common' },
  '66611': { code: '66611', nameEn: 'Computer Application', nameBn: 'কম্পিউটার অ্যাপ্লিকেশন', regulation: '2016', category: 'cst' },
  '66621': { code: '66621', nameEn: 'Database Application', nameBn: 'ডেটাবেস অ্যাপ্লিকেশন', regulation: '2016', category: 'cst' },
  '66631': { code: '66631', nameEn: 'Programming Essentials (Python)', nameBn: 'প্রোগ্রামিং এসেনশিয়ালস', regulation: '2016', category: 'cst' },
  '66641': { code: '66641', nameEn: 'Object Oriented Programming', nameBn: 'অবজেক্ট ওরিয়েন্টেড প্রোগ্রামিং', regulation: '2016', category: 'cst' },
  '66642': { code: '66642', nameEn: 'Data Structure & Algorithm', nameBn: 'ডেটা স্ট্রাকচার ও অ্যালগরিদম', regulation: '2016', category: 'cst' },
  '66651': { code: '66651', nameEn: 'Programming in Java', nameBn: 'জাভা প্রোগ্রামিং', regulation: '2016', category: 'cst' },
  '66652': { code: '66652', nameEn: 'Operating Systems Application', nameBn: 'অপারেটিং সিস্টেমস', regulation: '2016', category: 'cst' },
  '66661': { code: '66661', nameEn: 'Principles of Software Engineering', nameBn: 'সফটওয়্যার ইঞ্জিনিয়ারিং', regulation: '2016', category: 'cst' },
  '66662': { code: '66662', nameEn: 'Microprocessor & Interfacing', nameBn: 'মাইক্রোপ্রসেসর ও ইন্টারফেসিং', regulation: '2016', category: 'cst' },
  '66411': { code: '66411', nameEn: 'Civil Engineering Materials', nameBn: 'সিভিল ইঞ্জিনিয়ারিং ম্যাটেরিয়ালস', regulation: '2016', category: 'civil' },
  '66441': { code: '66441', nameEn: 'Structural Mechanics', nameBn: 'স্ট্রাকচারাল মেকানিক্স', regulation: '2016', category: 'civil' },
  '66451': { code: '66451', nameEn: 'Theory of Structure', nameBn: 'থিওরি অব স্ট্রাকচার', regulation: '2016', category: 'civil' },
  '66711': { code: '66711', nameEn: 'Basic Electricity', nameBn: 'বেসিক ইলেকট্রিসিটি', regulation: '2016', category: 'eee' },
  '66731': { code: '66731', nameEn: 'Electrical Circuits-II', nameBn: 'ইলেকট্রিক্যাল সার্কিটস-২', regulation: '2016', category: 'eee' },
  '66751': { code: '66751', nameEn: 'Electrical & Electronic Measurements', nameBn: 'ইলেকট্রিক্যাল মেজারমেন্টস', regulation: '2016', category: 'eee' },
  '66811': { code: '66811', nameEn: 'Basic Electronics', nameBn: 'বেসিক ইলেকট্রনিক্স', regulation: '2016', category: 'electronics' },
  '67011': { code: '67011', nameEn: 'Basic Workshop Practice', nameBn: 'বেসিক ওয়ার্কশপ প্র্যাকটিস', regulation: '2016', category: 'mechanical' },
  '67111': { code: '67111', nameEn: 'Power Engineering Fundamentals', nameBn: 'পাওয়ার ইঞ্জিনিয়ারিং', regulation: '2016', category: 'power' },
  '67211': { code: '67211', nameEn: 'Refrigeration Fundamentals', nameBn: 'রেফ্রিজারেশন ফান্ডামেন্টালস', regulation: '2016', category: 'rac' },
  '66111': { code: '66111', nameEn: 'Architectural Graphics-I', nameBn: 'আর্কিটেকচারাল গ্রাফিক্স-১', regulation: '2016', category: 'architecture' },
};

/**
 * Extracts the 5-digit BTEB subject code from tokens like `25911(T)`, `28521(T,P)`, or `66651`
 * and resolves the official subject title in O(1) time.
 */
export function decodeBtebSubjectCode(rawToken: string): DecodedBtebSubject | null {
  if (!rawToken) return null;
  const match = /\b(\d{5})\b/.exec(rawToken.trim());
  if (!match) return null;
  const code = match[1];
  return BTEB_SUBJECT_CODE_MAP[code] ?? null;
}
