import {
  buildWhatsAppUrl,
  countOrderPieces,
  diffDaysISO,
  formatDateDisplay,
  formatLeadTimeLabel,
  formatMoney,
  getLangDir,
  isSafeImageDataUrl,
  t,
  type AtelierProfile,
  type Lang,
  type TailorOrder,
} from './tailor';
import { ta } from './i18nAtelier';

export type ReceiptRowTone = 'default' | 'blue' | 'amber' | 'red' | 'emerald';

export interface ReceiptLayoutRow {
  label: string;
  value: string;
  subtext?: string;
  tone: ReceiptRowTone;
  ltrValue?: boolean;
}

export interface ReceiptHistoryItem {
  date: string;
  by: string;
  amount: string;
}

export interface ReceiptLayoutData {
  receiptNumber: string;
  title: string;
  shopName: string;
  issueDate: string;
  isRtl: boolean;
  isPaid: boolean;
  isOverdue: boolean;
  statusStamp: string;
  rows: ReceiptLayoutRow[];
  priceLabel: string;
  priceValue: string;
  lastPayment: {
    label: string;
    subtext?: string;
    value: string;
  } | null;
  totalPaidLabel: string;
  totalPaidValue: string;
  balanceLabel: string;
  balanceValue: string;
  historyTitle: string;
  history: ReceiptHistoryItem[];
  thanks: string;
  phone: string;
  email: string;
  address: string;
  caption: string;
}

export function buildReceiptNumber(order: Pick<TailorOrder, 'id' | 'dateReception' | 'date'>): string {
  const rawId = String(order.id ?? '').trim();
  const cleanAlnum = rawId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (cleanAlnum.length >= 4) {
    return `R-${cleanAlnum.slice(-6)}`;
  }
  const dateSeed = (order.dateReception || order.date || '').replace(/[^0-9]/g, '');
  if (dateSeed.length >= 4) {
    return `R-${dateSeed.slice(-4)}`;
  }
  return 'R-0001';
}

