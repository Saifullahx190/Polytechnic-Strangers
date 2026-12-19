export interface IcebreakerPrompt {
  id: string;
  category: string;
  text: string;
}

export const POLYTECHNIC_ICEBREAKERS: readonly IcebreakerPrompt[] = [
  {
    id: 'ib-shift',
    category: 'Campus Debate',
    text: '1st Shift vs 2nd Shift — কোনটা সেরা?',
  },
  {
    id: 'ib-future',
    category: 'Career Path',
    text: 'ডিপ্লোমা শেষে DUET, জব নাকি ফ্রিল্যান্সিং?',
  },
  {
    id: 'ib-lab',
    category: 'Lab Story',
    text: 'ল্যাবে ঘটে যাওয়া সবচেয়ে মজার ঘটনা কী?',
  },
  {
    id: 'ib-hard-sub',
    category: 'Semester Talk',
    text: 'সবচেয়ে কঠিন সাবজেক্ট কোনটা ছিল?',
  },
  {
    id: 'ib-adda',
    category: 'Campus Adda',
    text: 'ক্যাম্পাসের সেরা আড্ডার জায়গা কোথায়?',
  },
  {
    id: 'ib-viva',
    category: 'Practical Viva',
    text: 'প্র্যাকটিক্যাল ভাইভায় স্যারের সবচেয়ে অদ্ভুত প্রশ্ন কী ছিল?',
  },
  {
    id: 'ib-canteen',
    category: 'Food & Tea',
    text: 'ক্যাম্পাসের মামার দোকানের কোন খাবারটা সবচেয়ে প্রিয়?',
  },
  {
    id: 'ib-night-prep',
    category: 'Board Exam',
    text: 'বোর্ড পরীক্ষার আগের রাতে সিলেবাস শেষ করার রেকর্ড কত ঘণ্টার?',
  },
  {
    id: 'ib-workshop',
    category: 'Workshop Life',
    text: 'Workshop-এ প্রথম দিন কোন টুল বা মেশিন দেখে সবচেয়ে ভয় লেগেছিল?',
  },
  {
    id: 'ib-project',
    category: 'Final Project',
    text: 'তোমার ডিপার্টমেন্টের ড্রিম প্রজেক্ট কী যেটা বানাতে চাও?',
  },
  {
    id: 'ib-mess',
    category: 'Hostel & Mess',
    text: 'হোস্টেল/মেস লাইফ নাকি বাসা থেকে যাতায়াত — কোনটার মজা বেশি?',
  },
  {
    id: 'ib-attendance',
    category: 'Class Routine',
    text: 'প্রক্সি দিয়ে ধরা পড়ার কোনো গল্প আছে নাকি একদম রেগুলার স্টুডেন্ট?',
  },
  {
    id: 'ib-skill',
    category: 'Skill Up',
    text: 'এখন ক্লাসের বাইরে কোন স্কিলটা শিখছো (Coding, CAD, PLC, Design)?',
  },
  {
    id: 'ib-memory',
    category: 'Best Memory',
    text: 'পলিটেকনিক লাইফের কোন স্মৃতিটা কখনো ভুলবে না?',
  },
];

export function pickNextIcebreaker(
  usedIds: Set<string>,
  randomFn: () => number = Math.random,
): IcebreakerPrompt {
  let candidates = POLYTECHNIC_ICEBREAKERS.filter((p) => !usedIds.has(p.id));
  if (candidates.length === 0) {
    usedIds.clear();
    candidates = [...POLYTECHNIC_ICEBREAKERS];
  }
  const index = Math.floor(randomFn() * candidates.length);
  const chosen = candidates[index] ?? POLYTECHNIC_ICEBREAKERS[0];
  usedIds.add(chosen.id);
  return chosen;
}
