import type { SavedClientRecord, TailorOrder } from './tailor.ts';
import { buildWhatsAppLink, normalizeWhatsAppDigits } from './updateBroadcast.ts';

export type ClientCampaignTemplateId =
  | 'nouveaux_modeles'
  | 'noel'
  | 'nouvel_an'
  | 'fete'
  | 'relance'
  | 'perso';

export interface ClientCampaignTemplate {
  id: ClientCampaignTemplateId;
  label: string;
  shortDesc: string;
}

export const CLIENT_CAMPAIGN_TEMPLATES: ClientCampaignTemplate[] = [
  {
    id: 'nouveaux_modeles',
    label: 'Nouveaux modèles',
    shortDesc: 'Présenter vos nouvelles créations & tissus',
  },
  {
    id: 'noel',
    label: 'Joyeux Noël',
    shortDesc: 'Souhaiter un Joyeux Noël à vos clients',
  },
  {
    id: 'nouvel_an',
    label: 'Bonne Année',
    shortDesc: 'Vœux du Nouvel An & nouvelles tenues',
  },
  {
    id: 'fete',
    label: 'Fête / Cérémonie',
    shortDesc: 'Préparer une fête, mariage ou Tabaski',
  },
  {
    id: 'relance',
    label: 'Relance client fidèle',
    shortDesc: 'Reprendre contact avec vos anciens clients',
  },
  {
    id: 'perso',
    label: 'Message libre',
    shortDesc: 'Écrire votre propre message',
  },
];

export interface PermanentClientSummary {
  clientKey: string;
  nom: string;
  tel: string;
  hasWhatsApp: boolean;
  ordersCount: number;
  totalSpent: number;
  totalBalance: number;
  lastOrderDate: string;
  lastOrder: TailorOrder | null;
  savedM: Record<string, string>;
  savedAutres: string;
  isPermanentOnly: boolean;
}

