import {
  buildWhatsAppUrl,
  countOrderPieces,
  diffDaysISO,
  formatDateDisplay,
  formatLeadTimeLabel,
  formatMoney,
  getLangDir,
  isSafeImageDataUrl,
  normalizeAtelierProfile,
  t,
  type AtelierProfile,
  type Lang,
  type TailorOrder,
} from './tailor';
import { canShareFilesNative, triggerBlobDownload } from './receiptImage';

export type ReminderScenario = 'payment' | 'urgent' | 'ready' | 'today';
export type ReminderTone = 'soft' | 'pro' | 'firm';

export interface ReminderTheme {
  headerStart: string;
  headerMid: string;
  headerEnd: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  panelBg: string;
  panelBorder: string;
  amountColor: string;
  progressFill: string;
  eyebrowColor: string;
}

export interface ReminderCardData {
  scenario: ReminderScenario;
  tone: ReminderTone;
  isRtl: boolean;
  shopName: string;
  eyebrow: string;
  headline: string;
  badgeText: string;
  clientName: string;
  clientPhone: string;
  garment: string;
  piecesSummary?: string;
  receptionDate?: string;
  deliveryDate?: string;
  leadTimeLabel?: string;
  receptionLabel: string;
  deliveryLabel: string;
  leadTimeHeading: string;
  overdueDays: number;
  isPaid: boolean;
  totalPrice: number;
  totalPaid: number;
  balance: number;
  paidPercent: number;
  priceLabel: string;
  paidLabel: string;
  balanceLabel: string;
  priceValue: string;
  paidValue: string;
  balanceValue: string;
  cardMessage: string;
  whatsappMessage: string;
  thanks: string;
  phone: string;
  email: string;
  address: string;
  theme: ReminderTheme;
}

export function getReminderTheme(scenario: ReminderScenario): ReminderTheme {
  switch (scenario) {
    case 'urgent':
      return {
        headerStart: '#4c1414',
        headerMid: '#7f1d1d',
        headerEnd: '#5a1616',
        accent: '#e5b96b',
        badgeBg: '#b92b27',
        badgeText: '#ffffff',
        panelBg: '#fdf4f3',
        panelBorder: '#ebc7c5',
        amountColor: '#991b1b',
        progressFill: '#b92b27',
        eyebrowColor: '#f6d591',
      };
    case 'ready':
      return {
        headerStart: '#07392b',
        headerMid: '#0f5c46',
        headerEnd: '#0b4635',
        accent: '#d8b268',
        badgeBg: '#0f5c46',
        badgeText: '#ffffff',
        panelBg: '#eff8f3',
        panelBorder: '#b7ddc8',
        amountColor: '#0b4a38',
        progressFill: '#0f5c46',
        eyebrowColor: '#f0c954',
      };
    case 'today':
      return {
        headerStart: '#0e325c',
        headerMid: '#155db0',
        headerEnd: '#124684',
        accent: '#e8c474',
        badgeBg: '#155db0',
        badgeText: '#ffffff',
        panelBg: '#f0f6fc',
        panelBorder: '#bfd7f2',
        amountColor: '#124684',
        progressFill: '#155db0',
        eyebrowColor: '#f5d68a',
      };
    case 'payment':
    default:
      return {
        headerStart: '#4f350c',
        headerMid: '#8c641c',
        headerEnd: '#6a4811',
        accent: '#f0c954',
        badgeBg: '#b45309',
        badgeText: '#ffffff',
        panelBg: '#fcf8ef',
        panelBorder: '#e6d3ab',
        amountColor: '#785012',
        progressFill: '#b45309',
        eyebrowColor: '#fae09e',
      };
  }
}

export function getOverdueDays(order: Pick<TailorOrder, 'date' | 'livre'>, todayISO: string): number {
  if (order.livre || !/^\d{4}-\d{2}-\d{2}$/.test(order.date) || !/^\d{4}-\d{2}-\d{2}$/.test(todayISO)) {
    return 0;
  }
  const diff = diffDaysISO(order.date, todayISO);
  return diff !== null && diff > 0 ? diff : 0;
}

export function suggestReminderScenario(
  order: Pick<TailorOrder, 'prix' | 'paye' | 'date' | 'livre'>,
  todayISO: string,
): ReminderScenario {
  const balance = Math.max(0, order.prix - order.paye);
  const overdueDays = getOverdueDays(order, todayISO);
  if (balance === 0) return 'ready';
  if (overdueDays > 0) return 'urgent';
  if (!order.livre && order.date === todayISO) return 'today';
  return 'payment';
}

