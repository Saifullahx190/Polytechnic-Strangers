import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  GraduationCap,
  Info,
  Lock,
  Mail,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  LEGAL_PAGE_META,
  LEGAL_PAGE_SLUGS,
  type LegalPageSlug,
} from '../shared/legalRoutes';
import type { UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import { SponsorFooterStrip } from './SponsorFooterStrip';

interface LegalPageScreenProps {
  slug: LegalPageSlug;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  onNavigateLegal: (slug: LegalPageSlug) => void;
  onBackToHome: () => void;
  onOpenToolkit: () => void;
}

const CONTACT_CHANNELS = [
  {
    id: 'support',
    email: 'support@polytechnicstrangers.bd',
    titleEn: 'General Support & Campus Directory',
    titleBn: 'সাধারণ সহায়তা ও ক্যাম্পাস ডিরেক্টরি',
    descEn:
      'Add a missing Govt or Private Polytechnic institute, report a UI bug, or suggest a BTEB Toolkit improvement.',
    descBn:
      'কোনো সরকারি বা বেসরকারি পলিটেকনিক যোগ করতে, বাগ জানাতে বা BTEB টুলকিটের নতুন ফিচার সাজেস্ট করতে যোগাযোগ করো।',
    etaEn: 'Typical response: within 48 hours',
    etaBn: 'সম্ভাব্য উত্তর: ৪৮ ঘণ্টার মধ্যে',
  },
  {
    id: 'safety',
    email: 'safety@polytechnicstrangers.bd',
    titleEn: 'Safety, Abuse & Privacy Escalation',
    titleBn: 'নিরাপত্তা, অ্যাবিউজ ও প্রাইভেসি রিপোর্ট',
    descEn:
      'Urgent safety concerns, content takedown requests, copyright notices, or false-positive IP ban reviews.',
    descBn:
      'জরুরি নিরাপত্তা বিষয়, কনটেন্ট রিমুভাল, কপিরাইট নোটিশ বা ভুলবশত আইপি ব্যান রিভিউ করার জন্য মেইল করো।',
    etaEn: 'Priority response: within 24 hours',
    etaBn: 'অগ্রাধিকার উত্তর: ২৪ ঘণ্টার মধ্যে',
  },
  {
    id: 'sponsors',
    email: 'sponsors@polytechnicstrangers.bd',
    titleEn: 'Bangladesh EdTech & Campus Sponsorships',
    titleBn: 'বাংলাদেশ এডটেক ও ক্যাম্পাস স্পনসরশিপ',
    descEn:
      'Direct ethical sponsorships for DUET coaching centers, BTEB book publishers, tech bootcamps, and student communities.',
    descBn:
      'ডুয়েট কোচিং, BTEB বই প্রকাশনী, টেক বুটক্যাম্প বা স্টুডেন্ট কমিউনিটির নীতিসম্মত স্পনসরশিপের জন্য যোগাযোগ করো।',
    etaEn: 'Direct partner desk · Dhaka (UTC+6)',
    etaBn: 'ডিরেক্ট পার্টনার ডেস্ক · ঢাকা (UTC+6)',
  },
] as const;

export function LegalPageScreen({
  slug,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  onNavigateLegal,
  onBackToHome,
  onOpenToolkit,
}: LegalPageScreenProps) {
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const activeMeta = LEGAL_PAGE_META[slug];

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => {
        setCopiedEmail((prev) => (prev === email ? null : prev));
      }, 2200);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              data-testid="legal-back-home-btn"
              aria-label={lang === 'bn' ? 'হোমে ফিরে যাও' : 'Back to Home'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40 shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
                Polytechnic Strangers
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {lang === 'bn' ? activeMeta.titleBn : activeMeta.titleEn}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenToolkit}
              className="hidden sm:inline-flex min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-200 items-center gap-1.5 cursor-pointer transition-colors"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'BTEB টুলকিট' : 'BTEB Toolkit'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              data-testid="legal-lang-toggle"
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40 cursor-pointer transition-colors"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="legal-theme-toggle"
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        data-testid={`legal-page-${slug}`}
        className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6"
      >
        {/* Cross-Navigation Pill Strip */}
        <nav
          aria-label={lang === 'bn' ? 'আইনি ও তথ্য পাতা' : 'Legal & info pages'}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-stone-200/70 dark:bg-[#12161f] border border-zinc-200/80 dark:border-white/[0.08]"
        >
          {LEGAL_PAGE_SLUGS.map((itemSlug) => {
            const meta = LEGAL_PAGE_META[itemSlug];
            const active = itemSlug === slug;
            const Icon =
              itemSlug === 'about'
                ? Info
                : itemSlug === 'privacy'
                  ? Lock
                  : itemSlug === 'terms'
                    ? Scale
                    : Mail;
            return (
              <a
                key={itemSlug}
                href={meta.path}
                data-testid={`legal-nav-${itemSlug}`}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateLegal(itemSlug);
                }}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-100 ${
                  active
                    ? 'bg-white dark:bg-[#191e2a] text-emerald-700 dark:text-emerald-400 border border-zinc-200/90 dark:border-emerald-500/30 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'bn' ? meta.titleBn : meta.titleEn}</span>
              </a>
            );
          })}
        </nav>

        {/* Page Body */}
        {slug === 'about' && (
          <article className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-7 space-y-6">
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                polytechnicstrangers.bd · BTEB Student Network
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? 'পলিটেকনিক স্ট্রেঞ্জার্স সম্পর্কে'
                  : 'About Polytechnic Strangers'}
              </h1>
              <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {lang === 'bn'
                  ? 'পলিটেকনিক স্ট্রেঞ্জার্স বাংলাদেশের ১২৭+ সরকারি ও বেসরকারি পলিটেকনিক ইনস্টিটিউটের ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং শিক্ষার্থীদের জন্য তৈরি একটি ফ্রি, প্রাইভেসি-ফার্স্ট কমিউনিটি ও একাডেমিক ইউটিলিটি প্ল্যাটফর্ম।'
                  : 'Polytechnic Strangers is a free, privacy-first community and academic utility platform built specifically for Diploma-in-Engineering students across 127+ Government and Private Polytechnic Institutes in Bangladesh.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a]/70 p-4 space-y-1.5">
                <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn'
                    ? '১. জিরো অ্যাকাউন্ট, এন্ড-টু-এন্ড এনক্রিপশন'
                    : '1. Zero Accounts & Browser-Native E2E Encryption'}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'ইমেইল, ফোন নম্বর বা বোর্ড রোল ছাড়াই নিরাপদে ১-অন-১ আড্ডা বা স্টাডি/ডুয়েট আলোচনা করা যায়। প্রতিটি চ্যাটে ব্রাউজার-নেটিভ ECDH P-256 ও AES-256-GCM এনক্রিপশন কাজ করে।'
                    : 'Connect instantly for 1-on-1 campus adda or Study/DUET discussions without signup, phone numbers, or server-stored chat logs. Every 1-on-1 room uses ephemeral browser-native ECDH P-256 + AES-256-GCM encryption.'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a]/70 p-4 space-y-1.5">
                <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn'
                    ? '২. ফ্রি অফলাইন BTEB স্টুডেন্ট টুলকিট'
                    : '2. Free Offline-Ready BTEB Student Toolkit'}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'প্রবিধান ২০২২ ও ২০১৬ সিজিপিএ ক্যালকুলেটর, রোল-ভিত্তিক রেজাল্ট ফাইন্ডার, ৭৫% উপস্থিতি ও বয়স ক্যালকুলেটর এবং শেয়ারযোগ্য পলিটেকনিক আইডি ফ্লেক্স কার্ড সম্পূর্ণ বিনামূল্যে পাওয়া যায়।'
                    : 'Built-in Probidhan 2022 & 2016 CGPA calculator, roll-based BTEB result lookup, 75% attendance calculator, exact age calculator, and shareable dark-blueprint student cards — fast even on 4G mobile data.'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a]/70 p-4 space-y-1.5">
                <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn'
                    ? '৩. ৪-সিটের টং আড্ডা ও পলিটেকনিক আর্কেড'
                    : '3. 4-Seat Tong Adda & Polytechnic Arcade'}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'ডিপার্টমেন্ট-ভিত্তিক ভাইভা কুইজ, স্পিড টাইপিং, ব্লুপ্রিন্ট স্কেচপ্যাড, ৪-সিটের টং আড্ডা এবং ২৪ ঘণ্টার ক্যাম্পাস কনফেশন দেয়াল সব পলিটেকনিক শিক্ষার্থীকে এক সুতোয় যুক্ত করে।'
                    : 'Practice BTEB Viva rapid-fire duels, play 12 synchronized 2-player Arcade mini-games, join 4-seat Tong Adda tables, or share 24-hour moderated campus confessions across all 8 divisions of Bangladesh.'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a]/70 p-4 space-y-1.5">
                <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn'
                    ? '৪. সরকারি ও বেসরকারি পলিটেকনিকের সমতা'
                    : '4. Equal Representation for Govt & Private Campuses'}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'ঢাকা, চট্টগ্রাম, রাজশাহী, খুলনা, সিলেট, বরিশাল, রংপুর ও ময়মনসিংহ বিভাগের ৫০+ সরকারি এবং ৬০+ বেসরকারি বিটিইবি অধিভুক্ত পলিটেকনিক ইনস্টিটিউট আমাদের ডিরেক্টরিতে রয়েছে।'
                    : 'All 50+ Government Polytechnics and 60+ major BTEB-affiliated Private Polytechnics across Dhaka, Chattogram, Rajshahi, Khulna, Sylhet, Barishal, Rangpur, and Mymensingh are equally supported.'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
              <strong className="text-emerald-800 dark:text-emerald-300">
                {lang === 'bn' ? 'স্বাধীন কমিউনিটি ঘোষণা: ' : 'Independent Community Disclaimer: '}
              </strong>
              {lang === 'bn'
                ? 'Polytechnic Strangers একটি স্বাধীন শিক্ষার্থী-পরিচালিত প্ল্যাটফর্ম। এটি বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB) বা কোনো সরকারি প্রতিষ্ঠানের অফিসিয়াল ওয়েবসাইট নয়। চূড়ান্ত রেজাল্ট ও নোটিশের জন্য সর্বদা bteb.gov.bd যাচাই করো।'
                : 'Polytechnic Strangers is an independent student platform and is not officially affiliated with, endorsed by, or operated by the Bangladesh Technical Education Board (BTEB). Always verify official exam results and notices at bteb.gov.bd.'}
            </div>
          </article>
        )}

        {slug === 'privacy' && (
          <article className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-7 space-y-6">
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {lang === 'bn'
                  ? 'সর্বশেষ হালনাগাদ: ২০২৬ · জিরো-হিস্ট্রি আর্কিটেকচার'
                  : 'Last Updated: 2026 · Zero-History Architecture'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {lang === 'bn' ? 'গোপনীয়তা নীতি (Privacy Policy)' : 'Privacy Policy'}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {lang === 'bn'
                  ? 'Polytechnic Strangers-এ তোমার ব্যক্তিগত গোপনীয়তা আমাদের সর্বোচ্চ অগ্রাধিকার। এই নীতিতে ব্যাখ্যা করা হয়েছে আমরা কোন তথ্য সংগ্রহ করি না, কোন তথ্য সাময়িকভাবে প্রক্রিয়াকরণ হয় এবং বিজ্ঞাপন বা কুকিজ কীভাবে কাজ করে।'
                  : 'Your privacy is fundamental to Polytechnic Strangers. This policy explains what we intentionally do NOT collect, what ephemeral technical data is processed for safety and performance, and how cookies and optional advertising work.'}
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '১. কোনো অ্যাকাউন্ট বা চ্যাট হিস্ট্রি সংরক্ষণ করা হয় না'
                  : '1. Zero Accounts & Zero Server-Stored Chat Logs'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আমরা কখনো তোমার নাম, ইমেইল, ফোন নম্বর, ফেসবুক আইডি বা ছবি সংগ্রহ করি না। ১-অন-১ চ্যাট ব্রাউজার-নেটিভ End-to-End Encryption (ECDH P-256 + AES-256-GCM) দিয়ে এনক্রিপ্ট হয় এবং চ্যাট শেষ হওয়ার সাথে সাথে রুম ও এনক্রিপশন কী মেমোরি থেকে মুছে যায়।'
                  : 'We do not require accounts, emails, phone numbers, or real names. 1-on-1 chat sessions use browser-native End-to-End Encryption (ECDH P-256 + AES-256-GCM) where session keys live exclusively in client memory and are wiped immediately on disconnect. Active rooms are never written to permanent databases.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '২. লোকাল ব্রাউজার স্টোরেজ (IndexedDB ও LocalStorage)'
                  : '2. Local-Only On-Device Storage (IndexedDB & LocalStorage)'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'তোমার ডার্ক/লাইট থিম, বাংলা/ইংরেজি ভাষা, BTEB টুলকিট হিস্ট্রি, অ্যানোনিমাস ফ্রেন্ড টোকেন, লোকাল আড্ডা পাসপোর্ট স্ট্রিক ও ২৪ ঘণ্টার সেভড চ্যাট কেবল তোমার নিজের ডিভাইসের ব্রাউজারে (IndexedDB / LocalStorage) সংরক্ষিত থাকে। তুমি যেকোনো সময় ব্রাউজার ডেটা ক্লিয়ার করে এগুলো মুছে ফেলতে পারো।'
                  : 'Preferences such as Dark/Light theme, English/Bangla language, BTEB Toolkit history, local Adda Passport streaks, anonymous friend tokens, and optional 24-hour saved chats are stored strictly on your own device (IndexedDB with localStorage fallback) and never sold or synced to third-party trackers.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '৩. নিরাপত্তা, অ্যান্টি-স্প্যাম ও রিপোর্ট প্রক্রিয়াকরণ'
                  : '3. Safety, Anti-DDoS & Abuse Prevention'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'বট, স্প্যাম এবং হয়রানি ঠেকাতে আমাদের সার্ভার সাময়িকভাবে ইন-মেমোরি রেট-লিমিট ও অস্থায়ী আইপি ব্যান পরিচালনা করে। কোনো ব্যবহারকারী রিপোর্ট করলে কেবল রিভিউয়ের জন্য সীমিত শেষ কয়েকটি মেসেজ স্নিপেট মডারেশন কিউতে যায় এবং স্বয়ংক্রিয়ভাবে মুছে যায়।'
                  : 'To protect students from bots, DDoS floods, and harassment, our server uses bounded in-memory IP rate limiting and temporary IP bans. Only when a user explicitly submits an abuse report are limited recent message snippets queued for safety review.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '৪. কুকিজ ও Google AdSense বিজ্ঞাপন নীতি'
                  : '4. Cookies & Google AdSense Advertising Disclosure'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'সার্ভার খরচ বহন করে প্ল্যাটফর্মটি ১০০% ফ্রি রাখার জন্য আমরা Google AdSense বা নীতিসম্মত বাংলাদেশি এডটেক স্পনসর প্রদর্শন করতে পারি। Google-সহ তৃতীয়-পক্ষ ভেন্ডররা পূর্বের ভিজিটের ভিত্তিতে বিজ্ঞাপন দেখাতে কুকিজ ব্যবহার করতে পারে। তুমি যেকোনো সময় Google Ads Settings-এ গিয়ে পার্সোনালাইজড বিজ্ঞাপন বন্ধ করতে পারো।'
                  : 'To keep Polytechnic Strangers 100% free for students, we may display non-intrusive ads served by Google AdSense or direct Bangladesh educational sponsors in natural pause areas (never inside live 1-on-1 message streams). Third-party vendors, including Google, use cookies to serve ads based on prior visits to this or other websites. You may opt out of personalized advertising at '}
                <a
                  href="https://adssettings.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-700 dark:text-emerald-400 underline underline-offset-2"
                >
                  adssettings.google.com
                </a>
                {lang === 'bn'
                  ? ' অথবা aboutads.info ভিজিট করতে পারো।'
                  : ' or learn more about third-party vendor opt-outs at '}
                {lang === 'en' && (
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-emerald-700 dark:text-emerald-400 underline underline-offset-2"
                  >
                    aboutads.info/choices
                  </a>
                )}
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '৫. বয়সসীমা (১৮+) ও যোগাযোগ'
                  : '5. Age Eligibility (18+) & Data Inquiries'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'অ্যানোনিমাস চ্যাট ও কনফেশন ফিচার শুধুমাত্র ১৮ বছর বা তদূর্ধ্ব প্রাপ্তবয়স্ক শিক্ষার্থীদের জন্য। গোপনীয়তা-সংক্রান্ত যেকোনো প্রশ্নে safety@polytechnicstrangers.bd ঠিকানায় যোগাযোগ করো।'
                  : 'Anonymous chat and confessions are strictly intended for users aged 18 or older. For any privacy questions or removal requests, contact safety@polytechnicstrangers.bd.'}
              </p>
            </section>
          </article>
        )}

        {slug === 'terms' && (
          <article className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-7 space-y-6">
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {lang === 'bn'
                  ? 'কার্যকর: ২০২৬ · কমিউনিটি নীতিমালা'
                  : 'Effective: 2026 · Community Standards'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? 'ব্যবহারের শর্তাবলী (Terms of Service)'
                  : 'Terms of Service'}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {lang === 'bn'
                  ? 'Polytechnic Strangers ব্যবহার করার মাধ্যমে তুমি নিচের শর্তাবলী ও কমিউনিটি গাইডলাইন মেনে চলতে সম্মত হচ্ছো।'
                  : 'By accessing or using Polytechnic Strangers, you agree to abide by these Terms of Service and our Campus Community Guidelines.'}
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '১. যোগ্যতা ও সম্মানজনক আচরণ'
                  : '1. Eligibility & Respectful Campus Conduct'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'অ্যানোনিমাস চ্যাট ও টং আড্ডা ব্যবহারের জন্য তোমার বয়স কমপক্ষে ১৮ বছর হতে হবে। সকল শিক্ষার্থী—সরকারি বা বেসরকারি পলিটেকনিক নির্বিশেষে—পারস্পরিক শ্রদ্ধা বজায় রেখে কথা বলবে।'
                  : 'You must be at least 18 years old to enter anonymous chat rooms, Tong Adda tables, or post campus confessions. Treat every fellow Polytechnic student—across all Govt and Private campuses—with dignity and respect.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn' ? '২. কঠোরভাবে নিষিদ্ধ বিষয়সমূহ' : '2. Strictly Prohibited Conduct'}
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                <li>
                  {lang === 'bn'
                    ? 'কোনো ধরনের যৌন হয়রানি, অশ্লীল বার্তা, ঘৃণাত্মক বক্তব্য বা মানসিক নিপীড়ন।'
                    : 'Sexual content, harassment, hate speech, bullying, threats, or impersonation.'}
                </li>
                <li>
                  {lang === 'bn'
                    ? 'অন্য কারো ব্যক্তিগত ফোন নম্বর, রোল, ঠিকানা বা সোশ্যাল মিডিয়া লিংক অনুমতি ছাড়া শেয়ার করা (ডক্সিং)।'
                    : 'Sharing phone numbers, external spam links, phishing URLs, or another person’s private identity (doxxing).'}
                </li>
                <li>
                  {lang === 'bn'
                    ? 'অটোমেটেড বট, স্ক্রিপ্ট, স্প্যামিং, অথবা সার্ভার ও রেট-লিমিট বাইপাস করার চেষ্টা।'
                    : 'Automated bots, scraping, spamming, or attempting to bypass rate limits, safety filters, or IP bans.'}
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '৩. স্বয়ংক্রিয় মডারেশন ও কুলডাউন নীতি'
                  : '3. Progressive Safety Enforcement'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'নিয়ম ভঙ্গের ক্ষেত্রে ধাপে ধাপে ব্যবস্থা নেওয়া হয়: প্রথম স্ট্রাইকে সতর্কবার্তা, দ্বিতীয় স্ট্রাইকে ৫ মিনিটের কুলডাউন এবং তৃতীয় স্ট্রাইক বা গুরুতর অ্যাবিউজ রিপোর্টে স্বয়ংক্রিয় আইপি ব্যান কার্যকর হয়। কখনোই বিজ্ঞাপনে ক্লিক করে কুলডাউন বা ব্যান তোলা যায় না।'
                  : 'Violations trigger progressive safeguards: a 1st strike warning, a 2nd strike 5-minute sending cooldown, and a 3rd strike or severe abuse IP ban. Cooldowns and bans are strictly time-bound and can never be bypassed by clicking advertisements.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn'
                  ? '৪. BTEB টুলকিট ও রেজাল্ট দাবিত্যাগ'
                  : '4. Educational Utility Disclaimer'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'সিজিপিএ ক্যালকুলেটর, ৭৫% উপস্থিতি ক্যালকুলেটর এবং রোল রেজাল্ট ফাইন্ডার শুধুমাত্র শিক্ষার্থীদের সহায়তার জন্য "যেমন আছে তেমন" (As-Is) প্রদান করা হয়েছে। যেকোনো ভর্তি, বৃত্তি বা অফিসিয়াল বোর্ড যাচাইয়ের জন্য বাংলাদেশ কারিগরি শিক্ষা বোর্ডের মূল মার্কশিট ও bteb.gov.bd চূড়ান্ত হিসেবে গণ্য হবে।'
                  : 'The BTEB CGPA calculator, 75% attendance estimator, and roll result lookup are provided "as-is" for student convenience and educational planning. Official transcripts and notices published by BTEB at bteb.gov.bd always supersede unofficial estimates.'}
              </p>
            </section>
          </article>
        )}

        {slug === 'contact' && (
          <article className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-7 space-y-6">
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {lang === 'bn'
                  ? 'সরাসরি সহায়তা · ঢাকা, বাংলাদেশ'
                  : 'Direct Support Desk · Dhaka, Bangladesh'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {lang === 'bn' ? 'আমাদের সাথে যোগাযোগ' : 'Contact Us'}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {lang === 'bn'
                  ? 'নিরাপত্তা রিপোর্ট, নতুন বেসরকারি পলিটেকনিক সংযোজন, BTEB টুলকিট ফিডব্যাক বা স্পনসরশিপের জন্য নিচের নির্ধারিত ইমেইলে যোগাযোগ করো।'
                  : 'Reach the right Polytechnic Strangers desk below for urgent safety escalations, campus directory requests, toolkit feedback, or Bangladesh student sponsorships.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5">
              {CONTACT_CHANNELS.map((ch) => {
                const isCopied = copiedEmail === ch.email;
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <h2 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        {lang === 'bn' ? ch.titleBn : ch.titleEn}
                      </h2>
                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {lang === 'bn' ? ch.descBn : ch.descEn}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {lang === 'bn' ? ch.etaBn : ch.etaEn}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`mailto:${ch.email}`}
                        className="min-h-[40px] px-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{ch.email}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyEmail(ch.email)}
                        aria-label={`Copy ${ch.email}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-600 dark:text-zinc-300 hover:border-emerald-500/40 cursor-pointer transition-colors"
                      >
                        {isCopied ? (
                          <Check className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14]/70 p-4 flex items-start gap-3 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p>
                {lang === 'bn'
                  ? 'জরুরি চ্যাট অ্যাবিউজের জন্য চ্যাট রুমের মেনু থেকে সরাসরি "Report & Next" ব্যবহার করলে সবচেয়ে দ্রুত স্বয়ংক্রিয় ব্যবস্থা নেওয়া হয়।'
                  : 'For live in-chat harassment or spam, tapping "Report & Next" inside the chat menu triggers the fastest automated moderation action.'}
              </p>
            </div>
          </article>
        )}

        {/* Quiet Legal Footer */}
        <footer className="pt-2 pb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Polytechnic Strangers · polytechnicstrangers.bd</span>
            </span>
            <SponsorFooterStrip lang={lang} />
          </div>
          <button
            type="button"
            onClick={onBackToHome}
            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2 cursor-pointer"
          >
            {lang === 'bn' ? '← ক্যাম্পাস হোমে ফিরে যাও' : '← Return to Campus Home'}
          </button>
        </footer>
      </main>
    </div>
  );
}
