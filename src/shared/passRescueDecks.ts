/**
 * Curated Bilingual (বাংলা + English) BTEB Core Rescue Decks &
 * Gentle 5-Question Weak-Spot Diagnostics for the 5 most commonly failed
 * Bangladesh Polytechnic subject tracks.
 *
 * Strictly lazy-loaded via BtebPassRescueTab so initial app bundle stays minimal.
 */

import type { RescueTrackId } from './passRescue.ts';

export interface RescueFlashcard {
  id: string;
  trackId: RescueTrackId;
  codeHint: string;
  tagEn: string;
  tagBn: string;
  frontEn: string;
  frontBn: string;
  backEn: string;
  backBn: string;
  tipEn: string;
  tipBn: string;
}

export interface RescueDiagnosticOption {
  id: 'a' | 'b' | 'c' | 'd';
  textEn: string;
  textBn: string;
}

export interface RescueDiagnosticQuestion {
  id: string;
  trackId: RescueTrackId;
  questionEn: string;
  questionBn: string;
  options: readonly RescueDiagnosticOption[];
  correctOptionId: 'a' | 'b' | 'c' | 'd';
  hintEn: string;
  hintBn: string;
}

export const RESCUE_FLASHCARDS: readonly RescueFlashcard[] = [
  // ============================
  // 1. MATHEMATICS (25911/25921/25931)
  // ============================
  {
    id: 'math_01',
    trackId: 'math',
    codeHint: '25921 / 25911',
    tagEn: 'Calculus · Derivative',
    tagBn: 'ক্যালকুলাস · অন্তরীকরণ',
    frontEn: 'What is d/dx (xⁿ) and d/dx (sin x)?',
    frontBn: 'd/dx (xⁿ) এবং d/dx (sin x) এর সূত্র কী?',
    backEn: 'd/dx (xⁿ) = n·xⁿ⁻¹   |   d/dx (sin x) = cos x',
    backBn: 'd/dx (xⁿ) = n·xⁿ⁻¹   |   d/dx (sin x) = cos x',
    tipEn: 'Power drops in front and reduces by 1. Appears in almost every BTEB Ati-Songkhipto!',
    tipBn: 'পাওয়ার সামনে এনে পাওয়ার থেকে ১ বিয়োগ করো। প্রায় প্রতিটি বোর্ড পরীক্ষার অতি সংক্ষিপ্তে আসে!',
  },
  {
    id: 'math_02',
    trackId: 'math',
    codeHint: '25921',
    tagEn: 'Calculus · Integration',
    tagBn: 'ক্যালকুলাস · সমাকলন',
    frontEn: 'What is ∫ xⁿ dx (where n ≠ -1) and ∫ (1/x) dx?',
    frontBn: '∫ xⁿ dx (n ≠ -1) এবং ∫ (1/x) dx এর মান কত?',
    backEn: '∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C   |   ∫ (1/x) dx = ln|x| + C',
    backBn: '∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C   |   ∫ (1/x) dx = ln|x| + C',
    tipEn: 'Never forget "+ C" in indefinite integrals—BTEB examiners deduct 0.5–1 mark for missing C!',
    tipBn: 'অনির্দিষ্ট সমাকলনে শেষে "+ C" দিতে ভুলো না—না দিলে পরীক্ষক নম্বর কেটে নেন!',
  },
  {
    id: 'math_03',
    trackId: 'math',
    codeHint: '25911',
    tagEn: 'Matrix · Determinant',
    tagBn: 'ম্যাট্রিক্স · নির্ণায়ক',
    frontEn: 'How do you find the determinant of a 2×2 matrix [[a, b], [c, d]] and when is it singular?',
    frontBn: '২×২ ম্যাট্রিক্স [[a, b], [c, d]]-এর নির্ণায়ক (Determinant) কত এবং কখন এটি Singular হয়?',
    backEn: 'det(A) = (a·d) - (b·c). A matrix is Singular when det(A) = 0 (no inverse exists).',
    backBn: 'det(A) = (a·d) - (b·c)। যখন det(A) = 0 হয় তখন ম্যাট্রিক্সটি Singular (বিপরীত ম্যাট্রিক্স নেই)।',
    tipEn: 'Multiply main diagonal (top-left × bottom-right) minus the other diagonal.',
    tipBn: 'প্রধান কর্ণের গুণফল (a×d) থেকে অপর কর্ণের গুণফল (b×c) বিয়োগ করো।',
  },
  {
    id: 'math_04',
    trackId: 'math',
    codeHint: '25911',
    tagEn: 'Trigonometry · Identities',
    tagBn: 'ত্রিকোণমিতি · অভেদ',
    frontEn: 'State the 3 fundamental Pythagorean & double-angle identities: sin²θ + cos²θ and sin(2θ).',
    frontBn: 'মৌলিক অভেদ sin²θ + cos²θ এবং sin(2θ) এর সূত্র কী?',
    backEn: 'sin²θ + cos²θ = 1  |  1 + tan²θ = sec²θ  |  sin(2θ) = 2·sinθ·cosθ',
    backBn: 'sin²θ + cos²θ = 1  |  1 + tan²θ = sec²θ  |  sin(2θ) = 2·sinθ·cosθ',
    tipEn: 'Writing the formula first earns partial step marks even if later algebra gets messy.',
    tipBn: 'অঙ্কের শুরুতে সঠিক সূত্রটি লিখলেই স্টেপ মার্কস পাওয়া যায়।',
  },
  {
    id: 'math_05',
    trackId: 'math',
    codeHint: '25921 / 25931',
    tagEn: 'Vectors · Dot & Cross',
    tagBn: 'ভেক্টর · ডট ও ক্রস গুণন',
    frontEn: 'When are two non-zero vectors A and B perpendicular (লম্ব) vs parallel (সমান্তরাল)?',
    frontBn: 'দুটি ভেক্টর A ও B কখন পরস্পর লম্ব (Perpendicular) এবং কখন সমান্তরাল (Parallel) হয়?',
    backEn: 'Perpendicular: A · B = 0 (cos 90° = 0)  |  Parallel: A × B = 0 (sin 0° = 0)',
    backBn: 'লম্ব হলে: A · B = 0 (ডট গুণফল শূন্য)  |  সমান্তরাল হলে: A × B = 0 (ক্রস গুণফল শূন্য)',
    tipEn: 'Guaranteed 2–4 mark BTEB short question! Remember: Dot = 0 → 90° (লম্ব).',
    tipBn: 'বোর্ডে ২–৪ নম্বরের খুব কমন প্রশ্ন! মনে রাখো: ডট = ০ মানে লম্ব (৯০°)।',
  },
  {
    id: 'math_06',
    trackId: 'math',
    codeHint: '25921',
    tagEn: 'Calculus · Standard Limit',
    tagBn: 'ক্যালকুলাস · লিমিট',
    frontEn: 'What is lim(x → 0) [sin(x) / x] and lim(x → 0) [(eˣ - 1) / x]?',
    frontBn: 'lim(x → 0) [sin(x) / x] এবং lim(x → 0) [(eˣ - 1) / x] এর মান কত?',
    backEn: 'Both equal 1. For sin(kx)/x as x → 0, the answer is simply k.',
    backBn: 'উভয়ের মানই 1। আর sin(kx)/x এর লিমিট সরাসরি k হয়।',
    tipEn: 'Make sure the angle inside sin(kx) matches the denominator (multiply & divide by k).',
    tipBn: 'sin(kx) থাকলে হরেও kx বানাতে উপরে-নিচে k দিয়ে গুণ করো—উত্তর সরাসরি k!',
  },

  // ============================
  // 2. PHYSICS (25912/25922)
  // ============================
  {
    id: 'phys_01',
    trackId: 'physics',
    codeHint: '25912',
    tagEn: 'Mechanics · Newton & SI',
    tagBn: 'বলবিদ্যা · নিউটন ও একক',
    frontEn: 'Write Newton’s 2nd Law, the SI unit of Force, Work, and Power.',
    frontBn: 'নিউটনের ২য় সূত্র এবং বল (Force), কাজ (Work) ও ক্ষমতার (Power) এসআই একক কী?',
    backEn: 'F = m·a | Force: Newton (N = kg·m/s²) | Work/Energy: Joule (J = N·m) | Power: Watt (W = J/s)',
    backBn: 'F = m·a | বল: নিউটন (N) | কাজ/শক্তি: জুল (J) | ক্ষমতা: ওয়াট (W = J/s)',
    tipEn: 'Always write the SI unit beside every numeric answer—missing units lose 1 mark!',
    tipBn: 'প্রতিটি গাণিতিক উত্তরের পাশে এসআই একক লিখতে ভুলো না, একক না লিখলে নম্বর কাটা যায়।',
  },
  {
    id: 'phys_02',
    trackId: 'physics',
    codeHint: '25912',
    tagEn: 'Mechanics · Equations of Motion',
    tagBn: 'বলবিদ্যা · গতির সমীকরণ',
    frontEn: 'Recall the 3 kinematic equations for uniform acceleration (u, v, a, t, s).',
    frontBn: 'সমত্বরণে চলমান বস্তুর গতির ৩টি মূল সমীকরণ লেখো।',
    backEn: '1) v = u + at   2) s = ut + ½at²   3) v² = u² + 2as',
    backBn: '১) v = u + at   ২) s = ut + ½at²   ৩) v² = u² + 2as',
    tipEn: 'Starting from rest means u = 0; coming to a stop means v = 0; free fall uses a = g = 9.8 m/s².',
    tipBn: 'স্থির অবস্থা থেকে যাত্রা করলে u = 0, থেমে গেলে v = 0, আর মুক্তভাবে পড়লে a = g = 9.8 m/s²।',
  },
  {
    id: 'phys_03',
    trackId: 'physics',
    codeHint: '25922',
    tagEn: 'Optics · Lens & Snell',
    tagBn: 'আলোকবিজ্ঞান · লেন্স ও স্নেল',
    frontEn: 'State the Thin Lens Formula and Power of a Lens (with unit).',
    frontBn: 'লেন্সের সাধারণ সমীকরণ এবং লেন্সের ক্ষমতার (Power) সূত্র ও একক কী?',
    backEn: '1/f = 1/v - 1/u (or 1/u + 1/v = 1/f in Real-is-Positive convention) | P = 1 / f(meters), unit: Dioptre (D)',
    backBn: '1/v + 1/u = 1/f (বাস্তব ধনাত্মক প্রথায়) | ক্ষমতা P = 1 / f (মিটারে), একক: ডায়প্টার (D)',
    tipEn: 'Convert focal length from cm to meters (f/100) before computing Power P = 100 / f(cm)!',
    tipBn: 'ফোকাস দূরত্ব সেমি-তে দেওয়া থাকলে P = 100 / f(cm) ব্যবহার করলে ভুল হবে না!',
  },
  {
    id: 'phys_04',
    trackId: 'physics',
    codeHint: '25922',
    tagEn: 'Electricity · Joule & Ohm',
    tagBn: 'তড়িৎ · জুল ও ওহম',
    frontEn: 'State Joule’s Law of Heating and Electrical Energy in kWh (Board of Trade Unit).',
    frontBn: 'তড়িৎ প্রবাহের তাপীয় ক্রিয়া (জুলের সূত্র) এবং ১ ইউনিট (kWh) বিদ্যুতের সূত্র কী?',
    backEn: 'H = I²·R·t (Joules) = I²Rt / 4.2 (Cal)  |  1 Unit = 1 kWh = (Watt × Hours) / 1000',
    backBn: 'H = I²·R·t জুল  |  ১ ইউনিট (kWh) = (মোট ওয়াট × ঘণ্টা) / ১০০০',
    tipEn: 'Electricity bill math (kWh × Taka/unit) is one of the easiest 4-mark problems in Physics-2!',
    tipBn: 'বিদ্যুৎ বিল বের করার অঙ্ক ফিজিক্স-২ এর সবচেয়ে সহজ ৪ নম্বরের প্রশ্ন—অবশ্যই অনুশীলন করো!',
  },
  {
    id: 'phys_05',
    trackId: 'physics',
    codeHint: '25912',
    tagEn: 'Waves · Velocity & SHM',
    tagBn: 'তরঙ্গ · বেগ ও পর্যায়কাল',
    frontEn: 'Relate wave velocity (v), frequency (f), wavelength (λ), and time period (T).',
    frontBn: 'তরঙ্গ বেগ (v), কম্পাঙ্ক (f), তরঙ্গদৈর্ঘ্য (λ) ও পর্যায়কালের (T) সম্পর্ক কী?',
    backEn: 'v = f · λ   |   f = 1 / T   |   Simple pendulum: T = 2π √(L / g)',
    backBn: 'v = f · λ   |   f = 1 / T   |   সরল দোলক: T = 2π √(L / g)',
    tipEn: 'Unit of frequency f is Hertz (Hz = s⁻¹). Check if wavelength is in cm or m before multiplying.',
    tipBn: 'কম্পাঙ্কের একক হার্জ (Hz)। গুণ করার আগে তরঙ্গদৈর্ঘ্য মিটারে আছে কিনা দেখে নাও।',
  },
  {
    id: 'phys_06',
    trackId: 'physics',
    codeHint: '25912 / 25922',
    tagEn: 'Heat · Gas Laws',
    tagBn: 'তাপ · গ্যাসের সূত্র',
    frontEn: 'Write the Ideal Gas Equation and Celsius-to-Kelvin conversion.',
    frontBn: 'আদর্শ গ্যাস সমীকরণ এবং সেলসিয়াস থেকে কেলভিন রূপান্তরের সূত্র লেখো।',
    backEn: 'P·V = n·R·T  (Combined: P₁V₁/T₁ = P₂V₂/T₂)   |   T(K) = °C + 273',
    backBn: 'P·V = n·R·T  (সমন্বিত: P₁V₁/T₁ = P₂V₂/T₂)   |   T(K) = °C + 273',
    tipEn: 'ALWAYS convert temperature from °C to Kelvin (+273) in gas law problems!',
    tipBn: 'গ্যাসের অঙ্কে তাপমাত্রা সবসময় °C থেকে +273 যোগ করে কেলভিনে (K) নিতে হয়!',
  },

  // ============================
  // 3. PROGRAMMING ESSENTIALS (28521/28531/66631)
  // ============================
  {
    id: 'prog_01',
    trackId: 'programming',
    codeHint: '28521 / 28531',
    tagEn: 'Loops · Dry-Run Trace',
    tagBn: 'লুপ · ড্রাই-রান ট্রেসিং',
    frontEn: 'How many times does `for (int i = 0; i < 5; i++)` run, and what is `i` after the loop ends?',
    frontBn: '`for (int i = 0; i < 5; i++)` লুপটি কতবার ঘুরবে এবং লুপ শেষে `i` এর মান কত হবে?',
    backEn: 'Runs 5 times (i = 0, 1, 2, 3, 4). Loop stops when i becomes 5 (since 5 < 5 is false).',
    backBn: 'লুপটি ৫ বার ঘুরবে (i = 0, 1, 2, 3, 4)। i = 5 হলে শর্ত মিথ্যা হয় এবং লুপ থামে।',
    tipEn: 'Always make a tiny 2-column trace table (Step | Value) in rough space—zero silly mistakes!',
    tipBn: 'খাতার রাফে ছোট করে টেবিল বানিয়ে মান বসাও—ড্রাই-রানে আর কখনো ভুল হবে না!',
  },
  {
    id: 'prog_02',
    trackId: 'programming',
    codeHint: '28521',
    tagEn: 'Operators · = vs == & %',
    tagBn: 'অপারেটর · = বনাম == ও %',
    frontEn: 'What is the difference between `=` and `==`, and what does `n % 2 == 0` check?',
    frontBn: '`=` এবং `==` এর পার্থক্য কী? আর `n % 2 == 0` দিয়ে কী যাচাই করা হয়?',
    backEn: '`=` assigns a value; `==` compares equality. `n % 2 == 0` checks if `n` is Even (জোড় সংখ্যা) via remainder 0.',
    backBn: '`=` মান বসায় (Assignment); `==` সমান কিনা যাচাই করে। `n % 2 == 0` মানে ভাগশেষ ০ অর্থাৎ সংখ্যাটি জোড় (Even)।',
    tipEn: 'Even/Odd, Leap Year, and Sum of 1..N are the top 3 BTEB Programming board questions!',
    tipBn: 'জোড়-বিজোড়, লিপ ইয়ার এবং ১ থেকে N এর যোগফল—বোর্ডের সবচেয়ে কমন ৩টি প্রোগ্রাম!',
  },
  {
    id: 'prog_03',
    trackId: 'programming',
    codeHint: '28521 / 28531',
    tagEn: 'Arrays · 0-Based Indexing',
    tagBn: 'অ্যারে · ০-ভিত্তিক ইনডেক্স',
    frontEn: 'In `int a[5] = {10, 20, 30, 40, 50};`, what is `a[0]` and what is the last valid index?',
    frontBn: '`int a[5] = {10, 20, 30, 40, 50};` অ্যারেতে `a[0]` এর মান কত এবং শেষ বৈধ ইনডেক্স কোনটি?',
    backEn: 'a[0] = 10 (first element). Last valid index is 4 (size - 1 → a[4] = 50). Accessing a[5] is out-of-bounds!',
    backBn: 'a[0] = 10 (প্রথম উপাদান)। শেষ ইনডেক্স ৪ (সাইজ - ১, অর্থাৎ a[4] = 50)। a[5] অবৈধ!',
    tipEn: 'Array index always starts at 0 and ends at N - 1 in C, Python, Java, and JS.',
    tipBn: 'C, Python বা Java—সব ভাষাতেই অ্যারের ইনডেক্স ০ থেকে শুরু হয়ে N - 1 এ শেষ হয়।',
  },
  {
    id: 'prog_04',
    trackId: 'programming',
    codeHint: '28521',
    tagEn: 'Python · range() & Indentation',
    tagBn: 'পাইথন · range() ও ইনডেন্টেশন',
    frontEn: 'What numbers does Python `range(1, 6)` generate, and why does `return` differ from `print`?',
    frontBn: 'Python-এ `range(1, 6)` কোন কোন সংখ্যা দেয়? আর ফাংশনে `return` ও `print` এর পার্থক্য কী?',
    backEn: '`range(1, 6)` gives 1, 2, 3, 4, 5 (stop value 6 is excluded). `print` only displays; `return` sends the value back to the caller.',
    backBn: '`range(1, 6)` দেয় 1, 2, 3, 4, 5 (শেষ সংখ্যা ৬ বাদ থাকে)। `print` শুধু স্ক্রিনে দেখায়, `return` মানটি ফাংশন থেকে ফেরত পাঠায়।',
    tipEn: 'To sum 1 to N in Python, use `range(1, n + 1)` so `n` itself is included!',
    tipBn: '১ থেকে n পর্যন্ত যোগ করতে চাইলে অবশ্যই `range(1, n + 1)` লিখতে হবে!',
  },
  {
    id: 'prog_05',
    trackId: 'programming',
    codeHint: '28531 / 28541',
    tagEn: 'Functions · Recursion Base Case',
    tagBn: 'ফাংশন · রিকার্সন বেস কেস',
    frontEn: 'What are the 2 required parts of a recursive factorial function `fact(n)`?',
    frontBn: 'রিকার্সিভ ফ্যাক্টরিয়াল ফাংশন `fact(n)` এর ২টি অপরিহার্য অংশ কী কী?',
    backEn: '1) Base case: if (n <= 1) return 1; (stops infinite loop)  2) Recursive step: return n * fact(n - 1);',
    backBn: '১) বেস কেস: if (n <= 1) return 1; (না হলে ইনফিনিট লুপ হবে)  ২) রিকার্সিভ কল: return n * fact(n - 1);',
    tipEn: 'Forgetting the base case causes Stack Overflow—always write `if (n <= 1) return 1;` first!',
    tipBn: 'প্রথমেই `if (n <= 1) return 1;` লিখে ফেললে রিকার্সন প্রোগ্রাম আর কখনো আটকাবে না।',
  },
  {
    id: 'prog_06',
    trackId: 'programming',
    codeHint: '28521',
    tagEn: 'Loops · while vs do-while',
    tagBn: 'লুপ · while বনাম do-while',
    frontEn: 'What is the core difference between a `while` loop and a `do-while` loop in C?',
    frontBn: 'C প্রোগ্রামিংয়ে `while` এবং `do-while` লুপের মূল পার্থক্য কী?',
    backEn: '`while` is entry-controlled (may run 0 times if false). `do-while` is exit-controlled (always runs at least 1 time).',
    backBn: '`while` শুরুতে শর্ত যাচাই করে (০ বারও চলতে পারে)। `do-while` শেষে শর্ত যাচাই করে (অন্তত ১ বার চলবেই)।',
    tipEn: 'Super frequent 2-mark Short Question! Don’t forget the semicolon `;` after `while(cond);` in do-while.',
    tipBn: 'বোর্ডে ২ নম্বরের খুবই কমন প্রশ্ন! `do-while` এর শেষে সেমিকোলন `;` দিতে ভুলো না।',
  },

  // ============================
  // 4. BASIC ELECTRICITY & DIGITAL ELECTRONICS (26711/26811/26831)
  // ============================
  {
    id: 'elec_01',
    trackId: 'electricity_digital',
    codeHint: '26711',
    tagEn: 'Circuits · Ohm & Power',
    tagBn: 'সার্কিট · ওহম ও পাওয়ার',
    frontEn: 'Write Ohm’s Law and the 3 formulas for DC Electrical Power (P).',
    frontBn: 'ওহমের সূত্র এবং ডিসি ইলেকট্রিক্যাল পাওয়ারের (P) ৩টি সূত্র লেখো।',
    backEn: 'V = I · R   |   P = V · I = I² · R = V² / R  (Unit: Watt)',
    backBn: 'V = I · R   |   P = V · I = I² · R = V² / R  (একক: ওয়াট)',
    tipEn: 'Draw the VIR triangle: cover the letter you want to find (V = I×R, I = V/R, R = V/I).',
    tipBn: 'VIR ত্রিভুজ মনে রাখো—যেটা বের করতে চাও সেটা ঢেকে ধরলেই সূত্র পেয়ে যাবে!',
  },
  {
    id: 'elec_02',
    trackId: 'electricity_digital',
    codeHint: '26711',
    tagEn: 'Circuits · Series vs Parallel',
    tagBn: 'সার্কিট · সিরিজ বনাম প্যারালাল',
    frontEn: 'How do equivalent resistance (Req), Current (I), and Voltage (V) behave in Series vs Parallel?',
    frontBn: 'সিরিজ ও প্যারালাল সার্কিটে তুল্য রোধ (Req), কারেন্ট ও ভোল্টেজ কীভাবে কাজ করে?',
    backEn: 'Series: Req = R₁ + R₂ (Same I, V divides) | Parallel: 1/Req = 1/R₁ + 1/R₂ or (R₁·R₂)/(R₁+R₂) (Same V, I divides)',
    backBn: 'সিরিজ: Req = R₁ + R₂ (কারেন্ট সমান, ভোল্টেজ ভাগ হয়) | প্যারালাল: Req = (R₁·R₂)/(R₁+R₂) (ভোল্টেজ সমান, কারেন্ট ভাগ হয়)',
    tipEn: 'For 2 identical resistors R in parallel, Req is simply R / 2 (e.g., two 10Ω in parallel = 5Ω)!',
    tipBn: 'সমান মানের দুটি রোধ প্যারালালে থাকলে তুল্য রোধ ঠিক অর্ধেক (R/2) হয়!',
  },
  {
    id: 'elec_03',
    trackId: 'electricity_digital',
    codeHint: '26711',
    tagEn: 'Circuits · Kirchhoff Laws',
    tagBn: 'সার্কিট · কার্শফের সূত্র',
    frontEn: 'State Kirchhoff’s Current Law (KCL) and Voltage Law (KVL).',
    frontBn: 'কার্শফের কারেন্ট সূত্র (KCL) ও ভোল্টেজ সূত্র (KVL) কী?',
    backEn: 'KCL (Node): ΣI_in = ΣI_out (algebraic sum of currents at a node is 0). KVL (Loop): ΣV = 0 around any closed loop.',
    backBn: 'KCL (নোড): কোনো বিন্দুতে আগত কারেন্ট = নির্গত কারেন্ট (ΣI = 0)। KVL (লুপ): যেকোনো বদ্ধ লুপে মোট ভোল্টেজের বীজগাণিতিক যোগফল শূন্য (ΣV = 0)।',
    tipEn: 'KCL = conservation of Charge; KVL = conservation of Energy.',
    tipBn: 'KCL হলো চার্জের নিত্যতা, আর KVL হলো শক্তির নিত্যতার সূত্র।',
  },
  {
    id: 'elec_04',
    trackId: 'electricity_digital',
    codeHint: '26811 / 26831',
    tagEn: 'Digital · Logic Gates',
    tagBn: 'ডিজিটাল · লজিক গেট',
    frontEn: 'Which two gates are Universal Gates, and when does an XOR gate output 1?',
    frontBn: 'কোন দুটি গেটকে ইউনিভার্সাল (সর্বজনীন) গেট বলা হয়? আর XOR গেট কখন 1 আউটপুট দেয়?',
    backEn: 'Universal Gates: NAND & NOR (can build any logic circuit). XOR (A ⊕ B) outputs 1 when inputs are DIFFERENT (0,1 or 1,0).',
    backBn: 'ইউনিভার্সাল গেট: NAND এবং NOR। XOR গেটের দুটি ইনপুট ভিন্ন (0,1 বা 1,0) হলে আউটপুট 1 হয়।',
    tipEn: 'Memorize NAND & NOR truth tables—they show up in almost every Digital Electronics exam!',
    tipBn: 'NAND ও NOR গেটের ট্রুথ টেবিল আর প্রতীক এঁকে প্র্যাকটিস করো—প্রতি পরীক্ষাতেই থাকে!',
  },
  {
    id: 'elec_05',
    trackId: 'electricity_digital',
    codeHint: '26831',
    tagEn: 'Digital · De Morgan’s Laws',
    tagBn: 'ডিজিটাল · ডি-মর্গানের উপপাদ্য',
    frontEn: 'State both of De Morgan’s Theorems in Boolean Algebra.',
    frontBn: 'বুলিয়ান অ্যালজেব্রায় ডি-মর্গানের দুটি উপপাদ্য লেখো।',
    backEn: '1) (A + B)\' = A\' · B\'    2) (A · B)\' = A\' + B\'  ("Break the bar, change the sign")',
    backBn: '১) (A + B)\' = A\' · B\'    ২) (A · B)\' = A\' + B\'  ("উপরের বার ভেঙে চিহ্ন উল্টে দাও")',
    tipEn: 'Mnemonic: "Break the line, change the sign" (+ turns to ·, · turns to +).',
    tipBn: 'মনে রাখার কৌশল: উপরের বার (Line) ভেঙে দাও, আর চিহ্ন (+ ↔ ·) বদলে দাও!',
  },
  {
    id: 'elec_06',
    trackId: 'electricity_digital',
    codeHint: '26831',
    tagEn: 'Digital · Binary & K-Map',
    tagBn: 'ডিজিটাল · বাইনারি ও কে-ম্যাপ',
    frontEn: 'Convert Decimal 13 to Binary, and state valid K-Map group sizes.',
    frontBn: 'ডেসিমেল 13 কে বাইনারিতে রূপান্তর করো এবং K-Map-এ বৈধ গ্রুপের আকারগুলো কী কী?',
    backEn: '13 = 8 + 4 + 0 + 1 = (1101)₂. Valid K-Map group sizes are powers of 2: 1, 2, 4, 8, 16 (never 3 or 6!).',
    backBn: '13 = 8 + 4 + 0 + 1 = (1101)₂। K-Map-এ গ্রুপ সবসময় ২-এর ঘাতে হয়: ১, ২, ৪, ৮, ১৬ (কখনো ৩ বা ৬ নয়!)।',
    tipEn: 'Use 8-4-2-1 weights for instant 4-bit Binary/Hex conversion without long division.',
    tipBn: '৮-৪-২-১ ওজন পদ্ধতি ব্যবহার করলে মাত্র ৫ সেকেন্ডে বাইনারি রূপান্তর করা যায়!',
  },

  // ============================
  // 5. CIVIL & MECHANICAL CORE (26411/26431/27011/27031)
  // ============================
  {
    id: 'cm_01',
    trackId: 'civil_mech',
    codeHint: '26431 / 27031',
    tagEn: 'Strength · Stress & Strain',
    tagBn: 'স্ট্রেন্থ · পীড়ন ও বিকৃতি',
    frontEn: 'Define Stress (σ), Strain (ε), and Hooke’s Law (Young’s Modulus E).',
    frontBn: 'পীড়ন (Stress), বিকৃতি (Strain) এবং হুকের সূত্র (ইয়ং-এর গুণাঙ্ক E) লেখো।',
    backEn: 'σ = P / A (N/m² or Pa) | ε = ΔL / L (unitless) | E = σ / ε  ⇒  ΔL = (P·L) / (A·E)',
    backBn: 'পীড়ন σ = P / A (একক: N/m² বা Pa) | বিকৃতি ε = ΔL / L (একক নেই) | E = σ / ε ⇒ ΔL = PL / AE',
    tipEn: 'Notice Strain has NO unit! And 1 MPa = 1 N/mm² (huge shortcut for Civil/Mech math!).',
    tipBn: 'বিকৃতির কোনো একক নেই! আর 1 MPa = 1 N/mm²—এই শর্টকাট জানলে অঙ্ক খুব সহজ হয়।',
  },
  {
    id: 'cm_02',
    trackId: 'civil_mech',
    codeHint: '26431 / 27031',
    tagEn: 'Beams · Max Bending Moment',
    tagBn: 'বিম · সর্বোচ্চ বেন্ডিং মোমেন্ট',
    frontEn: 'What is the maximum Bending Moment (M_max) of a Simply Supported Beam of span L with (a) central point load W, and (b) UDL w/m?',
    frontBn: 'L স্প্যানের সাধারণভাবে স্থাপিত বিমের (Simply Supported) কেন্দ্রে W লোড এবং সমভাবে বিস্তৃত লোড (UDL) w থাকলে সর্বোচ্চ বেন্ডিং মোমেন্ট কত?',
    backEn: 'Central Point Load W: M_max = (W · L) / 4   |   Full-Span UDL w: M_max = (w · L²) / 8',
    backBn: 'কেন্দ্রে পয়েন্ট লোড W: M_max = WL / 4   |   সমভাবে বিস্তৃত লোড w: M_max = wL² / 8',
    tipEn: 'Also remember: Bending Moment is maximum where Shear Force (SFD) crosses ZERO!',
    tipBn: 'যে বিন্দুতে শিয়ার ফোর্স (SFD) শূন্য হয় বা চিহ্ন বদলায়, সেখানেই বেন্ডিং মোমেন্ট সর্বোচ্চ হয়!',
  },
  {
    id: 'cm_03',
    trackId: 'civil_mech',
    codeHint: '26411 / 26441',
    tagEn: 'Civil · Concrete & W/C Ratio',
    tagBn: 'সিভিল · কংক্রিট ও পানি-সিমেন্ট অনুপাত',
    frontEn: 'What is a standard 1:2:4 concrete mix ratio, and how does Water-Cement (W/C) ratio affect strength?',
    frontBn: '১:২:৪ কংক্রিট অনুপাতে কী কী থাকে এবং পানি-সিমেন্ট (W/C) অনুপাত বাড়লে শক্তির কী হয়?',
    backEn: '1 part Cement : 2 parts Sand (Fine) : 4 parts Stone/Brick chips (Coarse). Lower W/C ratio (within workability, ~0.45–0.55) = HIGHER compressive strength.',
    backBn: '১ ভাগ সিমেন্ট : ২ ভাগ বালি : ৪ ভাগ খোয়া/পাথর। পানি-সিমেন্ট অনুপাত কম রাখলে (০.৪৫–০.৫৫) কংক্রিটের শক্তি বেশি হয়; অতিরিক্ত পানি শক্তি কমায়।',
    tipEn: '1 bag of Portland Cement = 50 kg ≈ 1.25 cft (0.035 m³). Classic BTEB Civil short Q!',
    tipBn: '১ ব্যাগ সিমেন্ট = ৫০ কেজি ≈ ১.২৫ ঘনফুট (0.035 m³)—বোর্ডের খুবই কমন প্রশ্ন!',
  },
  {
    id: 'cm_04',
    trackId: 'civil_mech',
    codeHint: '27011 / 27031',
    tagEn: 'Thermo · 1st Law',
    tagBn: 'থার্মোডাইনামিক্স · ১ম সূত্র',
    frontEn: 'State the First Law of Thermodynamics and its equation.',
    frontBn: 'তাপগতিবিদ্যার ১ম সূত্র এবং এর গাণিতিক সমীকরণ কী?',
    backEn: 'Energy cannot be created or destroyed, only transformed: ΔQ = ΔU + ΔW (Heat added = Internal Energy change + Work done).',
    backBn: 'শক্তি সৃষ্টি বা ধ্বংস হয় না, কেবল এক রূপ থেকে অন্য রূপে পরিবর্তিত হয়: ΔQ = ΔU + ΔW।',
    tipEn: 'Isothermal (T const) ⇒ ΔU = 0 ⇒ ΔQ = ΔW. Adiabatic (no heat exchange) ⇒ ΔQ = 0.',
    tipBn: 'সমোষ্ণ প্রক্রিয়ায় ΔU = 0, আর রুদ্ধতাপীয় (Adiabatic) প্রক্রিয়ায় ΔQ = 0 হয়।',
  },
  {
    id: 'cm_05',
    trackId: 'civil_mech',
    codeHint: '27031',
    tagEn: 'Thermo · Carnot Efficiency',
    tagBn: 'থার্মোডাইনামিক্স · কার্নো দক্ষতা',
    frontEn: 'Write the efficiency (η) formula of a Carnot Heat Engine operating between source T₁ and sink T₂.',
    frontBn: 'উৎস তাপমাত্রা T₁ এবং গ্রাহক তাপমাত্রা T₂ এর মধ্যে কর্মরত কার্নো ইঞ্জিনের দক্ষতা (η) নির্ণয়ের সূত্র লেখো।',
    backEn: 'η = (1 - T₂ / T₁) × 100%  (where BOTH T₁ and T₂ MUST be in Kelvin, K = °C + 273!)',
    backBn: 'η = (1 - T₂ / T₁) × 100%  (এখানে T₁ ও T₂ অবশ্যই কেলভিন এককে নিতে হবে!)',
    tipEn: '90% of students lose marks by leaving T₁ and T₂ in °C—always add 273 first!',
    tipBn: 'সবচেয়ে বড় ভুল হলো °C তে মান বসানো—আগেই +273 যোগ করে কেলভিনে নাও!',
  },
  {
    id: 'cm_06',
    trackId: 'civil_mech',
    codeHint: '26431 / 27011',
    tagEn: 'Mechanics · Moment & Equilibrium',
    tagBn: 'বলবিদ্যা · মোমেন্ট ও সাম্যাবস্থা',
    frontEn: 'State the 3 equations of Static Equilibrium for a coplanar force system.',
    frontBn: 'সমতলীয় বলব্যবস্থার স্থিতি সাম্যাবস্থার (Static Equilibrium) ৩টি শর্ত কী কী?',
    backEn: '1) ΣFx = 0 (Horizontal forces)   2) ΣFy = 0 (Vertical forces)   3) ΣM = 0 (Sum of moments about any point)',
    backBn: '১) ΣFx = 0 (আনুভূমিক বলের যোগফল শূন্য)  ২) ΣFy = 0 (উল্লম্ব বলের যোগফল শূন্য)  ৩) ΣM = 0 (যেকোনো বিন্দুতে মোমেন্টের যোগফল শূন্য)',
    tipEn: 'Every SFD/BMD reaction calculation starts with ΣM_A = 0 to find R_B, then ΣFy = 0 to find R_A!',
    tipBn: 'বিমের রিয়্যাকশন বের করতে প্রথমে ΣM_A = 0 দিয়ে R_B বের করো, তারপর ΣFy = 0 দিয়ে R_A!',
  },
] as const;