export function suggestReminderTone(scenario: ReminderScenario): ReminderTone {
  if (scenario === 'urgent') return 'firm';
  if (scenario === 'ready') return 'soft';
  return 'pro';
}

export function buildReminderFilename(
  order: Pick<TailorOrder, 'nom' | 'id'>,
  scenario: ReminderScenario,
  todayISO: string,
): string {
  const slug = String(order.nom || 'client')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const dateSlug = String(todayISO || '').replace(/[^0-9]+/g, '-');
  return ['relance', scenario, slug || 'client', dateSlug || String(order.id || '1').slice(-4)].join('-') + '.png';
}

function formatDelayShort(days: number, lang: Lang): string {
  if (lang === 'en') return `${days}d late`;
  if (lang === 'ar') return `متأخر ${days} ي`;
  if (lang === 'ff') return `neeɓi ${days} ñ`;
  if (lang === 'zh') return `逾期 ${days} 天`;
  if (lang === 'es') return `${days}d atraso`;
  if (lang === 'de') return `${days}T Verzug`;
  return `-${days} ${days === 1 ? 'jour' : 'jours'}`;
}

function getScenarioEyebrow(scenario: ReminderScenario, lang: Lang): string {
  switch (scenario) {
    case 'urgent':
      return t(lang, 'Relance urgente');
    case 'ready':
      return t(lang, 'Tenue prête');
    case 'today':
      return t(lang, 'Rappel du jour');
    case 'payment':
    default:
      return t(lang, 'Relance douce');
  }
}

function getScenarioHeadline(scenario: ReminderScenario, lang: Lang, isPaid: boolean): string {
  if (lang === 'en') {
    if (scenario === 'ready') return isPaid ? 'Your garment is ready' : 'Ready for fitting & pickup';
    if (scenario === 'urgent') return 'Overdue balance follow-up';
    if (scenario === 'today') return 'Scheduled for pickup today';
    return 'Friendly payment reminder';
  }
  if (lang === 'ar') {
    if (scenario === 'ready') return isPaid ? 'ملابسك جاهزة للاستلام' : 'جاهز للقياس والاستلام';
    if (scenario === 'urgent') return 'تذكير عاجل بالرصيد المتأخر';
    if (scenario === 'today') return 'موعد الاستلام اليوم';
    return 'تذكير لطيف بالرصيد المتبقي';
  }
  if (lang === 'ff') {
    if (scenario === 'ready') return isPaid ? 'Koltu maa heɓaama' : 'Ina woodi ngam ƴettugol';
    if (scenario === 'urgent') return 'Siftinol jaawngol';
    if (scenario === 'today') return 'Ñalawma ƴettugol ko hannde';
    return 'Siftinol yoɓugo';
  }
  if (scenario === 'ready') {
    return isPaid ? t(lang, 'Tenue prête') : t(lang, 'Essayage et retrait');
  }
  if (scenario === 'urgent') {
    return t(lang, 'Solde à régler');
  }
  if (scenario === 'today') {
    return t(lang, 'Rendez-vous aujourd’hui');
  }
  return t(lang, 'Relance douce');
}

