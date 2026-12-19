import type { Department } from './constants.ts';

export interface DepartmentAccent {
  id: string;
  shortLabel: string;
  swatchHex: string;
  /** Solid button / bubble background */
  solidBg: string;
  solidBgHover: string;
  /** Subtle badge / avatar surface */
  softBg: string;
  /** Accent text color (AA contrast in light & dark) */
  accentText: string;
  /** Subtle border tint */
  softBorder: string;
  /** Focus / avatar ring */
  ring: string;
  /** Small swatch dot color class */
  swatchClass: string;
}

const TEAL_DEFAULT: DepartmentAccent = {
  id: 'teal',
  shortLabel: 'Polytechnic',
  swatchHex: '#0f766e',
  solidBg: 'bg-teal-700 dark:bg-teal-600',
  solidBgHover: 'hover:bg-teal-800 dark:hover:bg-teal-500',
  softBg: 'bg-teal-50/90 dark:bg-teal-950/50',
  accentText: 'text-teal-700 dark:text-teal-300',
  softBorder: 'border-teal-200/80 dark:border-teal-800/70',
  ring: 'ring-teal-500/30 dark:ring-teal-400/30',
  swatchClass: 'bg-teal-600 dark:bg-teal-400',
};

export const DEPARTMENT_ACCENTS: Record<Department, DepartmentAccent> = {
  'Any Department': TEAL_DEFAULT,
  'CST / Computer': {
    id: 'cst',
    shortLabel: 'CST',
    swatchHex: '#059669',
    solidBg: 'bg-emerald-700 dark:bg-emerald-600',
    solidBgHover: 'hover:bg-emerald-800 dark:hover:bg-emerald-500',
    softBg: 'bg-emerald-50/90 dark:bg-emerald-950/50',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    softBorder: 'border-emerald-200/80 dark:border-emerald-800/70',
    ring: 'ring-emerald-500/35 dark:ring-emerald-400/35',
    swatchClass: 'bg-emerald-500 dark:bg-emerald-400',
  },
  Electrical: {
    id: 'electrical',
    shortLabel: 'Electrical',
    swatchHex: '#7c3aed',
    solidBg: 'bg-violet-700 dark:bg-violet-600',
    solidBgHover: 'hover:bg-violet-800 dark:hover:bg-violet-500',
    softBg: 'bg-violet-50/90 dark:bg-violet-950/50',
    accentText: 'text-violet-700 dark:text-violet-300',
    softBorder: 'border-violet-200/80 dark:border-violet-800/70',
    ring: 'ring-violet-500/35 dark:ring-violet-400/35',
    swatchClass: 'bg-violet-600 dark:bg-violet-400',
  },
  Civil: {
    id: 'civil',
    shortLabel: 'Civil',
    swatchHex: '#d97706',
    solidBg: 'bg-amber-700 dark:bg-amber-600',
    solidBgHover: 'hover:bg-amber-800 dark:hover:bg-amber-500',
    softBg: 'bg-amber-50/90 dark:bg-amber-950/50',
    accentText: 'text-amber-700 dark:text-amber-300',
    softBorder: 'border-amber-200/80 dark:border-amber-800/70',
    ring: 'ring-amber-500/35 dark:ring-amber-400/35',
    swatchClass: 'bg-amber-500 dark:bg-amber-400',
  },
  Mechanical: {
    id: 'mechanical',
    shortLabel: 'Mechanical',
    swatchHex: '#ea580c',
    solidBg: 'bg-orange-700 dark:bg-orange-600',
    solidBgHover: 'hover:bg-orange-800 dark:hover:bg-orange-500',
    softBg: 'bg-orange-50/90 dark:bg-orange-950/50',
    accentText: 'text-orange-700 dark:text-orange-300',
    softBorder: 'border-orange-200/80 dark:border-orange-800/70',
    ring: 'ring-orange-500/35 dark:ring-orange-400/35',
    swatchClass: 'bg-orange-500 dark:bg-orange-400',
  },
  Architecture: {
    id: 'architecture',
    shortLabel: 'Architecture',
    swatchHex: '#e11d48',
    solidBg: 'bg-rose-700 dark:bg-rose-600',
    solidBgHover: 'hover:bg-rose-800 dark:hover:bg-rose-500',
    softBg: 'bg-rose-50/90 dark:bg-rose-950/50',
    accentText: 'text-rose-700 dark:text-rose-300',
    softBorder: 'border-rose-200/80 dark:border-rose-800/70',
    ring: 'ring-rose-500/35 dark:ring-rose-400/35',
    swatchClass: 'bg-rose-500 dark:bg-rose-400',
  },
  Electronics: {
    id: 'electronics',
    shortLabel: 'Electronics',
    swatchHex: '#0284c7',
    solidBg: 'bg-sky-700 dark:bg-sky-600',
    solidBgHover: 'hover:bg-sky-800 dark:hover:bg-sky-500',
    softBg: 'bg-sky-50/90 dark:bg-sky-950/50',
    accentText: 'text-sky-700 dark:text-sky-300',
    softBorder: 'border-sky-200/80 dark:border-sky-800/70',
    ring: 'ring-sky-500/35 dark:ring-sky-400/35',
    swatchClass: 'bg-sky-500 dark:bg-sky-400',
  },
  Power: {
    id: 'power',
    shortLabel: 'Power',
    swatchHex: '#4f46e5',
    solidBg: 'bg-indigo-700 dark:bg-indigo-600',
    solidBgHover: 'hover:bg-indigo-800 dark:hover:bg-indigo-500',
    softBg: 'bg-indigo-50/90 dark:bg-indigo-950/50',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    softBorder: 'border-indigo-200/80 dark:border-indigo-800/70',
    ring: 'ring-indigo-500/35 dark:ring-indigo-400/35',
    swatchClass: 'bg-indigo-500 dark:bg-indigo-400',
  },
  Automobile: {
    id: 'automobile',
    shortLabel: 'Automobile',
    swatchHex: '#dc2626',
    solidBg: 'bg-red-700 dark:bg-red-600',
    solidBgHover: 'hover:bg-red-800 dark:hover:bg-red-500',
    softBg: 'bg-red-50/90 dark:bg-red-950/50',
    accentText: 'text-red-700 dark:text-red-300',
    softBorder: 'border-red-200/80 dark:border-red-800/70',
    ring: 'ring-red-500/35 dark:ring-red-400/35',
    swatchClass: 'bg-red-500 dark:bg-red-400',
  },
  RAC: {
    id: 'rac',
    shortLabel: 'RAC',
    swatchHex: '#0891b2',
    solidBg: 'bg-cyan-700 dark:bg-cyan-600',
    solidBgHover: 'hover:bg-cyan-800 dark:hover:bg-cyan-500',
    softBg: 'bg-cyan-50/90 dark:bg-cyan-950/50',
    accentText: 'text-cyan-700 dark:text-cyan-300',
    softBorder: 'border-cyan-200/80 dark:border-cyan-800/70',
    ring: 'ring-cyan-500/35 dark:ring-cyan-400/35',
    swatchClass: 'bg-cyan-500 dark:bg-cyan-400',
  },
  Food: {
    id: 'food',
    shortLabel: 'Food',
    swatchHex: '#65a30d',
    solidBg: 'bg-lime-700 dark:bg-lime-600',
    solidBgHover: 'hover:bg-lime-800 dark:hover:bg-lime-500',
    softBg: 'bg-lime-50/90 dark:bg-lime-950/50',
    accentText: 'text-lime-700 dark:text-lime-300',
    softBorder: 'border-lime-200/80 dark:border-lime-800/70',
    ring: 'ring-lime-500/35 dark:ring-lime-400/35',
    swatchClass: 'bg-lime-600 dark:bg-lime-400',
  },
  Other: TEAL_DEFAULT,
};

export function getDepartmentAccent(
  department: Department | null | undefined,
): DepartmentAccent {
  if (!department) return TEAL_DEFAULT;
  return DEPARTMENT_ACCENTS[department] ?? TEAL_DEFAULT;
}

export function getShortDepartmentName(
  department: Department | null | undefined,
): string {
  if (!department || department === 'Any Department') return 'Polytechnic';
  return DEPARTMENT_ACCENTS[department]?.shortLabel ?? department;
}
