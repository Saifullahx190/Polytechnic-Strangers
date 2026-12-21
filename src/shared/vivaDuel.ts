// ---------------------------------------------------------------------------
// ⚡ BTEB Viva Rapid-Fire Duel (2-Player Synchronized Arcade Game)
//
// 6 Department Tracks (CST, EEE, Civil, Mechanical, Electronics, General BTEB)
// 10 curated bilingual (EN / বাংলা) Polytechnic Viva questions per track (60 total).
// 5 synchronized 10-second rapid-fire questions with speed-weighted scoring,
// strict double-blind serialization, and zero client leakage of correct answers.
// ---------------------------------------------------------------------------

export type VivaDepartmentId =
  | 'cst'
  | 'eee'
  | 'civil'
  | 'mechanical'
  | 'electronics'
  | 'general';

export interface VivaDepartmentMeta {
  readonly id: VivaDepartmentId;
  readonly emoji: string;
  readonly labelEn: string;
  readonly labelBn: string;
}

export const VIVA_DEPARTMENTS: readonly VivaDepartmentMeta[] = [
  { id: 'cst', emoji: '💻', labelEn: 'CST / Computer', labelBn: 'সিএসটি / কম্পিউটার' },
  { id: 'eee', emoji: '⚡', labelEn: 'EEE / Electrical', labelBn: 'ইইই / ইলেকট্রিক্যাল' },
  { id: 'civil', emoji: '🏗️', labelEn: 'Civil', labelBn: 'সিভিল' },
  { id: 'mechanical', emoji: '⚙️', labelEn: 'Mechanical', labelBn: 'মেকানিক্যাল' },
  { id: 'electronics', emoji: '🔌', labelEn: 'Electronics', labelBn: 'ইলেকট্রনিক্স' },
  { id: 'general', emoji: '🎓', labelEn: 'General BTEB', labelBn: 'জেনারেল BTEB' },
] as const;

export const VIVA_QUESTIONS_PER_MATCH = 5;
export const VIVA_QUESTION_DURATION_MS = 10_000;
export const VIVA_REVEAL_DURATION_MS = 1_800;

export interface VivaQuestion {
  readonly id: string;
  readonly department: VivaDepartmentId;
  readonly promptEn: string;
  readonly promptBn: string;
  readonly optionsEn: readonly [string, string, string, string];
  readonly optionsBn: readonly [string, string, string, string];
  readonly correctIndex: 0 | 1 | 2 | 3;
}