function buildCraftedCardMessage(
  order: TailorOrder,
  lang: Lang,
  scenario: ReminderScenario,
  tone: ReminderTone,
  overdueDays: number,
  balance: number,
): string {
  const dateDisplay = formatDateDisplay(order.date);
  const balanceStr = formatMoney(balance);

  if (lang === 'en') {
    if (scenario === 'ready') {
      if (balance === 0) {
        return `Your ${order.habit} is carefully finished and paid in full. We look forward to welcoming you at the workshop.`;
      }
      return tone === 'firm'
        ? `Your ${order.habit} is ready for collection. Please bring the remaining balance of ${balanceStr} at pickup.`
        : `Your ${order.habit} is ready for fitting and pickup. A balance of ${balanceStr} remains to be settled upon collection.`;
    }
    if (scenario === 'urgent') {
      if (tone === 'soft') {
        return `We noticed the pickup date (${dateDisplay}) for your ${order.habit} has passed by ${overdueDays} day(s). Please contact us to settle ${balanceStr}.`;
      }
      return `Your order (${order.habit}) is ${overdueDays} day(s) past the pickup date (${dateDisplay}). Thank you for settling the remaining ${balanceStr} as soon as possible.`;
    }
    if (scenario === 'today') {
      return tone === 'firm'
        ? `Reminder: pickup for your ${order.habit} is scheduled today (${dateDisplay}). Remaining balance due at pickup: ${balanceStr}.`
        : `We look forward to seeing you today (${dateDisplay}) for your ${order.habit}. Remaining balance: ${balanceStr}.`;
    }
    return tone === 'firm'
      ? `Reminder regarding your ${order.habit}: please settle the remaining balance of ${balanceStr} before collection (${dateDisplay}).`
      : `A gentle reminder for your ${order.habit} (delivery ${dateDisplay}). Remaining balance: ${balanceStr}. Thank you for your trust.`;
  }

  if (lang === 'ar') {
    const ltrBalance = `\u2066${balanceStr}\u2069`;
    const ltrDate = `\u2066${dateDisplay}\u2069`;
    if (scenario === 'ready') {
      if (balance === 0) {
        return `تم تجهيز طلبك (${order.habit}) بعناية وتم دفع المبلغ بالكامل. يسعدنا استقبالك في الورشة لاستلامه.`;
      }
      return `طلبك (${order.habit}) جاهز للقياس والاستلام. يتبقى مبلغ ${ltrBalance} عند التسليم.`;
    }
    if (scenario === 'urgent') {
      return `مضى ${overdueDays} يوم/أيام على موعد استلام طلبك (${order.habit}) في ${ltrDate}. نرجو تسوية المبلغ المتبقي (${ltrBalance}) في أقرب وقت.`;
    }
    if (scenario === 'today') {
      return `موعد استلام طلبك (${order.habit}) اليوم (${ltrDate}). المبلغ المتبقي: ${ltrBalance}. بانتظارك بكل سرور.`;
    }
    return `تذكير لطيف بخصوص طلبك (${order.habit}) المحدد ليوم ${ltrDate}. المبلغ المتبقي: ${ltrBalance}. شكراً لثقتك.`;
  }

  if (lang === 'ff') {
    if (scenario === 'ready') {
      if (balance === 0) {
        return `Koltu maa (${order.habit}) gaynii, yoɓaama fuu. Min mbelema jaɓɓaade ma e babal kuugal.`;
      }
      return `Koltu maa (${order.habit}) ina woodi ngam ƴettugol. Ceede keddiiɗe: ${balanceStr}.`;
    }
    if (scenario === 'urgent') {
      return `Ñalawma ƴettugol (${dateDisplay}) wonande ${order.habit} ɓennii (${overdueDays} ñ). Tiiɗno yoɓ ceede keddiiɗe (${balanceStr}).`;
    }
    if (scenario === 'today') {
      return `Ñalawma ƴettugol ${order.habit} ko hannde (${dateDisplay}). Ceede keddiiɗe: ${balanceStr}.`;
    }
    return `Siftinol moƴƴol wonande ${order.habit} (hokkuki ${dateDisplay}). Ceede keddiiɗe: ${balanceStr}.`;
  }

  // French (default crafted copy — gender-neutral for both robes & costumes)
  if (scenario === 'ready') {
    if (balance === 0) {
      return tone === 'firm'
        ? `Votre commande (${order.habit}) est prête et intégralement soldée. Merci de passer la récupérer dès que possible.`
        : `Votre commande (${order.habit}) est soigneusement terminée et déjà soldée. Nous serons ravis de vous accueillir à l’atelier.`;
    }
    if (tone === 'firm') {
      return `Votre commande (${order.habit}) est prête à l’atelier. Merci de prévoir le solde de ${balanceStr} lors du retrait.`;
    }
    if (tone === 'pro') {
      return `Bonne nouvelle : votre commande (${order.habit}) est prête pour essayage et retrait. Solde à régler : ${balanceStr}.`;
    }
    return `C’est avec plaisir que nous vous annonçons que votre commande (${order.habit}) est prête. Un solde de ${balanceStr} restera à régler au retrait.`;
  }

  if (scenario === 'urgent') {
    if (tone === 'soft') {
      return `Sauf erreur de notre part, la date prévue (${dateDisplay}) pour votre commande (${order.habit}) est dépassée de ${overdueDays} ${overdueDays === 1 ? 'jour' : 'jours'}. N’hésitez pas à nous écrire pour convenir du retrait et du solde (${balanceStr}).`;
    }
    if (tone === 'pro') {
      return `Votre commande (${order.habit}) accuse ${overdueDays} ${overdueDays === 1 ? 'jour' : 'jours'} de retard depuis le ${dateDisplay}. Merci de passer régler le solde restant de ${balanceStr}.`;
    }
    return `Rappel important : la livraison prévue le ${dateDisplay} pour votre commande (${order.habit}) est dépassée de ${overdueDays} ${overdueDays === 1 ? 'jour' : 'jours'}. Merci de régulariser le solde de ${balanceStr} rapidement.`;
  }

  if (scenario === 'today') {
    if (tone === 'firm') {
      return `Votre commande (${order.habit}) est prévue aujourd’hui (${dateDisplay}). Merci de passer la récupérer muni du solde de ${balanceStr}.`;
    }
    if (tone === 'soft') {
      return `Nous vous attendons avec plaisir aujourd’hui (${dateDisplay}) pour votre commande (${order.habit}). Solde restant : ${balanceStr}.`;
    }
    return `Petit rappel : le retrait de votre commande (${order.habit}) est prévu aujourd’hui (${dateDisplay}). Reste à régler : ${balanceStr}.`;
  }

  // payment (relance douce)
  if (tone === 'firm') {
    return `Rappel concernant votre commande (${order.habit}) prévue le ${dateDisplay} : merci de régler le solde de ${balanceStr} avant le retrait.`;
  }
  if (tone === 'pro') {
    return `Pour préparer au mieux votre commande (${order.habit}, livraison prévue le ${dateDisplay}), nous vous rappelons qu’un solde de ${balanceStr} reste à régler.`;
  }
  return `Un petit mot pour vous rappeler le suivi de votre commande (${order.habit}, prévue le ${dateDisplay}). Il reste ${balanceStr} à régler — merci pour votre confiance.`;
}