export function normalizeClientKey(nom: string): string {
  return nom.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function mergePermanentClients(
  orders: TailorOrder[],
  savedClients: SavedClientRecord[] = [],
): PermanentClientSummary[] {
  const deletedKeys = new Set<string>();
  const map = new Map<string, PermanentClientSummary>();

  for (const sc of savedClients) {
    const key = normalizeClientKey(sc.clientKey || sc.nom);
    if (!key) continue;
    if (sc.deletedAt) {
      deletedKeys.add(key);
      continue;
    }
    map.set(key, {
      clientKey: key,
      nom: sc.nom.trim() || key,
      tel: sc.tel.trim(),
      hasWhatsApp: normalizeWhatsAppDigits(sc.tel).length >= 8,
      ordersCount: 0,
      totalSpent: 0,
      totalBalance: 0,
      lastOrderDate: '',
      lastOrder: null,
      savedM: sc.m ?? {},
      savedAutres: sc.autres ?? '',
      isPermanentOnly: true,
    });
  }

  for (const order of orders) {
    const key = normalizeClientKey(order.nom);
    if (!key || deletedKeys.has(key)) continue;
    const existing = map.get(key);
    const bal = Math.max(0, order.prix - order.paye);

    if (!existing) {
      map.set(key, {
        clientKey: key,
        nom: order.nom.trim(),
        tel: order.tel.trim(),
        hasWhatsApp: normalizeWhatsAppDigits(order.tel).length >= 8,
        ordersCount: 1,
        totalSpent: order.prix,
        totalBalance: bal,
        lastOrderDate: order.date,
        lastOrder: order,
        savedM: order.m ?? {},
        savedAutres: order.autres ?? '',
        isPermanentOnly: false,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpent += order.prix;
      existing.totalBalance += bal;
      existing.isPermanentOnly = false;
      if (!existing.tel && order.tel.trim()) {
        existing.tel = order.tel.trim();
        existing.hasWhatsApp = normalizeWhatsAppDigits(existing.tel).length >= 8;
      }
      if (!existing.lastOrderDate || order.date >= existing.lastOrderDate) {
        existing.lastOrderDate = order.date;
        existing.lastOrder = order;
        if (order.m && Object.keys(order.m).length > 0) {
          existing.savedM = order.m;
        }
        if (order.autres) {
          existing.savedAutres = order.autres;
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }),
  );
}

export interface CampaignMessageInput {
  template: ClientCampaignTemplateId;
  clientName: string;
  atelierName?: string;
  atelierPhone?: string;
  atelierAddress?: string;
  modelTitle?: string;
  modelPrice?: string;
  customText?: string;
}

export function buildClientCampaignMessage(input: CampaignMessageInput): string {
  const client = input.clientName.trim() || 'cher(e) client(e)';
  const atelier = input.atelierName?.trim() || 'notre atelier de couture';
  const contactLine = input.atelierPhone?.trim()
    ? `📞 Contact / WhatsApp : ${input.atelierPhone.trim()}`
    : '';
  const addressLine = input.atelierAddress?.trim()
    ? `📍 Adresse : ${input.atelierAddress.trim()}`
    : '';
  const footer = [contactLine, addressLine].filter(Boolean).join('\n');

  const withFooter = (body: string) =>
    footer ? `${body}\n\n${footer}` : body;

  switch (input.template) {
    case 'nouveaux_modeles': {
      const model = input.modelTitle?.trim() || 'nos nouveaux modèles sur mesure';
      const priceLine = input.modelPrice?.trim()
        ? `\nTarif à partir de : *${input.modelPrice.trim()}*`
        : '';
      return withFooter(
        `Bonjour ${client},\n\n✨ *${atelier}* vient de sortir une nouvelle collection : *${model}* !${priceLine}\n\nVos mesures sont déjà enregistrées chez nous : répondez simplement à ce message pour réserver votre tissu ou passer à l’atelier.\n\nAu plaisir de vous habiller très bientôt,\n*${atelier}*`,
      );
    }
    case 'noel':
      return withFooter(
        `Bonjour ${client},\n\n🎄 *Joyeux Noël !* Toute l’équipe de *${atelier}* vous souhaite de très belles fêtes de fin d’année remplies de joie, de paix et d’élégance.\n\nMerci pour votre fidélité tout au long de l’année. Nous restons disponibles pour vos tenues de fêtes !\n\nChaleureusement,\n*${atelier}*`,
      );
    case 'nouvel_an':
      return withFooter(
        `Bonjour ${client},\n\n🎉 *Bonne et heureuse année !* *${atelier}* vous souhaite santé, réussite et succès pour cette nouvelle année.\n\nNous avons déjà préparé de magnifiques modèles pour bien démarrer l’année. Vos mesures sont prêtes à l’atelier !\n\nÀ très bientôt,\n*${atelier}*`,
      );
    case 'fete':
      return withFooter(
        `Bonjour ${client},\n\n✨ Les grandes célébrations approchent ! *${atelier}* ouvre dès maintenant les réservations pour vos tenues sur mesure afin de garantir une livraison sans stress.\n\nVos mesures sont déjà dans notre cahier — écrivez-nous pour choisir votre modèle !\n\nBien cordialement,\n*${atelier}*`,
      );
    case 'relance':
      return withFooter(
        `Bonjour ${client},\n\nCela fait un moment que nous n’avons pas eu le plaisir de vous recevoir à *${atelier}* ! Nous espérons que vous allez très bien.\n\nNous avons de nouveaux modèles et coupons disponibles à l’atelier. Comme vos mesures sont déjà conservées chez nous, vous pouvez commander très facilement.\n\nÀ bientôt,\n*${atelier}*`,
      );
    case 'perso': {
      const body = input.customText?.trim() || 'Nous avons une nouveauté à vous partager !';
      const resolved = body
        .replace(/\{client\}/gi, client)
        .replace(/\{atelier\}/gi, atelier);
      return withFooter(`Bonjour ${client},\n\n${resolved}\n\n— *${atelier}*`);
    }
  }
}

export function buildClientCampaignWhatsAppUrl(
  clientPhone: string,
  input: CampaignMessageInput,
): string {
  return buildWhatsAppLink(clientPhone, buildClientCampaignMessage(input));
}
