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