export const VIVA_QUESTION_BANK: readonly VivaQuestion[] = [
  // ======================= CST / COMPUTER (10) =======================
  {
    id: 'v-cst-1',
    department: 'cst',
    promptEn: 'Which data structure strictly follows LIFO (Last In, First Out)?',
    promptBn: 'কোন ডেটা স্ট্রাকচার LIFO (Last In, First Out) নিয়ম মেনে চলে?',
    optionsEn: ['Queue', 'Stack', 'Linked List', 'Graph'],
    optionsBn: ['Queue (কিউ)', 'Stack (স্ট্যাক)', 'Linked List', 'Graph'],
    correctIndex: 1,
  },
  {
    id: 'v-cst-2',
    department: 'cst',
    promptEn: 'What is the time complexity of Binary Search on a sorted array?',
    promptBn: 'সর্টেড অ্যারেতে Binary Search-এর টাইম কমপ্লেক্সিটি কত?',
    optionsEn: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'],
    optionsBn: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'],
    correctIndex: 1,
  },
  {
    id: 'v-cst-3',
    department: 'cst',
    promptEn: 'Which OSI layer handles IP routing between networks?',
    promptBn: 'OSI মডেলের কোন লেয়ার IP রাউটিং পরিচালনা করে?',
    optionsEn: ['Data Link Layer', 'Transport Layer', 'Network Layer', 'Session Layer'],
    optionsBn: ['ডেটা লিংক লেয়ার', 'ট্রান্সপোর্ট লেয়ার', 'নেটওয়ার্ক লেয়ার', 'সেশন লেয়ার'],
    correctIndex: 2,
  },
  {
    id: 'v-cst-4',
    department: 'cst',
    promptEn: 'In SQL, which command permanently removes a table and its schema?',
    promptBn: 'SQL-এ কোন কমান্ড পুরো টেবিল ও তার স্ট্রাকচার মুছে ফেলে?',
    optionsEn: ['DELETE', 'DROP TABLE', 'REMOVE', 'CLEAR'],
    optionsBn: ['DELETE', 'DROP TABLE', 'REMOVE', 'CLEAR'],
    correctIndex: 1,
  },
  {
    id: 'v-cst-5',
    department: 'cst',
    promptEn: 'How many bits make up a single IPv4 address?',
    promptBn: 'একটি IPv4 অ্যাড্রেস মোট কত বিটের হয়?',
    optionsEn: ['16 bits', '32 bits', '64 bits', '128 bits'],
    optionsBn: ['১৬ বিট', '৩২ বিট', '৬৪ বিট', '১২৮ বিট'],
    correctIndex: 1,
  },
  {
    id: 'v-cst-6',
    department: 'cst',
    promptEn: 'Which default TCP port is used by HTTPS?',
    promptBn: 'HTTPS প্রোটোকল ডিফল্টভাবে কোন TCP পোর্ট ব্যবহার করে?',
    optionsEn: ['21', '80', '443', '8080'],
    optionsBn: ['২১', '৮০', '৪৪৩', '৮০৮০'],
    correctIndex: 2,
  },
  {
    id: 'v-cst-7',
    department: 'cst',
    promptEn: 'In OOP, hiding internal implementation details is called:',
    promptBn: 'OOP-তে অভ্যন্তরীণ কোড লুকিয়ে রাখা ও ডেটা সুরক্ষাকে কী বলে?',
    optionsEn: ['Encapsulation', 'Recursion', 'Compilation', 'Threading'],
    optionsBn: ['Encapsulation', 'Recursion', 'Compilation', 'Threading'],
    correctIndex: 0,
  },
  {
    id: 'v-cst-8',
    department: 'cst',
    promptEn: 'What does DNS translate domain names into?',
    promptBn: 'DNS ডোমেইন নেমকে কিসে রূপান্তর করে?',
    optionsEn: ['MAC Addresses', 'IP Addresses', 'SQL Queries', 'HTML Tags'],
    optionsBn: ['MAC অ্যাড্রেস', 'IP অ্যাড্রেস', 'SQL কুয়েরি', 'HTML ট্যাগ'],
    correctIndex: 1,
  },
  {
    id: 'v-cst-9',
    department: 'cst',
    promptEn: 'Which logic gate outputs 1 ONLY when both inputs are 1?',
    promptBn: 'কোন লজিক গেটে দুটি ইনপুট ১ হলেই কেবল আউটপুট ১ হয়?',
    optionsEn: ['OR', 'XOR', 'AND', 'NOR'],
    optionsBn: ['OR', 'XOR', 'AND', 'NOR'],
    correctIndex: 2,
  },
  {
    id: 'v-cst-10',
    department: 'cst',
    promptEn: 'In C/C++, which operator accesses a pointer target value?',
    promptBn: 'C/C++ ভাষায় পয়েন্টারের অ্যাড্রেস থেকে মান পেতে কোন অপারেটর লাগে?',
    optionsEn: ['&', '*', '%', '#'],
    optionsBn: ['&', '*', '%', '#'],
    correctIndex: 1,
  },

  // ======================= EEE / ELECTRICAL (10) =======================
  {
    id: 'v-eee-1',
    department: 'eee',
    promptEn: 'What is the SI unit of electrical capacitance?',
    promptBn: 'ইলেকট্রিক্যাল ক্যাপাসিট্যান্সের SI একক কী?',
    optionsEn: ['Henry', 'Farad', 'Ohm', 'Tesla'],
    optionsBn: ['হেনরি', 'ফ্যারাড', 'ওহম', 'টেসলা'],
    correctIndex: 1,
  },
  {
    id: 'v-eee-2',
    department: 'eee',
    promptEn: 'Kirchhoff’s Current Law (KCL) is based on conservation of:',
    promptBn: 'কির্শফের কারেন্ট সূত্র (KCL) কোনটির সংরক্ষণ নীতির ওপর ভিত্তি করে?',
    optionsEn: ['Mass', 'Electric Charge', 'Momentum', 'Magnetic Flux'],
    optionsBn: ['ভর', 'ইলেকট্রিক চার্জ', 'ভরবেগ', 'ম্যাগনেটিক ফ্লাক্স'],
    correctIndex: 1,
  },
  {
    id: 'v-eee-3',
    department: 'eee',
    promptEn: 'Why is a transformer core laminated with thin silicon steel sheets?',
    promptBn: 'ট্রান্সফরমারের কোর পাতলা সিলিকন স্টিল দিয়ে ল্যামিনেট করা হয় কেন?',
    optionsEn: [
      'Increase weight',
      'Reduce Eddy Current loss',
      'Boost frequency',
      'Stop DC flow',
    ],
    optionsBn: [
      'ওজন বাড়াতে',
      'এডি কারেন্ট লস কমাতে',
      'ফ্রিকোয়েন্সি বাড়াতে',
      'ডিসি বন্ধ করতে',
    ],
    correctIndex: 1,
  },
  {
    id: 'v-eee-4',
    department: 'eee',
    promptEn: 'What is the standard single-phase household voltage in Bangladesh?',
    promptBn: 'বাংলাদেশে বাসাবাড়ির স্ট্যান্ডার্ড সিঙ্গেল-ফেজ ভোল্টেজ কত?',
    optionsEn: ['110 V', '220–230 V', '380 V', '440 V'],
    optionsBn: ['১১০ ভোল্ট', '২২০–২৩০ ভোল্ট', '৩৮০ ভোল্ট', '৪৪০ ভোল্ট'],
    correctIndex: 1,
  },
  {
    id: 'v-eee-5',
    department: 'eee',
    promptEn: 'In a purely resistive AC circuit, what is the Power Factor?',
    promptBn: 'বিশুদ্ধ রেজিস্টিভ AC সার্কিটে পাওয়ার ফ্যাক্টর কত হয়?',
    optionsEn: ['0', '0.5 lagging', '1.0 (Unity)', '0.8 leading'],
    optionsBn: ['০', '০.৫ ল্যাগিং', '১.০ (ইউনিটি)', '০.৮ লিডিং'],
    correctIndex: 2,
  },
  {
    id: 'v-eee-6',
    department: 'eee',
    promptEn: 'Which instrument measures very high insulation resistance in cables?',
    promptBn: 'ক্যাবলের উচ্চ ইনসুলেশন রেজিস্ট্যান্স মাপার যন্ত্রের নাম কী?',
    optionsEn: ['Ammeter', 'Megger', 'Tachometer', 'Wattmeter'],
    optionsBn: ['অ্যামিটার', 'মেগার (Megger)', 'ট্যাকোমিটার', 'ওয়াটমিটার'],
    correctIndex: 1,
  },
  {
    id: 'v-eee-7',
    department: 'eee',
    promptEn: 'A 3-phase 4-pole induction motor on 50 Hz has what synchronous speed?',
    promptBn: '৫০ হার্জ সরবরাহে ৪-পোল ইন্ডাকশন মোটরের সিনক্রোনাস স্পিড কত RPM?',
    optionsEn: ['1000 RPM', '1500 RPM', '3000 RPM', '750 RPM'],
    optionsBn: ['১০০০ RPM', '১৫০০ RPM', '৩০০০ RPM', '৭৫০ RPM'],
    correctIndex: 1,
  },
  {
    id: 'v-eee-8',
    department: 'eee',
    promptEn: 'How is an Ammeter always connected in a circuit?',
    promptBn: 'সার্কিটে অ্যামিটার সবসময় কীভাবে সংযুক্ত করা হয়?',
    optionsEn: ['In Series', 'In Parallel', 'Across Ground', 'Open Circuit'],
    optionsBn: ['সিরিজে (Series)', 'প্যারালালে', 'আর্থিংয়ে', 'ওপেন সার্কিটে'],
    correctIndex: 0,
  },
  {
    id: 'v-eee-9',
    department: 'eee',
    promptEn: 'Which device protects a circuit from sudden overcurrent without melting?',
    promptBn: 'কোন যন্ত্র ফিউজ না পুড়েই ওভারকারেন্ট থেকে সার্কিটকে ট্রিপ করে বাঁচায়?',
    optionsEn: ['Capacitor', 'MCB', 'Rheostat', 'Diode'],
    optionsBn: ['ক্যাপাসিটর', 'MCB সার্কিট ব্রেকার', 'রিওস্ট্যাট', 'ডায়োড'],
    correctIndex: 1,
  },
  {
    id: 'v-eee-10',
    department: 'eee',
    promptEn: 'What does a Transformer change without changing frequency?',
    promptBn: 'ট্রান্সফরমার ফ্রিকোয়েন্সি না বদলে কোনটি পরিবর্তন করে?',
    optionsEn: ['Power factor', 'Voltage & Current', 'Resistance', 'DC polarity'],
    optionsBn: ['পাওয়ার ফ্যাক্টর', 'ভোল্টেজ ও কারেন্ট', 'রেজিস্ট্যান্স', 'ডিসি পোলারিটি'],
    correctIndex: 1,
  },

  // ======================= CIVIL (10) =======================
  {
    id: 'v-civ-1',
    department: 'civil',
    promptEn: 'What is the minimum curing period recommended for ordinary OPC concrete?',
    promptBn: 'সাধারণ OPC কংক্রিটের ন্যূনতম কিউরিং সময়কাল কত দিন?',
    optionsEn: ['2 days', '7 days', '1 day', '30 days'],
    optionsBn: ['২ দিন', '৭ দিন', '১ দিন', '৩০ দিন'],
    correctIndex: 1,
  },
  {
    id: 'v-civ-2',
    department: 'civil',
    promptEn: 'Which field test measures the workability of fresh concrete?',
    promptBn: 'কাঁচা কংক্রিটের ওয়ার্কঅ্যাবিলিটি মাপার ফিল্ড টেস্ট কোনটি?',
    optionsEn: ['Slump Cone Test', 'Los Angeles Test', 'Proctor Test', 'CBR Test'],
    optionsBn: ['স্ল্যাম্প কোন টেস্ট', 'লস অ্যাঞ্জেলেস টেস্ট', 'প্রক্টর টেস্ট', 'CBR টেস্ট'],
    correctIndex: 0,
  },
  {
    id: 'v-civ-3',
    department: 'civil',
    promptEn: 'What is the standard size of a metric brick in Bangladesh (with mortar)?',
    promptBn: 'বাংলাদেশে মর্টারসহ স্ট্যান্ডার্ড ইটের মাপ কত?',
    optionsEn: ['150×75×75 mm', '254×127×76 mm', '300×150×100 mm', '100×100×50 mm'],
    optionsBn: ['১৫০×৭৫×৭৫ মিমি', '২৫৪×১২৭×৭৬ মিমি', '৩০০×১৫০×১০০ মিমি', '১০০×১০০×৫০ মিমি'],
    correctIndex: 1,
  },
  {
    id: 'v-civ-4',
    department: 'civil',
    promptEn: 'What is the approximate initial setting time of Ordinary Portland Cement?',
    promptBn: 'সাধারণ পোর্টল্যান্ড সিমেন্টের ইনিশিয়াল সেটিং টাইম ন্যূনতম কত মিনিট?',
    optionsEn: ['5 minutes', '30 minutes', '120 minutes', '600 minutes'],
    optionsBn: ['৫ মিনিট', '৩০ মিনিট', '১২০ মিনিট', '৬০০ মিনিট'],
    correctIndex: 1,
  },
  {
    id: 'v-civ-5',
    department: 'civil',
    promptEn: 'Which surveying instrument measures both horizontal and vertical angles?',
    promptBn: 'অনুভূমিক ও উল্লম্ব উভয় কোণ মাপার সার্ভে যন্ত্রের নাম কী?',
    optionsEn: ['Dumpy Level', 'Theodolite', 'Plumb Bob', 'Ranging Rod'],
    optionsBn: ['ডাম্পি লেভেল', 'থিওডোলাইট', 'প্লাম্ব বব', 'রেঞ্জিং রড'],
    correctIndex: 1,
  },
  {
    id: 'v-civ-6',
    department: 'civil',
    promptEn: 'In RCC beams, steel reinforcement is placed mainly to resist:',
    promptBn: 'RCC বিমে স্টিল রড মূলত কোন বল প্রতিরোধের জন্য দেওয়া হয়?',
    optionsEn: ['Tension', 'Compression only', 'Heat', 'Sound'],
    optionsBn: ['টেনশন (টান বল)', 'শুধু কম্প্রেশন', 'তাপ', 'শব্দ'],
    correctIndex: 0,
  },
  {
    id: 'v-civ-7',
    department: 'civil',
    promptEn: 'What is the unit weight of Reinforced Cement Concrete (RCC)?',
    promptBn: 'রিইনফোর্সড সিমেন্ট কংক্রিট (RCC)-এর একক ওজন কত?',
    optionsEn: ['18 kN/m³', '25 kN/m³', '78.5 kN/m³', '10 kN/m³'],
    optionsBn: ['১৮ kN/m³', '২৫ kN/m³', '৭৮.৫ kN/m³', '১০ kN/m³'],
    correctIndex: 1,
  },
  {
    id: 'v-civ-8',
    department: 'civil',
    promptEn: 'In AutoCAD, which shortcut draws a continuous connected polyline?',
    promptBn: 'AutoCAD-এ কন্টিনিউয়াস পলিলাইন আঁকার শর্টকাট কী?',
    optionsEn: ['PL', 'TR', 'MI', 'RO'],
    optionsBn: ['PL', 'TR', 'MI', 'RO'],
    correctIndex: 0,
  },
  {
    id: 'v-civ-9',
    department: 'civil',
    promptEn: 'At how many days is concrete compressive strength officially tested?',
    promptBn: 'কংক্রিটের পূর্ণ কম্প্রেসিভ স্ট্রেংথ সাধারণত কত দিনে পরীক্ষা করা হয়?',
    optionsEn: ['3 days', '14 days', '28 days', '90 days'],
    optionsBn: ['৩ দিনে', '১৪ দিনে', '২৮ দিনে', '৯০ দিনে'],
    correctIndex: 2,
  },
  {
    id: 'v-civ-10',
    department: 'civil',
    promptEn: 'What is the standard weight of 1 bag of cement in Bangladesh?',
    promptBn: 'বাংলাদেশে ১ বস্তা সিমেন্টের স্ট্যান্ডার্ড ওজন কত কেজি?',
    optionsEn: ['25 kg', '40 kg', '50 kg', '60 kg'],
    optionsBn: ['২৫ কেজি', '৪০ কেজি', '৫০ কেজি', '৬০ কেজি'],
    correctIndex: 2,
  },

  // ======================= MECHANICAL (10) =======================
  {
    id: 'v-mec-1',
    department: 'mechanical',
    promptEn: 'Which cycle do Petrol (Spark-Ignition) engines operate on?',
    promptBn: 'পেট্রোল (স্পার্ক-ইগনিশন) ইঞ্জিন কোন থার্মোডাইনামিক সাইকেলে চলে?',
    optionsEn: ['Diesel Cycle', 'Otto Cycle', 'Rankine Cycle', 'Brayton Cycle'],
    optionsBn: ['ডিজেল সাইকেল', 'অটো (Otto) সাইকেল', 'র‍্যাংকিন সাইকেল', 'ব্রেটন সাইকেল'],
    correctIndex: 1,
  },
  {
    id: 'v-mec-2',
    department: 'mechanical',
    promptEn: 'What is the typical least count of a metric Vernier Caliper?',
    promptBn: 'মেট্রিক ভার্নিয়ার ক্যালিপারের সাধারণ লিস্ট কাউন্ট কত?',
    optionsEn: ['0.02 mm', '0.5 mm', '1.0 mm', '5.0 mm'],
    optionsBn: ['০.০২ মিমি', '০.৫ মিমি', '১.০ মিমি', '৫.০ মিমি'],
    correctIndex: 0,
  },
  {
    id: 'v-mec-3',
    department: 'mechanical',
    promptEn: 'On a Lathe machine, what operation makes a flat surface on the workpiece end?',
    promptBn: 'লেদ মেশিনে জবের প্রান্ত সমান করার প্রক্রিয়াকে কী বলে?',
    optionsEn: ['Turning', 'Facing', 'Knurling', 'Boring'],
    optionsBn: ['টার্নিং', 'ফেসিং (Facing)', 'নার্লিং', 'বোরিং'],
    correctIndex: 1,
  },
  {
    id: 'v-mec-4',
    department: 'mechanical',
    promptEn: 'Bernoulli’s Equation applies to the conservation of energy in:',
    promptBn: 'বার্নোলির সমীকরণ কোনটির শক্তি সংরক্ষণে ব্যবহৃত হয়?',
    optionsEn: ['Solid beams', 'Flowing Fluids', 'Electric motors', 'Magnetic fields'],
    optionsBn: ['সলিড বিম', 'প্রবাহিত তরল (Fluid)', 'ইলেকট্রিক মোটর', 'চৌম্বক ক্ষেত্র'],
    correctIndex: 1,
  },
  {
    id: 'v-mec-5',
    department: 'mechanical',
    promptEn: 'What does a Flywheel primarily regulate in an engine?',
    promptBn: 'ইঞ্জিনে ফ্লাইহুইল মূলত কী নিয়ন্ত্রণ করে?',
    optionsEn: [
      'Speed fluctuation',
      'Fuel octane',
      'Coolant level',
      'Exhaust color',
    ],
    optionsBn: [
      'গতির ওঠানামা (Speed fluctuation)',
      'জ্বালানির মান',
      'কুল্যান্টের স্তর',
      'ধোঁয়ার রঙ',
    ],
    correctIndex: 0,
  },
  {
    id: 'v-mec-6',
    department: 'mechanical',
    promptEn: 'What is the SI unit of Stress (Force per unit area)?',
    promptBn: 'স্ট্রেস (প্রতি একক ক্ষেত্রফলে বল)-এর SI একক কী?',
    optionsEn: ['Newton', 'Joule', 'Pascal (N/m²)', 'Watt'],
    optionsBn: ['নিউটন', 'জুল', 'প্যাসকেল (N/m²)', 'ওয়াট'],
    correctIndex: 2,
  },
  {
    id: 'v-mec-7',
    department: 'mechanical',
    promptEn: 'In welding, what does TIG stand for?',
    promptBn: 'ওয়েল্ডিংয়ে TIG-এর পূর্ণরূপ কী?',
    optionsEn: [
      'Tungsten Inert Gas',
      'Thermal Iron Grid',
      'Torque Ignition Gear',
      'Titanium Industrial Gas',
    ],
    optionsBn: [
      'Tungsten Inert Gas',
      'Thermal Iron Grid',
      'Torque Ignition Gear',
      'Titanium Industrial Gas',
    ],
    correctIndex: 0,
  },
  {
    id: 'v-mec-8',
    department: 'mechanical',
    promptEn: 'Which heat treatment process softens steel and relieves internal stress?',
    promptBn: 'কোন হিট ট্রিটমেন্ট স্টিলকে নরম করে ও অভ্যন্তরীণ স্ট্রেস কমায়?',
    optionsEn: ['Quenching', 'Annealing', 'Carburizing', 'Nitriding'],
    optionsBn: ['কোয়েঞ্চিং', 'অ্যানিলিং (Annealing)', 'কার্বুরাইজিং', 'নাইট্রাইডিং'],
    correctIndex: 1,
  },
  {
    id: 'v-mec-9',
    department: 'mechanical',
    promptEn: 'Which law defines the relationship between stress and strain within elastic limit?',
    promptBn: 'স্থিতিস্থাপক সীমার মধ্যে পীড়ন ও বিকৃতির সম্পর্ক কোন সূত্রে বলা হয়েছে?',
    optionsEn: ['Ohm’s Law', 'Hooke’s Law', 'Boyle’s Law', 'Pascal’s Law'],
    optionsBn: ['ওহমের সূত্র', 'হুকের সূত্র (Hooke’s Law)', 'বয়েলের সূত্র', 'প্যাসকেলের সূত্র'],
    correctIndex: 1,
  },
  {
    id: 'v-mec-10',
    department: 'mechanical',
    promptEn: 'A 4-stroke engine completes one power stroke every how many crankshaft revolutions?',
    promptBn: 'একটি ৪-স্ট্রোক ইঞ্জিনে কয়বার ক্র্যাঙ্কশ্যাফট ঘুরলে ১টি পাওয়ার স্ট্রোক হয়?',
    optionsEn: ['1 revolution', '2 revolutions', '4 revolutions', '6 revolutions'],
    optionsBn: ['১ বার', '২ বার', '৪ বার', '৬ বার'],
    correctIndex: 1,
  },

  // ======================= ELECTRONICS (10) =======================
  {
    id: 'v-elx-1',
    department: 'electronics',
    promptEn: 'What is the typical forward voltage drop across a silicon PN junction diode?',
    promptBn: 'একটি সিলিকন PN জাংশন ডায়োডের ফরওয়ার্ড ভোল্টেজ ড্রপ প্রায় কত?',
    optionsEn: ['0.2 V', '0.7 V', '1.8 V', '3.3 V'],
    optionsBn: ['০.২ ভোল্ট', '০.৭ ভোল্ট', '১.৮ ভোল্ট', '৩.৩ ভোল্ট'],
    correctIndex: 1,
  },
  {
    id: 'v-elx-2',
    department: 'electronics',
    promptEn: 'Which diode is specifically designed to regulate voltage in reverse breakdown?',
    promptBn: 'রিভার্স ব্রেকডাউনে ভোল্টেজ রেগুলেটর হিসেবে কোন ডায়োড ব্যবহৃত হয়?',
    optionsEn: ['LED', 'Zener Diode', 'Photodiode', 'Varactor'],
    optionsBn: ['LED', 'জেনার ডায়োড (Zener)', 'ফটোডায়োড', 'ভ্যারাক্টর'],
    correctIndex: 1,
  },
  {
    id: 'v-elx-3',
    department: 'electronics',
    promptEn: 'What are the three terminals of a Bipolar Junction Transistor (BJT)?',
    promptBn: 'একটি BJT ট্রানজিস্টরের তিনটি টার্মিনাল কী কী?',
    optionsEn: [
      'Gate, Drain, Source',
      'Emitter, Base, Collector',
      'Anode, Cathode, Grid',
      'Input, Ground, Clock',
    ],
    optionsBn: [
      'গেট, ড্রেইন, সোর্স',
      'এমিটার, বেস, কালেক্টর',
      'অ্যানোড, ক্যাথোড, গ্রিড',
      'ইনপুট, গ্রাউন্ড, ক্লক',
    ],
    correctIndex: 1,
  },
  {
    id: 'v-elx-4',
    department: 'electronics',
    promptEn: 'What is the output voltage of a classic LM7805 voltage regulator IC?',
    promptBn: 'জনপ্রিয় LM7805 ভোল্টেজ রেগুলেটর IC কত ভোল্ট আউটপুট দেয়?',
    optionsEn: ['3.3 V', '+5 V', '+12 V', '-5 V'],
    optionsBn: ['৩.৩ ভোল্ট', '+৫ ভোল্ট', '+১২ ভোল্ট', '-৫ ভোল্ট'],
    correctIndex: 1,
  },
  {
    id: 'v-elx-5',
    department: 'electronics',
    promptEn: 'A 4-band resistor with Brown–Black–Red bands equals what resistance?',
    promptBn: 'Brown–Black–Red রঙের রেজিস্টরের মান কত?',
    optionsEn: ['100 Ω', '1 kΩ', '10 kΩ', '4.7 kΩ'],
    optionsBn: ['১০০ ওহম', '১ কিলোওহম', '১০ কিলোওহম', '৪.৭ কিলোওহম'],
    correctIndex: 1,
  },
  {
    id: 'v-elx-6',
    department: 'electronics',
    promptEn: 'Which famous 8-pin IC is widely used as a timer and pulse oscillator?',
    promptBn: 'টাইমার ও পালস অসিলেটর হিসেবে সবচেয়ে জনপ্রিয় ৮-পিনের IC কোনটি?',
    optionsEn: ['IC 555', 'IC 7400', 'LM35', 'ATmega328'],
    optionsBn: ['IC 555', 'IC 7400', 'LM35', 'ATmega328'],
    correctIndex: 0,
  },
  {
    id: 'v-elx-7',
    department: 'electronics',
    promptEn: 'How many diodes are used in a full-wave Bridge Rectifier?',
    promptBn: 'একটি ফুল-ওয়েভ ব্রিজ রেক্টিফায়ারে কয়টি ডায়োড থাকে?',
    optionsEn: ['1', '2', '4', '6'],
    optionsBn: ['১টি', '২টি', '৪টি', '৬টি'],
    correctIndex: 2,
  },
  {
    id: 'v-elx-8',
    department: 'electronics',
    promptEn: 'Which lab instrument visually displays voltage waveforms over time?',
    promptBn: 'সময়ের সাথে ভোল্টেজ ওয়েভফর্ম দেখার ল্যাব যন্ত্র কোনটি?',
    optionsEn: ['Oscilloscope', 'Tachometer', 'Hygrometer', 'Barometer'],
    optionsBn: ['অসিলোস্কোপ (Oscilloscope)', 'ট্যাকোমিটার', 'হাইগ্রোমিটার', 'ব্যারোমিটার'],
    correctIndex: 0,
  },
  {
    id: 'v-elx-9',
    department: 'electronics',
    promptEn: 'In Arduino Uno, what is the standard operating logic voltage?',
    promptBn: 'Arduino Uno বোর্ডের স্ট্যান্ডার্ড অপারেটিং লজিক ভোল্টেজ কত?',
    optionsEn: ['1.8 V', '5 V', '12 V', '24 V'],
    optionsBn: ['১.৮ ভোল্ট', '৫ ভোল্ট', '১২ ভোল্ট', '২৪ ভোল্ট'],
    correctIndex: 1,
  },
  {
    id: 'v-elx-10',
    department: 'electronics',
    promptEn: 'What does PWM stand for when dimming LEDs or controlling servo speed?',
    promptBn: 'LED ডিম বা মোটর স্পিড কন্ট্রোলে PWM-এর পূর্ণরূপ কী?',
    optionsEn: [
      'Power Wire Mode',
      'Pulse Width Modulation',
      'Peak Wave Meter',
      'Phase Watt Multiplier',
    ],
    optionsBn: [
      'Power Wire Mode',
      'Pulse Width Modulation',
      'Peak Wave Meter',
      'Phase Watt Multiplier',
    ],
    correctIndex: 1,
  },

  // ======================= GENERAL BTEB (10) =======================
  {
    id: 'v-gen-1',
    department: 'general',
    promptEn: 'How many total semesters are in a BTEB Diploma-in-Engineering program?',
    promptBn: 'BTEB ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং কোর্স মোট কয় সেমিস্টারের?',
    optionsEn: ['6 Semesters', '7 Semesters', '8 Semesters', '10 Semesters'],
    optionsBn: ['৬ সেমিস্টার', '৭ সেমিস্টার', '৮ সেমিস্টার', '১০ সেমিস্টার'],
    correctIndex: 2,
  },
  {
    id: 'v-gen-2',
    department: 'general',
    promptEn: 'Under Probidhan 2022, which semester has the highest CGPA weight (20%)?',
    promptBn: 'প্রবিধান ২০২২ অনুযায়ী কোন সেমিস্টারের CGPA ওয়েট সবচেয়ে বেশি (২০%)?',
    optionsEn: ['1st Semester', '4th Semester', '6th Semester', '7th Semester'],
    optionsBn: ['১ম সেমিস্টার', '৪র্থ সেমিস্টার', '৬ষ্ঠ সেমিস্টার', '৭ম সেমিস্টার'],
    correctIndex: 3,
  },
  {
    id: 'v-gen-3',
    department: 'general',
    promptEn: 'Which semester is dedicated to Industrial Attachment in Diploma Engineering?',
    promptBn: 'ডিপ্লোমা ইঞ্জিনিয়ারিংয়ে কোন সেমিস্টারে ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট হয়?',
    optionsEn: ['5th Semester', '6th Semester', '7th Semester', '8th Semester'],
    optionsBn: ['৫ম সেমিস্টার', '৬ষ্ঠ সেমিস্টার', '৭ম সেমিস্টার', '৮ম সেমিস্টার'],
    correctIndex: 3,
  },
  {
    id: 'v-gen-4',
    department: 'general',
    promptEn: 'What is the maximum CGPA scale in Bangladesh Technical Education Board (BTEB)?',
    promptBn: 'BTEB ডিপ্লোমা পরীক্ষায় সর্বোচ্চ CGPA স্কেল কত?',
    optionsEn: ['3.50', '4.00', '5.00', '10.00'],
    optionsBn: ['৩.৫০', '৪.০০', '৫.০০', '১০.০০'],
    correctIndex: 1,
  },
  {
    id: 'v-gen-5',
    department: 'general',
    promptEn: 'Where is DUET (Dhaka University of Engineering & Technology) located?',
    promptBn: 'ডিপ্লোমা শিক্ষার্থীদের স্বপ্নের বিশ্ববিদ্যালয় DUET কোথায় অবস্থিত?',
    optionsEn: ['Tejgaon, Dhaka', 'Gazipur', 'Chattogram', 'Rajshahi'],
    optionsBn: ['তেজগাঁও, ঢাকা', 'গাজীপুর', 'চট্টগ্রাম', 'রাজশাহী'],
    correctIndex: 1,
  },
  {
    id: 'v-gen-6',
    department: 'general',
    promptEn: 'What percentage marks earn an A+ (4.00 Grade Point) under BTEB grading?',
    promptBn: 'BTEB গ্রেডিং অনুযায়ী কত % নম্বর পেলে A+ (৪.০০ পয়েন্ট) পাওয়া যায়?',
    optionsEn: ['70% or above', '75% or above', '80% or above', '90% or above'],
    optionsBn: ['৭০% বা বেশি', '৭৫% বা বেশি', '৮০% বা বেশি', '৯০% বা বেশি'],
    correctIndex: 2,
  },
  {
    id: 'v-gen-7',
    department: 'general',
    promptEn: 'What does BTEB stand for?',
    promptBn: 'BTEB-এর পূর্ণরূপ কী?',
    optionsEn: [
      'Bangladesh Technical Education Board',
      'Bangladesh Tech Engineering Bureau',
      'Board of Technical Exam Bangladesh',
      'Bengal Technical Electronics Board',
    ],
    optionsBn: [
      'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB)',
      'বাংলাদেশ টেক ইঞ্জিনিয়ারিং ব্যুরো',
      'বোর্ড অব টেকনিক্যাল এক্সাম বাংলাদেশ',
      'বেঙ্গল টেকনিক্যাল ইলেকট্রনিক্স বোর্ড',
    ],
    correctIndex: 0,
  },
  {
    id: 'v-gen-8',
    department: 'general',
    promptEn: 'What does "Referred" mean in a BTEB semester result?',
    promptBn: 'BTEB সেমিস্টার রেজাল্টে "Referred" বলতে কী বোঝায়?',
    optionsEn: [
      'Awarded scholarship',
      'Need to retake failed subject(s)',
      'Transferred campus',
      'Topped the board',
    ],
    optionsBn: [
      'বৃত্তি প্রাপ্তি',
      'অকৃতকার্য বিষয়ে পুনরায় পরীক্ষা দিতে হবে',
      'ক্যাম্পাস বদলি',
      'বোর্ড স্ট্যান্ড করা',
    ],
    correctIndex: 1,
  },
  {
    id: 'v-gen-9',
    department: 'general',
    promptEn: 'Which iconic institute in Tejgaon is the oldest Polytechnic in Bangladesh?',
    promptBn: 'তেজগাঁওয়ে অবস্থিত বাংলাদেশের সবচেয়ে প্রাচীন পলিটেকনিক ইনস্টিটিউট কোনটি?',
    optionsEn: [
      'Dhaka Polytechnic Institute',
      'Graphic Arts Institute',
      'Bogura Polytechnic Institute',
      'Sylhet Polytechnic Institute',
    ],
    optionsBn: [
      'ঢাকা পলিটেকনিক ইনস্টিটিউট',
      'গ্রাফিক আর্টস ইনস্টিটিউট',
      'বগুড়া পলিটেকনিক ইনস্টিটিউট',
      'সিলেট পলিটেকনিক ইনস্টিটিউট',
    ],
    correctIndex: 0,
  },
  {
    id: 'v-gen-10',
    department: 'general',
    promptEn: 'Which professional body registers Diploma Engineers in Bangladesh?',
    promptBn: 'বাংলাদেশে ডিপ্লোমা ইঞ্জিনিয়ারদের জাতীয় পেশাজীবী সংগঠন কোনটি?',
    optionsEn: ['IDEB', 'IEEE', 'BMA', 'BCCI'],
    optionsBn: ['আইডিইবি (IDEB)', 'IEEE', 'BMA', 'BCCI'],
    correctIndex: 0,
  },
];

