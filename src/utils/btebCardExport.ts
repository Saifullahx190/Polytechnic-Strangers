import {
  FLEX_MOTTOS,
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
  type BtebCgpaSummary,
  type PolyFlexCardConfig,
} from '../shared/btebToolkit.ts';
import type { Department } from '../shared/constants.ts';
import {
  getDepartmentAccent,
  getShortDepartmentName,
} from '../shared/departmentTheme.ts';
import type { UiLanguage } from '../shared/i18n.ts';
import { ANY_INSTITUTE } from '../shared/institutes.ts';
import {
  extractOrderedSemesterGpaChips,
  isOfficialCgpaEntry,
  type BtebDatasetSummary,
  type BtebInstituteSummaryItem,
} from '../shared/btebResults.ts';
import {
  EXAM_SHIFT_META,
  sortRoutineEntriesChronologically,
  type CustomRoutineEntry,
} from '../shared/btebAcademicTools.ts';
import { stripControlAndBidi } from '../shared/validation.ts';
import { wrapCanvasText } from './confessionCardExport.ts';

export const BTEB_CGPA_CARD_W = 1080;
export const BTEB_CGPA_CARD_H = 1350; // 4:5 portrait
export const POLY_FLEX_CARD_W = 1080;
export const POLY_FLEX_CARD_H = 1920; // 9:16 Story

const BANGLA_FONT =
  '"Hind Siliguri", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const DISPLAY_FONT =
  '"Plus Jakarta Sans", "Hind Siliguri", system-ui, -apple-system, sans-serif';
const MONO_FONT =
  '"JetBrains Mono", "Hind Siliguri", ui-monospace, SFMono-Regular, monospace';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBlueprintBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accentHex: string,
) {
  // Deep obsidian blueprint gradient
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#070b12');
  bgGrad.addColorStop(0.55, '#090f19');
  bgGrad.addColorStop(1, '#061117');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Top radial blueprint glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.24, 30, w * 0.5, h * 0.24, 560);
  glow.addColorStop(0, `${accentHex}33`);
  glow.addColorStop(0.55, `${accentHex}10`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural blueprint dot-grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let gx = 48; gx < w; gx += 48) {
    for (let gy = 48; gy < h; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Outer blueprint hairline frame + technical corner ticks
  const pad = 48;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, pad, pad, w - pad * 2, h - pad * 2, 34);
  ctx.stroke();

  const tick = 26;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  // Top-left
  ctx.beginPath();
  ctx.moveTo(pad - 6, pad + tick);
  ctx.lineTo(pad - 6, pad - 6);
  ctx.lineTo(pad + tick, pad - 6);
  // Top-right
  ctx.moveTo(w - pad - tick, pad - 6);
  ctx.lineTo(w - pad + 6, pad - 6);
  ctx.lineTo(w - pad + 6, pad + tick);
  // Bottom-left
  ctx.moveTo(pad - 6, h - pad - tick);
  ctx.lineTo(pad - 6, h - pad + 6);
  ctx.lineTo(pad + tick, h - pad + 6);
  // Bottom-right
  ctx.moveTo(w - pad - tick, h - pad + 6);
  ctx.lineTo(w - pad + 6, h - pad + 6);
  ctx.lineTo(w - pad + 6, h - pad - tick);
  ctx.stroke();
}

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if font readiness fails
    }
  }
}