export function buildReceiptFilename(
  order: Pick<TailorOrder, 'nom' | 'id' | 'dateReception' | 'date'>,
  issueDateDisplay: string,
): string {
  const slug = String(order.nom || 'client')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const dateSlug = String(issueDateDisplay || '')
    .replace(/[^0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const ref = buildReceiptNumber(order).toLowerCase();
  return ['recu', slug || 'client', dateSlug || ref].join('-') + '.png';
}

export function buildReceiptLayoutData(
  order: TailorOrder,
  atelierProfile: AtelierProfile,
  lang: Lang,
  todayDisplay: string,
  todayISO: string,
  adjustment?: { discount?: number; savCost?: number },
): ReceiptLayoutData {
  const shopName = atelierProfile.name?.trim() || t(lang, 'Cahier du tailleur');
  const receiptNumber = buildReceiptNumber(order);
  const discount = Math.max(0, Math.round(Number(adjustment?.discount) || 0));
  const savCost = Math.max(0, Math.round(Number(adjustment?.savCost) || 0));
  const netTotal = Math.max(0, Math.round(order.prix) - discount + savCost);
  const balance = Math.max(0, netTotal - order.paye);
  const isPaid = balance === 0;
  const isOverdue = !order.livre && Boolean(order.date) && order.date < todayISO;
  const leadDays =
    order.dateReception && order.date ? diffDaysISO(order.dateReception, order.date) : null;
  const totalPieces = countOrderPieces(order);

  const piecesSubtext =
    Array.isArray(order.pieces) && order.pieces.length > 0
      ? order.pieces.map((p) => `${p.qty > 1 ? `${p.qty}x ` : ''}${p.name}`).join(' · ')
      : totalPieces > 1
        ? `(${totalPieces} pcs)`
        : undefined;

  const rows: ReceiptLayoutRow[] = [
    {
      label: t(lang, 'Client'),
      value: order.nom || '—',
      tone: 'default',
    },
  ];

  if (order.tel?.trim()) {
    rows.push({
      label: t(lang, 'Téléphone'),
      value: order.tel.trim(),
      tone: 'default',
      ltrValue: true,
    });
  }

  rows.push({
    label: t(lang, 'Vêtement'),
    value: order.habit || '—',
    subtext: piecesSubtext,
    tone: 'default',
  });

  if (order.createdByName?.trim()) {
    rows.push({
      label: t(lang, 'Accepté par'),
      value: order.createdByName.trim(),
      tone: 'default',
    });
  }

  if (order.dateReception) {
    rows.push({
      label: t(lang, 'Date de réception'),
      value: formatDateDisplay(order.dateReception),
      tone: 'blue',
      ltrValue: true,
    });
  }

  if (order.date) {
    rows.push({
      label: order.livre ? t(lang, 'Livraison') : t(lang, 'À livrer le'),
      value: formatDateDisplay(order.date),
      tone: isOverdue ? 'red' : 'amber',
      ltrValue: true,
    });
  }

  if (leadDays !== null && leadDays >= 0) {
    rows.push({
      label: t(lang, 'Délai'),
      value: formatLeadTimeLabel(leadDays, lang),
      tone: 'emerald',
    });
  }

  const validHistory = Array.isArray(order.hist)
    ? order.hist.filter((h) => h && Number.isFinite(h.v) && h.v > 0).slice(-5)
    : [];

  return {
    receiptNumber,
    title: t(lang, 'Facture / Reçu'),
    shopName,
    issueDate: todayDisplay,
    isRtl: getLangDir(lang) === 'rtl',
    isPaid,
    isOverdue,
    statusStamp: isPaid ? t(lang, 'PAYÉ') : t(lang, 'ACOMPTE'),
    rows,
    priceLabel: discount > 0 || savCost > 0 ? ta(lang, 'netTotalLabel') : t(lang, 'Prix'),
    priceValue: formatMoney(netTotal),
    lastPayment: order.dernier
      ? {
          label: `${t(lang, 'Dernier paiement')} (${order.dernier.j})`,
          subtext: order.dernier.par
            ? `${t(lang, 'Encaissé par')} : ${order.dernier.par}`
            : undefined,
          value: formatMoney(order.dernier.v),
        }
      : null,
    totalPaidLabel: t(lang, 'Total versé'),
    totalPaidValue: formatMoney(order.paye),
    balanceLabel: isPaid ? t(lang, 'Tout est payé') : t(lang, 'Reste à payer'),
    balanceValue: formatMoney(balance),
    historyTitle: t(lang, 'Historique des paiements'),
    history: validHistory.map((h) => ({
      date: h.d || todayDisplay,
      by: h.par || shopName,
      amount: formatMoney(h.v),
    })),
    thanks: t(lang, 'Merci'),
    phone: atelierProfile.phone?.trim() || '',
    email: atelierProfile.email?.trim() || '',
    address: atelierProfile.address?.trim() || '',
    caption: `${t(lang, 'Facture / Reçu')} ${receiptNumber} — ${shopName}`,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const clean = String(text || '').trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);

  // Guard against a single ultra-long unbroken word (e.g. long email)
  const finalLines: string[] = [];
  for (const line of lines) {
    if (ctx.measureText(line).width <= maxWidth) {
      finalLines.push(line);
      continue;
    }
    let chunk = '';
    for (const ch of line) {
      if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
        finalLines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) finalLines.push(chunk);
  }
  return finalLines;
}

function loadImageSafely(src: string, timeoutMs = 2500): Promise<HTMLImageElement | null> {
  if (!isSafeImageDataUrl(src)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

function getToneColor(tone: ReceiptRowTone): string {
  switch (tone) {
    case 'blue':
      return '#155db0';
    case 'amber':
      return '#b45309';
    case 'red':
      return '#b92b27';
    case 'emerald':
      return '#0f5c46';
    default:
      return '#101613';
  }
}

export async function renderReceiptToCanvas(
  data: ReceiptLayoutData,
  logoDataUrl?: string,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts
    }
  }

  const logoImg = logoDataUrl ? await loadImageSafely(logoDataUrl) : null;

  const width = 1080;
  const outerPad = 48;
  const cardX = outerPad;
  const cardW = width - outerPad * 2;
  const innerPad = 60;
  const contentX = cardX + innerPad;
  const contentW = cardW - innerPad * 2;

  const sansFont = '"Inter", "Plus Jakarta Sans", "Segoe UI", Roboto, system-ui, sans-serif';
  const displayFont = '"Fraunces", Georgia, "Times New Roman", serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // Measure dynamic height first using a scratch context
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = width;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const headerH = logoImg ? 350 : 250;
  let bodyH = 44; // top padding below header

  // Measure rows
  const rowMeasured = data.rows.map((row) => {
    mctx.font = `600 31px ${sansFont}`;
    const valueLines = wrapCanvasText(mctx, row.value, contentW * 0.58);
    mctx.font = `500 24px ${sansFont}`;
    const subLines = row.subtext ? wrapCanvasText(mctx, row.subtext, contentW * 0.58) : [];
    const height = Math.max(48, valueLines.length * 40 + subLines.length * 32 + 22);
    return { row, valueLines, subLines, height };
  });
  for (const item of rowMeasured) bodyH += item.height;

  // Tear divider spacing
  bodyH += 56;

  // Financial summary box height
  let summaryBoxH = 62 + 64 + 28 + 84 + 34; // price + totalPaid + divider + balance + padding
  if (data.lastPayment) summaryBoxH += data.lastPayment.subtext ? 88 : 58;
  bodyH += summaryBoxH + 34;

  // History mini table height
  if (data.history.length > 0) {
    bodyH += 54 + data.history.length * 48 + 32;
  }

  // Footer height
  mctx.font = `500 25px ${sansFont}`;
  const addressLines = data.address ? wrapCanvasText(mctx, data.address, contentW - 40) : [];
  let footerH = 112;
  if (data.phone) footerH += 38;
  if (data.email) footerH += 38;
  if (addressLines.length > 0) footerH += addressLines.length * 36;
  footerH += 52; // bottom zig-zag padding

  const cardY = outerPad;
  const cardH = headerH + bodyH + footerH;
  const totalHeight = cardY + cardH + outerPad;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Background paper backdrop
  ctx.fillStyle = '#edf1ee';
  ctx.fillRect(0, 0, width, totalHeight);

  // Subtle card shadow + white body with classic sawtooth bottom edge
  const toothW = 28;
  const toothH = 16;
  const teethCount = Math.floor(cardW / toothW);
  const startSawX = cardX + (cardW - teethCount * toothW) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(11, 20, 15, 0.14)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.moveTo(cardX + 28, cardY);
  ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + 28, 28);
  ctx.lineTo(cardX + cardW, cardY + cardH - toothH);
  // Sawtooth bottom edge (right to left)
  for (let i = teethCount - 1; i >= 0; i -= 1) {
    const xRight = startSawX + (i + 1) * toothW;
    const xMid = startSawX + i * toothW + toothW / 2;
    const xLeft = startSawX + i * toothW;
    if (i === teethCount - 1 && xRight < cardX + cardW) {
      ctx.lineTo(xRight, cardY + cardH - toothH);
    }
    ctx.lineTo(xMid, cardY + cardH);
    ctx.lineTo(xLeft, cardY + cardH - toothH);
  }
  ctx.lineTo(cardX, cardY + cardH - toothH);
  ctx.arcTo(cardX, cardY, cardX + 28, cardY, 28);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Clip emerald header to top rounded corners
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cardX + 28, cardY);
  ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + 28, 28);
  ctx.lineTo(cardX + cardW, cardY + headerH);
  ctx.lineTo(cardX, cardY + headerH);
  ctx.arcTo(cardX, cardY, cardX + 28, cardY, 28);
  ctx.closePath();
  ctx.clip();

  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, '#0a3f30');
  grad.addColorStop(0.55, '#0f5c46');
  grad.addColorStop(1, '#124e3c');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Subtle gold bottom accent bar
  ctx.fillStyle = '#d8b268';
  ctx.fillRect(cardX, cardY + headerH - 8, cardW, 8);
  ctx.restore();

  // Header contents
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  let hy = cardY + 42;

  if (logoImg) {
    const logoSize = 96;
    const logoX = cardX + (cardW - logoSize) / 2;
    drawRoundedRect(ctx, logoX - 8, hy - 4, logoSize + 16, logoSize + 16, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, logoX, hy + 4, logoSize, logoSize, 16);
    ctx.clip();
    const scale = Math.min(logoSize / logoImg.width, logoSize / logoImg.height);
    const dw = logoImg.width * scale;
    const dh = logoImg.height * scale;
    ctx.drawImage(logoImg, logoX + (logoSize - dw) / 2, hy + 4 + (logoSize - dh) / 2, dw, dh);
    ctx.restore();
    hy += 130;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0c954';
  ctx.font = `700 22px ${sansFont}`;
  ctx.fillText(data.title.toUpperCase(), width / 2, hy + 18);

  hy += 66;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 46px ${displayFont}`;
  const shopLines = wrapCanvasText(ctx, data.shopName, contentW);
  ctx.fillText(shopLines[0], width / 2, hy);

  hy += 50;
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.direction = 'ltr';
  ctx.font = `600 25px ${monoFont}`;
  ctx.fillText(`${data.receiptNumber}  ·  ${data.issueDate}`, width / 2, hy);

  // Status Stamp Pill overlapping bottom edge of header
  ctx.save();
  const stampText = data.statusStamp.toUpperCase();
  ctx.font = `800 24px ${sansFont}`;
  const stampW = Math.max(180, ctx.measureText(stampText).width + 64);
  const stampH = 50;
  const stampX = cardX + (cardW - stampW) / 2;
  const stampY = cardY + headerH - stampH / 2;
  drawRoundedRect(ctx, stampX, stampY, stampW, stampH, 25);
  ctx.fillStyle = data.isPaid ? '#0f5c46' : '#d97706';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, width / 2, stampY + stampH / 2 + 1);
  ctx.restore();

  // Body rows
  ctx.textBaseline = 'alphabetic';
  let y = cardY + headerH + 66;

  for (let idx = 0; idx < rowMeasured.length; idx += 1) {
    const { row, valueLines, subLines, height } = rowMeasured[idx];
    const startX = data.isRtl ? contentX + contentW : contentX;
    const endX = data.isRtl ? contentX : contentX + contentW;

    // Label
    ctx.direction = data.isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = data.isRtl ? 'right' : 'left';
    ctx.font = `500 28px ${sansFont}`;
    ctx.fillStyle =
      row.tone === 'blue'
        ? '#155db0'
        : row.tone === 'amber'
          ? '#b45309'
          : row.tone === 'red'
            ? '#b92b27'
            : '#55615a';
    ctx.fillText(row.label, startX, y + 6);

    // Value
    ctx.direction = row.ltrValue ? 'ltr' : data.isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = data.isRtl ? 'left' : 'right';
    ctx.font = row.ltrValue ? `700 30px ${monoFont}` : `700 30px ${sansFont}`;
    ctx.fillStyle = getToneColor(row.tone);

    let vy = y + 6;
    for (const line of valueLines) {
      ctx.fillText(line, endX, vy);
      vy += 40;
    }

    if (subLines.length > 0) {
      ctx.direction = data.isRtl ? 'rtl' : 'ltr';
      ctx.font = `500 23px ${sansFont}`;
      ctx.fillStyle = '#5f6b64';
      for (const sline of subLines) {
        ctx.fillText(sline, endX, vy - 2);
        vy += 32;
      }
    }

    y += height;
    if (idx < rowMeasured.length - 1) {
      ctx.strokeStyle = '#ecefed';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX, y - 16);
      ctx.lineTo(contentX + contentW, y - 16);
      ctx.stroke();
    }
  }

  // Dashed ticket tear-line with circular side notches
  const notchY = y + 18;
  ctx.save();
  ctx.fillStyle = '#edf1ee';
  ctx.beginPath();
  ctx.arc(cardX, notchY, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, notchY, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = '#cdd6d0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cardX + 34, notchY);
  ctx.lineTo(cardX + cardW - 34, notchY);
  ctx.stroke();
  ctx.restore();

  y = notchY + 42;

  // Financial summary box
  drawRoundedRect(ctx, contentX, y, contentW, summaryBoxH, 22);
  ctx.fillStyle = data.isPaid ? '#eff8f3' : '#fcf8ef';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = data.isPaid ? '#b7ddc8' : '#e6d3ab';
  ctx.stroke();

  const sxStart = data.isRtl ? contentX + contentW - 34 : contentX + 34;
  const sxEnd = data.isRtl ? contentX + 34 : contentX + contentW - 34;
  let sy = y + 52;

  // Total Price
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = data.isRtl ? 'right' : 'left';
  ctx.font = `500 28px ${sansFont}`;
  ctx.fillStyle = '#4e5953';
  ctx.fillText(data.priceLabel, sxStart, sy);

  ctx.direction = 'ltr';
  ctx.textAlign = data.isRtl ? 'left' : 'right';
  ctx.font = `600 30px ${monoFont}`;
  ctx.fillStyle = '#101613';
  ctx.fillText(data.priceValue, sxEnd, sy);
  sy += 58;

  // Last payment (if present)
  if (data.lastPayment) {
    ctx.direction = data.isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = data.isRtl ? 'right' : 'left';
    ctx.font = `500 25px ${sansFont}`;
    ctx.fillStyle = '#55615a';
    ctx.fillText(data.lastPayment.label, sxStart, sy);

    ctx.direction = 'ltr';
    ctx.textAlign = data.isRtl ? 'left' : 'right';
    ctx.font = `600 27px ${monoFont}`;
    ctx.fillStyle = '#334139';
    ctx.fillText(data.lastPayment.value, sxEnd, sy);

    if (data.lastPayment.subtext) {
      sy += 32;
      ctx.direction = data.isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = data.isRtl ? 'right' : 'left';
      ctx.font = `400 22px ${sansFont}`;
      ctx.fillStyle = '#6c7771';
      ctx.fillText(data.lastPayment.subtext, sxStart, sy);
    }
    sy += 56;
  }

  // Total Paid
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = data.isRtl ? 'right' : 'left';
  ctx.font = `600 29px ${sansFont}`;
  ctx.fillStyle = '#0f5c46';
  ctx.fillText(data.totalPaidLabel, sxStart, sy);

  ctx.direction = 'ltr';
  ctx.textAlign = data.isRtl ? 'left' : 'right';
  ctx.font = `700 32px ${monoFont}`;
  ctx.fillStyle = '#0f5c46';
  ctx.fillText(data.totalPaidValue, sxEnd, sy);
  sy += 34;

  // Dashed divider inside summary box
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = data.isPaid ? '#a8d3bc' : '#dec38a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(contentX + 34, sy);
  ctx.lineTo(contentX + contentW - 34, sy);
  ctx.stroke();
  ctx.restore();

  sy += 58;

  // Balance / Paid in full
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = data.isRtl ? 'right' : 'left';
  ctx.font = `800 34px ${sansFont}`;
  ctx.fillStyle = data.isPaid ? '#0b4a38' : '#785012';
  ctx.fillText(data.balanceLabel, sxStart, sy);

  ctx.direction = 'ltr';
  ctx.textAlign = data.isRtl ? 'left' : 'right';
  ctx.font = `800 42px ${monoFont}`;
  ctx.fillStyle = data.isPaid ? '#0f5c46' : '#8c641c';
  ctx.fillText(data.balanceValue, sxEnd, sy + 2);

  y += summaryBoxH + 38;

  // Payment history mini ledger
  if (data.history.length > 0) {
    ctx.direction = data.isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = data.isRtl ? 'right' : 'left';
    ctx.font = `700 23px ${sansFont}`;
    ctx.fillStyle = '#5b665f';
    ctx.fillText(data.historyTitle.toUpperCase(), data.isRtl ? contentX + contentW : contentX, y + 6);
    y += 28;

    drawRoundedRect(ctx, contentX, y, contentW, data.history.length * 48 + 18, 16);
    ctx.fillStyle = '#f6f8f6';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e5eae7';
    ctx.stroke();

    let py = y + 40;
    for (let i = 0; i < data.history.length; i += 1) {
      const h = data.history[i];
      ctx.direction = 'ltr';
      ctx.textAlign = data.isRtl ? 'right' : 'left';
      ctx.font = `500 23px ${monoFont}`;
      ctx.fillStyle = '#4e5953';
      const labelLeft = `${h.date}  ·  ${h.by}`;
      ctx.fillText(labelLeft, data.isRtl ? contentX + contentW - 24 : contentX + 24, py);

      ctx.textAlign = data.isRtl ? 'left' : 'right';
      ctx.font = `700 24px ${monoFont}`;
      ctx.fillStyle = '#0f5c46';
      ctx.fillText(h.amount, data.isRtl ? contentX + 24 : contentX + contentW - 24, py);
      py += 46;
    }

    y += data.history.length * 48 + 46;
  }

  // Footer separator
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = '#d6ded9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(contentX, y);
  ctx.lineTo(contentX + contentW, y);
  ctx.stroke();
  ctx.restore();

  y += 56;
  ctx.textAlign = 'center';
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.font = `italic 600 32px ${displayFont}`;
  ctx.fillStyle = '#101613';
  ctx.fillText(data.thanks, width / 2, y);
  y += 42;

  if (data.phone) {
    ctx.direction = 'ltr';
    ctx.font = `600 25px ${monoFont}`;
    ctx.fillStyle = '#4e5953';
    ctx.fillText(data.phone, width / 2, y);
    y += 38;
  }

  if (data.email) {
    ctx.direction = 'ltr';
    ctx.font = `500 23px ${sansFont}`;
    ctx.fillStyle = '#5b665f';
    ctx.fillText(data.email, width / 2, y);
    y += 38;
  }

  if (addressLines.length > 0) {
    ctx.direction = data.isRtl ? 'rtl' : 'ltr';
    ctx.font = `500 23px ${sansFont}`;
    ctx.fillStyle = '#5b665f';
    for (const line of addressLines) {
      ctx.fillText(line, width / 2, y);
      y += 36;
    }
  }

  return canvas;
}

export interface GeneratedReceipt {
  blob: Blob;
  filename: string;
  data: ReceiptLayoutData;
}

export async function generateReceiptPng(
  order: TailorOrder,
  atelierProfile: AtelierProfile,
  lang: Lang,
  todayDisplay: string,
  todayISO: string,
  adjustment?: { discount?: number; savCost?: number },
): Promise<GeneratedReceipt> {
  const data = buildReceiptLayoutData(
    order,
    atelierProfile,
    lang,
    todayDisplay,
    todayISO,
    adjustment,
  );
  const filename = buildReceiptFilename(order, todayDisplay);
  const canvas = await renderReceiptToCanvas(data, atelierProfile.logo);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode receipt image'));
      },
      'image/png',
      1,
    );
  });

  return { blob, filename, data };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function canShareFilesNative(sampleFile?: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const file = sampleFile ?? new File([''], 'recu.png', { type: 'image/png' });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export interface ShareReceiptResult {
  status: 'shared' | 'downloaded' | 'cancelled';
  filename: string;
  waUrl: string | null;
}

export async function shareOrDownloadReceipt(
  order: TailorOrder,
  atelierProfile: AtelierProfile,
  lang: Lang,
  todayDisplay: string,
  todayISO: string,
  forceDownload = false,
  adjustment?: { discount?: number; savCost?: number },
): Promise<ShareReceiptResult> {
  const { blob, filename, data } = await generateReceiptPng(
    order,
    atelierProfile,
    lang,
    todayDisplay,
    todayISO,
    adjustment,
  );
  const waUrl = buildWhatsAppUrl(order.tel, data.caption);

  if (!forceDownload && typeof File === 'function') {
    const file = new File([blob], filename, { type: 'image/png' });
    if (canShareFilesNative(file)) {
      try {
        await navigator.share({
          files: [file],
          title: data.title,
          text: data.caption,
        });
        return { status: 'shared', filename, waUrl };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { status: 'cancelled', filename, waUrl };
        }
        // Fall through to reliable PNG download
      }
    }
  }

  triggerBlobDownload(blob, filename);
  return { status: 'downloaded', filename, waUrl };
}