const VALID_VIVA_DEPT_SET = new Set<string>(VIVA_DEPARTMENTS.map((d) => d.id));

export function isValidVivaDepartment(value: unknown): value is VivaDepartmentId {
  return typeof value === 'string' && VALID_VIVA_DEPT_SET.has(value);
}

export interface VivaAnswerRecord {
  optionIndex: number;
  answeredAt: number;
  pointsAwarded: number;
  correct: boolean;
}

export interface VivaDuelServerState {
  type: 'viva';
  matchNumber: number;
  phase: 'picking_dept' | 'question' | 'reveal' | 'finished';
  deptPicksBySocket: Record<string, VivaDepartmentId>;
  selectedDepartment: VivaDepartmentId | null;
  questions: VivaQuestion[];
  currentIndex: number;
  questionStartedAt: number;
  questionEndsAt: number;
  answersBySocket: Record<string, VivaAnswerRecord>;
  scoresBySocket: Record<string, number>;
  correctCountsBySocket: Record<string, number>;
  winnerSocketId: string | null;
  isDraw: boolean;
}

export interface VivaDuelClientView {
  type: 'viva';
  matchNumber: number;
  phase: 'picking_dept' | 'question' | 'reveal' | 'finished';
  yourDeptPick: VivaDepartmentId | null;
  strangerDeptPick: VivaDepartmentId | null;
  selectedDepartment: VivaDepartmentId | null;
  currentIndex: number;
  totalQuestions: number;
  questionStartedAt: number;
  questionEndsAt: number;
  question: {
    id: string;
    department: VivaDepartmentId;
    promptEn: string;
    promptBn: string;
    optionsEn: readonly [string, string, string, string];
    optionsBn: readonly [string, string, string, string];
  } | null;
  youAnswered: boolean;
  yourChoice: number | null;
  strangerAnswered: boolean;
  reveal: {
    correctIndex: number;
    yourChoice: number | null;
    strangerChoice: number | null;
    yourPointsEarned: number;
    strangerPointsEarned: number;
  } | null;
  score: { you: number; stranger: number };
  correctCounts: { you: number; stranger: number };
  matchStatus: 'playing' | 'won' | 'lost' | 'draw';
}