async function deliverCanvasPng(
  canvas: HTMLCanvasElement,
  filename: string,
  shareTitle: string,
  shareText: string,
  preferShare: boolean,
): Promise<'shared' | 'downloaded' | 'failed'> {
  try {
    if (preferShare && typeof navigator !== 'undefined' && navigator.share) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (blob) {
        const file = new File([blob], filename, { type: 'image/png' });
        const nav = navigator as Navigator & {
          canShare?: (data: ShareData) => boolean;
        };
        if (!nav.canShare || nav.canShare({ files: [file] })) {
          try {
            await navigator.share({
              title: shareTitle,
              text: shareText,
              files: [file],
            });
            return 'shared';
          } catch (err) {
            // If user cancelled share sheet, don't force download
            if (err instanceof DOMException && err.name === 'AbortError') {
              return 'failed';
            }
          }
        }
      }
    }

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

export interface ExportCgpaCardOptions {
  summary: BtebCgpaSummary;
  institute: string;
  department: Department;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a crisp 1080×1350 (4:5) Dark Engineering Blueprint BTEB CGPA Card PNG.
 * Privacy-first: zero personal name or roll required, Hind Siliguri Bangla typography.
 */
export async function exportBtebCgpaCardPng(
  options: ExportCgpaCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const { summary, institute, department, lang, preferShare = false } = options;
  const W = BTEB_CGPA_CARD_W;
  const H = BTEB_CGPA_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const accentHex = getDepartmentAccent(department).swatchHex || '#14b8a6';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;

  drawBlueprintBackdrop(ctx, W, H, accentHex);

  // Top Header Strip
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(`BTEB DIPLOMA IN ENGINEERING · PROBIDHAN ${summary.probidhan}`, 92, 126);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 44px ${uiFont}`;
  ctx.fillText(
    lang === 'bn' ? 'বিটিইবি সিজিপিএ রিপোর্ট কার্ড' : 'BTEB CGPA Blueprint Card',
    92,
    182,
  );

  // Optional Institute + Department line
  const hasInstitute = Boolean(institute && institute !== ANY_INSTITUTE);
  const hasDept = Boolean(department && department !== 'Any Department');
  const subtitleParts: string[] = [];
  if (hasInstitute) {
    subtitleParts.push(stripControlAndBidi(institute, false).trim().slice(0, 44));
  }
  if (hasDept) {
    subtitleParts.push(getShortDepartmentName(department));
  }
  if (subtitleParts.length > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 26px ${uiFont}`;
    ctx.fillText(subtitleParts.join('  ·  '), 92, 228);
  }

  // Hero CGPA Score Panel
  const heroX = 88;
  const heroY = 264;
  const heroW = W - 176;
  const heroH = 268;
  drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fill();
  ctx.strokeStyle = `${accentHex}66`;
  ctx.lineWidth = 2;
  ctx.stroke();

  const cgpaText =
    summary.currentCgpa !== null ? summary.currentCgpa.toFixed(2) : '0.00';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 20px ${uiFont}`;
  ctx.fillText(
    summary.completedCount === 8
      ? lang === 'bn'
        ? 'চূড়ান্ত ওয়েটেড সিজিপিএ (৪.০০ স্কেল)'
        : 'FINAL WEIGHTED CGPA · 4.00 SCALE'
      : lang === 'bn'
        ? `বর্তমান সিজিপিএ · ${summary.completedCount}/৮ সেমিস্টার (${summary.completedWeightPct}%)`
        : `CUMULATIVE CGPA · ${summary.completedCount}/8 SEM (${summary.completedWeightPct}%)`,
    heroX + 42,
    heroY + 58,
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 116px ${MONO_FONT}`;
  ctx.fillText(cgpaText, heroX + 40, heroY + 184);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? `৮-সেমিস্টার অর্জিত পয়েন্ট: ${summary.projectedTotal.toFixed(2)} / 4.00`
      : `Earned 8-Sem Total: ${summary.projectedTotal.toFixed(2)} / 4.00`,
    heroX + 42,
    heroY + 234,
  );

  // Official BTEB Grade Box (right side of hero panel)
  const gradeW = 216;
  const gradeH = 180;
  const gradeX = heroX + heroW - gradeW - 36;
  const gradeY = heroY + 44;
  drawRoundedRect(ctx, gradeX, gradeY, gradeW, gradeH, 22);
  ctx.fillStyle = `${accentHex}22`;
  ctx.fill();
  ctx.strokeStyle = `${accentHex}99`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = `700 20px ${MONO_FONT}`;
  ctx.fillText('BTEB GRADE', gradeX + gradeW / 2, gradeY + 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 76px ${DISPLAY_FONT}`;
  ctx.fillText(summary.grade.letter, gradeX + gradeW / 2, gradeY + 122);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 18px ${uiFont}`;
  const remark =
    lang === 'bn' ? summary.grade.remarkBn : summary.grade.remarkEn;
  ctx.fillText(remark.slice(0, 22), gradeX + gradeW / 2, gradeY + 158);

  // Semester Breakdown Panel
  const listX = 88;
  const listY = 564;
  const listW = W - 176;
  const listH = 562;
  drawRoundedRect(ctx, listX, listY, listW, listH, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? `সেমিস্টার-ভিত্তিক ওয়েট বিশ্লেষণ (প্রবিধান ${summary.probidhan})`
      : `Semester Breakdown (Probidhan ${summary.probidhan})`,
    listX + 36,
    listY + 48,
  );

  const rowStartY = listY + 96;
  const rowGap = 56;
  const barX = listX + 245;
  const barW = listW - 435;
  const barH = 18;

  summary.rows.forEach((row, idx) => {
    const ry = rowStartY + idx * rowGap;
    const semLabel =
      lang === 'bn'
        ? `${SEMESTER_ORDINALS_BN[idx]} সেমিস্টার`
        : `${SEMESTER_ORDINALS_EN[idx]} Sem`;

    ctx.textAlign = 'left';
    ctx.fillStyle = row.gpa !== null ? '#f1f5f9' : '#64748b';
    ctx.font = `600 22px ${uiFont}`;
    ctx.fillText(semLabel, listX + 36, ry);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 19px ${MONO_FONT}`;
    ctx.fillText(`${row.weightPct}%`, listX + 178, ry);

    // Track
    drawRoundedRect(ctx, barX, ry - 15, barW, barH, 9);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.65)';
    ctx.fill();

    // Fill
    if (row.gpa !== null && row.fillPct > 0) {
      const fillW = Math.max(14, (barW * row.fillPct) / 100);
      drawRoundedRect(ctx, barX, ry - 15, fillW, barH, 9);
      ctx.fillStyle = accentHex;
      ctx.fill();
    }

    // GPA value on right
    ctx.textAlign = 'right';
    ctx.fillStyle = row.gpa !== null ? '#ffffff' : '#475569';
    ctx.font = `700 22px ${MONO_FONT}`;
    ctx.fillText(
      row.gpa !== null ? row.gpa.toFixed(2) : '—',
      listX + listW - 36,
      ry,
    );
  });

  // Footer Watermark
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, 1172);
  ctx.lineTo(W - 120, 1172);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 36px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, 1230);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 22px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'বিটিইবি সিজিপিএ ক্যালকুলেটর ও পলিটেকনিক অ্যানোনিমাস নেটওয়ার্ক'
      : 'Free BTEB CGPA Calculator & Anonymous Polytechnic Network',
    W / 2,
    1272,
  );

  return deliverCanvasPng(
    canvas,
    `bteb-cgpa-${summary.probidhan}-${cgpaText}.png`,
    `BTEB CGPA ${cgpaText} (Probidhan ${summary.probidhan})`,
    `My BTEB Probidhan ${summary.probidhan} CGPA: ${cgpaText} (${summary.grade.letter}) — calculated on polytechnicstrangers.bd`,
    preferShare,
  );
}

export interface ExportFlexCardOptions {
  config: PolyFlexCardConfig;
  cleanedCodename: string;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a futuristic 1080×1920 (9:16 Story) Dark Engineering Blueprint
 * "Polytechnic Identity Flex Card" PNG ready for Facebook / Instagram Stories.
 */
export async function exportPolyFlexCardPng(
  options: ExportFlexCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const { config, cleanedCodename, lang, preferShare = false } = options;
  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const accent = getDepartmentAccent(config.department);
  const accentHex = accent.swatchHex || '#14b8a6';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;
  const motto =
    FLEX_MOTTOS.find((m) => m.id === config.mottoId) ?? FLEX_MOTTOS[0];

  drawBlueprintBackdrop(ctx, W, H, accentHex);

  // Top Blueprint Classification Line
  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText('BANGLADESH POLYTECHNIC STUDENT ID · BLUEPRINT EDITION', W / 2, 134);

  // Header Badge Emblem
  const emblemR = 76;
  const emblemY = 276;
  ctx.beginPath();
  ctx.arc(W / 2, emblemY, emblemR, 0, Math.PI * 2);
  ctx.fillStyle = `${accentHex}22`;
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, emblemY, emblemR + 14, 0, Math.PI * 2);
  ctx.strokeStyle = `${accentHex}44`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const shortDept =
    config.department === 'Any Department'
      ? 'BTEB'
      : getShortDepartmentName(config.department).toUpperCase().slice(0, 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText(shortDept, W / 2, emblemY + 14);

  // Anonymous Codename Spotlight
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn' ? 'অ্যানোনিমাস কোডনেম' : 'ANONYMOUS CODENAME',
    W / 2,
    438,
  );

  const codenameSize = cleanedCodename.length > 18 ? 58 : 72;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${codenameSize}px ${uiFont}`;
  ctx.fillText(cleanedCodename, W / 2, 522);

  // Motto Banner Card
  const mottoText = lang === 'bn' ? motto.labelBn : motto.labelEn;
  const mottoW = Math.min(820, Math.max(460, mottoText.length * 26 + 150));
  const mottoX = (W - mottoW) / 2;
  const mottoY = 568;
  drawRoundedRect(ctx, mottoX, mottoY, mottoW, 84, 42);
  ctx.fillStyle = `${accentHex}24`;
  ctx.fill();
  ctx.strokeStyle = `${accentHex}99`;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 32px ${uiFont}`;
  ctx.fillText(`${mottoText}  ·  ${motto.badgeCode}`, W / 2, mottoY + 53);

  // Institute Highlight Panel
  const instX = 88;
  const instY = 710;
  const instW = W - 176;
  const instH = 248;
  drawRoundedRect(ctx, instX, instY, instW, instH, 30);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn' ? 'পলিটেকনিক ইনস্টিটিউট' : 'POLYTECHNIC INSTITUTE',
    W / 2,
    instY + 56,
  );

  const instituteDisplay =
    config.institute === ANY_INSTITUTE
      ? lang === 'bn'
        ? 'বাংলাদেশ পলিটেকনিক নেটওয়ার্ক'
        : 'Bangladesh Polytechnic Network'
      : stripControlAndBidi(config.institute, false).trim();

  ctx.font = `700 42px ${uiFont}`;
  const instLines = wrapCanvasText(
    instituteDisplay,
    instW - 88,
    (text) => ctx.measureText(text).width,
  ).slice(0, 2);
  ctx.fillStyle = '#ffffff';
  const instStartY = instLines.length === 1 ? instY + 154 : instY + 130;
  instLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, instStartY + idx * 58);
  });

  // 3-Spec Technical Blueprint Grid (Department, Shift, Semester)
  const gridY = 1002;
  const gap = 24;
  const cardW = (instW - gap * 2) / 3;
  const cardH = 224;

  const semOrd =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[config.semester - 1]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[config.semester - 1]} Sem`;
  const shiftVal =
    config.shift === 'Any'
      ? lang === 'bn'
        ? 'যেকোনো'
        : 'All Shifts'
      : lang === 'bn'
        ? config.shift === '1st Shift'
          ? '১ম শিফট'
          : '২য় শিফট'
        : config.shift;
  const deptVal =
    config.department === 'Any Department'
      ? lang === 'bn'
        ? 'ডিপ্লোমা'
        : 'Diploma Eng.'
      : getShortDepartmentName(config.department);

  const specs = [
    {
      label: lang === 'bn' ? 'ডিপার্টমেন্ট' : 'DEPARTMENT',
      value: deptVal,
    },
    {
      label: lang === 'bn' ? 'শিফট' : 'SHIFT',
      value: shiftVal,
    },
    {
      label: lang === 'bn' ? 'সেমিস্টার' : 'SEMESTER',
      value: semOrd,
    },
  ];

  specs.forEach((spec, idx) => {
    const cx = instX + idx * (cardW + gap);
    drawRoundedRect(ctx, cx, gridY, cardW, cardH, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 20px ${MONO_FONT}`;
    ctx.fillText(spec.label, cx + cardW / 2, gridY + 64);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 34px ${uiFont}`;
    ctx.fillText(spec.value.slice(0, 14), cx + cardW / 2, gridY + 144);
  });

  // Schematic Barcode & Verified Anonymous Strip
  const barPanelY = 1280;
  const barPanelH = 264;
  drawRoundedRect(ctx, instX, barPanelY, instW, barPanelH, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.fill();
  ctx.strokeStyle = `${accentHex}44`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Deterministic schematic barcode stripes seeded by codename + motto
  const seedStr = `${cleanedCodename}-${config.semester}-${motto.badgeCode}`;
  let seed = 7;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 100000;
  }
  const barcodeX = instX + 86;
  const barcodeW = instW - 172;
  const barcodeY = barPanelY + 56;
  const barcodeH = 92;
  let cursor = barcodeX;
  let stepIdx = 0;
  while (cursor < barcodeX + barcodeW - 8) {
    const bw = ((seed + stepIdx * 17) % 3 === 0 ? 10 : 5);
    const gapW = ((seed + stepIdx * 13) % 2 === 0 ? 7 : 5);
    ctx.fillStyle = stepIdx % 5 === 0 ? accentHex : 'rgba(226, 232, 240, 0.72)';
    ctx.fillRect(cursor, barcodeY, bw, barcodeH);
    cursor += bw + gapW;
    stepIdx += 1;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 22px ${MONO_FONT}`;
  ctx.fillText(
    `BTEB-BD // ${shortDept} // SEM-0${config.semester} // ${motto.badgeCode}`,
    W / 2,
    barPanelY + 196,
  );

  ctx.fillStyle = '#64748b';
  ctx.font = `500 20px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? '১০০% অ্যানোনিমাস পলিটেকনিক আইডি কার্ড · কোনো ব্যক্তিগত তথ্য নেই'
      : '100% Anonymous Student Flex Card · Zero Personal Data',
    W / 2,
    barPanelY + 234,
  );

  // Subtle Watermark Footer
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 1636);
  ctx.lineTo(W - 140, 1636);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, 1714);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 25px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'নিজের পলিটেকনিক আইডি কার্ড বানাও ও অ্যানোনিমাস আড্ডায় যোগ দাও'
      : 'Create your Polytechnic Flex Card & join anonymous campus adda',
    W / 2,
    1764,
  );

  return deliverCanvasPng(
    canvas,
    `polytechnic-flex-card-${config.semester}sem.png`,
    `${cleanedCodename} — Polytechnic ID Flex Card`,
    `${cleanedCodename} (${deptVal}, ${semOrd}) · ${mottoText} — made on polytechnicstrangers.bd`,
    preferShare,
  );
}

export interface ExportBtebResultCardOptions {
  roll: string;
  exam: string;
  semester: number;
  regulation: '2022' | '2016' | '2010';
  status: 'PASSED' | 'REFERRED';
  gpa: number | null;
  semesterGpas?: Record<string, number>;
  referredSubjects: string[];
  institute?: string;
  instituteCode?: string;
  examYear?: string;
  publishedDate?: string;
  isManualCard?: boolean;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a crisp 1080×1920 (9:16) Dark Studio Blueprint BTEB Result Card PNG
 * with generous Hind Siliguri safe vertical padding so Bangla matra signs never clip.
 */
export async function exportBtebResultCardPng(
  options: ExportBtebResultCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const {
    roll,
    exam,
    semester,
    regulation,
    status,
    gpa,
    semesterGpas,
    referredSubjects,
    institute,
    instituteCode,
    examYear,
    publishedDate,
    isManualCard = false,
    lang,
    preferShare = false,
  } = options;

  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const isPassed = status === 'PASSED';
  const accentHex = isPassed ? '#10b981' : '#f59e0b';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;

  drawBlueprintBackdrop(ctx, W, H, accentHex);

  // Header strip (generous top margin for 9:16 story safe zone & Bangla matra clearance)
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(
    `BTEB OFFICIAL RESULT · PROBIDHAN ${regulation}${isManualCard ? ' · SELF-ENTRY' : ''}`,
    88,
    176,
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 50px ${uiFont}`;
  ctx.fillText(
    lang === 'bn' ? 'বিটিইবি সেমিস্টার ফলাফল কার্ড' : 'BTEB Semester Result Card',
    88,
    248,
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 26px ${uiFont}`;
  const semText =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[Math.max(0, Math.min(7, semester - 1))]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[Math.max(0, Math.min(7, semester - 1))]} Semester`;
  const cleanYear = examYear
    ? stripControlAndBidi(examYear, false).trim().slice(0, 24)
    : '';
  ctx.fillText(
    `${stripControlAndBidi(exam, false).slice(0, 34)}  ·  ${semText}${cleanYear ? `  ·  ${cleanYear}` : ''}`,
    88,
    304,
  );

  // Main Result Panel
  const cardX = 84;
  const cardY = 368;
  const cardW = W - 168;
  const multiEntries = extractOrderedSemesterGpaChips(semesterGpas).slice(0, 8);
  const showOfficialCgpa = isOfficialCgpaEntry(
    { status, gpa, semesterGpas },
    semester,
  );
  const cardH = isPassed
    ? multiEntries.length > 0
      ? 610
      : 470
    : 560;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.94)';
  ctx.fill();
  ctx.strokeStyle = `${accentHex}66`;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Roll Number & Status Box
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 20px ${MONO_FONT}`;
  ctx.fillText('BTEB BOARD ROLL', cardX + 44, cardY + 66);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 76px ${MONO_FONT}`;
  ctx.fillText(
    stripControlAndBidi(roll, false).slice(0, 8),
    cardX + 42,
    cardY + 148,
  );

  const statusBoxW = 248;
  const statusBoxH = 76;
  const statusBoxX = cardX + cardW - statusBoxW - 42;
  const statusBoxY = cardY + 62;
  drawRoundedRect(ctx, statusBoxX, statusBoxY, statusBoxW, statusBoxH, 16);
  ctx.fillStyle = `${accentHex}22`;
  ctx.fill();
  ctx.strokeStyle = `${accentHex}99`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = `800 30px ${MONO_FONT}`;
  ctx.fillText(
    isPassed ? 'PASSED' : 'REFERRED',
    statusBoxX + statusBoxW / 2,
    statusBoxY + 49,
  );

  // Divider inside card
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + 42, cardY + 198);
  ctx.lineTo(cardX + cardW - 42, cardY + 198);
  ctx.stroke();

  if (isPassed) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 23px ${uiFont}`;
    ctx.fillText(
      showOfficialCgpa
        ? lang === 'bn'
          ? 'অফিশিয়াল সিজিপিএ (৪.০০ স্কেল)'
          : 'OFFICIAL CGPA (4.00 SCALE)'
        : lang === 'bn'
          ? 'অর্জিত জিপিএ (৪.০০ স্কেল)'
          : 'SEMESTER GPA (4.00 SCALE)',
      cardX + 44,
      cardY + 258,
    );

    const gpaStr =
      gpa !== null
        ? showOfficialCgpa
          ? `CGPA ${gpa.toFixed(2)}`
          : gpa.toFixed(2)
        : '—';
    ctx.fillStyle = '#10b981';
    ctx.font = showOfficialCgpa ? `800 94px ${MONO_FONT}` : `800 132px ${MONO_FONT}`;
    ctx.fillText(gpaStr, cardX + 42, cardY + 388);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 26px ${uiFont}`;
    ctx.fillText(
      lang === 'bn' ? 'অভিনন্দন, ডিপ্লোমা ইঞ্জিনিয়ার!' : 'Clean Board Pass',
      cardX + cardW - 44,
      cardY + 374,
    );

    if (multiEntries.length > 0) {
      const gridY = cardY + 444;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748b';
      ctx.font = `700 18px ${MONO_FONT}`;
      ctx.fillText('SEMESTER-WISE GPA BREAKDOWN', cardX + 44, gridY);

      const cols = Math.min(4, multiEntries.length);
      const cellGap = 14;
      const cellW = Math.floor((cardW - 88 - cellGap * (cols - 1)) / cols);
      multiEntries.forEach((chip, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = cardX + 44 + col * (cellW + cellGap);
        const cy = gridY + 22 + row * 68;
        drawRoundedRect(ctx, cx, cy, cellW, 56, 12);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 17px ${MONO_FONT}`;
        ctx.fillText(chip.label.toUpperCase(), cx + 14, cy + 35);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#10b981';
        ctx.font = `800 24px ${MONO_FONT}`;
        ctx.fillText(chip.gpa.toFixed(2), cx + cellW - 14, cy + 36);
      });
    }
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f59e0b';
    ctx.font = `700 23px ${uiFont}`;
    ctx.fillText(
      lang === 'bn'
        ? 'রেফার্ড বিষয় কোডসমূহ (T = তত্ত্বীয় · P = ব্যবহারিক)'
        : 'REFERRED SUBJECT CODES (T = Theory · P = Practical)',
      cardX + 44,
      cardY + 258,
    );

    const safeCodes = referredSubjects.slice(0, 9);
    const cols = 3;
    const cellGap = 16;
    const cellW = Math.floor((cardW - 88 - cellGap * (cols - 1)) / cols);
    const cellH = 74;

    if (safeCodes.length === 0) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 34px ${MONO_FONT}`;
      ctx.fillText('—', cardX + 44, cardY + 332);
    } else {
      safeCodes.forEach((rawCode, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = cardX + 44 + col * (cellW + cellGap);
        const cy = cardY + 292 + row * (cellH + 14);
        drawRoundedRect(ctx, cx, cy, cellW, cellH, 14);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const m = /^(\d{4,6})(?:\(([^)]{1,10})\))?/.exec(rawCode.toUpperCase());
        const baseCode = m ? m[1] : rawCode.slice(0, 10);
        const tp = m?.[2] ?? '';

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8fafc';
        ctx.font = `800 28px ${MONO_FONT}`;
        ctx.fillText(baseCode, cx + 18, cy + 47);

        if (tp) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#fbbf24';
          ctx.font = `700 20px ${MONO_FONT}`;
          ctx.fillText(`(${tp})`, cx + cellW - 16, cy + 45);
        }
      });
    }
  }

  // Metadata Blueprint Panel
  const metaY = cardY + cardH + 44;
  const metaRows: Array<{ label: string; value: string }> = [
    {
      label: lang === 'bn' ? 'পরীক্ষা' : 'EXAMINATION',
      value: stripControlAndBidi(exam, false).slice(0, 44),
    },
    {
      label: lang === 'bn' ? 'সেমিস্টার ও প্রবিধান' : 'SEMESTER & REGULATION',
      value: `${semText}  ·  Probidhan ${regulation}${cleanYear ? `  ·  ${cleanYear}` : ''}`,
    },
  ];

  const cleanedInstName =
    institute && institute !== ANY_INSTITUTE
      ? stripControlAndBidi(institute, false).trim().slice(0, 52)
      : lang === 'bn'
        ? 'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB)'
        : 'Bangladesh Technical Education Board (BTEB)';
  const formattedInst = instituteCode
    ? `${stripControlAndBidi(instituteCode, false).slice(0, 8)} · ${cleanedInstName}`
    : cleanedInstName;

  metaRows.push({
    label: lang === 'bn' ? 'প্রতিষ্ঠান' : 'INSTITUTE / BOARD',
    value: formattedInst.slice(0, 56),
  });

  if (publishedDate) {
    metaRows.push({
      label: lang === 'bn' ? 'প্রকাশের তারিখ' : 'PUBLISHED DATE',
      value: stripControlAndBidi(publishedDate, false).trim().slice(0, 28),
    });
  }

  const metaH = 72 + metaRows.length * 108;
  drawRoundedRect(ctx, cardX, metaY, cardW, metaH, 28);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.8)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  metaRows.forEach((row, idx) => {
    const ry = metaY + 66 + idx * 108;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = `700 18px ${MONO_FONT}`;
    ctx.fillText(row.label, cardX + 44, ry);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = `600 28px ${uiFont}`;
    ctx.fillText(row.value, cardX + 44, ry + 42);
  });

  // Watermark Footer (9:16 bottom safe zone)
  const footerLineY = H - 230;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(W - 120, footerLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 36px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, footerLineY + 68);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'বিটিইবি রেজাল্ট ফাইন্ডার ও পলিটেকনিক স্টুডেন্ট টুলকিট'
      : 'BTEB Result Finder & Polytechnic Student Toolkit',
    W / 2,
    footerLineY + 118,
  );

  return deliverCanvasPng(
    canvas,
    `bteb-result-${roll}-sem${semester}.png`,
    `BTEB Result — Roll ${roll}`,
    `BTEB Semester ${semester} Result (${isPassed ? `GPA ${gpa?.toFixed(2) ?? ''}` : 'Referred'}) — polytechnicstrangers.bd`,
    preferShare,
  );
}

