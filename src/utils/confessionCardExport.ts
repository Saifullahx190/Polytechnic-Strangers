import {
  CONFESSION_CATEGORY_META,
  formatConfessionExpiresIn,
  type CampusConfessionPublic,
} from '../shared/confessions.ts';
import { ANY_INSTITUTE } from '../shared/institutes.ts';
import { getShortDepartmentName } from '../shared/departmentTheme.ts';
import { stripControlAndBidi } from '../shared/validation.ts';

export const CONFESSION_CARD_WIDTH = 1080;
export const CONFESSION_CARD_HEIGHT = 1350; // 4:5 ratio (FB/IG feed & Story friendly)

export interface ConfessionCardModel {
  instituteLabel: string;
  departmentBadge: string | null;
  categoryEmoji: string;
  categoryLabel: string;
  accentHex: string;
  text: string;
  expiresLabel: string;
  reactionsSummary: string;
}

export function buildConfessionCardModel(
  confession: CampusConfessionPublic,
  lang: 'en' | 'bn' = 'en',
  nowMs = Date.now(),
): ConfessionCardModel {
  const meta = CONFESSION_CATEGORY_META[confession.category];
  const instituteLabel =
    confession.institute === ANY_INSTITUTE
      ? lang === 'bn'
        ? 'যেকোনো পলিটেকনিক'
        : 'All Polytechnics'
      : stripControlAndBidi(confession.institute, false).trim().slice(0, 46);

  const departmentBadge = confession.department
    ? getShortDepartmentName(confession.department)
    : null;

  const cleanText = stripControlAndBidi(confession.text, true).trim();
  const expiresLabel = formatConfessionExpiresIn(
    confession.expiresAt,
    nowMs,
    lang,
  );

  const r = confession.reactions;
  const reactionsSummary =
    confession.totalReactions > 0
      ? `❤️ ${r.heart}   😂 ${r.laugh}   🔥 ${r.fire}   🫂 ${r.hug}`
      : lang === 'bn'
        ? 'অ্যানোনিমাস পলিটেকনিক কনফেশন'
        : 'Anonymous Polytechnic Confession';

  return {
    instituteLabel,
    departmentBadge,
    categoryEmoji: meta.emoji,
    categoryLabel: lang === 'bn' ? meta.labelBn : meta.labelEn,
    accentHex: meta.accentHex,
    text: cleanText,
    expiresLabel,
    reactionsSummary,
  };
}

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

/**
 * Word-wraps mixed English & Bengali text cleanly for HTML5 Canvas,
 * respecting explicit newlines and gracefully breaking ultra-long tokens.
 */