function pickVivaQuestionsForDepartment(
  dept: VivaDepartmentId,
  count: number,
  rng: () => number = Math.random,
): VivaQuestion[] {
  const pool = VIVA_QUESTION_BANK.filter((q) => q.department === dept);
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function createVivaDuelGame(
  sockA: string,
  sockB: string,
  previous?: VivaDuelServerState,
): VivaDuelServerState {
  return {
    type: 'viva',
    matchNumber: (previous?.matchNumber ?? 0) + 1,
    phase: 'picking_dept',
    deptPicksBySocket: {},
    selectedDepartment: null,
    questions: [],
    currentIndex: 0,
    questionStartedAt: 0,
    questionEndsAt: 0,
    answersBySocket: {},
    scoresBySocket: {
      [sockA]: 0,
      [sockB]: 0,
    },
    correctCountsBySocket: {
      [sockA]: 0,
      [sockB]: 0,
    },
    winnerSocketId: null,
    isDraw: false,
  };
}

export function pickVivaDepartment(
  state: VivaDuelServerState,
  socketId: string,
  dept: VivaDepartmentId,
  participants: [string, string],
  now = Date.now(),
  rng: () => number = Math.random,
): { ok: true; state: VivaDuelServerState; startedNow: boolean } | { ok: false; error: string } {
  if (state.phase !== 'picking_dept') {
    return { ok: false, error: 'Viva Duel already started.' };
  }
  if (!participants.includes(socketId)) {
    return { ok: false, error: 'Not a participant.' };
  }

  const nextPicks: Record<string, VivaDepartmentId> = {
    ...state.deptPicksBySocket,
    [socketId]: dept,
  };

  const [sockA, sockB] = participants;
  const bothPicked = Boolean(nextPicks[sockA] && nextPicks[sockB]);

  if (!bothPicked) {
    return {
      ok: true,
      startedNow: false,
      state: {
        ...state,
        deptPicksBySocket: nextPicks,
      },
    };
  }

  // If both picked the same department use it; if different, pick cleanly between the two (50/50)
  const chosenDept =
    nextPicks[sockA] === nextPicks[sockB]
      ? nextPicks[sockA]
      : rng() < 0.5
        ? nextPicks[sockA]
        : nextPicks[sockB];

  const questions = pickVivaQuestionsForDepartment(
    chosenDept,
    VIVA_QUESTIONS_PER_MATCH,
    rng,
  );

  return {
    ok: true,
    startedNow: true,
    state: {
      ...state,
      phase: 'question',
      deptPicksBySocket: nextPicks,
      selectedDepartment: chosenDept,
      questions,
      currentIndex: 0,
      questionStartedAt: now,
      questionEndsAt: now + VIVA_QUESTION_DURATION_MS,
      answersBySocket: {},
    },
  };
}

export function applyVivaAnswer(
  state: VivaDuelServerState,
  socketId: string,
  optionIndex: number,
  participants: [string, string],
  now = Date.now(),
): { ok: true; state: VivaDuelServerState; revealNow: boolean } | { ok: false; error: string } {
  if (state.phase !== 'question') {
    return { ok: false, error: 'Not accepting answers right now.' };
  }
  if (!participants.includes(socketId)) {
    return { ok: false, error: 'Not a participant.' };
  }
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
    return { ok: false, error: 'Invalid option index.' };
  }
  if (socketId in state.answersBySocket) {
    return { ok: false, error: 'Already answered this question.' };
  }

  const q = state.questions[state.currentIndex];
  if (!q) {
    return { ok: false, error: 'No active question.' };
  }

  const correct = optionIndex === q.correctIndex;
  const remainingMs = Math.max(0, state.questionEndsAt - now);
  // Rapid-fire speed points: 10 base + up to 10 speed bonus (max 20 pts/question)
  const pointsAwarded = correct ? 10 + Math.ceil(remainingMs / 1000) : 0;

  const nextAnswers: Record<string, VivaAnswerRecord> = {
    ...state.answersBySocket,
    [socketId]: {
      optionIndex,
      answeredAt: now,
      pointsAwarded,
      correct,
    },
  };

  const nextScores = { ...state.scoresBySocket };
  const nextCorrect = { ...state.correctCountsBySocket };
  if (correct) {
    nextScores[socketId] = (nextScores[socketId] ?? 0) + pointsAwarded;
    nextCorrect[socketId] = (nextCorrect[socketId] ?? 0) + 1;
  }

  const [sockA, sockB] = participants;
  const bothAnswered = sockA in nextAnswers && sockB in nextAnswers;

  return {
    ok: true,
    revealNow: bothAnswered,
    state: {
      ...state,
      phase: bothAnswered ? 'reveal' : 'question',
      answersBySocket: nextAnswers,
      scoresBySocket: nextScores,
      correctCountsBySocket: nextCorrect,
    },
  };
}