export interface ExportSemesterFortuneOptions {
  department: Department;
  semester: number;
  titleEn: string;
  titleBn: string;
  badgeCode: string;
  fortuneEn: string;
  fortuneBn: string;
  chaTolerance: number;
  lastNightPower: number;
  vivaLuck: number;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a crisp 1080×1920 (9:16 Story) Dark Studio Blueprint Semester Vibe Fortune PNG.
 */
export async function exportSemesterFortuneCardPng(
  options: ExportSemesterFortuneOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const {
    department,
    semester,
    titleEn,
    titleBn,
    badgeCode,
    fortuneEn,
    fortuneBn,
    chaTolerance,
    lastNightPower,
    vivaLuck,
    lang,
    preferShare = false,
  } = options;

  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const accentHex = '#10b981';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;

  drawBlueprintBackdrop(ctx, W, H, accentHex);

  // Top Header
  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(`SEMESTER VIBE FORTUNE · ${badgeCode}`, W / 2, 146);

  const deptLabel =
    department === 'Any Department'
      ? lang === 'bn'
        ? 'ডিপ্লোমা ইঞ্জিনিয়ারিং'
        : 'Diploma Engineering'
      : getShortDepartmentName(department);
  const semLabel =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[Math.max(0, Math.min(7, semester - 1))]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[Math.max(0, Math.min(7, semester - 1))]} Semester`;

  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 30px ${uiFont}`;
  ctx.fillText(`${deptLabel}  ·  ${semLabel}`, W / 2, 214);