export function wrapCanvasText(
  text: string,
  maxWidth: number,
  measureWidth: (s: string) => number,
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureWidth(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = '';
      }

      // If single word exceeds maxWidth, slice by grapheme/code point
      if (measureWidth(word) > maxWidth) {
        let chunk = '';
        for (const ch of Array.from(word)) {
          if (measureWidth(chunk + ch) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }

    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

/**
 * Generates and downloads (or shares via Web Share API when supported) a sleek
 * 1080×1350 (4:5) Dark Engineering Blueprint Confession Card PNG with Hind Siliguri
 * Bengali typography, institute badge, category pill, expiry timestamp, and
 * subtle `polytechnicstrangers.bd` watermark.
 */
export async function exportConfessionCardPng(
  confession: CampusConfessionPublic,
  lang: 'en' | 'bn' = 'en',
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';

  // Wait briefly for Hind Siliguri webfont if document.fonts is available
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
  } catch {
    // Proceed cleanly even if FontFaceSet check fails
  }

  const model = buildConfessionCardModel(confession, lang);
  const W = CONFESSION_CARD_WIDTH;
  const H = CONFESSION_CARD_HEIGHT;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const banglaFont = '"Hind Siliguri", "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  const displayFont = '"Plus Jakarta Sans", "Hind Siliguri", "Inter", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", "Hind Siliguri", ui-monospace, SFMono-Regular, monospace';

  // 1. Deep Obsidian Engineering Blueprint Canvas
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#070b12');
  bgGrad.addColorStop(0.55, '#090e17');
  bgGrad.addColorStop(1, '#071319');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient radial glow tinted with category accent
  const glow = ctx.createRadialGradient(W * 0.5, 420, 40, W * 0.5, 420, 560);
  glow.addColorStop(0, `${model.accentHex}26`);
  glow.addColorStop(0.65, 'rgba(20, 184, 166, 0.06)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Crisp blueprint dot-grid overlay
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let gx = 48; gx < W; gx += 48) {
    for (let gy = 48; gy < H; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Outer technical blueprint frame
  const pad = 54;
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.24)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 34);
  ctx.stroke();

  // Corner CAD ticks
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.58)';
  ctx.lineWidth = 3;
  const tick = 20;
  for (const [cx, cy] of [
    [pad + 26, pad + 26],
    [W - pad - 26, pad + 26],
    [pad + 26, H - pad - 26],
    [W - pad - 26, H - pad - 26],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx - tick / 2, cy);
    ctx.lineTo(cx + tick / 2, cy);
    ctx.moveTo(cx, cy - tick / 2);
    ctx.lineTo(cx, cy + tick / 2);
    ctx.stroke();
  }

  // 2. Top Kicker & Brand Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2dd4bf';
  ctx.font = `700 22px ${monoFont}`;
  ctx.fillText('CAMPUS CONFESSIONS · 24H EPHEMERAL', W / 2, 152);

  // Institute + optional Department pill
  const instLine = model.departmentBadge
    ? `${model.instituteLabel}  ·  ${model.departmentBadge}`
    : model.instituteLabel;
  ctx.font = `600 26px ${banglaFont}`;
  const instW = Math.min(W - 180, Math.ceil(ctx.measureText(instLine).width + 64));
  drawRoundedRect(ctx, (W - instW) / 2, 186, instW, 56, 28);
  ctx.fillStyle = 'rgba(24, 24, 27, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e4e4e7';
  ctx.fillText(instLine, W / 2, 223);

  // Category Pill + Expiry Timestamp row
  const catText = `${model.categoryEmoji}  ${model.categoryLabel}`;
  ctx.font = `700 24px ${banglaFont}`;
  const catW = Math.ceil(ctx.measureText(catText).width + 52);
  ctx.font = `600 22px ${banglaFont}`;
  const expW = Math.ceil(ctx.measureText(model.expiresLabel).width + 44);
  const rowGap = 18;
  const totalPillW = catW + rowGap + expW;
  const rowStartX = (W - totalPillW) / 2;
  const rowY = 266;

  // Category pill
  drawRoundedRect(ctx, rowStartX, rowY, catW, 50, 25);
  ctx.fillStyle = `${model.accentHex}24`;
  ctx.fill();
  ctx.strokeStyle = `${model.accentHex}75`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 24px ${banglaFont}`;
  ctx.fillText(catText, rowStartX + catW / 2, rowY + 33);

  // Expiry pill
  drawRoundedRect(ctx, rowStartX + catW + rowGap, rowY, expW, 50, 25);
  ctx.fillStyle = 'rgba(20, 184, 166, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#99f6e4';
  ctx.font = `600 22px ${banglaFont}`;
  ctx.fillText(
    model.expiresLabel,
    rowStartX + catW + rowGap + expW / 2,
    rowY + 33,
  );

  // 3. Central Confession Blueprint Card
  const cardX = 96;
  const cardY = 360;
  const cardW = W - cardX * 2;
  const cardH = 680;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Opening quotation glyph
  ctx.textAlign = 'left';
  ctx.fillStyle = `${model.accentHex}66`;
  ctx.font = `800 116px ${displayFont}`;
  ctx.fillText('“', cardX + 44, cardY + 114);

  // Dynamic font sizing so both short (15ch) and full (280ch) Bangla/EN confessions fit crisply
  const textMaxW = cardW - 120;
  const charLen = Array.from(model.text).length;
  let fontSize = charLen <= 85 ? 50 : charLen <= 165 ? 42 : 35;
  let lineHeight = Math.round(fontSize * 1.56); // generous line-height for Bengali matra/kar

  ctx.font = `600 ${fontSize}px ${banglaFont}`;
  let lines = wrapCanvasText(model.text, textMaxW, (s) => ctx.measureText(s).width);

  // If wrapped text exceeds vertical budget, step down gently once
  while (lines.length * lineHeight > cardH - 200 && fontSize > 28) {
    fontSize -= 3;
    lineHeight = Math.round(fontSize * 1.56);
    ctx.font = `600 ${fontSize}px ${banglaFont}`;
    lines = wrapCanvasText(model.text, textMaxW, (s) => ctx.measureText(s).width);
  }

  // Cap max rendered lines gracefully
  const maxLines = Math.max(1, Math.floor((cardH - 180) / lineHeight));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length > 3 ? `${last.slice(0, -2)}…` : `${last}…`;
  }

  const totalTextH = lines.length * lineHeight;
  const startY = cardY + (cardH - totalTextH) / 2 + fontSize * 0.85;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `600 ${fontSize}px ${banglaFont}`;
  lines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, startY + idx * lineHeight);
  });

  // 4. Reactions summary strip
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 26px ${banglaFont}`;
  ctx.fillText(model.reactionsSummary, W / 2, 1112);

  // Hairline divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 1152);
  ctx.lineTo(W - 140, 1152);
  ctx.stroke();

  // 5. Subtle Watermark Footer
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 38px ${monoFont}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, 1218);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 24px ${banglaFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'বাংলাদেশের পলিটেকনিক শিক্ষার্থীদের অ্যানোনিমাস ক্যাম্পাস দেয়াল'
      : 'Anonymous 24h Polytechnic Confessions & 1-on-1 Chat',
    W / 2,
    1260,
  );

  // Download or Share cleanly
  const filename = `polytechnic-confession-${Date.now()}.png`;
  const dataUrl = canvas.toDataURL('image/png');

  // Always offer immediate reliable download on desktop & mobile browsers
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return 'downloaded';
}