function buildCraftedWhatsAppMessage(
  order: TailorOrder,
  profile: AtelierProfile,
  lang: Lang,
  scenario: ReminderScenario,
  tone: ReminderTone,
  overdueDays: number,
  balance: number,
): string {
  const shopName = profile.name?.trim() || t(lang, 'Cahier du tailleur');
  const prixStr = formatMoney(order.prix);
  const payeStr = formatMoney(order.paye);
  const resteStr = formatMoney(balance);
  const dateDisplay = formatDateDisplay(order.date);
  const pieces = countOrderPieces(order);
  const garmentLabel = pieces > 1 ? `${order.habit} (${pieces} pcs)` : order.habit;
  const body = buildCraftedCardMessage(order, lang, scenario, tone, overdueDays, balance);

  const greeting =
    lang === 'en'
      ? tone === 'soft'
        ? `Hello ${order.nom},`
        : `Dear ${order.nom},`
      : lang === 'ar'
        ? `مرحباً ${order.nom}،`
        : lang === 'ff'
          ? `Jam waali ${order.nom},`
          : tone === 'firm'
            ? `${order.nom},`
            : `Bonjour ${order.nom},`;

  const lines: string[] = [
    `*${shopName}* — ${getScenarioEyebrow(scenario, lang)}`,
    '',
    greeting,
    body,
    '',
    `• ${t(lang, 'Vêtement')} : ${garmentLabel}`,
  ];

  if (order.dateReception) {
    lines.push(`• ${t(lang, 'Date de réception')} : ${formatDateDisplay(order.dateReception)}`);
  }
  if (order.date) {
    lines.push(`• ${t(lang, 'Livraison')} : ${dateDisplay}`);
  }

  lines.push(`• ${t(lang, 'Prix')} : ${prixStr}`);
  lines.push(`• ${t(lang, 'Total versé')} : ${payeStr}`);
  lines.push(
    balance > 0
      ? `• *${t(lang, 'Reste à payer')} : ${resteStr}*`
      : `• *${t(lang, 'Tout est payé')}*`,
  );

  lines.push('');
  if (lang === 'en') {
    lines.push(tone === 'soft' ? 'Warm regards,' : 'Thank you for your trust,');
  } else if (lang === 'ar') {
    lines.push('شكراً لثقتك وتواصلك،');
  } else if (lang === 'ff') {
    lines.push('Useko e hoolaare maa,');
  } else {
    lines.push(
      tone === 'soft'
        ? 'Au plaisir de vous revoir très bientôt,'
        : tone === 'pro'
          ? 'Merci pour votre confiance,'
          : 'Merci de votre retour rapide,',
    );
  }
  lines.push(`*${shopName}*`);
  if (profile.phone?.trim()) lines.push(profile.phone.trim());
  if (profile.address?.trim()) lines.push(profile.address.trim());

  return lines.join('\n');
}

