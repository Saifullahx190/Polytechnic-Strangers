import { computeChemistryState } from '../shared/chemistry.ts';
import type { ChatMode } from '../shared/constants.ts';
import { stripControlAndBidi } from '../shared/validation.ts';
import {
  getStoryCardBorderAccentMeta,
  type StoryCardBorderAccentId,
} from '../shared/addaPassport.ts';

export interface StoryCardMetrics {
  durationMs: number;
  messagesExchanged: number;
  chemistryPoints: number;
  miniGameWins: number;
  chatMode: ChatMode;
  departmentLabel: string | null;
  accentHex?: string;
  borderAccent?: StoryCardBorderAccentId;
  highestStreakRank?: {
    emoji: string;
    labelEn: string;
    minMinutes: number;
  } | null;
}

export function formatStoryDuration(durationMs: number): string {
  const totalSec = Math.max(1, Math.floor(Math.max(0, durationMs) / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

export interface NormalizedStoryCardSummary {
  durationLabel: string;
  messagesLabel: string;
  chemistryPct: number;
  chemistryTitle: string;
  chemistrySubtitle: string;
  miniGameWinsLabel: string;
  modeLabel: string;
  departmentBadge: string | null;
  accentHex: string;
  borderAccent: StoryCardBorderAccentId;
  streakRankLabel: string | null;
}

const CHEMISTRY_TIER_COPY: Record<
  ReturnType<typeof computeChemistryState>['tier'],
  { title: string; subtitle: string }
> = {
  spark: {
    title: 'Fresh Campus Spark',
    subtitle: 'First hello on the Polytechnic grid',
  },
  warming: {
    title: 'Warming Up Fast',
    subtitle: 'Good energy · Vibe Stamps unlocked',
  },
  vibing: {
    title: 'Tong-er Chaa Vibe',
    subtitle: 'Effortless backbencher flow',
  },
  legendary: {
    title: 'Legendary Campus Adda',
    subtitle: 'Peak Polytechnic wavelength achieved',
  },
};

/**
 * Pure summary builder containing strictly anonymous session stats
 * (zero private chat messages, zero personal identifiers).
 */
export function buildStoryCardSummary(
  metrics: StoryCardMetrics,
): NormalizedStoryCardSummary {
  const chem = computeChemistryState(metrics.chemistryPoints);
  const tierCopy = CHEMISTRY_TIER_COPY[chem.tier];
  const cleanDept = metrics.departmentLabel
    ? stripControlAndBidi(metrics.departmentLabel, false).trim().slice(0, 24)
    : null;

  const streakRankLabel = metrics.highestStreakRank
    ? `${metrics.highestStreakRank.emoji} ${stripControlAndBidi(metrics.highestStreakRank.labelEn, false).trim().slice(0, 28)} · ${metrics.highestStreakRank.minMinutes}m+`
    : null;

  return {
    durationLabel: formatStoryDuration(metrics.durationMs),
    messagesLabel: String(Math.max(0, Math.floor(metrics.messagesExchanged))),
    chemistryPct: chem.points,
    chemistryTitle: tierCopy.title,
    chemistrySubtitle: tierCopy.subtitle,
    miniGameWinsLabel: String(Math.max(0, Math.floor(metrics.miniGameWins))),
    modeLabel:
      metrics.chatMode === 'study' ? 'STUDY / DUET MODE' : 'ADDA MODE',
    departmentBadge: cleanDept || null,
    accentHex: metrics.accentHex || '#14b8a6',
    borderAccent: metrics.borderAccent ?? 'emerald_classic',
    streakRankLabel,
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
 * Generates and downloads a 1080×1920 (9:16 Instagram/Facebook Story-ready)
 * Dark Engineering Blueprint "Adda Summary Story Card" PNG containing ONLY
 * anonymous session highlights — zero private chat text.
 */
export function exportStoryCardPng(metrics: StoryCardMetrics): boolean {
  if (typeof document === 'undefined') return false;

  const summary = buildStoryCardSummary(metrics);
  const W = 1080;
  const H = 1920;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const displayFont = '"Plus Jakarta Sans", "Hind Siliguri", "Inter", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", "Hind Siliguri", ui-monospace, SFMono-Regular, monospace';

  // 1. Deep Obsidian Engineering Blueprint Background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#070b11');
  bgGrad.addColorStop(0.55, '#090d14');
  bgGrad.addColorStop(1, '#061116');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const borderMeta = getStoryCardBorderAccentMeta(summary.borderAccent);

  // Subtle ambient blueprint radial glow tinted by selected Passport border accent
  const topGlow = ctx.createRadialGradient(W * 0.5, 480, 40, W * 0.5, 480, 560);
  topGlow.addColorStop(0, borderMeta.glowTopRgba);
  topGlow.addColorStop(0.6, borderMeta.glowMidRgba);
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  // Crisp blueprint dot-grid overlay
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let gx = 48; gx < W; gx += 48) {
    for (let gy = 48; gy < H; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Outer blueprint technical frame with Passport border accent
  const framePad = 56;
  ctx.strokeStyle = borderMeta.frameStroke;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, framePad, framePad, W - framePad * 2, H - framePad * 2, 36);
  ctx.stroke();

  // Inner subtle precision hairline border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  drawRoundedRect(
    ctx,
    framePad + 12,
    framePad + 12,
    W - (framePad + 12) * 2,
    H - (framePad + 12) * 2,
    28,
  );
  ctx.stroke();

  // Corner CAD ticks
  ctx.strokeStyle = borderMeta.cornerStroke;
  ctx.lineWidth = 3;
  const tick = 22;
  const corners = [
    [framePad + 28, framePad + 28],
    [W - framePad - 28, framePad + 28],
    [framePad + 28, H - framePad - 28],
    [W - framePad - 28, H - framePad - 28],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - tick / 2, cy);
    ctx.lineTo(cx + tick / 2, cy);
    ctx.moveTo(cx, cy - tick / 2);
    ctx.lineTo(cx, cy + tick / 2);
    ctx.stroke();
  }

  // 2. Top Blueprint Header
  ctx.textAlign = 'center';
  ctx.fillStyle = borderMeta.headerTextHex;
  ctx.font = `700 24px ${monoFont}`;
  ctx.fillText(
    `POLYTECHNIC STRANGERS · ${borderMeta.footerLabel}`,
    W / 2,
    170,
  );

  ctx.fillStyle = '#f4f4f5';
  ctx.font = `800 58px ${displayFont}`;
  ctx.fillText('Adda Summary Card', W / 2, 250);

  // Mode + optional Department tags
  const badgeText = summary.departmentBadge
    ? `${summary.modeLabel}  ·  ${summary.departmentBadge.toUpperCase()}`
    : summary.modeLabel;
  ctx.font = `600 24px ${monoFont}`;
  const badgeW = Math.min(760, Math.ceil(ctx.measureText(badgeText).width + 64));
  drawRoundedRect(ctx, (W - badgeW) / 2, 290, badgeW, 56, 28);
  ctx.fillStyle = borderMeta.badgeFill;
  ctx.fill();
  ctx.strokeStyle = borderMeta.badgeStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = borderMeta.badgeTextHex;
  ctx.fillText(badgeText, W / 2, 327);

  // 3. Center Adda Chemistry Arc Gauge
  const ringX = W / 2;
  const ringY = 670;
  const ringR = 210;

  // Base track
  ctx.beginPath();
  ctx.arc(ringX, ringY, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 28;
  ctx.stroke();

  // Active arc
  const startAngle = -Math.PI / 2;
  const sweep = Math.max(0.08, summary.chemistryPct / 100) * Math.PI * 2;
  const arcGrad = ctx.createLinearGradient(
    ringX - ringR,
    ringY - ringR,
    ringX + ringR,
    ringY + ringR,
  );
  arcGrad.addColorStop(0, borderMeta.arcStartHex);
  arcGrad.addColorStop(0.55, borderMeta.arcMidHex);
  arcGrad.addColorStop(1, borderMeta.arcEndHex);

  ctx.beginPath();
  ctx.arc(ringX, ringY, ringR, startAngle, startAngle + sweep);
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Gauge inner text
  ctx.fillStyle = '#a1a1aa';
  ctx.font = `600 22px ${monoFont}`;
  ctx.fillText('ADDA CHEMISTRY', ringX, ringY - 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 108px ${monoFont}`;
  ctx.fillText(`${summary.chemistryPct}%`, ringX, ringY + 46);

  ctx.fillStyle = borderMeta.headerTextHex;
  ctx.font = `700 30px ${displayFont}`;
  ctx.fillText(summary.chemistryTitle, ringX, ringY + 106);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = `500 25px ${displayFont}`;
  ctx.fillText(
    summary.chemistrySubtitle,
    ringX,
    summary.streakRankLabel ? ringY + 258 : ringY + 275,
  );

  // Optional Adda Streak Rank Ribbon (2m Cha Starter -> 20m Legendary Adda)
  if (summary.streakRankLabel) {
    const rankText = `STREAK RANK  ·  ${summary.streakRankLabel.toUpperCase()}`;
    ctx.font = `700 22px ${monoFont}`;
    const rankW = Math.min(820, Math.ceil(ctx.measureText(rankText).width + 56));
    drawRoundedRect(ctx, (W - rankW) / 2, ringY + 282, rankW, 48, 24);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.fillText(rankText, W / 2, ringY + 314);
  }

  // 4. 2x2 Anonymous Engineering Metrics Bento Grid
  const gridLeft = 104;
  const gridTop = 1030;
  const cardGap = 28;
  const cardW = (W - gridLeft * 2 - cardGap) / 2;
  const cardH = 220;

  const cards = [
    {
      label: 'CHAT DURATION',
      value: summary.durationLabel,
      accent: '#2dd4bf',
    },
    {
      label: 'MESSAGES EXCHANGED',
      value: summary.messagesLabel,
      accent: '#38bdf8',
    },
    {
      label: 'ADDA CHEMISTRY',
      value: `${summary.chemistryPct}%`,
      accent: '#f59e0b',
    },
    {
      label: 'MINI-GAME WINS',
      value: summary.miniGameWinsLabel,
      accent: '#a78bfa',
    },
  ];

  cards.forEach((card, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = gridLeft + col * (cardW + cardGap);
    const y = gridTop + row * (cardH + cardGap);

    drawRoundedRect(ctx, x, y, cardW, cardH, 28);
    ctx.fillStyle = 'rgba(24, 24, 27, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small left accent bar
    drawRoundedRect(ctx, x + 28, y + 36, 8, 30, 4);
    ctx.fillStyle = card.accent;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#a1a1aa';
    ctx.font = `600 21px ${monoFont}`;
    ctx.fillText(card.label, x + 50, y + 59);

    ctx.fillStyle = '#fafafa';
    ctx.font = `800 66px ${monoFont}`;
    ctx.fillText(card.value, x + 32, y + 162);
  });

  // 5. Privacy Guarantee Strip & Viral Domain Footer
  ctx.textAlign = 'center';
  drawRoundedRect(ctx, gridLeft, 1546, W - gridLeft * 2, 76, 22);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#6ee7b7';
  ctx.font = `600 24px ${monoFont}`;
  ctx.fillText(
    '100% ANONYMOUS · ZERO CHAT TEXT · ZERO HISTORY',
    W / 2,
    1593,
  );

  // Bottom brand callout
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${monoFont}`;
  ctx.fillText('polytechnicstrangers.bd', W / 2, 1730);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 26px ${displayFont}`;
  ctx.fillText(
    'Talk to a random Polytechnic student in Bangladesh',
    W / 2,
    1782,
  );

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `polytechnic-strangers-story-${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