export function resolveVivaQuestionTimeout(
  state: VivaDuelServerState,
): { changed: boolean; state: VivaDuelServerState } {
  if (state.phase !== 'question') {
    return { changed: false, state };
  }
  return {
    changed: true,
    state: {
      ...state,
      phase: 'reveal',
    },
  };
}

export function advanceVivaQuestion(
  state: VivaDuelServerState,
  participants: [string, string],
  now = Date.now(),
): { state: VivaDuelServerState; finishedNow: boolean } {
  if (state.phase === 'finished') {
    return { state, finishedNow: false };
  }

  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.questions.length) {
    const [sockA, sockB] = participants;
    const scoreA = state.scoresBySocket[sockA] ?? 0;
    const scoreB = state.scoresBySocket[sockB] ?? 0;
    let winnerSocketId: string | null = null;
    let isDraw = false;
    if (scoreA > scoreB) winnerSocketId = sockA;
    else if (scoreB > scoreA) winnerSocketId = sockB;
    else isDraw = true;

    return {
      finishedNow: true,
      state: {
        ...state,
        phase: 'finished',
        winnerSocketId,
        isDraw,
      },
    };
  }

  return {
    finishedNow: false,
    state: {
      ...state,
      phase: 'question',
      currentIndex: nextIndex,
      questionStartedAt: now,
      questionEndsAt: now + VIVA_QUESTION_DURATION_MS,
      answersBySocket: {},
    },
  };
}

