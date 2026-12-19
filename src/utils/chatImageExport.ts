import type { ChatMessage } from '../shared/constants';
import { formatMessageTime, stripControlAndBidi } from '../shared/validation';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        if (ctx.measureText(word).width <= maxWidth) {
          currentLine = word;
        } else {
          // Break very long single word safely
          let chunk = '';
          for (const ch of Array.from(word)) {
            const next = chunk + ch;
            if (ctx.measureText(next).width <= maxWidth) {
              chunk = next;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          currentLine = chunk;
        }
      }
    }
    if (currentLine) lines.push(currentLine);
  }

  return lines;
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

export function exportChatAsPng(
  messages: ChatMessage[],
  contextLine: string | null,
  theme: 'light' | 'dark',
): boolean {
  if (typeof document === 'undefined' || messages.length === 0) return false;

  const recent = messages.slice(-24);
  const scale = 2;
  const width = 760;
  const padX = 40;
  const maxBubbleWidth = 490;
  const bubblePadX = 18;
  const bubblePadY = 12;
  const lineHeight = 26;
  const fontFamily = '"Inter", "Noto Sans Bengali", system-ui, sans-serif';

  const isDark = theme === 'dark';
  const bg = isDark ? '#09090b' : '#fafaf9';
  const headerBg = isDark ? '#18181b' : '#ffffff';
  const borderCol = isDark ? '#27272a' : '#e4e4e7';
  const textPrimary = isDark ? '#f4f4f5' : '#18181b';
  const textMuted = isDark ? '#a1a1aa' : '#71717a';
  const youBubbleBg = isDark ? '#0d9488' : '#0f766e';
  const strangerBubbleBg = isDark ? '#18181b' : '#ffffff';

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return false;
  mctx.font = `400 17px ${fontFamily}`;

  interface LayoutItem {
    msg: ChatMessage;
    lines: string[];
    bubbleW: number;
    bubbleH: number;
    blockH: number;
  }

  const items: LayoutItem[] = recent.map((msg) => {
    const isIcebreaker = msg.sender === 'system' || msg.kind === 'icebreaker';
    const maxW = isIcebreaker ? width - padX * 2 - 40 : maxBubbleWidth;
    const rawText =
      msg.kind === 'stamp' ? `[Vibe Stamp] ${msg.text}` : msg.text;
    const lines = wrapCanvasText(
      mctx,
      stripControlAndBidi(rawText, true),
      maxW - bubblePadX * 2,
    );
    let maxLineW = isIcebreaker ? 240 : 60;
    for (const line of lines) {
      maxLineW = Math.max(maxLineW, mctx.measureText(line).width);
    }
    const bubbleW = Math.min(maxW, Math.ceil(maxLineW + bubblePadX * 2));
    const replyExtra = msg.replyTo ? 22 : isIcebreaker ? 22 : 0;
    const bubbleH = lines.length * lineHeight + bubblePadY * 2 + replyExtra;
    const blockH = bubbleH + 26; // timestamp line
    return { msg, lines, bubbleW, bubbleH, blockH };
  });

  const headerH = 88;
  const footerH = 68;
  const bodyPadY = 28;
  const gap = 14;
  const contentH =
    items.reduce((sum, it) => sum + it.blockH, 0) +
    Math.max(0, items.length - 1) * gap;
  const height = headerH + bodyPadY * 2 + contentH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = headerBg;
  ctx.fillRect(0, 0, width, headerH);
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(width, headerH);
  ctx.stroke();

  ctx.fillStyle = textPrimary;
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText('Polytechnic Strangers', padX, 40);

  ctx.fillStyle = textMuted;
  ctx.font = `400 14px ${fontFamily}`;
  ctx.fillText(
    contextLine
      ? stripControlAndBidi(contextLine, false).slice(0, 96)
      : 'Anonymous 1-on-1 Student Chat',
    padX,
    64,
  );

  // Messages
  let y = headerH + bodyPadY;
  for (const item of items) {
    const isIcebreaker =
      item.msg.sender === 'system' || item.msg.kind === 'icebreaker';
    const isYou = item.msg.sender === 'you';
    const x = isIcebreaker
      ? Math.round((width - item.bubbleW) / 2)
      : isYou
        ? width - padX - item.bubbleW
        : padX;

    drawRoundedRect(ctx, x, y, item.bubbleW, item.bubbleH, 16);
    ctx.fillStyle = isIcebreaker
      ? isDark
        ? '#132a27'
        : '#f0fdfa'
      : isYou
        ? youBubbleBg
        : strangerBubbleBg;
    ctx.fill();
    if (!isYou) {
      ctx.strokeStyle = isIcebreaker
        ? isDark
          ? '#115e59'
          : '#99f6e4'
        : borderCol;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    let textY = y + bubblePadY;
    if (isIcebreaker) {
      ctx.fillStyle = isDark ? '#5eead4' : '#0f766e';
      ctx.font = `600 12px ${fontFamily}`;
      const label = item.msg.icebreakerCategory
        ? `Polytechnic Icebreaker · ${item.msg.icebreakerCategory}`
        : 'Polytechnic Icebreaker';
      ctx.fillText(label, x + bubblePadX, textY + 12);
      textY += 22;
    } else if (item.msg.replyTo) {
      ctx.fillStyle = isYou ? 'rgba(255,255,255,0.78)' : textMuted;
      ctx.font = `500 12px ${fontFamily}`;
      const prefix =
        item.msg.replyTo.sender === 'you'
          ? 'You: '
          : item.msg.replyTo.sender === 'system'
            ? 'Icebreaker: '
            : 'Stranger: ';
      const snippet = `${prefix}${stripControlAndBidi(item.msg.replyTo.text, false)}`.slice(
        0,
        48,
      );
      ctx.fillText(snippet, x + bubblePadX, textY + 12);
      textY += 22;
    }

    ctx.fillStyle = isYou ? '#ffffff' : textPrimary;
    ctx.font = `${isIcebreaker ? '500' : '400'} 17px ${fontFamily}`;
    for (const line of item.lines) {
      ctx.fillText(line, x + bubblePadX, textY + 18);
      textY += lineHeight;
    }

    // Timestamp & reaction summary
    const reactionEmojis = [item.msg.reactions.you, item.msg.reactions.stranger]
      .filter(Boolean)
      .join(' ');
    const meta = reactionEmojis
      ? `${formatMessageTime(item.msg.timestamp)}  ${reactionEmojis}`
      : formatMessageTime(item.msg.timestamp);
    ctx.fillStyle = textMuted;
    ctx.font = `400 12px ${fontFamily}`;
    ctx.textAlign = isIcebreaker ? 'center' : isYou ? 'right' : 'left';
    ctx.fillText(
      meta,
      isIcebreaker ? width / 2 : isYou ? x + item.bubbleW - 4 : x + 4,
      y + item.bubbleH + 17,
    );
    ctx.textAlign = 'left';

    y += item.blockH + gap;
  }

  // Subtle watermark footer
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, height - footerH);
  ctx.lineTo(width - padX, height - footerH);
  ctx.stroke();

  ctx.fillStyle = textMuted;
  ctx.globalAlpha = 0.7;
  ctx.font = `500 14px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText('polytechnicstrangers.bd', width / 2, height - 28);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `polytechnic-strangers-chat-${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