  // Fortune Archetype Title
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 62px ${uiFont}`;
  const headline = lang === 'bn' ? titleBn : titleEn;
  const headlineLines = wrapCanvasText(
    headline,
    W - 180,
    (t) => ctx.measureText(t).width,
  ).slice(0, 2);
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 336 + idx * 78);
  });

  // Fortune Quote Panel
  const qX = 88;
  const qY = 486;
  const qW = W - 176;
  const qH = 420;
  drawRoundedRect(ctx, qX, qY, qW, qH, 32);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const quoteText = lang === 'bn' ? fortuneBn : fortuneEn;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `600 40px ${uiFont}`;
  const quoteLines = wrapCanvasText(
    `“${quoteText}”`,
    qW - 96,
    (t) => ctx.measureText(t).width,
  ).slice(0, 5);
  const quoteStartY = qY + (qH - quoteLines.length * 60) / 2 + 44;
  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, quoteStartY + idx * 60);
  });

  // 3 Engineering Vibe Meters Panel
  const mX = 88;
  const mY = 964;
  const mW = W - 176;
  const mH = 520;
  drawRoundedRect(ctx, mX, mY, mW, mH, 32);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn' ? 'ইঞ্জিনিয়ারিং ভাইব মিটার' : 'ENGINEERING VIBE METERS',
    mX + 46,
    mY + 64,
  );

  const meters = [
    {
      label: lang === 'bn' ? 'চা টলারেন্স (Cha Tolerance)' : 'Cha Tolerance',
      value: chaTolerance,
    },
    {
      label:
        lang === 'bn'
          ? 'লাস্ট-নাইট স্টাডি পাওয়ার'
          : 'Last-Night Study Power',
      value: lastNightPower,
    },
    {
      label: lang === 'bn' ? 'বোর্ড ভাইভা লাক' : 'Board Viva Luck',
      value: vivaLuck,
    },
  ];

  meters.forEach((meter, idx) => {
    const rowY = mY + 148 + idx * 124;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 30px ${uiFont}`;
    ctx.fillText(meter.label, mX + 46, rowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#10b981';
    ctx.font = `800 32px ${MONO_FONT}`;
    ctx.fillText(`${meter.value}%`, mX + mW - 46, rowY);

    const trackX = mX + 46;
    const trackY = rowY + 24;
    const trackW = mW - 92;
    const trackH = 24;
    drawRoundedRect(ctx, trackX, trackY, trackW, trackH, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    const fillW = Math.max(24, (trackW * Math.min(100, meter.value)) / 100);
    drawRoundedRect(ctx, trackX, trackY, fillW, trackH, 12);
    ctx.fillStyle = '#10b981';
    ctx.fill();
  });