export function buildSpecialReminderData(
  order: TailorOrder,
  atelier: string | AtelierProfile,
  lang: Lang,
  todayISO: string,
  scenario: ReminderScenario,
  tone: ReminderTone,
): ReminderCardData {
  const profile = normalizeAtelierProfile(atelier);
  const shopName = profile.name?.trim() || t(lang, 'Cahier du tailleur');
  const totalPrice = Math.max(0, Number(order.prix) || 0);
  const totalPaid = Math.max(0, Number(order.paye) || 0);
  const balance = Math.max(0, totalPrice - totalPaid);
  const isPaid = balance === 0;
  const paidPercent = totalPrice > 0 ? Math.min(100, Math.round((totalPaid / totalPrice) * 100)) : 100;
  const overdueDays = getOverdueDays(order, todayISO);
  const leadDays =
    order.dateReception && order.date ? diffDaysISO(order.dateReception, order.date) : null;
  const totalPieces = countOrderPieces(order);

  const piecesSummary =
    Array.isArray(order.pieces) && order.pieces.length > 0
      ? order.pieces.map((p) => `${p.qty > 1 ? `${p.qty}× ` : ''}${p.name}`).join(' · ')
      : totalPieces > 1
        ? `${totalPieces} pcs`
        : undefined;

  let badgeText = t(lang, 'ACOMPTE');
  if (scenario === 'ready') {
    badgeText = isPaid ? t(lang, 'PAYÉ') : t(lang, 'ACOMPTE');
  } else if (scenario === 'urgent' && overdueDays > 0) {
    badgeText = formatDelayShort(overdueDays, lang);
  } else if (scenario === 'today') {
    badgeText = t(lang, 'Aujourd’hui');
  } else if (isPaid) {
    badgeText = t(lang, 'PAYÉ');
  }

  return {
    scenario,
    tone,
    isRtl: getLangDir(lang) === 'rtl',
    shopName,
    eyebrow: getScenarioEyebrow(scenario, lang),
    headline: getScenarioHeadline(scenario, lang, isPaid),
    badgeText,
    clientName: order.nom || '—',
    clientPhone: order.tel?.trim() || '',
    garment: order.habit || '—',
    piecesSummary,
    receptionDate: order.dateReception ? formatDateDisplay(order.dateReception) : undefined,
    deliveryDate: order.date ? formatDateDisplay(order.date) : undefined,
    leadTimeLabel: leadDays !== null && leadDays >= 0 ? formatLeadTimeLabel(leadDays, lang) : undefined,
    receptionLabel: t(lang, 'Reçu le'),
    deliveryLabel: t(lang, 'Livraison'),
    leadTimeHeading: t(lang, 'Délai'),
    overdueDays,
    isPaid,
    totalPrice,
    totalPaid,
    balance,
    paidPercent,
    priceLabel: t(lang, 'Prix'),
    paidLabel: t(lang, 'Total versé'),
    balanceLabel: isPaid ? t(lang, 'Tout est payé') : t(lang, 'Reste à payer'),
    priceValue: formatMoney(totalPrice),
    paidValue: formatMoney(totalPaid),
    balanceValue: formatMoney(balance),
    cardMessage: buildCraftedCardMessage(order, lang, scenario, tone, overdueDays, balance),
    whatsappMessage: buildCraftedWhatsAppMessage(order, profile, lang, scenario, tone, overdueDays, balance),
    thanks: t(lang, 'Merci'),
    phone: profile.phone?.trim() || '',
    email: profile.email?.trim() || '',
    address: profile.address?.trim() || '',
    theme: getReminderTheme(scenario),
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

export async function renderReminderCardToCanvas(
  data: ReminderCardData,
  logoDataUrl?: string,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }

  const logoImg = logoDataUrl ? await loadImageSafely(logoDataUrl) : null;

  const width = 1080;
  const outerPad = 48;
  const cardX = outerPad;
  const cardW = width - outerPad * 2;
  const innerPad = 64;
  const contentX = cardX + innerPad;
  const contentW = cardW - innerPad * 2;

  const sansFont = '"Inter", "Plus Jakarta Sans", "Segoe UI", Roboto, system-ui, sans-serif';
  const displayFont = '"Fraunces", Georgia, "Times New Roman", serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = width;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Measure dynamic blocks
  const headerH = logoImg ? 380 : 252;

  mctx.font = `700 40px ${displayFont}`;
  const garmentLines = wrapCanvasText(mctx, data.garment, contentW - 40);
  mctx.font = `500 24px ${sansFont}`;
  const piecesLines = data.piecesSummary ? wrapCanvasText(mctx, data.piecesSummary, contentW - 40) : [];

  mctx.font = `400 29px ${sansFont}`;
  const messageLines = wrapCanvasText(mctx, data.cardMessage, contentW - 76);

  mctx.font = `500 23px ${sansFont}`;
  const addressLines = data.address ? wrapCanvasText(mctx, data.address, contentW - 40) : [];

  const messageBoxH = 44 + messageLines.length * 44 + 44;
  const dateChipsH = data.receptionDate || data.deliveryDate ? 116 : 0;
  const clientGarmentH = 54 + 54 + garmentLines.length * 50 + (piecesLines.length ? piecesLines.length * 32 + 12 : 0);
  const financeBoxH = 210;

  let footerH = 108;
  if (data.phone) footerH += 36;
  if (data.email) footerH += 36;
  if (addressLines.length > 0) footerH += addressLines.length * 34;
  footerH += 40;

  const bodyH = 68 + clientGarmentH + 28 + messageBoxH + 30 + (dateChipsH ? dateChipsH + 28 : 0) + financeBoxH + 36;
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

  // Soft warm paper backdrop
  ctx.fillStyle = '#ece9e1';
  ctx.fillRect(0, 0, width, totalHeight);

  // Elevated couture card surface
  ctx.save();
  ctx.shadowColor = 'rgba(11, 20, 15, 0.16)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Clip scenario gradient header
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cardX + 32, cardY);
  ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + 32, 32);
  ctx.lineTo(cardX + cardW, cardY + headerH);
  ctx.lineTo(cardX, cardY + headerH);
  ctx.arcTo(cardX, cardY, cardX + 32, cardY, 32);
  ctx.closePath();
  ctx.clip();

  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, data.theme.headerStart);
  grad.addColorStop(0.55, data.theme.headerMid);
  grad.addColorStop(1, data.theme.headerEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Subtle decorative inner gold couture frame inside header
  drawRoundedRect(ctx, cardX + 20, cardY + 20, cardW - 40, headerH - 40, 20);
  ctx.strokeStyle = 'rgba(240, 201, 84, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bottom metallic gold rule
  ctx.fillStyle = data.theme.accent;
  ctx.fillRect(cardX, cardY + headerH - 8, cardW, 8);
  ctx.restore();

  // Header content
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  let hy = cardY + 46;

  if (logoImg) {
    const logoSize = 92;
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
    hy += 126;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = data.theme.eyebrowColor;
  ctx.font = `700 22px ${sansFont}`;
  ctx.fillText(data.eyebrow.toUpperCase(), width / 2, hy + 20);

  hy += 66;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 46px ${displayFont}`;
  const shopLines = wrapCanvasText(ctx, data.shopName, contentW - 40);
  ctx.fillText(shopLines[0], width / 2, hy);

  hy += 46;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `500 26px ${sansFont}`;
  ctx.fillText(data.headline, width / 2, hy);

  // Overlapping status pill badge
  ctx.save();
  const badgeLabel = data.badgeText.toUpperCase();
  ctx.font = `800 24px ${sansFont}`;
  const badgeW = Math.max(196, ctx.measureText(badgeLabel).width + 68);
  const badgeH = 52;
  const badgeX = cardX + (cardW - badgeW) / 2;
  const badgeY = cardY + headerH - badgeH / 2;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 26);
  ctx.fillStyle = data.theme.badgeBg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = data.theme.badgeText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeLabel, width / 2, badgeY + badgeH / 2 + 1);
  ctx.restore();

  // Client & Garment centerpiece
  ctx.textBaseline = 'alphabetic';
  let y = cardY + headerH + 74;
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';

  ctx.fillStyle = '#6c7770';
  ctx.font = `600 23px ${sansFont}`;
  ctx.fillText(data.clientName, width / 2, y);
  y += 50;

  ctx.fillStyle = '#101613';
  ctx.font = `700 40px ${displayFont}`;
  for (const line of garmentLines) {
    ctx.fillText(line, width / 2, y);
    y += 50;
  }

  if (piecesLines.length > 0) {
    ctx.fillStyle = '#6c7770';
    ctx.font = `500 23px ${sansFont}`;
    for (const pl of piecesLines) {
      ctx.fillText(pl, width / 2, y - 6);
      y += 32;
    }
    y += 8;
  }

  // Ornamental gold diamond rule
  y += 14;
  ctx.strokeStyle = data.theme.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 120, y);
  ctx.lineTo(width / 2 - 16, y);
  ctx.moveTo(width / 2 + 16, y);
  ctx.lineTo(width / 2 + 120, y);
  ctx.stroke();
  ctx.save();
  ctx.translate(width / 2, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = data.theme.accent;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  y += 40;

  // Framed personal message box
  drawRoundedRect(ctx, contentX, y, contentW, messageBoxH, 22);
  ctx.fillStyle = data.theme.panelBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = data.theme.panelBorder;
  ctx.stroke();

  // Accent vertical bar on leading edge
  ctx.fillStyle = data.theme.accent;
  const barX = data.isRtl ? contentX + contentW - 8 : contentX;
  drawRoundedRect(ctx, barX, y + 22, 8, messageBoxH - 44, 4);
  ctx.fill();

  let my = y + 58;
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d2621';
  ctx.font = `400 29px ${sansFont}`;
  for (const ml of messageLines) {
    ctx.fillText(ml, width / 2, my);
    my += 44;
  }
  y += messageBoxH + 30;

  // Dates strip (Reception / Delivery / Lead time)
  if (dateChipsH > 0) {
    const items: Array<{ label: string; value: string; color: string; rtlValue?: boolean }> = [];
    if (data.receptionDate) {
      items.push({ label: data.receptionLabel, value: data.receptionDate, color: '#155db0' });
    }
    if (data.deliveryDate) {
      items.push({
        label: data.deliveryLabel,
        value: data.deliveryDate,
        color: data.overdueDays > 0 ? '#b92b27' : '#b45309',
      });
    }
    if (data.leadTimeLabel) {
      items.push({
        label: data.leadTimeHeading,
        value: data.leadTimeLabel,
        color: '#0f5c46',
        rtlValue: data.isRtl,
      });
    }

    const gap = 18;
    const chipW = (contentW - gap * (items.length - 1)) / items.length;
    items.forEach((item, idx) => {
      const visualIdx = data.isRtl ? items.length - 1 - idx : idx;
      const cx = contentX + visualIdx * (chipW + gap);
      drawRoundedRect(ctx, cx, y, chipW, 106, 18);
      ctx.fillStyle = '#f6f7f5';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e5e9e6';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.direction = data.isRtl ? 'rtl' : 'ltr';
      ctx.fillStyle = '#6c7770';
      ctx.font = `600 20px ${sansFont}`;
      ctx.fillText(item.label, cx + chipW / 2, y + 38);

      ctx.direction = item.rtlValue ? 'rtl' : 'ltr';
      ctx.fillStyle = item.color;
      ctx.font = item.rtlValue ? `700 27px ${sansFont}` : `700 27px ${monoFont}`;
      ctx.fillText(item.value, cx + chipW / 2, y + 78);
    });
    y += dateChipsH + 22;
  }

  // Payment progress + remaining balance callout box
  drawRoundedRect(ctx, contentX, y, contentW, financeBoxH, 24);
  ctx.fillStyle = '#f7f8f6';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = data.theme.panelBorder;
  ctx.stroke();

  const fxStart = data.isRtl ? contentX + contentW - 36 : contentX + 36;
  const fxEnd = data.isRtl ? contentX + 36 : contentX + contentW - 36;

  // Progress labels
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = data.isRtl ? 'right' : 'left';
  ctx.font = `600 24px ${sansFont}`;
  ctx.fillStyle = '#4e5953';
  ctx.fillText(`${data.paidLabel} (${data.paidPercent}%)`, fxStart, y + 48);

  ctx.direction = 'ltr';
  ctx.textAlign = data.isRtl ? 'left' : 'right';
  ctx.font = `600 25px ${monoFont}`;
  ctx.fillStyle = '#101613';
  ctx.fillText(`${data.paidValue} / ${data.priceValue}`, fxEnd, y + 48);

  // Progress track
  const trackX = contentX + 36;
  const trackY = y + 70;
  const trackW = contentW - 72;
  const trackH = 16;
  drawRoundedRect(ctx, trackX, trackY, trackW, trackH, 8);
  ctx.fillStyle = '#e0e6e1';
  ctx.fill();

  if (data.paidPercent > 0) {
    const fillW = Math.max(16, (trackW * data.paidPercent) / 100);
    const fillX = data.isRtl ? trackX + trackW - fillW : trackX;
    drawRoundedRect(ctx, fillX, trackY, fillW, trackH, 8);
    ctx.fillStyle = data.theme.progressFill;
    ctx.fill();
  }

  // Prominent Balance Row
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = data.isRtl ? 'right' : 'left';
  ctx.font = `800 32px ${sansFont}`;
  ctx.fillStyle = data.theme.amountColor;
  ctx.fillText(data.balanceLabel, fxStart, y + 158);

  ctx.direction = 'ltr';
  ctx.textAlign = data.isRtl ? 'left' : 'right';
  ctx.font = `800 44px ${monoFont}`;
  ctx.fillStyle = data.theme.amountColor;
  ctx.fillText(data.isPaid ? '0 F' : data.balanceValue, fxEnd, y + 162);

  y += financeBoxH + 40;

  // Footer
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = '#d6ded9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(contentX, y);
  ctx.lineTo(contentX + contentW, y);
  ctx.stroke();
  ctx.restore();

  y += 54;
  ctx.textAlign = 'center';
  ctx.direction = data.isRtl ? 'rtl' : 'ltr';
  ctx.font = `italic 600 31px ${displayFont}`;
  ctx.fillStyle = '#101613';
  ctx.fillText(data.thanks, width / 2, y);
  y += 40;

  if (data.phone) {
    ctx.direction = 'ltr';
    ctx.font = `600 24px ${monoFont}`;
    ctx.fillStyle = '#4e5953';
    ctx.fillText(data.phone, width / 2, y);
    y += 36;
  }
  if (data.email) {
    ctx.direction = 'ltr';
    ctx.font = `500 22px ${sansFont}`;
    ctx.fillStyle = '#5b665f';
    ctx.fillText(data.email, width / 2, y);
    y += 36;
  }
  if (addressLines.length > 0) {
    ctx.direction = data.isRtl ? 'rtl' : 'ltr';
    ctx.font = `500 22px ${sansFont}`;
    ctx.fillStyle = '#5b665f';
    for (const al of addressLines) {
      ctx.fillText(al, width / 2, y);
      y += 34;
    }
  }

  return canvas;
}

export interface GeneratedReminderCard {
  blob: Blob;
  filename: string;
  data: ReminderCardData;
}

export async function generateReminderCardPng(
  order: TailorOrder,
  atelierProfile: AtelierProfile,
  lang: Lang,
  todayISO: string,
  scenario: ReminderScenario,
  tone: ReminderTone,
  customMessage?: string,
): Promise<GeneratedReminderCard> {
  const data = buildSpecialReminderData(order, atelierProfile, lang, todayISO, scenario, tone);
  if (customMessage?.trim()) {
    data.whatsappMessage = customMessage.trim();
  }
  const filename = buildReminderFilename(order, scenario, todayISO);
  const canvas = await renderReminderCardToCanvas(data, atelierProfile.logo);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode reminder card image'));
      },
      'image/png',
      1,
    );
  });

  return { blob, filename, data };
}

export interface ShareReminderResult {
  status: 'shared' | 'downloaded' | 'cancelled';
  filename: string;
  waUrl: string | null;
}

export async function shareOrDownloadReminderCard(
  order: TailorOrder,
  atelierProfile: AtelierProfile,
  lang: Lang,
  todayISO: string,
  scenario: ReminderScenario,
  tone: ReminderTone,
  customMessage?: string,
  forceDownload = false,
): Promise<ShareReminderResult> {
  const { blob, filename, data } = await generateReminderCardPng(
    order,
    atelierProfile,
    lang,
    todayISO,
    scenario,
    tone,
    customMessage,
  );
  const waUrl = buildWhatsAppUrl(order.tel, data.whatsappMessage);

  if (!forceDownload && typeof File === 'function') {
    const file = new File([blob], filename, { type: 'image/png' });
    if (canShareFilesNative(file)) {
      try {
        await navigator.share({
          files: [file],
          title: `${data.shopName} — ${data.eyebrow}`,
          text: data.whatsappMessage,
        });
        return { status: 'shared', filename, waUrl };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { status: 'cancelled', filename, waUrl };
        }
      }
    }
  }

  triggerBlobDownload(blob, filename);
  return { status: 'downloaded', filename, waUrl };
}
