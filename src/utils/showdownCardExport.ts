import type {
  CampusShowdownSnapshot,
  ShowdownDeptStanding,
} from '../shared/campusShowdown';
import type { UiLanguage } from '../shared/i18n';

export const SHOWDOWN_CARD_W = 1080;
export const SHOWDOWN_CARD_H = 1920; // 9:16 Story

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

function drawCrownVector(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  const halfW = size * 0.56;
  const topY = cy - size * 0.34;
  const botY = cy + size * 0.34;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - halfW, botY);
  ctx.lineTo(cx - halfW * 1.08, topY + size * 0.14);
  ctx.lineTo(cx - halfW * 0.42, cy + size * 0.02);
  ctx.lineTo(cx, topY - size * 0.08);
  ctx.lineTo(cx + halfW * 0.42, cy + size * 0.02);
  ctx.lineTo(cx + halfW * 1.08, topY + size * 0.14);
  ctx.lineTo(cx + halfW, botY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback safely to system fonts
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

export interface ExportShowdownVictoryCardOptions {
  snapshot: CampusShowdownSnapshot;
  lang: UiLanguage;
  preferShare?: boolean;
}

/**
 * Exports a crisp 1080x1920 (9:16 Story) Dark Studio Blueprint "Campus Showdown"
 * Victory Card PNG displaying today's Top 3 departments and live Govt vs. Private
 * tug-of-war standings with safe Hind Siliguri Bangla vowel/matra margins.
 */
export async function exportShowdownVictoryCardPng(
  options: ExportShowdownVictoryCardOptions,
): Promise<'shared' | 'downloaded' | 'failed'> {
  if (typeof document === 'undefined') return 'failed';
  await ensureFontsLoaded();

  const { snapshot, lang, preferShare = false } = options;
  const W = SHOWDOWN_CARD_W;
  const H = SHOWDOWN_CARD_H;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'failed';

  const emerald = '#10b981';
  const uiFont = lang === 'bn' ? BANGLA_FONT : DISPLAY_FONT;

  // 1. Calm dark graphite Studio Blueprint backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#090c12');
  bgGrad.addColorStop(0.55, '#0d121b');
  bgGrad.addColorStop(1, '#081014');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top emerald studio bloom
  const glow = ctx.createRadialGradient(W * 0.5, 320, 40, W * 0.5, 320, 620);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.18)');
  glow.addColorStop(0.55, 'rgba(16, 185, 129, 0.05)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Architectural dot grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
  for (let gx = 48; gx < W; gx += 48) {
    for (let gy = 48; gy < H; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Outer blueprint frame + emerald corner ticks
  const pad = 48;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 32);
  ctx.stroke();

  const tick = 26;
  ctx.strokeStyle = emerald;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pad - 6, pad + tick);
  ctx.lineTo(pad - 6, pad - 6);
  ctx.lineTo(pad + tick, pad - 6);
  ctx.moveTo(W - pad - tick, pad - 6);
  ctx.lineTo(W - pad + 6, pad - 6);
  ctx.lineTo(W - pad + 6, pad + tick);
  ctx.moveTo(pad - 6, H - pad - tick);
  ctx.lineTo(pad - 6, H - pad + 6);
  ctx.lineTo(pad + tick, H - pad + 6);
  ctx.moveTo(W - pad - tick, H - pad + 6);
  ctx.lineTo(W - pad + 6, H - pad + 6);
  ctx.lineTo(W - pad + 6, H - pad - tick);
  ctx.stroke();

  // 2. Header Block (generous vertical clearance for Hind Siliguri matras)
  ctx.textAlign = 'left';
  ctx.fillStyle = emerald;
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillText(`CAMPUS SHOWDOWN  ·  ${snapshot.dayKey} BST`, 92, 164);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 58px ${uiFont}`;
  ctx.fillText(
    lang === 'bn' ? 'আজকের সেরা ৩ ডিপার্টমেন্ট' : "Today's Top 3 Departments",
    92,
    244,
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 28px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'বাংলাদেশ পলিটেকনিক ২৪/৭ লাইভ ডিপার্টমেন্ট শোডাউন'
      : 'Bangladesh Polytechnic 24/7 Live Department Standings',
    92,
    304,
  );

  // 3. Top 3 Department Podium Cards
  const top3: ShowdownDeptStanding[] = snapshot.departments.slice(0, 3);
  const rankAccents = ['#10b981', '#38bdf8', '#f59e0b'];
  const cardX = 88;
  const cardW = W - 176;
  const firstCardY = 384;
  const cardH = 248;
  const cardGap = 32;

  top3.forEach((dept, idx) => {
    const cy = firstCardY + idx * (cardH + cardGap);
    const accent = rankAccents[idx] ?? emerald;
    const isLeader = idx === 0;

    drawRoundedRect(ctx, cardX, cy, cardW, cardH, 28);
    ctx.fillStyle = isLeader
      ? 'rgba(16, 185, 129, 0.10)'
      : 'rgba(18, 22, 31, 0.88)';
    ctx.fill();
    ctx.strokeStyle = isLeader
      ? 'rgba(16, 185, 129, 0.52)'
      : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = isLeader ? 2.5 : 1.5;
    ctx.stroke();

    // Rank badge box
    const badgeSize = 80;
    const badgeX = cardX + 36;
    const badgeY = cy + 38;
    drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 20);
    ctx.fillStyle = `${accent}22`;
    ctx.fill();
    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `800 36px ${MONO_FONT}`;
    ctx.fillText(`#${dept.rank}`, badgeX + badgeSize / 2, badgeY + 53);

    // Crown next to leader title
    const titleX = badgeX + badgeSize + 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 42px ${uiFont}`;
    const deptTitle = lang === 'bn' ? dept.labelBn : dept.labelEn;
    ctx.fillText(deptTitle, titleX, cy + 84);

    if (isLeader) {
      drawCrownVector(ctx, cardX + cardW - 68, cy + 68, 36, '#fbbf24');
    }

    // Sub-meta (actions & share)
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 24px ${uiFont}`;
    const metaCopy =
      lang === 'bn'
        ? `${dept.actionsCount}টি ভেরিফায়েড একশন  ·  ${dept.sharePct}% শেয়ার`
        : `${dept.actionsCount} verified actions  ·  ${dept.sharePct}% daily share`;
    ctx.fillText(metaCopy, titleX, cy + 132);

    // Points value right-aligned
    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.font = `800 46px ${MONO_FONT}`;
    ctx.fillText(`${dept.points.toLocaleString()} PTS`, cardX + cardW - 38, cy + 132);

    // Progress bar track + fill
    const trackX = cardX + 36;
    const trackY = cy + 178;
    const trackW = cardW - 72;
    const trackH = 26;
    drawRoundedRect(ctx, trackX, trackY, trackW, trackH, 13);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();

    const clampedScale = Math.max(0.06, Math.min(1, dept.barScale));
    const fillW = Math.max(28, Math.round(trackW * clampedScale));
    drawRoundedRect(ctx, trackX, trackY, fillW, trackH, 13);
    ctx.fillStyle = accent;
    ctx.fill();
  });

  // 4. Govt vs. Private Tug-of-War Panel
  const tugY = 1236;
  const tugH = 316;
  drawRoundedRect(ctx, cardX, tugY, cardW, tugH, 28);
  ctx.fillStyle = 'rgba(18, 22, 31, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillText(
    lang === 'bn'
      ? 'সরকারি বনাম বেসরকারি · টাগ-অফ-ওয়ার'
      : 'GOVT VS. PRIVATE · TUG-OF-WAR',
    cardX + 40,
    tugY + 60,
  );

  // Left: Govt
  ctx.textAlign = 'left';
  ctx.fillStyle = '#10b981';
  ctx.font = `800 54px ${MONO_FONT}`;
  ctx.fillText(`${snapshot.sectors.govt.pct}%`, cardX + 40, tugY + 144);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 26px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? `সরকারি পলিটেকনিক (${snapshot.sectors.govt.points} pts)`
      : `Govt Polytechnic (${snapshot.sectors.govt.points} pts)`,
    cardX + 40,
    tugY + 190,
  );

  // Right: Private
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38bdf8';
  ctx.font = `800 54px ${MONO_FONT}`;
  ctx.fillText(
    `${snapshot.sectors.private.pct}%`,
    cardX + cardW - 40,
    tugY + 144,
  );

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 26px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? `বেসরকারি পলিটেকনিক (${snapshot.sectors.private.points} pts)`
      : `Private Polytechnic (${snapshot.sectors.private.points} pts)`,
    cardX + cardW - 40,
    tugY + 190,
  );

  // Tug-of-war split bar
  const barX = cardX + 40;
  const barY = tugY + 232;
  const barW = cardW - 80;
  const barH = 34;

  drawRoundedRect(ctx, barX, barY, barW, barH, 17);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  const govtWidth = Math.max(
    24,
    Math.min(barW - 24, Math.round((barW * snapshot.sectors.govt.pct) / 100)),
  );
  drawRoundedRect(ctx, barX, barY, govtWidth, barH, 17);
  ctx.fillStyle = '#10b981';
  ctx.fill();

  // Center rope divider marker
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(barX + govtWidth - 3, barY - 4, 6, barH + 8);

  // 5. Footer Stamp (9:16 story safe bottom zone)
  const footerY = 1656;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, footerY);
  ctx.lineTo(W - 120, footerY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 42px ${MONO_FONT}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, footerY + 74);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 26px ${uiFont}`;
  ctx.fillText(
    lang === 'bn'
      ? 'তোমার ডিপার্টমেন্টকে শীর্ষে নিতে আজই আড্ডা ও স্টাডি স্প্রিন্ট করো'
      : 'Chat, win Arcade matches & complete Study Sprints to lift your dept',
    W / 2,
    footerY + 128,
  );

  const leaderLabel = snapshot.leaderDept
    ? lang === 'bn'
      ? snapshot.leaderDept.labelBn
      : snapshot.leaderDept.shortLabel
    : 'CST';

  return deliverCanvasPng(
    canvas,
    `campus-showdown-${snapshot.dayKey}.png`,
    lang === 'bn'
      ? `ক্যাম্পাস শোডাউন · আজকের শীর্ষে ${leaderLabel}`
      : `Campus Showdown · ${leaderLabel} Leads Today`,
    lang === 'bn'
      ? `আজকের পলিটেকনিক শোডাউনে শীর্ষে ${leaderLabel}! সরকারি ${snapshot.sectors.govt.pct}% বনাম বেসরকারি ${snapshot.sectors.private.pct}% — polytechnicstrangers.bd`
      : `${leaderLabel} leads today's Polytechnic Campus Showdown! Govt ${snapshot.sectors.govt.pct}% vs Private ${snapshot.sectors.private.pct}% — polytechnicstrangers.bd`,
    preferShare,
  );
}