  // Footer Watermark
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 1630);
  ctx.lineTo(W - 140, 1630);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd/toolkit', W / 2, 1708);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'তোমার সেমিস্টার ভাইব কার্ড বানাও ও স্টোরিতে শেয়ার করো'
      : 'Generate your Semester Vibe Card & share to Stories',
    W / 2,
    1758,
  );

  return deliverCanvasPng(
    canvas,
    `semester-vibe-sem${semester}.png`,
    `${headline} — Semester Vibe Fortune`,
    `${headline} (${deptLabel}, ${semLabel}) — polytechnicstrangers.bd/toolkit`,
    preferShare,
  );
}

export interface ExportSquadResultRow {
  roll: string;
  status: 'PASSED' | 'REFERRED' | 'NOT_FOUND';
  gpa?: number | null;
  referredSubjects?: string[];
  instituteName?: string;
  semester?: number;
}

export interface ExportSquadResultCardOptions {
  rows: readonly ExportSquadResultRow[];
  title?: string;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a crisp 1080×1920 (9:16 Story) Dark Studio Blueprint "Squad Result Card" PNG
 * showing up to 10 friends' BTEB roll standings with safe Hind Siliguri Bangla matra clearance.
 */
export async function exportSquadResultCardPng(
  options: ExportSquadResultCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const { rows, title, lang, preferShare = false } = options;
  const safeRows = rows.slice(0, 10);
  if (safeRows.length === 0) return 'failed';

  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const accentHex = '#10b981';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;

  drawBlueprintBackdrop(ctx, W, H, accentHex);

  const passedCount = safeRows.filter((r) => r.status === 'PASSED').length;
  const referredCount = safeRows.filter((r) => r.status === 'REFERRED').length;

  // Header
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText('BTEB SQUAD RESULT COMPARISON · 9:16 BLUEPRINT', 88, 168);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 52px ${uiFont}`;
  ctx.fillText(
    title
      ? stripControlAndBidi(title, false).slice(0, 32)
      : lang === 'bn'
        ? 'বন্ধুদের বিটিইবি রেজাল্ট বোর্ড'
        : 'Squad BTEB Result Board',
    88,
    244,
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 26px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? `মোট ${safeRows.length} জন  ·  পাস: ${passedCount}  ·  রেফার্ড: ${referredCount}`
      : `${safeRows.length} Checked  ·  Passed: ${passedCount}  ·  Referred: ${referredCount}`,
    88,
    302,
  );

  // Table panel
  const panelX = 84;
  const panelY = 356;
  const panelW = W - 168;
  const rowH = 114;
  const panelH = 74 + safeRows.length * rowH + 24;

  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 28);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Column labels
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `700 19px ${MONO_FONT}`;
  ctx.fillText('ROLL', panelX + 36, panelY + 46);
  ctx.fillText('STATUS', panelX + 248, panelY + 46);
  ctx.textAlign = 'right';
  ctx.fillText('GPA / REFERRED', panelX + panelW - 36, panelY + 46);

  safeRows.forEach((row, idx) => {
    const ry = panelY + 72 + idx * rowH;

    // Row divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panelX + 28, ry);
    ctx.lineTo(panelX + panelW - 28, ry);
    ctx.stroke();

    // Roll number
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 34px ${MONO_FONT}`;
    ctx.fillText(row.roll, panelX + 36, ry + 54);

    if (row.instituteName) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 20px ${uiFont}`;
      ctx.fillText(
        stripControlAndBidi(row.instituteName, false).slice(0, 34),
        panelX + 36,
        ry + 90,
      );
    }

    // Status pill
    const pillColor =
      row.status === 'PASSED'
        ? '#10b981'
        : row.status === 'REFERRED'
          ? '#f59e0b'
          : '#64748b';
    drawRoundedRect(ctx, panelX + 242, ry + 20, 174, 46, 12);
    ctx.fillStyle = `${pillColor}22`;
    ctx.fill();
    ctx.strokeStyle = `${pillColor}88`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = pillColor;
    ctx.font = `800 21px ${MONO_FONT}`;
    ctx.fillText(
      row.status === 'NOT_FOUND' ? 'N/A' : row.status,
      panelX + 242 + 87,
      ry + 50,
    );

    // Value right
    ctx.textAlign = 'right';
    if (row.status === 'PASSED') {
      ctx.fillStyle = '#10b981';
      ctx.font = `800 40px ${MONO_FONT}`;
      ctx.fillText(
        typeof row.gpa === 'number' ? row.gpa.toFixed(2) : 'PASS',
        panelX + panelW - 36,
        ry + 58,
      );
    } else if (row.status === 'REFERRED') {
      const codes = (row.referredSubjects ?? []).slice(0, 2).join(', ');
      ctx.fillStyle = '#fbbf24';
      ctx.font = `700 24px ${MONO_FONT}`;
      ctx.fillText(codes || 'REFERRED', panelX + panelW - 36, ry + 54);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = `600 24px ${MONO_FONT}`;
      ctx.fillText('—', panelX + panelW - 36, ry + 54);
    }
  });

  // Footer Watermark (9:16 safe zone)
  const footerLineY = H - 220;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(W - 120, footerLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, footerLineY + 72);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'বিটিইবি সুপার-হাব · অটো রেজাল্ট ও স্কোয়াড চেকার'
      : 'BTEB Academic Super-Hub · Auto-Detect & Squad Result Checker',
    W / 2,
    footerLineY + 122,
  );

  return deliverCanvasPng(
    canvas,
    `bteb-squad-results-${safeRows.length}.png`,
    lang === 'bn' ? 'বিটিইবি স্কোয়াড রেজাল্ট কার্ড' : 'BTEB Squad Result Board',
    `${passedCount}/${safeRows.length} passed on BTEB — checked via polytechnicstrangers.bd/toolkit`,
    preferShare,
  );
}

export interface ExportCareerBlueprintOptions {
  trackTitleEn: string;
  trackTitleBn: string;
  summaryEn: string;
  summaryBn: string;
  readinessPct: number;
  milestones: readonly { id: string; labelEn: string; labelBn: string; done: boolean }[];
  department: Department;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a 1080×1920 (9:16 Story) Dark Blueprint "DUET / Career Action Blueprint" PNG.
 */
export async function exportCareerBlueprintCardPng(
  options: ExportCareerBlueprintOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const {
    trackTitleEn,
    trackTitleBn,
    summaryEn,
    summaryBn,
    readinessPct,
    milestones,
    department,
    lang,
    preferShare = false,
  } = options;

  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const accentHex = '#10b981';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;
  drawBlueprintBackdrop(ctx, W, H, accentHex);

  const deptLabel =
    department === 'Any Department'
      ? 'Diploma Engineering'
      : getShortDepartmentName(department);

  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(`CAREER READINESS COMPASS · ${deptLabel.toUpperCase()}`, 88, 168);

  const trackTitle = lang === 'bn' ? trackTitleBn : trackTitleEn;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 50px ${uiFont}`;
  const titleLines = wrapCanvasText(
    trackTitle,
    W - 176,
    (t) => ctx.measureText(t).width,
  ).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 88, 250 + idx * 66);
  });

  // Readiness Meter Card
  const meterY = 416;
  const cardX = 88;
  const cardW = W - 176;
  drawRoundedRect(ctx, cardX, meterY, cardW, 250, 28);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn' ? 'বর্তমান প্রস্তুতি স্কোর' : 'READINESS SCORE',
    cardX + 42,
    meterY + 64,
  );

  ctx.fillStyle = '#10b981';
  ctx.font = `800 96px ${MONO_FONT}`;
  ctx.fillText(`${readinessPct}%`, cardX + 42, meterY + 172);

  // Summary text right side
  const summaryText = lang === 'bn' ? summaryBn : summaryEn;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 24px ${uiFont}`;
  const summaryLines = wrapCanvasText(
    summaryText,
    cardW - 360,
    (t) => ctx.measureText(t).width,
  ).slice(0, 4);
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, cardX + 318, meterY + 86 + idx * 38);
  });

  // 5-Step Action Milestones Panel
  const listY = 716;
  const listH = 840;
  drawRoundedRect(ctx, cardX, listY, cardW, listH, 28);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn' ? '৫-ধাপের অ্যাকশন ব্লুপ্রিন্ট' : '5-STEP ACTION BLUEPRINT',
    cardX + 42,
    listY + 62,
  );

  milestones.slice(0, 5).forEach((m, idx) => {
    const my = listY + 114 + idx * 138;
    drawRoundedRect(ctx, cardX + 36, my, cardW - 72, 114, 18);
    ctx.fillStyle = m.done
      ? 'rgba(16, 185, 129, 0.12)'
      : 'rgba(255, 255, 255, 0.03)';
    ctx.fill();
    ctx.strokeStyle = m.done
      ? 'rgba(16, 185, 129, 0.48)'
      : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Check circle
    ctx.textAlign = 'center';
    ctx.fillStyle = m.done ? '#10b981' : '#64748b';
    ctx.font = `800 30px ${MONO_FONT}`;
    ctx.fillText(m.done ? '✓' : `0${idx + 1}`, cardX + 78, my + 68);

    ctx.textAlign = 'left';
    ctx.fillStyle = m.done ? '#ecfdf5' : '#f1f5f9';
    ctx.font = `600 26px ${uiFont}`;
    const label = lang === 'bn' ? m.labelBn : m.labelEn;
    const lines = wrapCanvasText(
      label,
      cardW - 180,
      (t) => ctx.measureText(t).width,
    ).slice(0, 2);
    const startY = lines.length === 1 ? my + 66 : my + 48;
    lines.forEach((line, lIdx) => {
      ctx.fillText(line, cardX + 118, startY + lIdx * 38);
    });
  });

  // Footer
  const footerLineY = H - 220;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(W - 120, footerLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd/toolkit', W / 2, footerLineY + 72);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'ডুয়েট, সরকারি চাকরি ও টেক ক্যারিয়ার রোডম্যাপ'
      : 'DUET, Govt SAE & Tech Career Readiness Blueprint',
    W / 2,
    footerLineY + 122,
  );

  return deliverCanvasPng(
    canvas,
    `polytechnic-career-blueprint-${readinessPct}.png`,
    `${trackTitle} — Action Blueprint`,
    `My Polytechnic Action Blueprint (${trackTitle} · ${readinessPct}% ready) — polytechnicstrangers.bd/toolkit`,
    preferShare,
  );
}

export interface ExportInstituteSummaryCardOptions {
  dataset: BtebDatasetSummary;
  institute: BtebInstituteSummaryItem;
  nationalPassRatePct: number;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Generates a crisp 9:16 (1080×1920) Dark Blueprint Institute Pass Rate Summary PNG
 * with Hind Siliguri safe padding and polytechnicstrangers.bd stamp.
 */
export async function exportInstituteSummaryCardPng(
  options: ExportInstituteSummaryCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const { dataset, institute, nationalPassRatePct, lang, preferShare = false } = options;
  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;
  const accentHex = institute.passRatePct >= 65 ? '#10b981' : '#f59e0b';
  drawBlueprintBackdrop(ctx, W, H, accentHex);

  // Header Badge
  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn'
      ? 'BTEB ইনস্টিটিউট রেজাল্ট অ্যানালিটিক্স'
      : 'BTEB INSTITUTE RESULT ANALYTICS',
    W / 2,
    132,
  );

  // Sheet title subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 26px ${uiFont}`;
  const sheetLines = wrapCanvasText(
    stripControlAndBidi(dataset.title, false),
    W - 200,
    (t) => ctx.measureText(t).width,
  ).slice(0, 2);
  sheetLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 186 + idx * 40);
  });

  // Institute Code Pill
  const cardX = 96;
  const cardW = W - 192;
  const heroY = 290;
  drawRoundedRect(ctx, cardX, heroY, cardW, 380, 30);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.92)';
  ctx.fill();
  ctx.strokeStyle = `${accentHex}66`;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (institute.instituteCode) {
    drawRoundedRect(ctx, W / 2 - 150, heroY + 34, 300, 48, 14);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.font = `700 24px ${MONO_FONT}`;
    ctx.fillText(`CODE ${institute.instituteCode}`, W / 2, heroY + 67);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 44px ${uiFont}`;
  const instLines = wrapCanvasText(
    stripControlAndBidi(institute.instituteName, false),
    cardW - 84,
    (t) => ctx.measureText(t).width,
  ).slice(0, 3);
  const instStartY = institute.instituteCode ? heroY + 150 : heroY + 120;
  instLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, instStartY + idx * 62);
  });

  // Giant Pass Rate Ring/Metric Panel
  const metricY = 720;
  drawRoundedRect(ctx, cardX, metricY, cardW, 360, 30);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn' ? 'সামগ্রিক পাসের হার' : 'INSTITUTE PASS RATE',
    W / 2,
    metricY + 62,
  );

  ctx.fillStyle = accentHex;
  ctx.font = `800 124px ${MONO_FONT}`;
  ctx.fillText(`${institute.passRatePct.toFixed(1)}%`, W / 2, metricY + 206);

  // Pass vs Referred Progress Bar
  const barX = cardX + 56;
  const barW = cardW - 112;
  const barY = metricY + 258;
  drawRoundedRect(ctx, barX, barY, barW, 24, 12);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.fill();

  const fillW = Math.max(
    18,
    Math.round((Math.min(100, Math.max(0, institute.passRatePct)) / 100) * barW),
  );
  drawRoundedRect(ctx, barX, barY, fillW, 24, 12);
  ctx.fillStyle = accentHex;
  ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 22px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn'
      ? `জাতীয় গড় পাসের হার: ${nationalPassRatePct.toFixed(1)}%`
      : `National Sheet Average: ${nationalPassRatePct.toFixed(1)}%`,
    W / 2,
    metricY + 324,
  );

  // 3 KPI Boxes (Total, Passed, Referred)
  const kpiY = 1130;
  const gap = 24;
  const boxW = Math.floor((cardW - gap * 2) / 3);
  const kpis = [
    {
      label: lang === 'bn' ? 'মোট শিক্ষার্থী' : 'TOTAL',
      val: institute.totalRolls.toLocaleString(),
      color: '#f8fafc',
      border: 'rgba(148, 163, 184, 0.24)',
    },
    {
      label: lang === 'bn' ? 'পাস করেছে' : 'PASSED',
      val: institute.passedCount.toLocaleString(),
      color: '#34d399',
      border: 'rgba(16, 185, 129, 0.42)',
    },
    {
      label: lang === 'bn' ? 'রেফার্ড' : 'REFERRED',
      val: institute.referredCount.toLocaleString(),
      color: '#fb7185',
      border: 'rgba(251, 113, 133, 0.42)',
    },
  ];

  kpis.forEach((k, idx) => {
    const bx = cardX + idx * (boxW + gap);
    drawRoundedRect(ctx, bx, kpiY, boxW, 210, 24);
    ctx.fillStyle = 'rgba(18, 22, 31, 0.9)';
    ctx.fill();
    ctx.strokeStyle = k.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 22px ${uiFont}`;
    ctx.fillText(k.label, bx + boxW / 2, kpiY + 66);

    ctx.fillStyle = k.color;
    ctx.font = `800 54px ${MONO_FONT}`;
    ctx.fillText(k.val, bx + boxW / 2, kpiY + 146);
  });

  // Meta note
  ctx.fillStyle = '#64748b';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? `প্রবিধান ${dataset.regulation} · ${dataset.semester}ম পর্ব · জিরো-পিআইআই অ্যানালিটিক্স`
      : `Regulation ${dataset.regulation} · Semester ${dataset.semester} · Zero-PII Analytics`,
    W / 2,
    1440,
  );

  // Footer Stamp
  const footerLineY = H - 220;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(W - 120, footerLineY);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, footerLineY + 74);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'ইনস্টিটিউট-ভিত্তিক বিটিইবি রেজাল্ট · /institute-results'
      : 'Institute-Wise BTEB Result Analytics · /institute-results',
    W / 2,
    footerLineY + 124,
  );

  const safeSlug = (institute.instituteCode || 'institute').replace(/[^a-z0-9]/gi, '');
  return deliverCanvasPng(
    canvas,
    `bteb-institute-${safeSlug}-summary.png`,
    `${institute.instituteName} — BTEB Result Summary`,
    `${institute.instituteName} Pass Rate: ${institute.passRatePct.toFixed(1)}% (${institute.passedCount}/${institute.totalRolls}) — polytechnicstrangers.bd/institute-results`,
    preferShare,
  );
}