export function serializeVivaDuelForSocket(
  state: VivaDuelServerState,
  socketId: string,
  peerSocketId: string,
): VivaDuelClientView {
  const current =
    state.phase === 'question' || state.phase === 'reveal'
      ? (state.questions[state.currentIndex] ?? null)
      : null;

  const yourAns = state.answersBySocket[socketId] ?? null;
  const peerAns = state.answersBySocket[peerSocketId] ?? null;

  let matchStatus: VivaDuelClientView['matchStatus'] = 'playing';
  if (state.phase === 'finished') {
    if (state.winnerSocketId === socketId) matchStatus = 'won';
    else if (state.winnerSocketId === peerSocketId) matchStatus = 'lost';
    else matchStatus = 'draw';
  }

  return {
    type: 'viva',
    matchNumber: state.matchNumber,
    phase: state.phase,
    yourDeptPick: state.deptPicksBySocket[socketId] ?? null,
    strangerDeptPick: state.deptPicksBySocket[peerSocketId] ?? null,
    selectedDepartment: state.selectedDepartment,
    currentIndex: state.currentIndex,
    totalQuestions: state.questions.length || VIVA_QUESTIONS_PER_MATCH,
    questionStartedAt: state.questionStartedAt,
    questionEndsAt: state.questionEndsAt,
    question: current
      ? {
          id: current.id,
          department: current.department,
          promptEn: current.promptEn,
          promptBn: current.promptBn,
          optionsEn: current.optionsEn,
          optionsBn: current.optionsBn,
        }
      : null,
    youAnswered: yourAns !== null,
    yourChoice: yourAns ? yourAns.optionIndex : null,
    strangerAnswered: peerAns !== null,
    // Strictly double-blind: never leak correctIndex or partner's pick during active question!
    reveal:
      state.phase === 'reveal' && current
        ? {
            correctIndex: current.correctIndex,
            yourChoice: yourAns ? yourAns.optionIndex : null,
            strangerChoice: peerAns ? peerAns.optionIndex : null,
            yourPointsEarned: yourAns ? yourAns.pointsAwarded : 0,
            strangerPointsEarned: peerAns ? peerAns.pointsAwarded : 0,
          }
        : null,
    score: {
      you: state.scoresBySocket[socketId] ?? 0,
      stranger: state.scoresBySocket[peerSocketId] ?? 0,
    },
    correctCounts: {
      you: state.correctCountsBySocket[socketId] ?? 0,
      stranger: state.correctCountsBySocket[peerSocketId] ?? 0,
    },
    matchStatus,
  };
}