export const RESCUE_DIAGNOSTIC_QUESTIONS: readonly RescueDiagnosticQuestion[] = [
  // ============================
  // MATHEMATICS (5 Questions)
  // ============================
  {
    id: 'diag_math_1',
    trackId: 'math',
    questionEn: 'What is the derivative d/dx (3x² + 5)?',
    questionBn: 'd/dx (3x² + 5) এর অন্তরীকরণ (Derivative) কত?',
    options: [
      { id: 'a', textEn: '6x', textBn: '6x' },
      { id: 'b', textEn: '3x + 5', textBn: '3x + 5' },
      { id: 'c', textEn: '6x + 5', textBn: '6x + 5' },
      { id: 'd', textEn: 'x³ + 5x', textBn: 'x³ + 5x' },
    ],
    correctOptionId: 'a',
    hintEn: 'Step 1: d/dx(3x²) = 3 × 2x¹ = 6x. Step 2: Derivative of any constant (5) is 0. Answer = 6x.',
    hintBn: 'ধাপ ১: d/dx(3x²) = 3 × 2x = 6x। ধাপ ২: যেকোনো ধ্রুবক সংখ্যার (5) অন্তরীকরণ ০। তাই সঠিক উত্তর 6x।',
  },
  {
    id: 'diag_math_2',
    trackId: 'math',
    questionEn: 'Find the determinant of the 2×2 matrix [[4, 2], [3, 5]].',
    questionBn: '[[4, 2], [3, 5]] ম্যাট্রিক্সের নির্ণায়ক (Determinant) কত?',
    options: [
      { id: 'a', textEn: '26', textBn: '২৬ (26)' },
      { id: 'b', textEn: '14', textBn: '১৪ (14)' },
      { id: 'c', textEn: '6', textBn: '৬ (6)' },
      { id: 'd', textEn: '-14', textBn: '-১৪ (-14)' },
    ],
    correctOptionId: 'b',
    hintEn: 'Multiply main diagonal (4 × 5 = 20) and subtract the other diagonal (2 × 3 = 6): 20 - 6 = 14.',
    hintBn: 'প্রধান কর্ণ (4 × 5 = 20) থেকে অপর কর্ণ (2 × 3 = 6) বিয়োগ করো: 20 - 6 = 14।',
  },
  {
    id: 'diag_math_3',
    trackId: 'math',
    questionEn: 'What is the value of ∫ 2x dx?',
    questionBn: '∫ 2x dx এর সমাকলন (Integral) কত?',
    options: [
      { id: 'a', textEn: '2 + C', textBn: '2 + C' },
      { id: 'b', textEn: '2x² + C', textBn: '2x² + C' },
      { id: 'c', textEn: 'x² + C', textBn: 'x² + C' },
      { id: 'd', textEn: 'x² / 2 + C', textBn: 'x² / 2 + C' },
    ],
    correctOptionId: 'c',
    hintEn: 'Using ∫ xⁿ dx = xⁿ⁺¹/(n+1): ∫ 2x¹ dx = 2 × (x²/2) + C = x² + C. The 2s cancel cleanly!',
    hintBn: 'সূত্র ∫ xⁿ dx = xⁿ⁺¹/(n+1) বসিয়ে: 2 × (x²/2) + C = x² + C। ২ আর ২ কেটে যায়!',
  },
  {
    id: 'diag_math_4',
    trackId: 'math',
    questionEn: 'Evaluate lim(x → 0) [sin(4x) / x].',
    questionBn: 'lim(x → 0) [sin(4x) / x] এর মান কত?',
    options: [
      { id: 'a', textEn: '0', textBn: '0' },
      { id: 'b', textEn: '1', textBn: '1' },
      { id: 'c', textEn: '1/4', textBn: '1/4' },
      { id: 'd', textEn: '4', textBn: '4' },
    ],
    correctOptionId: 'd',
    hintEn: 'Multiply and divide by 4: 4 × [sin(4x)/(4x)]. As x → 0, sin(4x)/(4x) → 1, leaving 4 × 1 = 4.',
    hintBn: 'উপরে ও নিচে ৪ দিয়ে গুণ করলে 4 × [sin(4x)/(4x)] হয়। লিমিটের মান 4 × 1 = 4।',
  },
  {
    id: 'diag_math_5',
    trackId: 'math',
    questionEn: 'Two vectors A = 2i + 3j and B = 3i - 2j have dot product A·B = 0. What is the angle between them?',
    questionBn: 'দুটি ভেক্টর A = 2i + 3j এবং B = 3i - 2j এর ডট গুণফল A·B = 0 হলে এদের মধ্যবর্তী কোণ কত?',
    options: [
      { id: 'a', textEn: '0° (Parallel)', textBn: '০° (সমান্তরাল)' },
      { id: 'b', textEn: '45°', textBn: '৪৫°' },
      { id: 'c', textEn: '90° (Perpendicular)', textBn: '৯০° (লম্ব)' },
      { id: 'd', textEn: '180°', textBn: '১৮০°' },
    ],
    correctOptionId: 'c',
    hintEn: 'Check: (2)(3) + (3)(-2) = 6 - 6 = 0. Since A·B = |A||B|cosθ = 0, cosθ = 0 ⇒ θ = 90° (Perpendicular).',
    hintBn: 'হিসাব: (2×3) + (3×-2) = 6 - 6 = 0। ডট গুণফল শূন্য হলে ভেক্টর দুটি পরস্পর লম্ব (৯০°)।',
  },

  // ============================
  // PHYSICS (5 Questions)
  // ============================
  {
    id: 'diag_phys_1',
    trackId: 'physics',
    questionEn: 'A 5 kg object accelerates at 4 m/s². What force acts on it?',
    questionBn: '৫ কেজি ভরের একটি বস্তুর ত্বরণ ৪ m/s² হলে এর ওপর প্রযুক্ত বল কত?',
    options: [
      { id: 'a', textEn: '9 N', textBn: '৯ নিউটন (9 N)' },
      { id: 'b', textEn: '20 N', textBn: '২০ নিউটন (20 N)' },
      { id: 'c', textEn: '1.25 N', textBn: '১.২৫ নিউটন (1.25 N)' },
      { id: 'd', textEn: '20 J', textBn: '২০ জুল (20 J)' },
    ],
    correctOptionId: 'b',
    hintEn: 'Newton’s 2nd Law: F = m × a = 5 × 4 = 20 N. Watch the unit—Joule (J) is for Energy, Newton (N) is for Force!',
    hintBn: 'নিউটনের ২য় সূত্র: F = m × a = 5 × 4 = 20 N। একক খেয়াল রাখো—বলের একক নিউটন (N), জুল নয়!',
  },
  {
    id: 'diag_phys_2',
    trackId: 'physics',
    questionEn: 'What is the Power of a convex lens with focal length f = +50 cm?',
    questionBn: '+৫০ সেমি ফোকাস দূরত্বের উত্তল লেন্সের ক্ষমতা (Power) কত?',
    options: [
      { id: 'a', textEn: '+0.5 D', textBn: '+0.5 D' },
      { id: 'b', textEn: '+2 D', textBn: '+2 D' },
      { id: 'c', textEn: '+50 D', textBn: '+50 D' },
      { id: 'd', textEn: '-2 D', textBn: '-2 D' },
    ],
    correctOptionId: 'b',
    hintEn: 'Convert 50 cm to meters: f = 0.5 m. Then P = 1 / 0.5 = +2 Dioptre (or shortcut: 100 / 50 = +2 D).',
    hintBn: '৫০ সেমি = ০.৫ মিটার। ক্ষমতা P = 1 / 0.5 = +2 ডায়প্টার (অথবা সরাসরি 100 / 50 = +2 D)।',
  },
  {
    id: 'diag_phys_3',
    trackId: 'physics',
    questionEn: 'A 100 W fan runs for 10 hours. How many electrical Units (kWh) are consumed?',
    questionBn: 'একটি ১০০ ওয়াটের ফ্যান ১০ ঘণ্টা চললে কত ইউনিট (kWh) বিদ্যুৎ খরচ হবে?',
    options: [
      { id: 'a', textEn: '1 Unit', textBn: '১ ইউনিট' },
      { id: 'b', textEn: '10 Units', textBn: '১০ ইউনিট' },
      { id: 'c', textEn: '0.1 Unit', textBn: '০.১ ইউনিট' },
      { id: 'd', textEn: '1000 Units', textBn: '১০০০ ইউনিট' },
    ],
    correctOptionId: 'a',
    hintEn: 'Units = (Watt × Hours) / 1000 = (100 × 10) / 1000 = 1000 / 1000 = 1 kWh (1 Unit).',
    hintBn: 'ইউনিট = (ওয়াট × ঘণ্টা) / ১০০০ = (১০০ × ১০) / ১০০০ = ১ ইউনিট।',
  },
  {
    id: 'diag_phys_4',
    trackId: 'physics',
    questionEn: 'A sound wave has frequency 500 Hz and wavelength 0.68 m. Find its velocity.',
    questionBn: 'একটি শব্দ তরঙ্গের কম্পাঙ্ক ৫০০ Hz এবং তরঙ্গদৈর্ঘ্য ০.৬৮ মিটার হলে বেগ কত?',
    options: [
      { id: 'a', textEn: '340 m/s', textBn: '৩৪০ m/s' },
      { id: 'b', textEn: '735 m/s', textBn: '৭৩৫ m/s' },
      { id: 'c', textEn: '170 m/s', textBn: '১৭০ m/s' },
      { id: 'd', textEn: '500.68 m/s', textBn: '৫০০.৬৮ m/s' },
    ],
    correctOptionId: 'a',
    hintEn: 'Use v = f × λ = 500 × 0.68 = 340 m/s (classic speed of sound in air!).',
    hintBn: 'সূত্র v = f × λ = 500 × 0.68 = 340 m/s (বাতাসে শব্দের স্বাভাবিক বেগ)।',
  },
  {
    id: 'diag_phys_5',
    trackId: 'physics',
    questionEn: 'Convert 27°C into the Kelvin (Absolute) temperature scale.',
    questionBn: '২৭° সেলসিয়াস তাপমাত্রাকে কেলভিন স্কেলে রূপান্তর করলে কত হবে?',
    options: [
      { id: 'a', textEn: '246 K', textBn: '২৪৬ K' },
      { id: 'b', textEn: '273 K', textBn: '২৭৩ K' },
      { id: 'c', textEn: '300 K', textBn: '৩০০ K' },
      { id: 'd', textEn: '327 K', textBn: '৩২৭ K' },
    ],
    correctOptionId: 'c',
    hintEn: 'T(K) = °C + 273 = 27 + 273 = 300 K. Always convert to Kelvin before gas or Carnot calculations!',
    hintBn: 'T(K) = °C + 273 = 27 + 273 = 300 K। গ্যাস ও থার্মোডাইনামিক্সের অঙ্কে এটি সবসময় লাগে!',
  },

  // ============================
  // PROGRAMMING (5 Questions)
  // ============================
  {
    id: 'diag_prog_1',
    trackId: 'programming',
    questionEn: 'What is `sum` after: `int sum = 0; for (int i = 1; i <= 4; i++) sum += i;`?',
    questionBn: '`int sum = 0; for (int i = 1; i <= 4; i++) sum += i;` কোডটি চলার পর `sum` এর মান কত হবে?',
    options: [
      { id: 'a', textEn: '6', textBn: '৬ (6)' },
      { id: 'b', textEn: '10', textBn: '১০ (10)' },
      { id: 'c', textEn: '4', textBn: '৪ (4)' },
      { id: 'd', textEn: '15', textBn: '১৫ (15)' },
    ],
    correctOptionId: 'b',
    hintEn: 'Trace each step: i=1 (sum=1) → i=2 (sum=3) → i=3 (sum=6) → i=4 (sum=10). Since `<= 4`, 4 is included!',
    hintBn: 'ধাপে ধাপে যোগ করো: ১ + ২ + ৩ + ৪ = ১০। যেহেতু `i <= 4` আছে, তাই ৪-ও যোগ হবে!',
  },
  {
    id: 'diag_prog_2',
    trackId: 'programming',
    questionEn: 'Given `arr = [12, 25, 38, 44]`, what is `arr[2]`?',
    questionBn: '`arr = [12, 25, 38, 44]` অ্যারেতে `arr[2]` এর মান কত?',
    options: [
      { id: 'a', textEn: '12', textBn: '12' },
      { id: 'b', textEn: '25', textBn: '25' },
      { id: 'c', textEn: '38', textBn: '38' },
      { id: 'd', textEn: '44', textBn: '44' },
    ],
    correctOptionId: 'c',
    hintEn: 'Indexes start at 0: arr[0]=12, arr[1]=25, arr[2]=38, arr[3]=44.',
    hintBn: 'ইনডেক্স ০ থেকে গণনা হয়: arr[0]=12, arr[1]=25, arr[2]=38।',
  },
  {
    id: 'diag_prog_3',
    trackId: 'programming',
    questionEn: 'What does `17 % 5` evaluate to in C and Python?',
    questionBn: 'C এবং Python-এ `17 % 5` এর মান কত?',
    options: [
      { id: 'a', textEn: '3', textBn: '3' },
      { id: 'b', textEn: '2', textBn: '2' },
      { id: 'c', textEn: '3.4', textBn: '3.4' },
      { id: 'd', textEn: '0', textBn: '0' },
    ],
    correctOptionId: 'b',
    hintEn: '`%` is the modulo (remainder) operator: 17 ÷ 5 = 3 with remainder 2. So 17 % 5 = 2.',
    hintBn: '`%` মানে ভাগশেষ (Remainder): ১৭ কে ৫ দিয়ে ভাগ করলে ভাগফল ৩ আর ভাগশেষ ২ থাকে।',
  },
  {
    id: 'diag_prog_4',
    trackId: 'programming',
    questionEn: 'How many times does `do { x++; } while (0);` execute its body in C?',
    questionBn: 'C-তে `do { x++; } while (0);` লুপের ভেতরের অংশ কতবার চলবে?',
    options: [
      { id: 'a', textEn: '0 times', textBn: '০ বার' },
      { id: 'b', textEn: '1 time', textBn: '১ বার' },
      { id: 'c', textEn: 'Infinite times', textBn: 'অসীম বার' },
      { id: 'd', textEn: 'Compile error', textBn: 'কম্পাইল এরর' },
    ],
    correctOptionId: 'b',
    hintEn: '`do-while` checks the condition AFTER running the body once. Even though 0 is false, it always runs 1 time!',
    hintBn: '`do-while` লুপে শর্ত শেষে চেক হয়। তাই শর্ত মিথ্যা (0) হলেও এটি কমপক্ষে ১ বার চলবেই!',
  },
  {
    id: 'diag_prog_5',
    trackId: 'programming',
    questionEn: 'Which Python snippet prints 1, 2, 3 (one per line)?',
    questionBn: 'কোন Python কোডটি 1, 2, 3 প্রিন্ট করবে?',
    options: [
      { id: 'a', textEn: 'for i in range(1, 3): print(i)', textBn: 'for i in range(1, 3): print(i)' },
      { id: 'b', textEn: 'for i in range(1, 4): print(i)', textBn: 'for i in range(1, 4): print(i)' },
      { id: 'c', textEn: 'for i in range(3): print(i)', textBn: 'for i in range(3): print(i)' },
      { id: 'd', textEn: 'for i in range(0, 3): print(i)', textBn: 'for i in range(0, 3): print(i)' },
    ],
    correctOptionId: 'b',
    hintEn: 'Python `range(start, stop)` stops BEFORE `stop`. So `range(1, 4)` produces 1, 2, 3.',
    hintBn: 'Python-এ `range(1, 4)` শেষ সংখ্যা ৪-এর আগে থামে, তাই 1, 2, 3 প্রিন্ট করে।',
  },

  // ============================
  // ELECTRICITY & DIGITAL (5 Questions)
  // ============================
  {
    id: 'diag_elec_1',
    trackId: 'electricity_digital',
    questionEn: 'A 12V battery drives a 4Ω resistor. What is the current I and power P?',
    questionBn: '১২ ভোল্ট ব্যাটারির সাথে ৪ ওহম রোধ যুক্ত থাকলে কারেন্ট I এবং পাওয়ার P কত?',
    options: [
      { id: 'a', textEn: 'I = 3 A, P = 36 W', textBn: 'I = 3 A, P = 36 W' },
      { id: 'b', textEn: 'I = 48 A, P = 16 W', textBn: 'I = 48 A, P = 16 W' },
      { id: 'c', textEn: 'I = 3 A, P = 12 W', textBn: 'I = 3 A, P = 12 W' },
      { id: 'd', textEn: 'I = 0.33 A, P = 4 W', textBn: 'I = 0.33 A, P = 4 W' },
    ],
    correctOptionId: 'a',
    hintEn: 'By Ohm’s Law: I = V / R = 12 / 4 = 3 A. Then Power P = V × I = 12 × 3 = 36 W.',
    hintBn: 'ওহমের সূত্র: I = V / R = 12 / 4 = 3 A। এরপর পাওয়ার P = V × I = 12 × 3 = 36 W।',
  },
  {
    id: 'diag_elec_2',
    trackId: 'electricity_digital',
    questionEn: 'Two 6Ω resistors are connected in PARALLEL. What is their equivalent resistance?',
    questionBn: 'দুটি ৬ ওহম (6Ω) রোধ প্যারালালে (সমান্তরালে) যুক্ত করলে তুল্য রোধ কত হবে?',
    options: [
      { id: 'a', textEn: '12 Ω', textBn: '১২ ওহম (12 Ω)' },
      { id: 'b', textEn: '6 Ω', textBn: '৬ ওহম (6 Ω)' },
      { id: 'c', textEn: '3 Ω', textBn: '৩ ওহম (3 Ω)' },
      { id: 'd', textEn: '1 Ω', textBn: '১ ওহম (1 Ω)' },
    ],
    correctOptionId: 'c',
    hintEn: 'Parallel shortcut: Req = (6 × 6) / (6 + 6) = 36 / 12 = 3 Ω (always less than the smallest resistor!).',
    hintBn: 'প্যারালাল সূত্র: (6 × 6) / (6 + 6) = 36 / 12 = 3 Ω। সমান মানের দুটি রোধ প্যারালালে ঠিক অর্ধেক হয়!',
  },
  {
    id: 'diag_elec_3',
    trackId: 'electricity_digital',
    questionEn: 'What is the output of a 2-input NAND gate when A = 1 and B = 1?',
    questionBn: '২-ইনপুট NAND গেটে A = 1 এবং B = 1 দিলে আউটপুট কত হবে?',
    options: [
      { id: 'a', textEn: '1', textBn: '1' },
      { id: 'b', textEn: '0', textBn: '0' },
      { id: 'c', textEn: '2', textBn: '2' },
      { id: 'd', textEn: 'Undefined', textBn: 'অসংজ্ঞায়িত' },
    ],
    correctOptionId: 'b',
    hintEn: 'NAND = NOT(AND). First 1 AND 1 = 1, then NOT(1) = 0. NAND is 0 ONLY when all inputs are 1!',
    hintBn: 'NAND মানে AND এর উল্টো। 1 AND 1 = 1, তারপর NOT করলে উত্তর 0 হয়।',
  },
  {
    id: 'diag_elec_4',
    trackId: 'electricity_digital',
    questionEn: 'Convert Binary (1010)₂ to Decimal.',
    questionBn: 'বাইনারি (1010)₂ কে ডেসিমেলে রূপান্তর করলে কত হয়?',
    options: [
      { id: 'a', textEn: '8', textBn: '৮ (8)' },
      { id: 'b', textEn: '10', textBn: '১০ (10)' },
      { id: 'c', textEn: '12', textBn: '১২ (12)' },
      { id: 'd', textEn: '14', textBn: '১৪ (14)' },
    ],
    correctOptionId: 'b',
    hintEn: 'Use 8-4-2-1 weights: (1×8) + (0×4) + (1×2) + (0×1) = 8 + 2 = 10.',
    hintBn: '৮-৪-২-১ নিয়ম: (1×8) + (0×4) + (1×2) + (0×1) = 8 + 2 = 10।',
  },
  {
    id: 'diag_elec_5',
    trackId: 'electricity_digital',
    questionEn: 'By De Morgan’s Law, what is (A + B)\' equal to?',
    questionBn: 'ডি-মর্গানের উপপাদ্য অনুযায়ী (A + B)\' সমান কত?',
    options: [
      { id: 'a', textEn: 'A\' + B\'', textBn: 'A\' + B\'' },
      { id: 'b', textEn: 'A · B', textBn: 'A · B' },
      { id: 'c', textEn: 'A\' · B\'', textBn: 'A\' · B\'' },
      { id: 'd', textEn: 'A + B', textBn: 'A + B' },
    ],
    correctOptionId: 'c',
    hintEn: '"Break the bar, change the sign": breaking the bar over (A + B) flips + into ·, giving A\' · B\'.',
    hintBn: 'উপরের বার ভেঙে + চিহ্নকে · (গুণ) করে দাও: (A + B)\' = A\' · B\'।',
  },

  // ============================
  // CIVIL / MECHANICAL (5 Questions)
  // ============================
  {
    id: 'diag_cm_1',
    trackId: 'civil_mech',
    questionEn: 'A rod of cross-sectional area 50 mm² carries a 1000 N tensile load. Find the Stress (σ).',
    questionBn: '৫০ mm² প্রস্থচ্ছেদের একটি রডে ১০০০ N টান বল প্রয়োগ করলে পীড়ন (Stress) কত?',
    options: [
      { id: 'a', textEn: '20 N/mm² (20 MPa)', textBn: '২০ N/mm² (20 MPa)' },
      { id: 'b', textEn: '50,000 N/mm²', textBn: '৫০,০০০ N/mm²' },
      { id: 'c', textEn: '0.05 N/mm²', textBn: '০.০৫ N/mm²' },
      { id: 'd', textEn: '200 N/mm²', textBn: '২০০ N/mm²' },
    ],
    correctOptionId: 'a',
    hintEn: 'Stress σ = P / A = 1000 N / 50 mm² = 20 N/mm² = 20 MPa. Super clean formula!',
    hintBn: 'পীড়ন σ = বল / ক্ষেত্রফল = 1000 / 50 = 20 N/mm² (বা 20 MPa)।',
  },
  {
    id: 'diag_cm_2',
    trackId: 'civil_mech',
    questionEn: 'A 4 m simply supported beam carries a central point load of 20 kN. What is M_max?',
    questionBn: '৪ মিটার স্প্যানের সিম্পলি সাপোর্টেড বিমের মাঝখানে ২০ kN লোড থাকলে সর্বোচ্চ বেন্ডিং মোমেন্ট কত?',
    options: [
      { id: 'a', textEn: '10 kN·m', textBn: '১০ kN·m' },
      { id: 'b', textEn: '20 kN·m', textBn: '২০ kN·m' },
      { id: 'c', textEn: '40 kN·m', textBn: '৪০ kN·m' },
      { id: 'd', textEn: '80 kN·m', textBn: '৮০ kN·m' },
    ],
    correctOptionId: 'b',
    hintEn: 'For central point load: M_max = (W × L) / 4 = (20 × 4) / 4 = 20 kN·m.',
    hintBn: 'মাঝখানে পয়েন্ট লোডের সূত্র: M_max = WL / 4 = (20 × 4) / 4 = 20 kN·m।',
  },
  {
    id: 'diag_cm_3',
    trackId: 'civil_mech',
    questionEn: 'In a Carnot Engine with source T₁ = 600 K and sink T₂ = 300 K, what is its efficiency?',
    questionBn: 'একটি কার্নো ইঞ্জিনের উৎস T₁ = 600 K এবং গ্রাহক T₂ = 300 K হলে এর দক্ষতা কত?',
    options: [
      { id: 'a', textEn: '25%', textBn: '২৫%' },
      { id: 'b', textEn: '50%', textBn: '৫০%' },
      { id: 'c', textEn: '75%', textBn: '৭৫%' },
      { id: 'd', textEn: '100%', textBn: '১০০%' },
    ],
    correctOptionId: 'b',
    hintEn: 'η = (1 - T₂/T₁) × 100% = (1 - 300/600) × 100% = (1 - 0.5) × 100% = 50%.',
    hintBn: 'η = (1 - 300/600) × 100% = (1 - 0.5) × 100% = ৫০%।',
  },
  {
    id: 'diag_cm_4',
    trackId: 'civil_mech',
    questionEn: 'What is the SI unit of Strain (ε = ΔL / L)?',
    questionBn: 'বিকৃতি (Strain = ΔL / L) এর এসআই একক কী?',
    options: [
      { id: 'a', textEn: 'Newton (N)', textBn: 'নিউটন (N)' },
      { id: 'b', textEn: 'Pascal (Pa)', textBn: 'প্যাসকেল (Pa)' },
      { id: 'c', textEn: 'Meter (m)', textBn: 'মিটার (m)' },
      { id: 'd', textEn: 'No unit (dimensionless)', textBn: 'কোনো একক নেই (এককবিহীন)' },
    ],
    correctOptionId: 'd',
    hintEn: 'Strain is length divided by length (mm/mm), so the units cancel out—Strain is dimensionless!',
    hintBn: 'বিকৃতি হলো দৈর্ঘ্য ও দৈর্ঘ্যের অনুপাত (mm/mm), তাই একক কেটে যায়—বিকৃতির কোনো একক নেই।',
  },
  {
    id: 'diag_cm_5',
    trackId: 'civil_mech',
    questionEn: 'In the 1st Law of Thermodynamics (ΔQ = ΔU + ΔW), if 500 J heat is added and 200 J work is done, what is ΔU?',
    questionBn: 'তাপগতিবিদ্যার ১ম সূত্রে ৫০০ জুল তাপ প্রয়োগে ২০০ জুল কাজ সম্পন্ন হলে অভ্যন্তরীণ শক্তি বৃদ্ধি (ΔU) কত?',
    options: [
      { id: 'a', textEn: '700 J', textBn: '৭০০ জুল' },
      { id: 'b', textEn: '300 J', textBn: '৩০০ জুল' },
      { id: 'c', textEn: '200 J', textBn: '২০০ জুল' },
      { id: 'd', textEn: '2.5 J', textBn: '২.৫ জুল' },
    ],
    correctOptionId: 'b',
    hintEn: 'Rearrange ΔQ = ΔU + ΔW ⇒ ΔU = ΔQ - ΔW = 500 - 200 = 300 J.',
    hintBn: 'ΔQ = ΔU + ΔW থেকে পাই ΔU = ΔQ - ΔW = 500 - 200 = 300 জুল।',
  },
] as const;

export function getFlashcardsForTracks(
  tracks: readonly RescueTrackId[],
): RescueFlashcard[] {
  const trackSet = new Set<RescueTrackId>(tracks);
  return RESCUE_FLASHCARDS.filter((card) => trackSet.has(card.trackId));
}

export function getDiagnosticQuestionsForTrack(
  trackId: RescueTrackId,
): RescueDiagnosticQuestion[] {
  return RESCUE_DIAGNOSTIC_QUESTIONS.filter((q) => q.trackId === trackId);
}