export interface ExportCustomExamRoutineCardOptions {
  title: string;
  departmentLabel: string;
  semester: number;
  entries: readonly CustomRoutineEntry[];
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Generates a crisp 9:16 (1080×1920) Dark Blueprint Personal Exam Routine PNG
 * with Hind Siliguri safe padding and polytechnicstrangers.bd stamp.
 */
export async function exportCustomExamRoutineCardPng(
  options: ExportCustomExamRoutineCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const { title, departmentLabel, semester, entries, lang, preferShare = false } = options;
  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;
  const accentHex = '#10b981';
  drawBlueprintBackdrop(ctx, W, H, accentHex);

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#34d399';
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn'
      ? 'ব্যক্তিগত বিটিইবি পরীক্ষার রুটিন'
      : 'PERSONAL BTEB EXAM ROUTINE',
    W / 2,
    126,
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 48px ${uiFont}`;
  const titleLines = wrapCanvasText(
    stripControlAndBidi(title, false) || 'My Exam Routine',
    W - 180,
    (t) => ctx.measureText(t).width,
  ).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 196 + idx * 62);
  });

  const semLabel =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[Math.max(0, Math.min(7, semester - 1))]} পর্ব`
      : `${SEMESTER_ORDINALS_EN[Math.max(0, Math.min(7, semester - 1))]} Semester`;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 26px ${uiFont}`;
  ctx.fillText(`${departmentLabel}  ·  ${semLabel}`, W / 2, 314);

  // Sorted routine list (up to 11 rows fit cleanly on 9:16 with generous breathing room)
  const sorted = sortRoutineEntriesChronologically(entries).slice(0, 11);
  const cardX = 84;
  const cardW = W - 168;
  const listTop = 368;
  const rowH = sorted.length > 8 ? 106 : 122;
  const rowGap = 14;

  sorted.forEach((row, idx) => {
    const ry = listTop + idx * (rowH + rowGap);
    drawRoundedRect(ctx, cardX, ry, cardW, rowH, 20);
    ctx.fillStyle = row.isReferred
      ? 'rgba(245, 158, 11, 0.10)'
      : 'rgba(18, 22, 31, 0.90)';
    ctx.fill();
    ctx.strokeStyle = row.isReferred
      ? 'rgba(245, 158, 11, 0.42)'
      : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Left Date Block
    drawRoundedRect(ctx, cardX + 18, ry + 16, 196, rowH - 32, 14);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#34d399';
    ctx.font = `700 24px ${MONO_FONT}`;
    ctx.fillText(row.examDate || 'TBD', cardX + 18 + 98, ry + rowH * 0.46);

    const shiftMeta = EXAM_SHIFT_META[row.shift];
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 20px ${uiFont}`;
    ctx.fillText(
      lang === 'bn' ? shiftMeta.timeBn : shiftMeta.timeEn,
      cardX + 18 + 98,
      ry + rowH * 0.78,
    );

    // Subject Code + Title
    ctx.textAlign = 'left';
    ctx.fillStyle = row.isReferred ? '#fbbf24' : '#34d399';
    ctx.font = `700 22px ${MONO_FONT}`;
    const codeTag = row.isReferred ? `${row.code} · REFERRED` : row.code;
    ctx.fillText(codeTag, cardX + 236, ry + rowH * 0.42);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 28px ${uiFont}`;
    const subLines = wrapCanvasText(
      stripControlAndBidi(row.subject, false),
      cardW - 266,
      (t) => ctx.measureText(t).width,
    ).slice(0, 1);
    ctx.fillText(subLines[0] ?? row.subject, cardX + 236, ry + rowH * 0.78);
  });

  // Footer Stamp
  const footerLineY = H - 200;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(W - 120, footerLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, footerLineY + 70);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'নিজের পরীক্ষার রুটিন বানাও · /exam-routine'
      : 'Build Your Custom BTEB Exam Routine · /exam-routine',
    W / 2,
    footerLineY + 118,
  );

  return deliverCanvasPng(
    canvas,
    `my-bteb-exam-routine-sem${semester}.png`,
    `${title} — BTEB Exam Routine`,
    `My Custom BTEB Exam Routine (${departmentLabel}) — polytechnicstrangers.bd/exam-routine`,
    preferShare,
  );
}

export interface SemesterGpaCardExportOptions {
  departmentLabel: string;
  semester: number;
  gpa: number | null;
  displayLetter: string | null;
  status: 'PASSED' | 'REFERRED' | 'EMPTY';
  scoredCredits: number;
  passedCount: number;
  referredCount: number;
  rows: ReadonlyArray<{
    code: string;
    name: string;
    credits: number;
    letter: string;
    point: number;
    isReferred: boolean;
  }>;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a crisp 1080x1920 (9:16) dark-blueprint Semester GPA Prediction Card PNG
 * rendered with Hind Siliguri + JetBrains Mono and `polytechnicstrangers.bd` stamp.
 */
export async function exportSemesterGpaCardPng(
  options: SemesterGpaCardExportOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const W = POLY_FLEX_CARD_W;
  const H = POLY_FLEX_CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const {
    departmentLabel,
    semester,
    gpa,
    displayLetter,
    status,
    scoredCredits,
    passedCount,
    referredCount,
    rows,
    lang,
    preferShare = false,
  } = options;

  const isReferred = status === 'REFERRED';
  const accentHex = isReferred ? '#f59e0b' : '#10b981';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;

  drawBlueprintBackdrop(ctx, W, H, accentHex);

  ctx.textAlign = 'center';
  ctx.fillStyle = isReferred ? '#fbbf24' : '#34d399';
  ctx.font = `700 26px ${MONO_FONT}`;
  const semText =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[Math.max(0, Math.min(7, semester - 1))]} পর্ব`
      : `${SEMESTER_ORDINALS_EN[Math.max(0, Math.min(7, semester - 1))]} Semester`;
  ctx.fillText(
    `BTEB 4.00 · ${stripControlAndBidi(departmentLabel, false).toUpperCase()} · ${semText.toUpperCase()}`,
    W / 2,
    154,
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 54px ${uiFont}`;
  ctx.fillText(
    lang === 'bn' ? 'সেমিস্টার জিপিএ প্রেডিকশন' : 'Semester GPA Prediction',
    W / 2,
    228,
  );

  const heroX = 96;
  const heroY = 278;
  const heroW = W - 192;
  const heroH = 310;
  drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 30);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.94)';
  ctx.fill();
  ctx.strokeStyle = isReferred
    ? 'rgba(245, 158, 11, 0.45)'
    : 'rgba(16, 185, 129, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 24px ${MONO_FONT}`;
  ctx.fillText(
    isReferred
      ? lang === 'bn'
        ? 'সতর্কতা · রেফার্ড স্ট্যাটাস (< ৪০%)'
        : 'STATUS · REFERRED (< 40% SUBJECT)'
      : lang === 'bn'
        ? 'ক্রেডিট-ওয়েটেড সেমিস্টার জিপিএ'
        : 'CREDIT-WEIGHTED SEMESTER GPA',
    W / 2,
    heroY + 62,
  );

  ctx.fillStyle = isReferred ? '#fbbf24' : '#34d399';
  ctx.font = `800 132px ${MONO_FONT}`;
  ctx.fillText(gpa !== null ? gpa.toFixed(2) : '0.00', W / 2, heroY + 198);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 28px ${uiFont}`;
  const subSummary =
    lang === 'bn'
      ? `গ্রেড: ${displayLetter ?? '—'}  ·  ক্রেডিট: ${scoredCredits}  ·  পাস: ${passedCount}${referredCount > 0 ? `  ·  রেফার্ড: ${referredCount}` : ''}`
      : `Grade: ${displayLetter ?? '—'}  ·  Credits: ${scoredCredits}  ·  Passed: ${passedCount}${referredCount > 0 ? `  ·  Referred: ${referredCount}` : ''}`;
  ctx.fillText(subSummary, W / 2, heroY + 266);

  const visibleRows = rows.slice(0, 9);
  const listTop = 626;
  const rowH = visibleRows.length > 7 ? 96 : 110;
  const rowGap = 14;

  visibleRows.forEach((row, idx) => {
    const ry = listTop + idx * (rowH + rowGap);
    drawRoundedRect(ctx, heroX, ry, heroW, rowH, 18);
    ctx.fillStyle = row.isReferred
      ? 'rgba(245, 158, 11, 0.12)'
      : 'rgba(18, 22, 31, 0.88)';
    ctx.fill();
    ctx.strokeStyle = row.isReferred
      ? 'rgba(245, 158, 11, 0.42)'
      : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = row.isReferred ? '#fbbf24' : '#34d399';
    ctx.font = `700 22px ${MONO_FONT}`;
    ctx.fillText(
      `${stripControlAndBidi(row.code || 'SUB', false)} · ${row.credits} Cr`,
      heroX + 24,
      ry + rowH * 0.4,
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 26px ${uiFont}`;
    const titleLines = wrapCanvasText(
      stripControlAndBidi(row.name || 'Subject', false),
      heroW - 220,
      (t) => ctx.measureText(t).width,
    ).slice(0, 1);
    ctx.fillText(titleLines[0] ?? row.name, heroX + 24, ry + rowH * 0.78);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.isReferred ? '#fbbf24' : '#34d399';
    ctx.font = `800 32px ${MONO_FONT}`;
    ctx.fillText(row.letter, heroX + heroW - 26, ry + rowH * 0.48);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 21px ${MONO_FONT}`;
    ctx.fillText(row.point.toFixed(2), heroX + heroW - 26, ry + rowH * 0.8);
  });

  const footerLineY = H - 200;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerLineY);
  ctx.lineTo(W - 120, footerLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, footerLineY + 70);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'সাবজেক্ট-ভিত্তিক বিটিইবি জিপিএ ক্যালকুলেটর · /gpa-calculator'
      : 'Subject-Wise BTEB GPA Calculator · /gpa-calculator',
    W / 2,
    footerLineY + 118,
  );

  return deliverCanvasPng(
    canvas,
    `bteb-semester-${semester}-gpa-prediction.png`,
    `BTEB Semester ${semester} GPA Prediction`,
    `My BTEB Semester ${semester} GPA Prediction (${gpa !== null ? gpa.toFixed(2) : '0.00'}) — polytechnicstrangers.bd/gpa-calculator`,
    preferShare,
  );
}



