import { EXTRA_LANGS, translateExtra, type ExtraLang } from './i18nExtra';
import { AFRICA_LANGS, translateAfrica, type AfricaLang } from './i18nAfrica';
import {
  MEASUREMENT_UNIT_KEY,
  getMeasurementUnit,
  normalizeMeasurementValue,
} from './measurements';
import { formatCurrencyValue } from './atelierPro';
import { ta } from './i18nAtelier';

export type Lang = 'fr' | 'en' | 'ar' | 'ff' | ExtraLang | AfricaLang;

export interface LanguageOption {
  code: Lang;
  shortLabel: string;
  label: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'fr', shortLabel: 'FR', label: 'Français' },
  { code: 'en', shortLabel: 'EN', label: 'English' },
  { code: 'ar', shortLabel: 'AR', label: 'العربية' },
  { code: 'ff', shortLabel: 'FF', label: 'Fulfulde' },
  { code: 'wo', shortLabel: 'WO', label: 'Wolof (Ouolof)' },
  { code: 'bas', shortLabel: 'BAS', label: 'Bassa (Basaa)' },
  { code: 'baf', shortLabel: 'BAF', label: 'Bafang (Fe’fe’)' },
  { code: 'bul', shortLabel: 'BUL', label: 'Boulou (Bulu)' },
  { code: 'pcm', shortLabel: 'PCM', label: 'Pidgin (Cameroun)' },
  { code: 'ewo', shortLabel: 'EWO', label: 'Ewondo' },
  { code: 'dua', shortLabel: 'DUA', label: 'Duala' },
  { code: 'bbj', shortLabel: 'BBJ', label: 'Ghomálá’ (Bamiléké)' },
  { code: 'ha', shortLabel: 'HA', label: 'Hausa' },
  { code: 'sw', shortLabel: 'SW', label: 'Swahili (Kiswahili)' },
  { code: 'yo', shortLabel: 'YO', label: 'Yorùbá' },
  { code: 'es', shortLabel: 'ES', label: 'Español' },
  { code: 'de', shortLabel: 'DE', label: 'Deutsch' },
  { code: 'zh', shortLabel: 'ZH', label: '中文 (Chinois)' },
];

export interface LastPayment {
  v: number;
  j: string;
  par?: string;
}

export interface PaymentHistoryEntry {
  v: number;
  m: string; // e.g. '2026-12'
  d?: string;
  par?: string;
}

export interface GarmentPiece {
  id: string;
  name: string;
  qty: number;
  m: Record<string, string>;
  note?: string;
}

export type LotEventType = 'mariage' | 'fete' | 'equipe' | 'uniforme' | 'autre';

export interface LotMember {
  id: string;
  nom: string;
  tel?: string;
  role?: string;
  pieces: GarmentPiece[];
  ready?: boolean;
  livre?: boolean;
  note?: string;
  measuredByName?: string;
}

export interface LotPaymentEntry {
  id: string;
  amount: number;
  paidOn: string;
  monthKey: string;
  note?: string;
  collectedByName?: string;
}

export interface LotOrder {
  id: string;
  title: string;
  eventType: LotEventType;
  clientName: string;
  clientPhone: string;
  totalPieces: number;
  totalPrice: number;
  paidAmount: number;
  dueDate: string; // YYYY-MM-DD
  notes: string;
  members: LotMember[];
  payments: LotPaymentEntry[];
  createdByEmployeeId?: number | null;
  createdByName?: string;
  createdAt?: string;
}

export const LOT_EVENT_LABELS: Record<LotEventType, Record<Lang, string>> = {
  mariage: {
    fr: 'Mariage',
    en: 'Wedding',
    ar: 'زفاف',
    ff: 'Dewgal',
    wo: 'Takk',
    bas: 'Bii',
    baf: 'Ntsàh',
    bul: 'Aluk',
    pcm: 'Marriage',
    ewo: 'Aluk',
    dua: 'Díbá',
    bbj: 'Ntsàh',
    ha: 'Aure',
    sw: 'Harusi',
    yo: 'Ìgbéyàwó',
    zh: '婚礼',
    es: 'Boda',
    de: 'Hochzeit',
  },
  fete: {
    fr: 'Fête / Cérémonie',
    en: 'Ceremony',
    ar: 'حفل',
    ff: 'Juurde',
    wo: 'Xew',
    bas: 'Ngaŋ',
    baf: 'Mbwò',
    bul: 'Abok',
    pcm: 'Party / Ceremony',
    ewo: 'Abok',
    dua: 'Ngaŋ',
    bbj: 'Mbwò',
    ha: 'Biki',
    sw: 'Sherehe',
    yo: 'Ayẹyẹ',
    zh: '庆典 / 聚会',
    es: 'Fiesta / Ceremonia',
    de: 'Feier / Zeremonie',
  },
  equipe: {
    fr: 'Équipe / Groupe',
    en: 'Team / Group',
    ar: 'فريق / مجموعة',
    ff: 'Goomu',
    wo: 'Góór / Ekip',
    bas: 'Ntóm',
    baf: 'Kù’',
    bul: 'Nsamba',
    pcm: 'Team / Group',
    ewo: 'Nsamba',
    dua: 'Ntóm',
    bbj: 'Kù’',
    ha: 'Ƙungiya',
    sw: 'Timu / Kikundi',
    yo: 'Ẹgbẹ́',
    zh: '团队 / 小组',
    es: 'Equipo / Grupo',
    de: 'Team / Gruppe',
  },
  uniforme: {
    fr: 'Uniformes',
    en: 'Uniforms',
    ar: 'زي موحّد',
    ff: 'Uniforme',
    wo: 'Iniform',
    bas: 'Uniforme',
    baf: 'Ynifòm',
    bul: 'Inifòm',
    pcm: 'Uniform',
    ewo: 'Inifòm',
    dua: 'Inifòm',
    bbj: 'Ynifòm',
    ha: 'Unifom',
    sw: 'Sare',
    yo: 'Aṣọ ẹgbẹ́',
    zh: '制服',
    es: 'Uniformes',
    de: 'Uniformen',
  },
  autre: {
    fr: 'Autre lot',
    en: 'Other batch',
    ar: 'دفعة أخرى',
    ff: 'Goɗɗo',
    wo: 'Yeneen lot',
    bas: 'Lot ipe',
    baf: 'Lò pà’ ndà’',
    bul: 'Bikôan bi mfe',
    pcm: 'Other lot',
    ewo: 'Bikôan bi mfe',
    dua: 'Malot mape',
    bbj: 'Lò pà’ ndà’',
    ha: 'Wani rukuni',
    sw: 'Kikundi kingine',
    yo: 'Àkójọpọ̀ mìíràn',
    zh: '其他批次',
    es: 'Otro lote',
    de: 'Anderes Los',
  },
};

export type SubscriptionPlanId = '1m' | '6m' | '1y';

export type PaymentMethodId = 'tap_pay' | 'mtn_momo' | 'orange_money' | 'card';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  labelKey: string;
  price: number;
  durationDays: number;
  months: number;
}

export interface PaymentMethodOption {
  id: PaymentMethodId;
  labelKey: string;
  hintKey: string;
  requiresPhone: boolean;
}

export interface SubscriptionPaymentRecord {
  id: string;
  plan: SubscriptionPlanId;
  method: PaymentMethodId;
  amount: number;
  durationDays: number;
  phone: string;
  reference: string;
  providerTxId?: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
}

export interface SubscriptionState {
  plan: SubscriptionPlanId | null;
  expiresAt: string | null;
  history: SubscriptionPaymentRecord[];
}

export interface PaymentSettings {
  mtnNumber: string;
  mtnName: string;
  orangeNumber: string;
  orangeName: string;
  whatsappNumber: string;
  note: string;
  updatedAt?: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  mtnNumber: '651510060',
  mtnName: 'Fallonne Kelvine',
  orangeNumber: '640650009',
  orangeName: 'Fallonne Kelvine',
  whatsappNumber: '',
  note: '',
};

export function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 9) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`;
  }
  return raw.trim();
}

export const REGISTRATION_FEE = 1500;
export const FREE_TRIAL_DAYS = 30;
/**
 * Trial start of an account that has not paid the sign-up fee yet: so far in the
 * past that it reads as expired everywhere. Paying the fee sets it to that day.
 */
export const UNPAID_TRIAL_START_MS = 0;
export function isRegistrationUnpaid(trialStartedAt: Date): boolean {
  return trialStartedAt.getTime() === UNPAID_TRIAL_START_MS;
}
export const MONTHLY_SUBSCRIPTION_PRICE = 4900;
export const ANNUAL_SUBSCRIPTION_PRICE = 50000;

export interface AnnualSavingsBreakdown {
  registrationFee: number;
  trialDays: number;
  monthlyPrice: number;
  annualPrice: number;
  annualFullPrice: number;
  savingsAmount: number;
  discountPercent: number;
  effectiveMonthlyPrice: number;
  freeMonthsEquivalent: number;
}

export function computeAnnualSavings(
  monthlyPrice = MONTHLY_SUBSCRIPTION_PRICE,
  annualPrice = ANNUAL_SUBSCRIPTION_PRICE,
): AnnualSavingsBreakdown {
  const annualFullPrice = monthlyPrice * 12;
  const savingsAmount = Math.max(0, annualFullPrice - annualPrice);
  const discountPercent =
    annualFullPrice > 0 ? Math.round((savingsAmount / annualFullPrice) * 100) : 0;
  const effectiveMonthlyPrice = Math.round(annualPrice / 12);
  const freeMonthsEquivalent =
    monthlyPrice > 0 ? Number((savingsAmount / monthlyPrice).toFixed(1)) : 0;
  return {
    registrationFee: REGISTRATION_FEE,
    trialDays: FREE_TRIAL_DAYS,
    monthlyPrice,
    annualPrice,
    annualFullPrice,
    savingsAmount,
    discountPercent,
    effectiveMonthlyPrice,
    freeMonthsEquivalent,
  };
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  { id: '1m', labelKey: '1 mois', price: MONTHLY_SUBSCRIPTION_PRICE, durationDays: 30, months: 1 },
  { id: '1y', labelKey: '1 an', price: ANNUAL_SUBSCRIPTION_PRICE, durationDays: 365, months: 12 },
];

export const LEGACY_SIX_MONTH_PLAN: SubscriptionPlan = {
  id: '6m',
  labelKey: '6 mois',
  price: 27000,
  durationDays: 180,
  months: 6,
};

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: 'tap_pay',
    labelKey: 'Tap & Pay',
    hintKey: 'Paiement rapide sans contact',
    requiresPhone: false,
  },
  {
    id: 'mtn_momo',
    labelKey: 'MTN Mobile Money',
    hintKey: 'Numéro MTN (6XX XX XX XX)',
    requiresPhone: true,
  },
  {
    id: 'orange_money',
    labelKey: 'Orange Money',
    hintKey: 'Numéro Orange (6XX XX XX XX)',
    requiresPhone: true,
  },
  {
    id: 'card',
    labelKey: 'Carte bancaire',
    hintKey: 'Visa ou Mastercard',
    requiresPhone: false,
  },
];

export interface TailorOrder {
  id: string;
  nom: string;
  tel: string;
  habit: string;
  prix: number;
  paye: number;
  date: string; // YYYY-MM-DD (delivery date)
  dateReception?: string; // YYYY-MM-DD (reception / drop-off date)
  livre: boolean;
  m: Record<string, string>;
  quantity?: number;
  pieces?: GarmentPiece[];
  autres: string;
  photo?: string;
  modelPhoto?: string;
  hist?: PaymentHistoryEntry[];
  dernier?: LastPayment | null;
  mesures?: string;
  createdByEmployeeId?: number | null;
  createdByName?: string;
}

export interface SavedClientRecord {
  id?: string;
  clientKey: string;
  nom: string;
  tel: string;
  m: Record<string, string>;
  autres: string;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AppAnnouncementRecord {
  id: number;
  version: string;
  title: string;
  summary: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export interface AtelierProfile {
  name: string;
  logo?: string;
  phone?: string;
  email?: string;
  address?: string;
  country?: string;
  city?: string;
  neighborhood?: string;
  street?: string;
  lat?: string;
  lng?: string;
}

export interface AtelierData {
  atelier: string;
  atelierLogo?: string;
  atelierPhone?: string;
  atelierEmail?: string;
  atelierAddress?: string;
  atelierCountry?: string;
  atelierCity?: string;
  atelierNeighborhood?: string;
  atelierStreet?: string;
  atelierLat?: string;
  atelierLng?: string;
  lang: Lang;
  cmd: TailorOrder[];
  savedClients?: SavedClientRecord[];
  trialStartedAt?: string;
  subscription?: SubscriptionState;
  isAdmin?: boolean;
  suspendedAt?: string | null;
  suspendedReason?: string;
}

export type DeadlineStatus = 'delivered' | 'late' | 'today' | 'soon' | 'upcoming';

export type OrderFilter = 'all' | 'late' | 'today' | 'soon' | 'pending' | 'delivered' | 'unpaid';

export type BuiltInGarmentTypeId =
  | 'boubou'
  | 'kaftan'
  | 'chemise'
  | 'costume'
  | 'robe'
  | 'pantalon'
  | 'jupe'
  | 'tailleur'
  | 'veste';

export type GarmentTypeFilter = 'all' | BuiltInGarmentTypeId | `custom:${string}`;

export interface GarmentTypeOption {
  id: BuiltInGarmentTypeId;
  label: string;
  core: boolean;
  keywords: string[];
}

export interface CustomGarmentCategory {
  id: `custom:${string}`;
  label: string;
  keywords: string[];
}

export const CUSTOM_GARMENTS_STORAGE_KEY = 'cahier-tailleur-custom-garments-v1';

export const GARMENT_TYPE_OPTIONS: GarmentTypeOption[] = [
  {
    id: 'boubou',
    label: 'Boubou',
    core: true,
    keywords: ['boubou', 'kaba', 'agbada', 'dashiki', 'bazin'],
  },
  {
    id: 'kaftan',
    label: 'Kaftan',
    core: true,
    keywords: ['kaftan', 'caftan', 'gandoura', 'djellaba'],
  },
  {
    id: 'chemise',
    label: 'Chemise',
    core: true,
    keywords: ['chemise', 'chemisier', 'shirt', 'blouse', 'tunique', 'polo'],
  },
  {
    id: 'costume',
    label: 'Costume',
    core: true,
    keywords: ['costume', 'smoking', 'suit', 'tuxedo', 'abacost'],
  },
  {
    id: 'robe',
    label: 'Robe',
    core: true,
    keywords: ['robe', 'dress', 'mariee', 'gala'],
  },
  {
    id: 'pantalon',
    label: 'Pantalon',
    core: false,
    keywords: ['pantalon', 'trouser', 'pants', 'jean', 'short'],
  },
  {
    id: 'jupe',
    label: 'Jupe',
    core: false,
    keywords: ['jupe', 'skirt'],
  },
  {
    id: 'tailleur',
    label: 'Tailleur',
    core: false,
    keywords: ['tailleur', 'blazer'],
  },
  {
    id: 'veste',
    label: 'Veste',
    core: false,
    keywords: ['veste', 'jacket', 'manteau', 'coat'],
  },
];

function normalizeGarmentText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeCustomGarmentLabel(raw: string): string {
  return String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

export function buildCustomGarmentCategory(
  rawLabel: string,
  existing: CustomGarmentCategory[] = [],
): { category: CustomGarmentCategory | null; error: string | null } {
  const label = sanitizeCustomGarmentLabel(rawLabel);
  if (label.length < 2) {
    return { category: null, error: 'Saisissez au moins 2 caractères.' };
  }
  const normalized = normalizeGarmentText(label);
  if (!normalized) {
    return { category: null, error: 'Nom de catégorie invalide.' };
  }
  const builtInMatch = GARMENT_TYPE_OPTIONS.find(
    (opt) => normalizeGarmentText(opt.label) === normalized,
  );
  if (builtInMatch) {
    return {
      category: null,
      error: `La catégorie « ${builtInMatch.label} » existe déjà.`,
    };
  }
  const slug = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) {
    return { category: null, error: 'Nom de catégorie invalide.' };
  }
  const id: `custom:${string}` = `custom:${slug}`;
  if (
    existing.some(
      (c) => c.id === id || normalizeGarmentText(c.label) === normalized,
    )
  ) {
    return { category: null, error: `La catégorie « ${label} » existe déjà.` };
  }
  return {
    category: {
      id,
      label,
      keywords: [normalized],
    },
    error: null,
  };
}

export function readCustomGarmentCategories(): CustomGarmentCategory[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_GARMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: CustomGarmentCategory[] = [];
    for (const item of parsed.slice(0, 20)) {
      if (!item || typeof item.label !== 'string') continue;
      const { category } = buildCustomGarmentCategory(item.label, out);
      if (category && !seen.has(category.id)) {
        seen.add(category.id);
        out.push(category);
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function writeCustomGarmentCategories(categories: CustomGarmentCategory[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      CUSTOM_GARMENTS_STORAGE_KEY,
      JSON.stringify(categories.slice(0, 20)),
    );
  } catch {
    // ignore quota errors
  }
}

export function getAllGarmentSuggestionLabels(
  customCategories: CustomGarmentCategory[] = [],
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const label of [
    ...GARMENT_TYPE_OPTIONS.map((o) => o.label),
    ...customCategories.map((c) => c.label),
  ]) {
    const norm = normalizeGarmentText(label);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(label);
  }
  return out;
}

export function matchesGarmentType(
  order: TailorOrder,
  garmentType: GarmentTypeFilter,
  customCategories: CustomGarmentCategory[] = [],
): boolean {
  if (garmentType === 'all') return true;
  const opt =
    GARMENT_TYPE_OPTIONS.find((item) => item.id === garmentType) ??
    customCategories.find((item) => item.id === garmentType);
  if (!opt) return true;

  const pieceNames = Array.isArray(order.pieces)
    ? order.pieces.map((p) => p.name).join(' ')
    : '';
  const hay = normalizeGarmentText(`${order.habit} ${pieceNames}`);
  return opt.keywords.some((kw) => hay.includes(kw));
}

export function getAvailableGarmentTypes(
  orders: TailorOrder[],
  customCategories: CustomGarmentCategory[] = [],
): {
  id: Exclude<GarmentTypeFilter, 'all'>;
  label: string;
  count: number;
  isCustom: boolean;
}[] {
  const builtIns = GARMENT_TYPE_OPTIONS.map((opt) => ({
    id: opt.id as Exclude<GarmentTypeFilter, 'all'>,
    label: opt.label,
    core: opt.core,
    count: orders.filter((order) => matchesGarmentType(order, opt.id, customCategories)).length,
    isCustom: false,
  }))
    .filter((entry) => entry.core || entry.count > 0)
    .map(({ id, label, count, isCustom }) => ({ id, label, count, isCustom }));

  const customs = customCategories.map((cat) => ({
    id: cat.id as Exclude<GarmentTypeFilter, 'all'>,
    label: cat.label,
    count: orders.filter((order) => matchesGarmentType(order, cat.id, customCategories)).length,
    isCustom: true,
  }));

  return [...builtIns, ...customs];
}

export const MEASUREMENT_GROUPS: Record<string, string[]> = {
  'Haut du corps': [
    'Tour de cou',
    'Largeur d’épaules',
    'Carrure dos',
    'Carrure devant',
    'Tour de poitrine',
    'Hauteur de poitrine',
    'Écart de poitrine',
    'Dessous de poitrine',
    'Tour de taille',
    'Longueur taille devant',
    'Longueur du dos',
    'Longueur du haut',
    'Longueur de manche',
    'Tour d’emmanchure',
    'Tour de bras',
    'Tour de poignet',
  ],
  'Bas du corps et longueurs': [
    'Tour de hanches',
    'Hauteur bassin',
    'Montant / Fourche',
    'Entrejambe',
    'Tour de cuisse',
    'Tour de genou',
    'Tour de mollet',
    'Bas du pantalon',
    'Longueur de robe',
    'Longueur de jupe',
    'Longueur du pantalon',
  ],
};

export const ALL_MEASUREMENTS = Object.values(MEASUREMENT_GROUPS).flat();
const ALL_MEASUREMENTS_SET = new Set(ALL_MEASUREMENTS);

const DIC: Record<string, [string, string, string]> = {
  'Carrure dos': ['Back width', 'عرض الظهر', 'Njaajeendi ɓaawo'],
  'Carrure devant': ['Front chest width', 'عرض الصدر الأمامي', 'Njaajeendi yeeso'],
  'Écart de poitrine': ['Bust span / Apex distance', 'المسافة بين الصدرين', 'Hakkunde ɓernde'],
  'Longueur taille devant': ['Front waist length', 'طول الخصر الأمامي', 'Njuuteendi yeeso'],
  'Tour d’emmanchure': ['Armhole', 'محيط الإبط', 'Taariindi nawki'],
  'Hauteur bassin': ['Hip depth', 'ارتفاع الورك', 'Towol keeci'],
  'Montant / Fourche': ['Crotch rise', 'عمق الحجر', 'Luggeendi tuuba'],
  'Tour de mollet': ['Calf', 'محيط الساق', 'Taariindi koyngal'],
  'Photo du tissu ou du modèle': ['Fabric or style photo', 'صورة القماش أو الموديل', 'Foto limse'],
  'Retirer la photo': ['Remove photo', 'حذف الصورة', 'Ittu foto'],
  'Encaissé ce mois': ['Collected this month', 'المقبوض هذا الشهر', 'Ceede keɓaaɗe ndu lewru'],
  'Abonnement': ['Subscription', 'الاشتراك', 'Abonman'],
  'Abonnement mensuel': ['Monthly subscription', 'اشتراك شهري', 'Abonman lewru'],
  '7 jours gratuits': ['1 month free trial', 'شهر مجاني تجريبي', 'Lewru 1 meere'],
  '1 mois d’essai offert': ['1 month free trial', 'شهر مجاني تجريبي', 'Lewru 1 meere'],
  'Essai gratuit': ['Free trial', 'فترة تجريبية مجانية', 'Ƴeewndo meere'],
  'Essai gratuit terminé': ['Free trial ended', 'انتهت الفترة المجانية', 'Lewru meere timmii'],
  'jour restant': ['day left', 'يوم متبقٍ', 'ñalawma heddii'],
  'jours restants': ['days left', 'أيام متبقية', 'balɗe keddii'],
  'Actif jusqu’au': ['Active until', 'نشط حتى', 'Ina golla haa'],
  '1 mois': ['1 month', 'شهر واحد', 'Lewru 1'],
  '6 mois': ['6 months', '6 أشهر', 'Lebbi 6'],
  '1 an': ['1 year', 'سنة واحدة', 'Hitaande 1'],
  'par mois': ['per month', 'شهرياً', 'e lewru'],
  'Moyen de paiement': ['Payment method', 'طريقة الدفع', 'No yoɓirtee'],
  'Tap & Pay': ['Tap & Pay', 'Tap & Pay', 'Tap & Pay'],
  'MTN Mobile Money': ['MTN Mobile Money', 'MTN Mobile Money', 'MTN Mobile Money'],
  'Orange Money': ['Orange Money', 'Orange Money', 'Orange Money'],
  'Carte bancaire': ['Bank card', 'بطاقة بنكية', 'Karte banke'],
  'Paiement rapide sans contact': ['Quick contactless payment', 'دفع سريع بدون تلامس', 'Yoɓugo yaawngo'],
  'Numéro MTN (6XX XX XX XX)': ['MTN number (6XX XX XX XX)', 'رقم MTN', 'Limgal MTN'],
  'Numéro Orange (6XX XX XX XX)': ['Orange number (6XX XX XX XX)', 'رقم Orange', 'Limgal Orange'],
  'Visa ou Mastercard': ['Visa or Mastercard', 'فيزا أو ماستركارد', 'Visa maa Mastercard'],
  'Numéro pour le paiement': ['Payment phone number', 'رقم الهاتف للدفع', 'Limgal yoɓugo'],
  'Choisissez votre formule': ['Choose your plan', 'اختر خطتك', 'Suɓo peeje maa'],
  'Payer et activer': ['Pay and activate', 'ادفع وفعّل', 'Yoɓ ɗum golla'],
  'Abonnement activé.': ['Subscription activated.', 'تم تفعيل الاشتراك.', 'Abonman udditaama.'],
  'Votre essai gratuit de 7 jours est terminé.': [
    'Your 1-month free trial has ended.',
    'انتهت فترتك التجريبية المجانية (شهر واحد).',
    'Lewru maa meere timmii.',
  ],
  'Votre essai gratuit d’un mois est terminé.': [
    'Your 1-month free trial has ended.',
    'انتهت فترتك التجريبية المجانية (شهر واحد).',
    'Lewru maa meere timmii.',
  ],
  'Choisissez une formule pour continuer à ajouter ou modifier des commandes. Vos notes restent visibles et exportables.': [
    'Choose a plan to keep adding or editing orders. Your notes remain readable and exportable.',
    'اختر خطة لمتابعة إضافة الطلبات أو تعديلها. تبقى بياناتك قابلة للعرض والتصدير.',
    'Suɓo peeje ngam ɓesdugo maa waylugo kuuɗe. Deftere maa ina yiyoo kadi ina yaltinee.',
  ],
  'Historique des paiements': ['Payment history', 'سجل المدفوعات', 'Taariika yoɓugol'],
  'Aucun paiement enregistré.': ['No payments yet.', 'لا توجد مدفوعات بعد.', 'Alaa yoɓugo tawaa.'],
  'Mode démonstration : la validation réelle Mobile Money / Tap & Pay nécessite une clé marchand côté serveur.': [
    'Demo mode: live Mobile Money / Tap & Pay charging requires a server-side merchant key.',
    'وضع تجريبي: التحصيل الفعلي عبر Mobile Money / Tap & Pay يتطلب مفتاح تاجر على الخادم.',
    'Mbaydi ƴeewndo: yoɓugo goongawol ina haani coktirgal gollorde.',
  ],
  'Référence': ['Reference', 'المرجع', 'Seedantaagal'],
  'Renouveler': ['Renew', 'تجديد', 'Hesɗitin'],
  'Activer un abonnement': ['Activate a plan', 'تفعيل اشتراك', 'Uddit abonman'],
  'Populaire': ['Popular', 'الأكثر شيوعاً', 'Ko ɓuri lollude'],
  'Meilleur choix': ['Best value', 'أفضل خيار', 'Cuɓagol ɓurngol'],
  'Résumé de la commande': ['Order summary', 'ملخص الطلب', 'Ɓiɓɓugol yoɓugol'],
  'Inclus dans toutes les formules': ['Included in every plan', 'مشمول في جميع الخطط', 'Ina e peeje fuu'],
  'Commandes et clients illimités': ['Unlimited orders & clients', 'طلبات وزبائن بلا حدود', 'Kuuɗe e soodooɓe alaa keeri'],
  'Mode hors ligne et synchro auto': ['Offline mode & auto-sync', 'وضع غير متصل ومزامنة تلقائية', 'Alaa internet e kawral'],
  'Factures avec logo & rappels WhatsApp': ['Branded receipts & WhatsApp alerts', 'فواتير بشعارك وتذكير واتساب', 'Faktuur e maandor e WhatsApp'],
  'Ensembles multi-pièces, lots et employés': ['Multi-piece sets, batches & staff', 'أطقم متعددة القطع ودفعات وموظفون', 'Kuuɗe, lote e gollotooɓe'],
  'Sans engagement · Annulation libre': ['No commitment · Cancel anytime', 'بدون التزام · إلغاء في أي وقت', 'Alaa haɓɓere'],
  'Paiement sécurisé': ['Secure payment', 'دفع آمن', 'Yoɓugo keenaango'],
  'Nouvelle échéance': ['New expiry date', 'تاريخ الانتهاء الجديد', 'Ñalawma keso'],
  'Durée ajoutée': ['Time added', 'المدة المضافة', 'Balɗe ɓesdaaɗe'],
  'Total à payer': ['Total due', 'الإجمالي المستحق', 'Ko yoɓetee fuu'],
  'Aperçu de la carte': ['Card preview', 'معاينة البطاقة', 'Ƴeewndo karte'],
  'Aucune donnée bancaire réelle n’est stockée en mode démonstration.': [
    'No real card details are stored in demo mode.',
    'لا يتم حفظ أي بيانات بنكية حقيقية في الوضع التجريبي.',
    'Alaa kabaruuji banke goongaaji resaa e mbaydi ƴeewndo.',
  ],
  'Approchez votre carte ou téléphone pour confirmer': [
    'Tap your card or phone to confirm',
    'قرّب بطاقتك أو هاتفك للتأكيد',
    'Ɓallin karte maa maa teleefoon ngam jaɓugo',
  ],
  'Vous recevrez une demande de confirmation sur ce numéro.': [
    'You will receive a confirmation prompt on this number.',
    'ستصلك رسالة تأكيد على هذا الرقم.',
    'A heɓat ɓatakuure jaɓugol e ndee limgal.',
  ],
  'Demander l’activation': ['Request activation', 'طلب التفعيل', 'Ɗaɓɓu udditgol'],
  'Demande envoyée. L’administrateur va vérifier et activer votre abonnement.': [
    'Request sent. The administrator will verify and activate your subscription.',
    'تم إرسال الطلب. سيقوم المشرف بالتحقق وتفعيل اشتراكك.',
    'Ɗaɓɓaande neldaama. Njuɓɓudi ƴeewat uddita abonman maa.',
  ],
  'En attente de validation': ['Pending approval', 'قيد المراجعة', 'Ina fadi jaɓgol'],
  'Activé': ['Activated', 'مفعّل', 'Udditaama'],
  'Refusé': ['Rejected', 'مرفوض', 'Jaɓaaka'],
  'Dépôt direct (validation par l’administrateur)': [
    'Direct deposit (activated by admin)',
    'إيداع مباشر (تفعيل بواسطة المشرف)',
    'Neldugol ceede (njuɓɓudi uddita)',
  ],
  'En cas d’échec du paiement automatique, envoyez le montant sur l’un des numéros ci-dessous puis soumettez votre demande.': [
    'If automatic payment fails, send the amount to one of the numbers below and submit your request.',
    'في حال تعذّر الدفع التلقائي، أرسل المبلغ إلى أحد الأرقام أدناه ثم أرسل طلبك.',
    'So yoɓugo waawaano, neldu ceede e limgal les ɗoo, neldu ɗaɓɓaande maa.',
  ],
  'Validation manuelle par l’administrateur après vérification du dépôt.': [
    'Manual activation by the administrator after deposit verification.',
    'تفعيل يدوي من المشرف بعد التحقق من الإيداع.',
    'Njuɓɓudi uddita caggal ƴeewndugol.',
  ],
  'Nom du bénéficiaire': ['Account name', 'اسم المستفيد', 'Inde jom limgal'],
  'Lots': ['Lots', 'الدفعات', 'Lote'],
  'Historique': ['History', 'السجل', 'Taariika'],
  'Payé ce mois': ['Paid this month', 'مدفوع هذا الشهر', 'Yoɓaama ndu lewru'],
  'Total': ['Total', 'الإجمالي', 'Fuu'],
  'Employé': ['Employee', 'موظف', 'Gollotooɗo'],
  'Accepté par': ['Accepted by', 'استلم بواسطة', 'Jaɓiimo ko'],
  'Encaissé par': ['Collected by', 'حُصّل بواسطة', 'Heɓi ceede ko'],
  'pièces': ['pieces', 'قطع', 'taƴe'],
  'Logo de l’atelier': ['Workshop logo', 'شعار الورشة', 'Maandor babal kuugal'],
  'Retirer le logo': ['Remove logo', 'حذف الشعار', 'Ittu maandor'],
  'Téléphone de l’atelier': ['Workshop phone', 'هاتف الورشة', 'Limgal teleefoon'],
  'Adresse Gmail / Email': ['Gmail / Email address', 'البريد الإلكتروني', 'Adrees imeel'],
  'Adresse de l’atelier': ['Workshop address', 'عنوان الورشة', 'Ñoɓornde babal kuugal'],
  'Coordonnées de l’atelier': ['Workshop contact details', 'بيانات التواصل للورشة', 'Kabaruuji babal kuugal'],
  'Installer sur le téléphone': ['Install on phone', 'تثبيت على الهاتف', 'Joɗɗin e teleefoon'],
  'Installer': ['Install', 'تثبيت', 'Joɗɗin'],
  'Hors ligne': ['Offline', 'غير متصل', 'Alaa internet'],
  'En ligne': ['Online', 'متصل', 'Ina e internet'],
  'Synchroniser maintenant': ['Sync now', 'مزامنة الآن', 'Kawru jooni'],
  'Synchronisation automatique à la reconnexion.': [
    'Syncs automatically when back online.',
    'تتم المزامنة تلقائياً عند عودة الاتصال.',
    'Ina kawra e hoore mum so internet warti.',
  ],
  'Tout est synchronisé.': ['Everything is synced.', 'كل شيء متزامن.', 'Fuu kawraama.'],
  'modification en attente': ['pending change', 'تعديل قيد الانتظار', 'waylo fadotoongo'],
  'modifications en attente': ['pending changes', 'تعديلات قيد الانتظار', 'waylooji fadotooɗi'],
  'Administration': ['Admin', 'الإدارة', 'Njuɓɓudi'],
  'Interface admin': ['Admin dashboard', 'لوحة الإدارة', 'Babal njuɓɓudi'],
  'Lien admin pour téléphone': ['Admin link for phone', 'رابط الإدارة للهاتف', 'Jokkorɗe njuɓɓudi'],
  'Copier le lien': ['Copy link', 'نسخ الرابط', 'Ƴeewtu jokkorɗe'],
  'Accès réservé à l’administrateur': [
    'Administrator access only',
    'الدخول مخصص للمشرف فقط',
    'Njuɓɓudi tan waawi naatde',
  ],
  'Connectez-vous avec le compte administrateur pour accéder à cette page.': [
    'Sign in with the administrator account to open this page.',
    'سجّل الدخول بحساب المشرف للوصول إلى هذه الصفحة.',
    'Naatir konte njuɓɓudi ngam udditde ndee hello.',
  ],
  'Ateliers inscrits': ['Workshops', 'الورش المسجلة', 'Babe kuugal'],
  'Abonnements actifs': ['Active plans', 'الاشتراكات النشطة', 'Abonmanji gollotooɗi'],
  'Revenus abonnements': ['Subscription revenue', 'إيرادات الاشتراكات', 'Ceede abonman'],
  'Essais en cours': ['Active trials', 'فترات تجريبية', 'Ƴeewndooji'],
  'Expirés': ['Expired', 'منتهية', 'Timmuɗi'],
  'Administrateurs': ['Administrators', 'المشرفون', 'Ardiiɓe njuɓɓudi'],
  'Ajouter un administrateur': ['Add an administrator', 'إضافة مشرف', 'Ɓesdu ardiido njuɓɓudi'],
  'Adresse e-mail Google': ['Google email address', 'بريد جوجل الإلكتروني', 'Adrees imeel Google'],
  'Ajouter': ['Add', 'إضافة', 'Ɓesdu'],
  'Retirer': ['Remove', 'إزالة', 'Ittu'],
  'Confirmer': ['Confirm', 'تأكيد', 'Jaɓ'],
  'Propriétaire principal': ['Primary owner', 'المالك الرئيسي', 'Jom suudu mawɗo'],
  'Configuration serveur': ['Server configuration', 'إعداد الخادم', 'Teelte gollorde'],
  'Ajouté par': ['Added by', 'أُضيف بواسطة', 'Ɓesdiimo ko'],
  'L’administrateur doit se connecter avec cette adresse Google.': [
    'The administrator must sign in with this Google account.',
    'يجب على المشرف تسجيل الدخول بهذا الحساب على جوجل.',
    'Ardiido ina foti naatde e ndee konte Google.',
  ],
  'Adresse e-mail invalide.': ['Invalid email address.', 'بريد إلكتروني غير صالح.', 'Adrees imeel moƴƴaani.'],
  'Cet administrateur existe déjà.': [
    'This administrator already exists.',
    'هذا المشرف مضاف بالفعل.',
    'O ardiido ina woodi kaba.',
  ],
  'Administrateur ajouté.': ['Administrator added.', 'تمت إضافة المشرف.', 'Ardiido ɓesdaama.'],
  'Administrateur retiré.': ['Administrator removed.', 'تمت إزالة المشرف.', 'Ardiido ittaama.'],
  'Impossible de retirer cet administrateur.': [
    'This administrator cannot be removed.',
    'لا يمكن إزالة هذا المشرف.',
    'Waawaa ittude o ardiido.',
  ],
  'Impossible de retirer votre propre accès.': [
    'You cannot remove your own access.',
    'لا يمكنك إزالة صلاحيتك الحالية.',
    'Waawaa ittude naatgol maa.',
  ],
  'Facture / Reçu': ['Invoice / Receipt', 'فاتورة / وصل', 'Faktuur / Resi'],
  'Payer': ['Pay', 'دفع', 'Yoɓ'],
  'Tout': ['All', 'الكل', 'Fuu'],
  'Plus': ['More', 'المزيد', 'Goɗɗum'],
  'Moins': ['Less', 'أقل', 'Famiɗ'],
  'Payé': ['Paid', 'مدفوع', 'Yoɓaama'],
  'À recevoir': ['To collect', 'للاستلام', 'Ko heɓetee'],
  'Ce mois': ['This month', 'هذا الشهر', 'Ndu lewru'],
  'Reste': ['Left', 'المتبقي', 'Ko heddi'],
  'Nouveau': ['New', 'جديد', 'Kesal'],
  'Clients': ['Customers', 'الزبائن', 'Soodooɓe'],
  'Commandes': ['Orders', 'الطلبات', 'Kuuɗe'],
  'Mesures': ['Measurements', 'القياسات', 'Poonɗe'],
  'Atelier': ['Workshop', 'الورشة', 'Babal kuugal'],
  'Paramètres': ['Settings', 'الإعدادات', 'Teelte'],
  'Toutes': ['All', 'الكل', 'Fuu'],
  'En cours': ['In progress', 'قيد العمل', 'Eɗe ngollitee'],
  'À payer': ['Unpaid', 'غير مدفوع', 'Ko yoɓaaka'],
  'Livrées': ['Delivered', 'تم التسليم', 'Hokkaaɗe'],
  'Envoyer le reçu': ['Send receipt', 'إرسال الوصل', 'Neldu resi'],
  'Voir le reçu': ['View receipt', 'عرض الوصل', 'Ƴeewu resi'],
  'Reçu': ['Receipt', 'وصل', 'Resi'],
  'Date': ['Date', 'التاريخ', 'Nyalannde'],
  'Prix': ['Price', 'السعر', 'Coggu'],
  'Total versé': ['Total paid', 'مجموع المدفوع', 'Ko yoɓaama fuu'],
  'Total encaissé': ['Collected', 'المبلغ المحصل', 'Ko heɓaama'],
  'Dernier paiement': ['Last payment', 'آخر دفعة', 'Yoɓugo sakitiingo'],
  'Modifier': ['Edit', 'تعديل', 'Waylu'],
  'Annuler': ['Cancel', 'إلغاء', 'Haaytu'],
  'Fermer': ['Close', 'إغلاق', 'Maɓɓu'],
  'Copier': ['Copy', 'نسخ', 'Ƴeewtu'],
  'Copié': ['Copied', 'تم النسخ', 'Ƴeewtaama'],
  'Imprimer': ['Print', 'طباعة', 'Tappit'],
  'Sauvegarder mes notes': ['Back up my notes', 'حفظ نسخة من دفتري', 'Resu deftere am'],
  'Recharger une sauvegarde': ['Restore a backup', 'استرجاع نسخة محفوظة', 'Wartir deftere'],
  'Sauvegarde rechargée.': ['Backup restored.', 'تم استرجاع النسخة.', 'Deftere wartaama.'],
  'Sauvegarde téléchargée.': ['Backup downloaded.', 'تم تنزيل النسخة.', 'Deftere aawtaama.'],
  'Ce fichier n’est pas une sauvegarde.': [
    'This file is not a backup.',
    'هذا الملف ليس نسخة محفوظة.',
    'Ɗum wonaa deftere resaande.',
  ],
  'Cahier du tailleur': ['Tailor’s notebook', 'دفتر الخياط', 'Deftere ñootoowo'],
  'Argent à encaisser': ['Money to collect', 'المبلغ المنتظر', 'Ceede je heɓata'],
  'Ajouter une commande': ['Add an order', 'إضافة طلب', 'Ɓesdu kuugal'],
  'Nouvelle commande': ['New order', 'طلب جديد', 'Kuugal kesal'],
  'Modifier la commande': ['Edit order', 'تعديل الطلب', 'Waylu kuugal'],
  'Client': ['Customer', 'الزبون', 'Soodoowo'],
  'Numéro WhatsApp': ['WhatsApp number', 'رقم واتساب', 'Limgal WhatsApp'],
  'Vêtement': ['Garment', 'اللباس', 'Limse'],
  'Ex. robe en pagne': ['E.g. wax dress', 'مثال: فستان', 'Bana: robe'],
  'Prix total (F)': ['Total price (F)', 'السعر الكامل (F)', 'Coggu fuu (F)'],
  'Avance reçue (F)': ['Deposit received (F)', 'العربون المستلم (F)', 'Ceede arandeere (F)'],
  'Date de livraison': ['Delivery date', 'تاريخ التسليم', 'Nyalannde hokkuki'],
  'Date de réception': ['Reception date', 'تاريخ الاستلام', 'Nyalannde heɓuki'],
  'Reçu le': ['Received on', 'استُلم في', 'Heɓaa nyalannde'],
  'Livraison': ['Delivery', 'التسليم', 'Hokkuki'],
  'Délai': ['Lead time', 'المدة', 'Wakkati'],
  'Même jour': ['Same day', 'نفس اليوم', 'Nyalannde wootere'],
  'Autres mesures ou détails': ['Other measurements or details', 'قياسات أو تفاصيل أخرى', 'Ko woni kadi'],
  'Enregistrer la commande': ['Save order', 'حفظ الطلب', 'Resu kuugal'],
  'Chercher un client': ['Search for a customer', 'ابحث عن زبون', 'Ɗaɓɓu soodoowo'],
  'Nom de mon atelier': ['My workshop name', 'اسم ورشتي', 'Inde babal kuugal am'],
  'Ex. Couture La Grâce': ['E.g. Grace Tailoring', 'مثال: خياطة النعمة', 'Bana: Couture La Grâce'],
  'En retard': ['Late', 'متأخر', 'Ko neeɓi'],
  'Aujourd’hui': ['Today', 'اليوم', 'Hannde'],
  'Dans les 7 jours suivants': ['Next 7 days', 'خلال الأيام السبعة القادمة', 'Balɗe 7 garooje'],
  '7 jours': ['Next 7 days', '7 أيام', 'Balɗe 7'],
  'Livré': ['Delivered', 'تم التسليم', 'Hokkaama'],
  'À livrer le': ['Due on', 'التسليم يوم', 'Hokkete nyalannde'],
  'Reste à payer': ['Balance due', 'الباقي للدفع', 'Ko heddi'],
  'Tout est payé': ['Fully paid', 'تم دفع كل المبلغ', 'Fuu yoɓaama'],
  'Montant': ['Amount', 'المبلغ', 'Ceede'],
  'Ajouter le paiement': ['Add payment', 'إضافة دفعة', 'Ɓesdu yoɓugo'],
  'Paiement enregistré.': ['Payment recorded.', 'تم تسجيل الدفعة.', 'Yoɓugo resaama.'],
  'Vérifiez le montant': ['Check the amount', 'تحقق من المبلغ', 'Ƴeewu ceede'],
  'Rappel WhatsApp': ['WhatsApp reminder', 'تذكير واتساب', 'Siftinol WhatsApp'],
  'Bonjour': ['Hello', 'السلام عليكم', 'Jam na'],
  'Merci': ['Thank you', 'شكرا','Useko'],
  'Marquer livré': ['Mark delivered', 'تم التسليم؟', 'Winndu hokkaama'],
  'Remettre en cours': ['Reopen order', 'إعادة الفتح', 'Uddit kadi'],
  'Supprimer': ['Delete', 'حذف', 'Itta'],
  'Confirmer la suppression': ['Confirm delete', 'تأكيد الحذف', 'Tabitin ittugo'],
  'Commande supprimée.': ['Order deleted.', 'تم حذف الطلب.', 'Kuugal ittaama.'],
  'L’avance dépasse le prix total.': [
    'The deposit is more than the price.',
    'العربون أكبر من السعر.',
    'Ceede arandeere ɓuri coggu.',
  ],
  'Le nom du client est requis.': [
    'Customer name is required.',
    'اسم الزبون مطلوب.',
    'Inde soodoowo ina haani.',
  ],
  'Le vêtement est requis.': [
    'Garment is required.',
    'اسم اللباس مطلوب.',
    'Inde limse ina haani.',
  ],
  'Le prix doit être un nombre positif.': [
    'Price must be a valid amount.',
    'يجب أن يكون السعر رقماً صحيحاً.',
    'Coggu foti wonde limgal.',
  ],
  'La date de livraison est requise.': [
    'Delivery date is required.',
    'تاريخ التسليم مطلوب.',
    'Nyalannde hokkuki ina haani.',
  ],
  'La date de réception est invalide.': [
    'Reception date is invalid.',
    'تاريخ الاستلام غير صالح.',
    'Nyalannde heɓuki moƴƴaani.',
  ],
  'La date de livraison ne peut pas être antérieure à la date de réception.': [
    'Delivery date cannot be earlier than reception date.',
    'لا يمكن أن يكون تاريخ التسليم قبل تاريخ الاستلام.',
    'Nyalannde hokkuki waawaa wonde ko adii nyalannde heɓuki.',
  ],
  'Commande enregistrée.': ['Order saved.', 'تم حفظ الطلب.', 'Kuugal resaama.'],
  'Erreur de sauvegarde': ['Could not save', 'تعذر الحفظ', 'Resaaki'],
  'Haut du corps': ['Upper body', 'الجزء العلوي', 'Dow ɓanndu'],
  'Bas du corps et longueurs': ['Lower body and lengths', 'الجزء السفلي والأطوال', 'Les ɓanndu'],
  'Tour de cou': ['Neck', 'محيط الرقبة', 'Daande'],
  'Largeur d’épaules': ['Shoulder width', 'عرض الكتفين', 'Balbe'],
  'Tour de poitrine': ['Chest', 'محيط الصدر', 'Ɓernde'],
  'Hauteur de poitrine': ['Bust height', 'ارتفاع الصدر', 'Toowal ɓernde'],
  'Dessous de poitrine': ['Under bust', 'تحت الصدر', 'Les ɓernde'],
  'Tour de taille': ['Waist', 'محيط الخصر', 'Reedu'],
  'Longueur du dos': ['Back length', 'طول الظهر', 'Juutal ɓaawo'],
  'Longueur du haut': ['Top length', 'طول القطعة العلوية', 'Juutal dow'],
  'Longueur de manche': ['Sleeve length', 'طول الكم', 'Juutal junngo saaya'],
  'Tour de bras': ['Upper arm', 'محيط الذراع', 'Junngo'],
  'Tour de poignet': ['Wrist', 'محيط المعصم', 'Jokkol junngo'],
  'Tour de hanches': ['Hips', 'محيط الوركين', 'Ɓuhal'],
  'Longueur de robe': ['Dress length', 'طول الفستان', 'Juutal robe'],
  'Longueur de jupe': ['Skirt length', 'طول التنورة', 'Juutal jupe'],
  'Longueur du pantalon': ['Trouser length', 'طول البنطلون', 'Juutal sarla'],
  'Entrejambe': ['Inseam', 'الطول الداخلي للساق', 'Hakkunde koyɗe'],
  'Tour de cuisse': ['Thigh', 'محيط الفخذ', 'Busal'],
  'Tour de genou': ['Knee', 'محيط الركبة', 'Hofru'],
  'Bas du pantalon': ['Trouser hem', 'فتحة أسفل البنطلون', 'Les sarla'],
  'Connexion Google': ['Sign in with Google', 'تسجيل الدخول بجوجل', 'Naatir Google'],
  'Déconnexion': ['Sign out', 'تسجيل الخروج', 'Yaltu'],
  'Importer mes notes locales': [
    'Sync local notes',
    'مزامنة الدفتر المحلي',
    'Senndu deftere am',
  ],
  'Synchronisation terminée.': [
    'Sync complete.',
    'اكتملت المزامنة.',
    'Senndugo gasii.',
  ],
  'Aucune commande trouvée.': [
    'No orders match your filter.',
    'لا توجد طلبات مطابقة.',
    'Alaa kuugal tawaa.',
  ],
  'Aucune mesure renseignée.': [
    'No measurements recorded yet.',
    'لا توجد قياسات مسجلة.',
    'Alaa poonɗe binndaa.',
  ],
  'Recharger des exemples': ['Load sample orders', 'تحميل أمثلة', 'Loow misaluuji'],
  'Tout effacer (local)': ['Clear local notes', 'مسح الدفتر المحلي', 'Momtu fof (nokku)'],
  'commande': ['order', 'طلب', 'kuugal'],
  'commandes': ['orders', 'طلبات', 'kuuɗe'],
  'Langue': ['Language', 'اللغة', 'Ɗemngal'],
  'Thème': ['Theme', 'المظهر', 'Mbaydi'],
  'Clair': ['Light', 'فاتح', 'Jayngol'],
  'Sombre': ['Dark', 'داكن', 'Niɓɓere'],
  'Sauvegarde et restauration': ['Backup and restore', 'النسخ الاحتياطي والاسترجاع', 'Resugo e wartirgo'],
  'Enregistrer': ['Save', 'حفظ', 'Resu'],
  'Fiche atelier': ['Workshop sheet', 'بطاقة المشغل', 'Fise suudu'],
  'Carnet de coupe': ['Cutting book', 'دفتر القص', 'Deftere taƴgol'],
  'Téléphone': ['Phone', 'الهاتف', 'Telefoon'],
  'Exemples chargés.': ['Sample orders loaded.', 'تم تحميل الأمثلة.', 'Misaluuji loowaa.'],
  'help': [
    'How it works:\n1. Tap “Add an order”.\n2. Enter the customer, garment, price and date, then save.\n3. When the customer pays, enter the amount and tap “Add payment”.',
    'طريقة الاستعمال:\n1. اضغط «إضافة طلب».\n2. اكتب الزبون واللباس والسعر والتاريخ ثم احفظ.\n3. عندما يدفع الزبون اكتب المبلغ واضغط «إضافة دفعة».',
    'No ngol huwrata:\n1. Ɓiɓɓu “Ɓesdu kuugal”.\n2. Winndu soodoowo, limse, coggu e nyalannde, resu.\n3. To soodoowo yoɓi, winndu ceede, ɓiɓɓu “Ɓesdu yoɓugo”.',
  ],
  'help_fr_only': ['', '', ''],
  'Mesures reprises du dernier dossier.': [
    'Measurements filled from last order.',
    'تم ملء القياسات من آخر طلب.',
    'Poonɗe ɓamaa e kuugal cakkitiingal.',
  ],
  'Réinitialiser les filtres': ['Reset filters', 'إعادة ضبط الفلاتر', 'Wartir cuɓe'],
  'Compte Google': ['Google account', 'حساب جوجل', 'Konte Google'],
  'Sauvegarde automatique dans votre compte.': [
    'Saved automatically to your account.',
    'يتم الحفظ تلقائياً في حسابك.',
    'Ina resoo e konte maa.',
  ],
  'Connectez-vous pour retrouver votre cahier sur tous vos téléphones.': [
    'Sign in to keep your notebook across all your devices.',
    'سجل الدخول للوصول إلى دفترك من جميع أجهزتك.',
    'Naat ngam tawde deftere maa e kaɓirɗe maa fuu.',
  ],
  'Utilisé sur cet appareil.': [
    'Stored on this device.',
    'محفوظ على هذا الجهاز.',
    'Resaa e ndee kaɓirgal.',
  ],
  'Exportez régulièrement une sauvegarde JSON pour garder une copie.': [
    'Export a JSON backup regularly to keep a safe copy.',
    'صدّر نسخة JSON بانتظام للاحتفاظ بنسخة احتياطية.',
    'Yaltin deftere JSON sahaa kala ngam reenugo.',
  ],
  'Numéro de téléphone requis pour Mobile Money.': [
    'Phone number is required for Mobile Money.',
    'رقم الهاتف مطلوب للدفع عبر المحفظة.',
    'Limgal ina haani ngam Mobile Money.',
  ],
  'Veillez à saisir un numéro valide.': [
    'Please enter a valid phone number.',
    'يرجى إدخال رقم هاتف صحيح.',
    'Winndu limgal goongawal.',
  ],
  'Connexion': ['Sign in', 'تسجيل الدخول', 'Naatugo'],
  'Accueil': ['Home', 'الرئيسية', 'Jaɓɓorde'],
  'Tableau de bord': ['Dashboard', 'لوحة القيادة', 'Alluwal'],
  'Stats': ['Stats', 'إحصاء', 'Limto'],
  'Plus d’options': ['More options', 'خيارات أخرى', 'Suɓooji goɗɗi'],
  'j_short': ['d', 'ي', 'ñ'],
  'clients': ['customers', 'زبائن', 'soodooɓe'],
  'client': ['customer', 'زبون', 'soodoowo'],
  'Mes Clients': ['My Clients', 'العملاء', 'Soodooɓe am'],
  'Mesures & Tailles': ['Measurements & Sizes', 'المقاسات والأحجام', 'Betirɗe'],
  'Paiements & Finances': ['Payments & Finances', 'المدفوعات والمالية', 'Yoɓugol e ceede'],
  'Calendrier de Livraison': ['Delivery Schedule', 'مواعيد التسليم', 'Nyalaɗe hokkuki'],
  'Lots de groupe': ['Group Lots', 'الدفعات الجماعية', 'Lote'],
  'Mes Commandes': ['My Orders', 'الطلبات', 'Kuuɗe am'],
  'Prochaines livraisons': ['Upcoming deliveries', 'التسليمات القادمة', 'Hokkuki garoowo'],
  'Voir tout': ['See all', 'عرض الكل', 'Yiy fuu'],
  'À venir': ['Upcoming', 'قادم', 'Garooje'],
  'Aucune livraison en attente pour le moment.': [
    'No pending deliveries right now.',
    'لا توجد تسليمات معلقة حالياً.',
    'Alaa hokkuki paddaaɗo jooni.',
  ],
  'Votre atelier, notre priorité !': [
    'Your workshop, our priority!',
    'مشغلك هو أولويتنا!',
    'Babal kuugal maa, ko ardi!',
  ],
  'Créez · Gérez · Réussissez': [
    'Create · Manage · Succeed',
    'إبداع · تنظيم · نجاح',
    'Tagu · Reenu · Daɗu',
  ],
  'Un atelier bien organisé, c’est un client satisfait !': [
    'A well-organized workshop means a happy client!',
    'مشغل منظم يعني عميلاً سعيداً!',
    'Babal kuugal yuɓɓinaangal ina weltina soodoowo!',
  ],
  'Dépôt du tissu': ['Drop-off date', 'تاريخ الإيداع', 'Heɓuki bagi'],
  'Date promise': ['Promised deadline', 'موعد التسليم', 'Nyalannde fodoore'],
  'Qté': ['Qty', 'الكمية', 'Keewal'],
  'Choisir': ['Choose', 'اختيار', 'Suɓo'],
  'Réinitialiser': ['Reset', 'إعادة تعيين', 'Artir'],
  'Évolution du Chiffre d’Affaires': [
    'Revenue Growth',
    'تطور الإيرادات',
    'Ɓeydagol ngalu',
  ],
  'Total Encaissé': ['Collected', 'المحصّل', 'Ko heɓaa fuu'],
  'Livraisons': ['Deliveries', 'التسليمات', 'Hokkuki'],
  'ce mois': ['this month', 'هذا الشهر', 'ndee lewru'],
  'encaissé': ['collected', 'محصّل', 'heɓaa'],
  'Télécharger l’application Android (APK)': [
    'Download Android App (APK)',
    'تحميل تطبيق أندرويد (APK)',
    'Aawto APK Android',
  ],
  'Installez directement le fichier APK Android sur votre téléphone.': [
    'Install the Android APK directly on your phone.',
    'ثبّت ملف APK مباشرة على هاتفك.',
    'Loow APK Android e telefoŋ maa.',
  ],
  'Télécharger l’APK': ['Download APK', 'تحميل APK', 'Aawto APK'],
  'Installer l’application sur ce téléphone': [
    'Install the app on this phone',
    'تثبيت التطبيق على هذا الهاتف',
    'Loow appli e ndee telefoŋ',
  ],
  'Accès rapide directement depuis votre écran d’accueil.': [
    'Quick access right from your home screen.',
    'وصول سريع من شاشتك الرئيسية.',
    'Naatgol yaawngol gila e layar maa.',
  ],
  'PAYÉ': ['PAID', 'مدفوع', 'YOƁAA'],
  'ACOMPTE': ['DEPOSIT', 'دفعة مقدمة', 'DAŊOL'],
  'Télécharger le reçu': ['Download receipt', 'تحميل الوصل', 'Aawto resi'],
  'Reçu image téléchargé. Joignez-le dans WhatsApp.': [
    'Receipt image downloaded. Attach it in WhatsApp.',
    'تم تحميل صورة الوصل. أرفقها في واتساب.',
    'Natal resi aawtaama. Jokku ngal e WhatsApp.',
  ],
  'Ouvrir WhatsApp': ['Open WhatsApp', 'فتح واتساب', 'Uddit WhatsApp'],
  'Génération du reçu...': ['Preparing receipt...', 'جاري تجهيز الوصل...', 'Wonndude resi...'],
  'Impossible de générer le reçu.': [
    'Could not generate receipt.',
    'تعذر إنشاء الوصل.',
    'Horiima wonndude resi.',
  ],
  'Studio de relance': ['Reminder studio', 'استوديو التذكير', 'Suudu siftinol'],
  'Relance douce': ['Gentle reminder', 'تذكير لطيف', 'Siftinol moƴƴol'],
  'Relance urgente': ['Urgent reminder', 'تذكير عاجل', 'Siftinol jaawngol'],
  'Tenue prête': ['Garment ready', 'الملابس جاهزة', 'Koltu ina woodi'],
  'Rappel du jour': ['Today’s reminder', 'تذكير اليوم', 'Siftinol hannde'],
  'Essayage et retrait': ['Fitting & pickup', 'القياس والاستلام', 'Eɓɓugol e ƴettugol'],
  'Rendez-vous aujourd’hui': ['Appointment today', 'موعد اليوم', 'Pottital hannde'],
  'Solde à régler': ['Balance due', 'الرصيد المستحق', 'Ceede keddiiɗe'],
  'Ton du message': ['Message tone', 'نبرة الرسالة', 'Mbaydi ɓataake'],
  'Doux': ['Warm', 'لطيف', 'Moƴƴol'],
  'Professionnel': ['Pro', 'احترافي', 'Karallaagal'],
  'Ferme': ['Firm', 'حازم', 'Tiiɗngol'],
  'Partager la carte': ['Share card', 'مشاركة البطاقة', 'Lollinde kartal'],
  'Envoyer sur WhatsApp': ['Send on WhatsApp', 'إرسال عبر واتساب', 'Neldu e WhatsApp'],
  'Message personnalisé': ['Custom message', 'رسالة مخصصة', 'Ɓataake suɓaaɗo'],
  'Réinitialiser le message': ['Reset message', 'إعادة ضبط الرسالة', 'Ruttu ɓataake'],
  'Génération de la carte...': ['Preparing card...', 'جاري تجهيز البطاقة...', 'Wonndude kartal...'],
  'Carte de relance téléchargée. Joignez-la dans WhatsApp.': [
    'Reminder card downloaded. Attach it in WhatsApp.',
    'تم تحميل بطاقة التذكير. أرفقها في واتساب.',
    'Kartal siftinol aawtaama. Jokku ngal e WhatsApp.',
  ],
  'Impossible de générer la carte.': [
    'Could not generate card.',
    'تعذر إنشاء البطاقة.',
    'Horiima wonndude kartal.',
  ],
  'Relancer': ['Follow up', 'تذكير', 'Siftin'],
};

export function isValidLang(value: unknown): value is Lang {
  return (
    value === 'fr' ||
    value === 'en' ||
    value === 'ar' ||
    value === 'ff' ||
    (typeof value === 'string' && (EXTRA_LANGS as string[]).includes(value)) ||
    (typeof value === 'string' && (AFRICA_LANGS as string[]).includes(value))
  );
}

export function t(lang: Lang, key: string): string {
  if (lang === 'fr') {
    if (key === 'j_short') return 'j';
    if (key === 'help') {
      return 'Comment ça marche :\n1. Touchez « Ajouter une commande ».\n2. Écrivez le client, le vêtement, le prix et la date, puis enregistrez.\n3. Quand le client paie, écrivez le montant et touchez « Ajouter le paiement ».';
    }
    return key;
  }
  if ((EXTRA_LANGS as string[]).includes(lang)) {
    const extra = translateExtra(lang as ExtraLang, key);
    if (extra !== undefined) return extra;
    return key;
  }
  if ((AFRICA_LANGS as string[]).includes(lang)) {
    const africa = translateAfrica(lang as AfricaLang, key);
    if (africa !== undefined) return africa;
    return key;
  }
  const idx = ['en', 'ar', 'ff'].indexOf(lang);
  if (idx < 0) return key;
  const entry = DIC[key];
  return entry ? entry[idx] : key;
}

export function getLangDir(lang: Lang): 'ltr' | 'rtl' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function formatMoney(amount: number): string {
  return formatCurrencyValue(amount);
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateDisplay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return iso.split('-').reverse().join('/');
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return formatDateISO(dt);
}

/**
 * Computes whole-day difference (endISO - startISO) in UTC to avoid DST off-by-one bugs.
 * Returns null if either date is not a valid YYYY-MM-DD calendar date.
 */
export function diffDaysISO(startISO: string, endISO: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startISO) || !/^\d{4}-\d{2}-\d{2}$/.test(endISO)) {
    return null;
  }
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const sDate = new Date(Date.UTC(sy, sm - 1, sd));
  const eDate = new Date(Date.UTC(ey, em - 1, ed));
  if (
    sDate.getUTCFullYear() !== sy ||
    sDate.getUTCMonth() !== sm - 1 ||
    sDate.getUTCDate() !== sd ||
    eDate.getUTCFullYear() !== ey ||
    eDate.getUTCMonth() !== em - 1 ||
    eDate.getUTCDate() !== ed
  ) {
    return null;
  }
  return Math.round((eDate.getTime() - sDate.getTime()) / 86_400_000);
}

export function formatLeadTimeLabel(days: number, lang: Lang): string {
  if (days === 0) return t(lang, 'Même jour');
  const abs = Math.abs(days);
  switch (lang) {
    case 'en':
      return `${abs} ${abs === 1 ? 'day' : 'days'}`;
    case 'ar':
      return abs === 1 ? 'يوم واحد' : abs === 2 ? 'يومان' : `${abs} أيام`;
    case 'ff':
      return `${abs} ${abs === 1 ? 'nyalaande' : 'balɗe'}`;
    case 'wo':
      return `${abs} ${abs === 1 ? 'bés' : 'fan'}`;
    case 'bas':
      return `${abs} ${abs === 1 ? 'kél' : 'bikel'}`;
    case 'baf':
      return `${abs} ${abs === 1 ? 'lì’' : 'bìlì’'}`;
    case 'bul':
    case 'ewo':
      return `${abs} ${abs === 1 ? 'mos' : 'melu'}`;
    case 'pcm':
      return `${abs} ${abs === 1 ? 'day' : 'days'}`;
    case 'dua':
      return `${abs} ${abs === 1 ? 'bunya' : 'minya'}`;
    case 'bbj':
      return `${abs} ${abs === 1 ? 'lì’' : 'mìlì’'}`;
    case 'ha':
      return `${abs} ${abs === 1 ? 'kwana' : 'kwanaki'}`;
    case 'sw':
      return `siku ${abs}`;
    case 'yo':
      return `${abs === 1 ? 'ọjọ́ kan' : `ọjọ́ ${abs}`}`;
    case 'es':
      return `${abs} ${abs === 1 ? 'día' : 'días'}`;
    case 'de':
      return `${abs} ${abs === 1 ? 'Tag' : 'Tage'}`;
    case 'zh':
      return `${abs} 天`;
    case 'fr':
    default:
      return `${abs} ${abs === 1 ? 'jour' : 'jours'}`;
  }
}

export function getDeadlineStatus(order: Pick<TailorOrder, 'livre' | 'date'>, todayISO: string): DeadlineStatus {
  if (order.livre) return 'delivered';
  if (order.date < todayISO) return 'late';
  if (order.date === todayISO) return 'today';
  const sevenDaysISO = addDaysISO(todayISO, 7);
  if (order.date <= sevenDaysISO) return 'soon';
  return 'upcoming';
}

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9) return `237${digits}`;
  return digits;
}

export function formatMeasurementsText(
  lang: Lang,
  m: Record<string, string>,
  autres: string,
): string {
  const unit = getMeasurementUnit(m);
  const lines = Object.entries(m)
    .filter(([key, value]) => key !== MEASUREMENT_UNIT_KEY && Boolean(String(value ?? '').trim()))
    .map(([key, value]) => {
      const normalized = normalizeMeasurementValue(String(value)) || String(value).trim();
      return `${t(lang, key)} : ${normalized} ${unit}`;
    });
  if (autres.trim()) lines.push(autres.trim());
  return lines.join('\n');
}

export function normalizeAtelierProfile(atelier: string | AtelierProfile): AtelierProfile {
  if (typeof atelier === 'string') {
    return { name: atelier.trim() };
  }
  return {
    name: (atelier.name ?? '').trim(),
    logo: isSafeImageDataUrl(atelier.logo) ? atelier.logo : undefined,
    phone: (atelier.phone ?? '').trim(),
    email: (atelier.email ?? '').trim(),
    address: (atelier.address ?? '').trim(),
  };
}

function formatAtelierContactLines(profile: AtelierProfile, lang: Lang): string[] {
  const lines: string[] = [];
  if (profile.phone) {
    const phoneLabel: Record<Lang, string> = {
      fr: 'Tél.',
      en: 'Phone',
      ar: 'الهاتف',
      ff: 'Teleefoon',
      wo: 'Tel.',
      bas: 'Tel.',
      baf: 'Tel.',
      bul: 'Tel.',
      pcm: 'Phone',
      ewo: 'Tel.',
      dua: 'Tel.',
      bbj: 'Tel.',
      ha: 'Waya',
      sw: 'Simu',
      yo: 'Fóònù',
      zh: '电话',
      es: 'Tel.',
      de: 'Tel.',
    };
    lines.push(`${phoneLabel[lang] ?? 'Tél.'} : ${profile.phone}`);
  }
  if (profile.email) {
    const emailLabel: Record<Lang, string> = {
      fr: 'Email',
      en: 'Email',
      ar: 'البريد',
      ff: 'Imeel',
      wo: 'Email',
      bas: 'Email',
      baf: 'Email',
      bul: 'Email',
      pcm: 'Email',
      ewo: 'Email',
      dua: 'Email',
      bbj: 'Email',
      ha: 'Imel',
      sw: 'Barua pepe',
      yo: 'Ímeèlì',
      zh: '邮箱',
      es: 'Correo',
      de: 'E-Mail',
    };
    lines.push(`${emailLabel[lang] ?? 'Email'} : ${profile.email}`);
  }
  if (profile.address) {
    lines.push(profile.address);
  }
  return lines;
}

export function buildReminderMessage(
  order: TailorOrder,
  atelier: string | AtelierProfile,
  lang: Lang,
  todayISO = formatDateISO(new Date()),
): string {
  const profile = normalizeAtelierProfile(atelier);
  const reste = Math.max(0, order.prix - order.paye);
  const dateDisplay = formatDateDisplay(order.date);
  const isOverdue = !order.livre && /^\d{4}-\d{2}-\d{2}$/.test(order.date) && order.date < todayISO;
  const isDueToday = !order.livre && order.date === todayISO;
  const prixStr = formatMoney(order.prix);
  const payeStr = formatMoney(order.paye);
  const resteStr = formatMoney(reste);

  const lines: string[] = [];

  if (lang === 'en') {
    lines.push(`Hello ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Regarding your order (${order.habit}), the pickup date (${dateDisplay}) has already passed. You still have a remaining balance of ${resteStr} to pay (paid: ${payeStr} / ${prixStr}) to collect your garment.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Regarding your order (${order.habit}), pickup is scheduled for today (${dateDisplay}). You still have a remaining balance of ${resteStr} to pay (paid: ${payeStr} / ${prixStr}) to collect your garment.`,
        );
      } else if (!order.livre) {
        lines.push(
          `Regarding your order (${order.habit}), pickup is scheduled for ${dateDisplay}. You still have a remaining balance of ${resteStr} to pay (paid: ${payeStr} / ${prixStr}) to collect your garment.`,
        );
      } else {
        lines.push(
          `Regarding your delivered order (${order.habit}), you still have a remaining balance of ${resteStr} to settle (paid: ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Thank you for settling the balance.');
    } else if (isOverdue) {
      lines.push(
        `Your order (${order.habit}) is fully paid (${prixStr}). The scheduled pickup date (${dateDisplay}) has already passed — you can come collect it at any time.`,
      );
    } else {
      lines.push(
        `Your order (${order.habit}) is fully paid (${prixStr})${!order.livre ? ` and pickup is scheduled for ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Thank you.');
  } else if (lang === 'ar') {
    lines.push(`مرحباً ${order.nom}،`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `بخصوص طلبك (${order.habit})، لقد مضى موعد الاستلام المحدد في ${dateDisplay}. ما زال عليك مبلغ متبقٍ قدره ${resteStr} (المدفوع: ${payeStr} من ${prixStr}) لتتمكن من استلام ملابسك.`,
        );
      } else if (isDueToday) {
        lines.push(
          `بخصوص طلبك (${order.habit})، موعد الاستلام اليوم (${dateDisplay}). ما زال عليك مبلغ متبقٍ قدره ${resteStr} (المدفوع: ${payeStr} من ${prixStr}) لتتمكن من استلام ملابسك.`,
        );
      } else if (!order.livre) {
        lines.push(
          `بخصوص طلبك (${order.habit})، موعد الاستلام هو ${dateDisplay}. ما زال عليك مبلغ متبقٍ قدره ${resteStr} (المدفوع: ${payeStr} من ${prixStr}) لاستلام ملابسك.`,
        );
      } else {
        lines.push(
          `بخصوص طلبك المسلّم (${order.habit})، ما زال عليك مبلغ متبقٍ قدره ${resteStr} (المدفوع: ${payeStr} من ${prixStr}).`,
        );
      }
      lines.push('نشكرك على تسوية المبلغ المتبقي.');
    } else if (isOverdue) {
      lines.push(
        `تم دفع كامل قيمة طلبك (${order.habit} - ${prixStr}). لقد مضى موعد الاستلام (${dateDisplay})، يمكنك الحضور لاستلامه.`,
      );
    } else {
      lines.push(
        `تم دفع كامل قيمة طلبك (${order.habit} - ${prixStr})${!order.livre ? `، وموعد الاستلام في ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('شكراً.');
  } else if (lang === 'ff') {
    lines.push(`Jam waali ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `E dow kuugal maa (${order.habit}), ñalawma ƴettugol (${dateDisplay}) ɓennii. Aɗa heddii yoɓugo ${resteStr} (yoɓaama: ${payeStr} / ${prixStr}) ngam ƴettugo koltu maa.`,
        );
      } else if (isDueToday) {
        lines.push(
          `E dow kuugal maa (${order.habit}), ñalawma ƴettugol ko hannde (${dateDisplay}). Aɗa heddii yoɓugo ${resteStr} (yoɓaama: ${payeStr} / ${prixStr}) ngam ƴettugo koltu maa.`,
        );
      } else if (!order.livre) {
        lines.push(
          `E dow kuugal maa (${order.habit}), ñalawma ƴettugol ko ${dateDisplay}. Aɗa heddii yoɓugo ${resteStr} (yoɓaama: ${payeStr} / ${prixStr}) ngam ƴettugo koltu maa.`,
        );
      } else {
        lines.push(
          `E dow kuugal maa hokkaangal (${order.habit}), aɗa heddii yoɓugo ${resteStr} (yoɓaama: ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('A jaaraama e timminugo yoɓugol ngol.');
    } else if (isOverdue) {
      lines.push(
        `Kuugal maa (${order.habit}) yoɓaama fuu (${prixStr}). Ñalawma ƴettugol (${dateDisplay}) ɓennii, aɗa waawi arde ƴettugo ngal.`,
      );
    } else {
      lines.push(
        `Kuugal maa (${order.habit}) yoɓaama fuu (${prixStr})${!order.livre ? `, ñalawma ƴettugol ko ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('A jaaraama.');
  } else if (lang === 'wo') {
    lines.push(`Na nga def ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Ci sa commande (${order.habit}), fanu jël bi ñu waxoon (${dateDisplay}) jàll na. Am na ${resteStr} yu des ngir fay (fay na : ${payeStr} / ${prixStr}) ngir jël sa yére.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Ci sa commande (${order.habit}), tey lañu war a jël yére bi (${dateDisplay}). Am na ${resteStr} yu des ngir fay (fay na : ${payeStr} / ${prixStr}).`,
        );
      } else if (!order.livre) {
        lines.push(
          `Ci sa commande (${order.habit}), fanu jël bi mooy ${dateDisplay}. Am na ${resteStr} yu des ngir fay (fay na : ${payeStr} / ${prixStr}) ngir jël sa yére.`,
        );
      } else {
        lines.push(
          `Ci sa commande bu ñu joxe (${order.habit}), am na ${resteStr} yu des ngir fay (fay na : ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Jërëjëf ci mottali fay bi.');
    } else if (isOverdue) {
      lines.push(
        `Sa commande (${order.habit}) fay na lépp (${prixStr}). Fanu jël bi (${dateDisplay}) jàll na : man nga ñëw jël ko.`,
      );
    } else {
      lines.push(
        `Sa commande (${order.habit}) fay na lépp (${prixStr})${!order.livre ? `, fanu jël bi mooy ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Jërëjëf.');
  } else if (lang === 'bas') {
    lines.push(`Mbolo ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Inyu bison yoŋ (${order.habit}), lilo li yɔŋ (${dateDisplay}) li mal. U yé mbús i saa ${resteStr} (i saa : ${payeStr} / ${prixStr}) inyu yɔŋ mbót yoŋ.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Inyu bison yoŋ (${order.habit}), lilo li yɔŋ li yé leno (${dateDisplay}). U yé mbús i saa ${resteStr} (i saa : ${payeStr} / ${prixStr}).`,
        );
      } else if (!order.livre) {
        lines.push(
          `Inyu bison yoŋ (${order.habit}), lilo li yɔŋ li yé ${dateDisplay}. U yé mbús i saa ${resteStr} (i saa : ${payeStr} / ${prixStr}).`,
        );
      } else {
        lines.push(
          `Inyu bison yoŋ i tiñ (${order.habit}), u yé mbús i saa ${resteStr} (i saa : ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Mayege inyu mal i saa yoŋ.');
    } else if (isOverdue) {
      lines.push(
        `Bison yoŋ (${order.habit}) i saa mɔmasɔna (${prixStr}). Lilo li yɔŋ (${dateDisplay}) li mal, u nla lɔ yɔŋ yo.`,
      );
    } else {
      lines.push(
        `Bison yoŋ (${order.habit}) i saa mɔmasɔna (${prixStr})${!order.livre ? `, lilo li yɔŋ : ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Mayege.');
  } else if (lang === 'baf') {
    lines.push(`Àlá’ ò ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Nà ndùm ô (${order.habit}), zì’ kô (${dateDisplay}) lɔ’ pà. À pàh ${resteStr} pà’ mbàh (mbàh pà : ${payeStr} / ${prixStr}) pà’ kô ndùm ô.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Nà ndùm ô (${order.habit}), zì’ kô lè nzhô (${dateDisplay}). À pàh ${resteStr} pà’ mbàh (mbàh pà : ${payeStr} / ${prixStr}).`,
        );
      } else if (!order.livre) {
        lines.push(
          `Nà ndùm ô (${order.habit}), zì’ kô lè ${dateDisplay}. À pàh ${resteStr} pà’ mbàh (mbàh pà : ${payeStr} / ${prixStr}).`,
        );
      } else {
        lines.push(
          `Nà ndùm ô nà pà (${order.habit}), à pàh ${resteStr} pà’ mbàh (mbàh pà : ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Àsià pà’ càk mbàh ô.');
    } else if (isOverdue) {
      lines.push(
        `Ndùm ô (${order.habit}) mbàh cà’ pà (${prixStr}). Zì’ kô (${dateDisplay}) lɔ’ pà : ô lâ sô kô.`,
      );
    } else {
      lines.push(
        `Ndùm ô (${order.habit}) mbàh cà’ pà (${prixStr})${!order.livre ? `, zì’ kô : ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Àsià.');
  } else if (lang === 'zh') {
    lines.push(`${order.nom} 您好，`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `关于您的订单（${order.habit}），原定取衣日期（${dateDisplay}）已过。您还有 ${resteStr} 尾款待付（已付：${payeStr} / ${prixStr}），结清后即可取衣。`,
        );
      } else if (isDueToday) {
        lines.push(
          `关于您的订单（${order.habit}），今天（${dateDisplay}）可以取衣。您还有 ${resteStr} 尾款待付（已付：${payeStr} / ${prixStr}）。`,
        );
      } else if (!order.livre) {
        lines.push(
          `关于您的订单（${order.habit}），预计取衣日期为 ${dateDisplay}。您还有 ${resteStr} 尾款待付（已付：${payeStr} / ${prixStr}）。`,
        );
      } else {
        lines.push(
          `关于您已交付的订单（${order.habit}），您还有 ${resteStr} 尾款待结清（已付：${payeStr} / ${prixStr}）。`,
        );
      }
      lines.push('感谢您抽空结清余款。');
    } else if (isOverdue) {
      lines.push(
        `您的订单（${order.habit}）已全额付清（${prixStr}）。取衣日期（${dateDisplay}）已过，您随时可以来店取衣。`,
      );
    } else {
      lines.push(
        `您的订单（${order.habit}）已全额付清（${prixStr}）${!order.livre ? `，预计取衣日期为 ${dateDisplay}` : ''}。`,
      );
    }
    lines.push('谢谢！');
  } else if (lang === 'es') {
    lines.push(`Hola ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Con respecto a tu pedido (${order.habit}), la fecha de recogida prevista el ${dateDisplay} ya pasó. Aún queda un saldo pendiente de ${resteStr} por pagar (pagado: ${payeStr} / ${prixStr}) para recoger tu prenda.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Con respecto a tu pedido (${order.habit}), la recogida está prevista para hoy (${dateDisplay}). Aún queda un saldo pendiente de ${resteStr} por pagar (pagado: ${payeStr} / ${prixStr}) para recoger tu prenda.`,
        );
      } else if (!order.livre) {
        lines.push(
          `Con respecto a tu pedido (${order.habit}), la recogida está prevista el ${dateDisplay}. Aún queda un saldo pendiente de ${resteStr} por pagar (pagado: ${payeStr} / ${prixStr}) para recoger tu prenda.`,
        );
      } else {
        lines.push(
          `Con respecto a tu pedido entregado (${order.habit}), queda un saldo pendiente de ${resteStr} (pagado: ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Gracias por pasar a liquidar el saldo pendiente.');
    } else if (isOverdue) {
      lines.push(
        `Tu pedido (${order.habit}) está totalmente pagado (${prixStr}). La fecha de recogida (${dateDisplay}) ya pasó: puedes pasar a recogerlo cuando quieras.`,
      );
    } else {
      lines.push(
        `Tu pedido (${order.habit}) está totalmente pagado (${prixStr})${!order.livre ? ` y la recogida está prevista el ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Gracias.');
  } else if (lang === 'de') {
    lines.push(`Hallo ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Zu Ihrem Auftrag (${order.habit}): Der geplante Abholtermin am ${dateDisplay} ist bereits überschritten. Es ist noch ein Restbetrag von ${resteStr} offen (bezahlt: ${payeStr} / ${prixStr}), um Ihr Kleidungsstück abzuholen.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Zu Ihrem Auftrag (${order.habit}): Die Abholung ist heute (${dateDisplay}) geplant. Es ist noch ein Restbetrag von ${resteStr} offen (bezahlt: ${payeStr} / ${prixStr}).`,
        );
      } else if (!order.livre) {
        lines.push(
          `Zu Ihrem Auftrag (${order.habit}): Die Abholung ist am ${dateDisplay} geplant. Es ist noch ein Restbetrag von ${resteStr} offen (bezahlt: ${payeStr} / ${prixStr}).`,
        );
      } else {
        lines.push(
          `Zu Ihrem gelieferten Auftrag (${order.habit}) ist noch ein Restbetrag von ${resteStr} offen (bezahlt: ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Vielen Dank für die baldige Begleichung des Restbetrags.');
    } else if (isOverdue) {
      lines.push(
        `Ihr Auftrag (${order.habit}) ist vollständig bezahlt (${prixStr}). Der Abholtermin (${dateDisplay}) ist bereits vorbei – Sie können ihn jederzeit abholen.`,
      );
    } else {
      lines.push(
        `Ihr Auftrag (${order.habit}) ist vollständig bezahlt (${prixStr})${!order.livre ? ` und die Abholung ist am ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Vielen Dank.');
  } else if (lang === 'bul' || lang === 'ewo') {
    lines.push(`Mbolo ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `Asu ñkôbô wô (${order.habit}), môs ${dateDisplay}, ô li yaan ${resteStr} (yaan: ${payeStr} / ${prixStr}).`,
      );
      lines.push('Akiba ése ya yaan.');
    } else {
      lines.push(`Ñkôbô wô (${order.habit}) ô maneya yaan (${prixStr}).`);
    }
    lines.push('Akiba.');
  } else if (lang === 'pcm') {
    lines.push(`How far ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `For your cloth (${order.habit}), pickup date na ${dateDisplay}. Balance wey remain to pay na ${resteStr} (don pay: ${payeStr} / ${prixStr}).`,
      );
      lines.push('Abeg try settle di balance.');
    } else {
      lines.push(
        `Your cloth (${order.habit}) don full pay (${prixStr})${!order.livre ? `, pickup date na ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Thank you.');
  } else if (lang === 'dua') {
    lines.push(`Na siŋa ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `Ońola esolé óŋ (${order.habit}), búnya bɔ ${dateDisplay}, o diɛ i saa ${resteStr} (i saa: ${payeStr} / ${prixStr}).`,
      );
      lines.push('Na som.');
    } else {
      lines.push(`Esolé óŋ (${order.habit}) e saa bɛ́sɛ (${prixStr}).`);
    }
    lines.push('Na som.');
  } else if (lang === 'bbj') {
    lines.push(`Àlá’ ò ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `Nà ndùm ô (${order.habit}), zì’ kô ${dateDisplay}, à pàh ${resteStr} pà’ mbàh (mbàh: ${payeStr} / ${prixStr}).`,
      );
      lines.push('Àsià pà’ càk mbàh.');
    } else {
      lines.push(`Ndùm ô (${order.habit}) mbàh cà’ pà (${prixStr}).`);
    }
    lines.push('Àsià.');
  } else if (lang === 'ha') {
    lines.push(`Sannu ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `Game da odar ku (${order.habit}), ranar karɓa ${dateDisplay}. Sauran kuɗin da za a biya shine ${resteStr} (an biya: ${payeStr} / ${prixStr}).`,
      );
      lines.push('Mun gode da cika biyan ku.');
    } else {
      lines.push(`An biya duka kuɗin odar ku (${order.habit} - ${prixStr}).`);
    }
    lines.push('Na gode.');
  } else if (lang === 'sw') {
    lines.push(`Habari ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `Kuhusu oda yako (${order.habit}), tarehe ya kuchukua ni ${dateDisplay}. Baki ya kulipa ni ${resteStr} (imelipwa: ${payeStr} / ${prixStr}).`,
      );
      lines.push('Asante kwa kukamilisha malipo.');
    } else {
      lines.push(`Oda yako (${order.habit}) imelipwa yote (${prixStr}).`);
    }
    lines.push('Asante.');
  } else if (lang === 'yo') {
    lines.push(`Pẹ̀lẹ́ o ${order.nom},`);
    if (reste > 0) {
      lines.push(
        `Nípa àṣẹ rẹ (${order.habit}), ọjọ́ ìgbà ni ${dateDisplay}. Ìyókù owó láti san ni ${resteStr} (ti san: ${payeStr} / ${prixStr}).`,
      );
      lines.push('O ṣé fún sísan ìyókù rẹ.');
    } else {
      lines.push(`A ti san gbogbo owó àṣẹ rẹ (${order.habit} - ${prixStr}).`);
    }
    lines.push('O ṣé.');
  } else {
    // French (default)
    lines.push(`Bonjour ${order.nom},`);
    if (reste > 0) {
      if (isOverdue) {
        lines.push(
          `Par rapport à votre commande (${order.habit}), la date de récupération prévue le ${dateDisplay} est déjà passée. Il vous reste un reliquat de ${resteStr} à payer (versé : ${payeStr} / ${prixStr}) pour récupérer votre vêtement.`,
        );
      } else if (isDueToday) {
        lines.push(
          `Par rapport à votre commande (${order.habit}), la récupération est prévue aujourd’hui (${dateDisplay}). Il vous reste un reliquat de ${resteStr} à payer (versé : ${payeStr} / ${prixStr}) pour récupérer votre vêtement.`,
        );
      } else if (!order.livre) {
        lines.push(
          `Par rapport à votre commande (${order.habit}), la récupération est prévue le ${dateDisplay}. Il vous reste un reliquat de ${resteStr} à payer (versé : ${payeStr} / ${prixStr}) pour récupérer votre vêtement.`,
        );
      } else {
        lines.push(
          `Par rapport à votre commande livrée (${order.habit}), il vous reste un reliquat de ${resteStr} à régler (versé : ${payeStr} / ${prixStr}).`,
        );
      }
      lines.push('Merci de passer solder votre reste à payer.');
    } else if (isOverdue) {
      lines.push(
        `Votre commande (${order.habit}) est entièrement payée (${prixStr}). La date de récupération du ${dateDisplay} est déjà passée : vous pouvez passer la récupérer quand vous voulez.`,
      );
    } else {
      lines.push(
        `Votre commande (${order.habit}) est entièrement payée (${prixStr})${!order.livre ? ` et la récupération est prévue le ${dateDisplay}` : ''}.`,
      );
    }
    lines.push('Merci.');
  }

  if (profile.name) {
    lines.push(profile.name);
  }
  const contacts = formatAtelierContactLines(profile, lang);
  if (contacts.length > 0) {
    lines.push(contacts.join(' · '));
  }
  return lines.join('\n');
}

export interface ReceiptAdjustment {
  discount?: number;
  savCost?: number;
}

export function buildReceiptMessage(
  order: TailorOrder,
  atelier: string | AtelierProfile,
  lang: Lang,
  receiptDate = new Date().toLocaleDateString('fr-FR'),
  adjustment?: ReceiptAdjustment,
): string {
  const profile = normalizeAtelierProfile(atelier);
  const discount = Math.max(0, Math.round(Number(adjustment?.discount) || 0));
  const savCost = Math.max(0, Math.round(Number(adjustment?.savCost) || 0));
  const netTotal = Math.max(0, Math.round(order.prix) - discount + savCost);
  const reste = Math.max(0, netTotal - order.paye);
  const header = profile.name ? `${t(lang, 'Facture / Reçu')} - ${profile.name}` : t(lang, 'Facture / Reçu');
  const contacts = formatAtelierContactLines(profile, lang);
  const hasMultiPieces = Array.isArray(order.pieces) && order.pieces.length > 0;
  const totalQty = countOrderPieces(order);
  const piecesSummary = hasMultiPieces
    ? order.pieces!.map((p) => `${p.qty > 1 ? `${p.qty}x ` : ''}${p.name}`).join(', ')
    : totalQty > 1
      ? `${totalQty} pcs`
      : '';
  const acceptedLine = order.createdByName
    ? `${t(lang, 'Accepté par')} : ${order.createdByName}`
    : '';
  const collectedLine = order.dernier?.par
    ? `${t(lang, 'Encaissé par')} : ${order.dernier.par}`
    : '';
  const leadDays =
    order.dateReception && order.date ? diffDaysISO(order.dateReception, order.date) : null;
  return [
    header,
    `${t(lang, 'Date')} : ${receiptDate}`,
    `${order.nom} (${order.habit}${piecesSummary ? ` — ${piecesSummary}` : ''})`,
    order.dateReception
      ? `${t(lang, 'Date de réception')} : ${formatDateDisplay(order.dateReception)}`
      : '',
    `${t(lang, 'Prix')} : ${formatMoney(order.prix)}`,
    discount > 0 ? `${ta(lang, 'discountLabel')} : -${formatMoney(discount)}` : '',
    savCost > 0 ? `SAV : +${formatMoney(savCost)}` : '',
    discount > 0 || savCost > 0 ? `${ta(lang, 'netTotalLabel')} : ${formatMoney(netTotal)}` : '',
    order.dernier
      ? `${t(lang, 'Dernier paiement')} : ${formatMoney(order.dernier.v)} (${order.dernier.j})`
      : '',
    acceptedLine,
    collectedLine,
    `${t(lang, 'Total versé')} : ${formatMoney(order.paye)}`,
    `${t(lang, 'Reste à payer')} : ${formatMoney(reste)}`,
    !order.livre && order.date
      ? `${t(lang, 'À livrer le')} ${formatDateDisplay(order.date)}${
          leadDays !== null && leadDays >= 0
            ? ` (${t(lang, 'Délai')} : ${formatLeadTimeLabel(leadDays, lang)})`
            : ''
        }`
      : '',
    t(lang, 'Merci'),
    contacts.length > 0 ? `---\n${contacts.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWhatsAppUrl(phone: string, text: string): string | null {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export interface OrderInput {
  nom: string;
  tel: string;
  habit: string;
  prix: number;
  paye: number;
  date: string;
  dateReception?: string;
  m: Record<string, string>;
  quantity?: number;
  pieces?: GarmentPiece[];
  autres: string;
  photo?: string;
  modelPhoto?: string;
}

export const MAX_PHOTO_DATA_URL_LENGTH = 380_000;

export function isSafeImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  if (value.length > MAX_PHOTO_DATA_URL_LENGTH) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function currentMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function normalizeMonthKey(raw: string): string {
  const match = /^(\d{4})-(\d{1,2})$/.exec(raw.trim());
  if (!match) return raw;
  return `${match[1]}-${match[2].padStart(2, '0')}`;
}

export function computeCollectedThisMonth(
  orders: TailorOrder[],
  monthKey = currentMonthKey(),
): number {
  const target = normalizeMonthKey(monthKey);
  let total = 0;
  for (const order of orders) {
    if (!Array.isArray(order.hist)) continue;
    for (const entry of order.hist) {
      if (
        entry &&
        Number.isFinite(entry.v) &&
        typeof entry.m === 'string' &&
        normalizeMonthKey(entry.m) === target
      ) {
        total += entry.v;
      }
    }
  }
  return Math.round(total);
}

export function isValidPlanId(value: unknown): value is SubscriptionPlanId {
  return value === '1m' || value === '6m' || value === '1y';
}

export function isValidPaymentMethodId(value: unknown): value is PaymentMethodId {
  return (
    value === 'tap_pay' ||
    value === 'mtn_momo' ||
    value === 'orange_money' ||
    value === 'card'
  );
}

export function getSubscriptionPlan(planId: SubscriptionPlanId): SubscriptionPlan {
  if (planId === '6m') return LEGACY_SIX_MONTH_PLAN;
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId) ?? SUBSCRIPTION_PLANS[0];
}

export function getPaymentMethodLabel(lang: Lang, methodId: PaymentMethodId): string {
  const found = PAYMENT_METHODS.find((m) => m.id === methodId);
  return found ? t(lang, found.labelKey) : methodId;
}

export interface ComputedSubscriptionStatus {
  status: 'trial' | 'active' | 'expired';
  daysLeft: number;
  isAccessAllowed: boolean;
  trialEndsAt: string;
  activeUntil: string | null;
  plan: SubscriptionPlanId | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeSubscriptionStatus(
  trialStartedAtISO: string | undefined,
  subscription: SubscriptionState | undefined,
  nowMs = Date.now(),
): ComputedSubscriptionStatus {
  const parsedTrial = trialStartedAtISO ? Date.parse(trialStartedAtISO) : NaN;
  const trialStartMs = Number.isFinite(parsedTrial) ? parsedTrial : nowMs;
  const trialEndMs = trialStartMs + FREE_TRIAL_DAYS * DAY_MS;

  const expiresMs = subscription?.expiresAt ? Date.parse(subscription.expiresAt) : NaN;
  if (Number.isFinite(expiresMs) && expiresMs > nowMs) {
    return {
      status: 'active',
      daysLeft: Math.max(1, Math.ceil((expiresMs - nowMs) / DAY_MS)),
      isAccessAllowed: true,
      trialEndsAt: new Date(trialEndMs).toISOString(),
      activeUntil: new Date(expiresMs).toISOString(),
      plan: subscription?.plan ?? null,
    };
  }

  if (trialEndMs > nowMs) {
    return {
      status: 'trial',
      daysLeft: Math.max(1, Math.ceil((trialEndMs - nowMs) / DAY_MS)),
      isAccessAllowed: true,
      trialEndsAt: new Date(trialEndMs).toISOString(),
      activeUntil: null,
      plan: null,
    };
  }

  return {
    status: 'expired',
    daysLeft: 0,
    isAccessAllowed: false,
    trialEndsAt: new Date(trialEndMs).toISOString(),
    activeUntil: Number.isFinite(expiresMs) ? new Date(expiresMs).toISOString() : null,
    plan: subscription?.plan ?? null,
  };
}

export function calculateSubscriptionExpiry(
  currentExpiresAtISO: string | null | undefined,
  planId: SubscriptionPlanId,
  nowMs = Date.now(),
): { periodStart: string; periodEnd: string; plan: SubscriptionPlan } {
  const plan = getSubscriptionPlan(planId);
  const existingMs = currentExpiresAtISO ? Date.parse(currentExpiresAtISO) : NaN;
  const startMs = Number.isFinite(existingMs) && existingMs > nowMs ? existingMs : nowMs;
  const endMs = startMs + plan.durationDays * DAY_MS;
  return {
    periodStart: new Date(startMs).toISOString(),
    periodEnd: new Date(endMs).toISOString(),
    plan,
  };
}

export function validateSubscriptionPhone(
  methodId: PaymentMethodId,
  phone: string,
  lang: Lang,
): string | null {
  const method = PAYMENT_METHODS.find((m) => m.id === methodId);
  if (!method) return t(lang, 'Vérifiez le montant');
  const digits = phone.replace(/\D/g, '');
  if (method.requiresPhone && !digits) {
    return t(lang, 'Numéro de téléphone requis pour Mobile Money.');
  }
  if (digits && digits.length < 8) {
    return t(lang, 'Veillez à saisir un numéro valide.');
  }
  return null;
}

export function validateOrderInput(input: OrderInput, lang: Lang): string | null {
  if (!input.nom.trim()) return t(lang, 'Le nom du client est requis.');
  if (!input.habit.trim()) return t(lang, 'Le vêtement est requis.');
  if (!Number.isFinite(input.prix) || input.prix < 0) {
    return t(lang, 'Le prix doit être un nombre positif.');
  }
  if (!Number.isFinite(input.paye) || input.paye < 0) {
    return t(lang, 'Vérifiez le montant');
  }
  if (input.paye > input.prix) {
    return t(lang, 'L’avance dépasse le prix total.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return t(lang, 'La date de livraison est requise.');
  }
  if (input.dateReception && input.dateReception.trim() !== '') {
    const rec = input.dateReception.trim();
    if (diffDaysISO(rec, rec) === null) {
      return t(lang, 'La date de réception est invalide.');
    }
    const diff = diffDaysISO(rec, input.date);
    if (diff !== null && diff < 0) {
      return t(lang, 'La date de livraison ne peut pas être antérieure à la date de réception.');
    }
  }
  return null;
}

export function validatePaymentAmount(amount: number, balance: number): boolean {
  return Number.isFinite(amount) && amount > 0 && amount <= balance;
}

export function computeSummary(orders: TailorOrder[], todayISO: string) {
  let totalDue = 0;
  let totalPaid = 0;
  let totalBilled = 0;
  let lateCount = 0;
  let todayCount = 0;
  let soonCount = 0;
  let pendingCount = 0;
  let deliveredCount = 0;

  for (const c of orders) {
    const prix = Math.max(0, c.prix);
    const paye = Math.max(0, Math.min(c.paye, prix));
    totalBilled += prix;
    totalPaid += paye;
    totalDue += prix - paye;
    if (c.livre) {
      deliveredCount += 1;
    } else {
      pendingCount += 1;
      const status = getDeadlineStatus(c, todayISO);
      if (status === 'late') lateCount += 1;
      else if (status === 'today') todayCount += 1;
      else if (status === 'soon') soonCount += 1;
    }
  }

  return {
    totalDue,
    totalPaid,
    totalBilled,
    lateCount,
    todayCount,
    soonCount,
    pendingCount,
    deliveredCount,
    totalCount: orders.length,
  };
}

export interface ClientGroup {
  key: string;
  name: string;
  phone: string;
  orders: TailorOrder[];
  totalDue: number;
  totalBilled: number;
  hasLate: boolean;
  latestMeasurements: Record<string, string>;
  latestAutres: string;
}

export function filterOrders(
  orders: TailorOrder[],
  query: string,
  filter: OrderFilter,
  todayISO: string,
  garmentType: GarmentTypeFilter = 'all',
  customCategories: CustomGarmentCategory[] = [],
): TailorOrder[] {
  const q = query.trim().toLowerCase();
  return orders
    .filter((c) => {
      if (q) {
        const hay = `${c.nom} ${c.habit} ${c.tel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (!matchesGarmentType(c, garmentType, customCategories)) return false;
      const reste = Math.max(0, c.prix - c.paye);
      const status = getDeadlineStatus(c, todayISO);
      switch (filter) {
        case 'late':
          return status === 'late';
        case 'today':
          return status === 'today';
        case 'soon':
          return status === 'soon';
        case 'pending':
          return !c.livre;
        case 'delivered':
          return c.livre;
        case 'unpaid':
          return reste > 0;
        case 'all':
        default:
          return true;
      }
    })
    .sort((a, b) => Number(a.livre) - Number(b.livre) || a.date.localeCompare(b.date));
}

export function groupOrdersByClient(
  orders: TailorOrder[],
  todayISO: string,
): ClientGroup[] {
  const map = new Map<string, ClientGroup>();
  for (const c of orders) {
    const key = c.nom.trim().toLowerCase();
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        name: c.nom.trim(),
        phone: c.tel,
        orders: [],
        totalDue: 0,
        totalBilled: 0,
        hasLate: false,
        latestMeasurements: {},
        latestAutres: '',
      };
      map.set(key, group);
    }
    group.orders.push(c);
    group.totalDue += Math.max(0, c.prix - c.paye);
    group.totalBilled += Math.max(0, c.prix);
    if (!c.livre && c.date < todayISO) group.hasLate = true;
    if (!group.phone && c.tel) group.phone = c.tel;
    if (c.m && Object.keys(c.m).length > 0) {
      group.latestMeasurements = { ...group.latestMeasurements, ...c.m };
    }
    if (c.autres?.trim()) group.latestAutres = c.autres.trim();
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.hasLate !== b.hasLate) return a.hasLate ? -1 : 1;
    const aNext = a.orders.find((o) => !o.livre)?.date ?? '9999-12-31';
    const bNext = b.orders.find((o) => !o.livre)?.date ?? '9999-12-31';
    if (aNext !== bNext) return aNext.localeCompare(bNext);
    return a.name.localeCompare(b.name, 'fr');
  });
}

export function orderSignature(c: Pick<TailorOrder, 'nom' | 'tel' | 'habit' | 'date' | 'prix' | 'paye'>): string {
  return [
    c.nom.trim().toLowerCase(),
    c.tel.replace(/\D/g, ''),
    c.habit.trim().toLowerCase(),
    c.date,
    Math.round(c.prix),
    Math.round(c.paye),
  ].join('|');
}

export function parseBackupJson(rawText: string): AtelierData | null {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.cmd)) return null;
    const valid = parsed.cmd.every(
      (c: unknown) =>
        c &&
        typeof c === 'object' &&
        typeof (c as TailorOrder).nom === 'string' &&
        typeof (c as TailorOrder).tel === 'string' &&
        typeof (c as TailorOrder).date === 'string' &&
        Number.isFinite((c as TailorOrder).prix) &&
        Number.isFinite((c as TailorOrder).paye),
    );
    if (!valid) return null;

    const lang: Lang = isValidLang(parsed.lang) ? parsed.lang : 'fr';
    const atelier = typeof parsed.atelier === 'string' ? parsed.atelier : '';
    const cmd: TailorOrder[] = parsed.cmd.map((c: TailorOrder, index: number) => ({
      id: typeof c.id === 'string' && c.id ? c.id : `imp-${Date.now()}-${index}`,
      nom: c.nom.trim(),
      tel: c.tel ?? '',
      habit: typeof c.habit === 'string' ? c.habit.trim() : '',
      prix: Math.max(0, Math.round(c.prix)),
      paye: Math.max(0, Math.min(Math.round(c.paye), Math.round(c.prix))),
      date: c.date,
      ...(typeof c.dateReception === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.dateReception)
        ? { dateReception: c.dateReception }
        : {}),
      livre: Boolean(c.livre),
      m: c.m && typeof c.m === 'object' ? sanitizeMeasurements(c.m) : {},
      quantity:
        typeof c.quantity === 'number' && Number.isFinite(c.quantity) && c.quantity >= 1
          ? Math.min(10000, Math.round(c.quantity))
          : 1,
      pieces: sanitizePieces(c.pieces),
      autres: typeof c.autres === 'string' ? c.autres : typeof c.mesures === 'string' && !c.m ? c.mesures : '',
      photo: isSafeImageDataUrl(c.photo) ? c.photo : '',
      modelPhoto: isSafeImageDataUrl(c.modelPhoto) ? c.modelPhoto : '',
      hist: Array.isArray(c.hist)
        ? c.hist
            .filter(
              (h): h is PaymentHistoryEntry =>
                Boolean(h) &&
                typeof h === 'object' &&
                Number.isFinite((h as PaymentHistoryEntry).v) &&
                typeof (h as PaymentHistoryEntry).m === 'string',
            )
            .map((h) => ({
              v: Math.round(h.v),
              m: normalizeMonthKey(h.m),
              ...(typeof h.d === 'string' && h.d ? { d: h.d } : {}),
              ...(typeof h.par === 'string' && h.par ? { par: h.par } : {}),
            }))
        : undefined,
      dernier:
        c.dernier &&
        typeof c.dernier === 'object' &&
        Number.isFinite(c.dernier.v) &&
        typeof c.dernier.j === 'string'
          ? {
              v: Math.round(c.dernier.v),
              j: c.dernier.j,
              ...(typeof c.dernier.par === 'string' && c.dernier.par
                ? { par: c.dernier.par }
                : {}),
            }
          : null,
      ...(typeof c.createdByEmployeeId === 'number'
        ? { createdByEmployeeId: c.createdByEmployeeId }
        : {}),
      ...(typeof c.createdByName === 'string' && c.createdByName
        ? { createdByName: c.createdByName }
        : {}),
    }));
    const trialStartedAt =
      typeof parsed.trialStartedAt === 'string' && Number.isFinite(Date.parse(parsed.trialStartedAt))
        ? parsed.trialStartedAt
        : undefined;
    const subscription =
      parsed.subscription && typeof parsed.subscription === 'object'
        ? {
            plan: isValidPlanId(parsed.subscription.plan) ? parsed.subscription.plan : null,
            expiresAt:
              typeof parsed.subscription.expiresAt === 'string' &&
              Number.isFinite(Date.parse(parsed.subscription.expiresAt))
                ? parsed.subscription.expiresAt
                : null,
            history: Array.isArray(parsed.subscription.history)
              ? parsed.subscription.history.slice(0, 100)
              : [],
          }
        : undefined;
    return {
      atelier,
      ...(isSafeImageDataUrl(parsed.atelierLogo) ? { atelierLogo: parsed.atelierLogo } : {}),
      ...(typeof parsed.atelierPhone === 'string' && parsed.atelierPhone.trim()
        ? { atelierPhone: parsed.atelierPhone.trim().slice(0, 40) }
        : {}),
      ...(typeof parsed.atelierEmail === 'string' && parsed.atelierEmail.trim()
        ? { atelierEmail: parsed.atelierEmail.trim().slice(0, 160) }
        : {}),
      ...(typeof parsed.atelierAddress === 'string' && parsed.atelierAddress.trim()
        ? { atelierAddress: parsed.atelierAddress.trim().slice(0, 240) }
        : {}),
      lang,
      cmd,
      ...(trialStartedAt ? { trialStartedAt } : {}),
      ...(subscription ? { subscription } : {}),
    };
  } catch {
    return null;
  }
}

export function sanitizeMeasurements(input: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  if (input[MEASUREMENT_UNIT_KEY] === 'po' || input[MEASUREMENT_UNIT_KEY] === 'cm') {
    out[MEASUREMENT_UNIT_KEY] = input[MEASUREMENT_UNIT_KEY];
  }
  for (const key of ALL_MEASUREMENTS) {
    const val = input[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      const cleaned = normalizeMeasurementValue(String(val)) || String(val).trim().slice(0, 32);
      if (cleaned) out[key] = cleaned;
    }
  }
  // Preserve up to 15 custom tailor measurements (e.g. Fente, Décolleté, Col...)
  let customCount = 0;
  for (const [rawKey, val] of Object.entries(input)) {
    if (customCount >= 15) break;
    if (rawKey === MEASUREMENT_UNIT_KEY || ALL_MEASUREMENTS_SET.has(rawKey)) continue;
    const cleanKey = rawKey.trim().slice(0, 40);
    if (!cleanKey || cleanKey.startsWith('_')) continue;
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      const cleanedVal = normalizeMeasurementValue(String(val)) || String(val).trim().slice(0, 32);
      if (cleanedVal) {
        out[cleanKey] = cleanedVal;
        customCount += 1;
      }
    }
  }
  return out;
}

export function createDefaultPieceNames(count: number, lang: Lang): string[] {
  if (count === 1) return [lang === 'en' ? 'Piece' : lang === 'ar' ? 'قطعة' : 'Pièce unique'];
  if (count === 2) {
    return lang === 'en'
      ? ['Top / Jacket', 'Bottom / Trousers']
      : lang === 'ar'
        ? ['الجزء العلوي', 'الجزء السفلي / بنطال']
        : ['Haut / Veste', 'Bas / Pantalon ou jupe'];
  }
  if (count === 3) {
    return lang === 'en'
      ? ['Grand Boubou / Jacket', 'Shirt / Tunic', 'Trousers']
      : lang === 'ar'
        ? ['البوبو الكبير / سترة', 'القميص', 'البنطال']
        : ['Grand boubou / Veste', 'Chemise / Caftan', 'Pantalon'];
  }
  return lang === 'en'
    ? ['Outer jacket / Boubou', 'Waistcoat / Vest', 'Shirt', 'Trousers']
    : lang === 'ar'
      ? ['السترة', 'الصديرية', 'القميص', 'البنطال']
      : ['Veste / Grand boubou', 'Gilet', 'Chemise', 'Pantalon'];
}

export function sanitizePieces(input: unknown): GarmentPiece[] {
  if (!Array.isArray(input)) return [];
  const out: GarmentPiece[] = [];
  for (let i = 0; i < Math.min(input.length, 20); i += 1) {
    const raw = input[i];
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const name = typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 80)
      : `Pièce ${i + 1}`;
    const qtyNum = Number(obj.qty);
    const qty = Number.isFinite(qtyNum) && qtyNum >= 1 ? Math.min(10000, Math.round(qtyNum)) : 1;
    const m =
      obj.m && typeof obj.m === 'object'
        ? sanitizeMeasurements(obj.m as Record<string, unknown>)
        : {};
    const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 300) : '';
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `p-${i + 1}`;
    out.push({ id, name, qty, m, ...(note ? { note } : {}) });
  }
  return out;
}

export function countOrderPieces(order: Pick<TailorOrder, 'quantity' | 'pieces'>): number {
  if (Array.isArray(order.pieces) && order.pieces.length > 0) {
    return order.pieces.reduce((sum, p) => sum + Math.max(1, Math.round(p.qty || 1)), 0);
  }
  const q = Number(order.quantity ?? 1);
  return Number.isFinite(q) && q >= 1 ? Math.round(q) : 1;
}

export function isValidLotEventType(value: unknown): value is LotEventType {
  return (
    value === 'mariage' ||
    value === 'fete' ||
    value === 'equipe' ||
    value === 'uniforme' ||
    value === 'autre'
  );
}

export function sanitizeLotMembers(input: unknown): LotMember[] {
  if (!Array.isArray(input)) return [];
  const out: LotMember[] = [];
  for (let i = 0; i < Math.min(input.length, 500); i += 1) {
    const raw = input[i];
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const nom = typeof obj.nom === 'string' ? obj.nom.trim().slice(0, 120) : '';
    if (!nom) continue;
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `m-${Date.now().toString(36)}-${i}`;
    out.push({
      id,
      nom,
      tel: typeof obj.tel === 'string' ? obj.tel.trim().slice(0, 40) : '',
      role: typeof obj.role === 'string' ? obj.role.trim().slice(0, 60) : '',
      pieces: sanitizePieces(obj.pieces),
      ready: Boolean(obj.ready),
      livre: Boolean(obj.livre),
      note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 300) : '',
      measuredByName:
        typeof obj.measuredByName === 'string'
          ? obj.measuredByName.trim().slice(0, 120)
          : '',
    });
  }
  return out;
}

export function validateLotInput(input: {
  title: string;
  clientName: string;
  totalPieces: number;
  totalPrice: number;
  paidAmount?: number;
  dueDate: string;
}): string | null {
  if (!input.title.trim()) return 'Le nom du lot est requis (ex. Mariage Amina).';
  if (!input.clientName.trim()) return 'Le nom du responsable / client est requis.';
  if (!Number.isFinite(input.totalPieces) || input.totalPieces < 1) {
    return 'Indiquez un nombre de pièces valide (minimum 1).';
  }
  if (!Number.isFinite(input.totalPrice) || input.totalPrice < 0) {
    return 'Le prix négocié du lot doit être positif.';
  }
  const paid = input.paidAmount ?? 0;
  if (!Number.isFinite(paid) || paid < 0) {
    return 'Vérifiez le montant de l’avance.';
  }
  if (paid > input.totalPrice) {
    return 'L’avance dépasse le prix total du lot.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) {
    return 'La date de livraison est requise.';
  }
  return null;
}

export function computeLotProgress(lot: LotOrder) {
  const membersCount = lot.members.length;
  const measuredPieces = lot.members.reduce(
    (sum, m) =>
      sum +
      (m.pieces.length > 0
        ? m.pieces.reduce((ps, p) => ps + Math.max(1, p.qty || 1), 0)
        : 0),
    0,
  );
  const deliveredMembers = lot.members.filter((m) => m.livre).length;
  const readyMembers = lot.members.filter((m) => m.ready && !m.livre).length;
  const balance = Math.max(0, lot.totalPrice - lot.paidAmount);
  const paidPercent =
    lot.totalPrice > 0
      ? Math.min(100, Math.round((lot.paidAmount / lot.totalPrice) * 100))
      : 100;
  return {
    membersCount,
    measuredPieces,
    deliveredMembers,
    readyMembers,
    balance,
    paidPercent,
  };
}

export function buildLotWhatsAppMessage(
  lot: LotOrder,
  profile: AtelierProfile,
  lang: Lang,
): string {
  const prog = computeLotProgress(lot);
  const shop = profile.name.trim() || 'Cahier du tailleur';
  const eventLabel = LOT_EVENT_LABELS[lot.eventType]?.[lang] ?? lot.eventType;
  const lines = [
    lang === 'en'
      ? `Batch Summary - ${shop}`
      : lang === 'ar'
        ? `ملخص الدفعة - ${shop}`
        : `Point du lot - ${shop}`,
    `${lot.title} (${eventLabel})`,
    `${lang === 'en' ? 'Contact' : 'Responsable'} : ${lot.clientName}`,
    `${lang === 'en' ? 'Pieces' : 'Pièces prévues'} : ${lot.totalPieces} (${prog.membersCount} ${lang === 'en' ? 'measured' : 'mesurés'}, ${prog.deliveredMembers} ${lang === 'en' ? 'delivered' : 'livrés'})`,
    `${lang === 'en' ? 'Total price' : 'Prix négocié'} : ${formatMoney(lot.totalPrice)}`,
    `${lang === 'en' ? 'Paid' : 'Avance payée'} : ${formatMoney(lot.paidAmount)}`,
    `${lang === 'en' ? 'Remaining' : 'Reste à payer'} : ${formatMoney(prog.balance)}`,
    `${lang === 'en' ? 'Delivery date' : 'Livraison prévue'} : ${formatDateDisplay(lot.dueDate)}`,
  ];
  if (profile.phone?.trim()) lines.push(`Tél. : ${profile.phone.trim()}`);
  if (profile.email?.trim()) lines.push(`Email : ${profile.email.trim()}`);
  return lines.join('\n');
}

export function mergeBackupOrders(existing: TailorOrder[], incoming: TailorOrder[]): TailorOrder[] {
  const seen = new Set(existing.map(orderSignature));
  const merged = [...existing];
  for (const item of incoming) {
    const sig = orderSignature(item);
    if (!seen.has(sig)) {
      seen.add(sig);
      merged.push(item);
    }
  }
  return merged;
}

export function createSeedData(todayISO = formatDateISO(new Date())): AtelierData {
  const mk = currentMonthKey();
  return {
    atelier: 'Couture La Grâce',
    lang: 'fr',
    trialStartedAt: new Date().toISOString(),
    subscription: { plan: null, expiresAt: null, history: [] },
    cmd: [
      {
        id: 'demo-1',
        nom: 'Amina Bello',
        tel: '691234567',
        habit: 'Robe en pagne wax',
        prix: 25000,
        paye: 10000,
        date: addDaysISO(todayISO, -2),
        dateReception: addDaysISO(todayISO, -9),
        livre: false,
        m: {
          'Tour de poitrine': '94',
          'Tour de taille': '76',
          'Tour de hanches': '102',
          'Longueur de robe': '118',
          'Longueur de manche': '28',
        },
        autres: 'Col bateau, fermeture invisible dans le dos',
        hist: [{ v: 10000, m: mk }],
        dernier: { v: 10000, j: formatDateDisplay(addDaysISO(todayISO, -9)) },
      },
      {
        id: 'demo-2',
        nom: 'Samuel Nkono',
        tel: '677889900',
        habit: 'Ensemble boubou brodé',
        prix: 45000,
        paye: 25000,
        date: todayISO,
        dateReception: addDaysISO(todayISO, -5),
        livre: false,
        m: {
          'Tour de cou': '41',
          'Largeur d’épaules': '48',
          'Tour de poitrine': '106',
          'Longueur du haut': '82',
          'Longueur du pantalon': '104',
          'Bas du pantalon': '20',
        },
        autres: 'Broderie fil doré au col',
        hist: [{ v: 25000, m: mk }],
        dernier: { v: 25000, j: formatDateDisplay(addDaysISO(todayISO, -5)) },
      },
      {
        id: 'demo-3',
        nom: 'Chantal Mballa',
        tel: '655443322',
        habit: 'Tailleur jupe droite',
        prix: 35000,
        paye: 15000,
        date: addDaysISO(todayISO, 4),
        dateReception: addDaysISO(todayISO, -3),
        livre: false,
        m: {
          'Tour de poitrine': '92',
          'Tour de taille': '74',
          'Tour de hanches': '98',
          'Longueur de jupe': '62',
          'Longueur de manche': '58',
        },
        autres: 'Tissu bleu marine doublé',
        hist: [{ v: 15000, m: mk }],
        dernier: { v: 15000, j: formatDateDisplay(addDaysISO(todayISO, -3)) },
      },
      {
        id: 'demo-4',
        nom: 'Amina Bello',
        tel: '691234567',
        habit: 'Chemisier blanc coton',
        prix: 15000,
        paye: 15000,
        date: addDaysISO(todayISO, -7),
        dateReception: addDaysISO(todayISO, -12),
        livre: true,
        m: {
          'Tour de poitrine': '94',
          'Tour de taille': '76',
          'Longueur du haut': '60',
        },
        autres: 'Boutons nacrés',
        hist: [{ v: 15000, m: mk }],
        dernier: { v: 15000, j: formatDateDisplay(addDaysISO(todayISO, -7)) },
      },
    ],
  };
}

export function normalizeAdminEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateAdminEmail(raw: string, lang: Lang): string | null {
  const email = normalizeAdminEmail(raw);
  if (!email || email.length > 160) {
    return t(lang, 'Adresse e-mail invalide.');
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(email)) {
    return t(lang, 'Adresse e-mail invalide.');
  }
  return null;
}

export interface MonthlyCreatorBreakdown {
  name: string;
  amount: number;
  paymentsCount: number;
}

export interface MonthlyWorkSummary {
  monthKey: string; // YYYY-MM
  label: string; // e.g. 'Décembre 2026'
  totalCollected: number;
  ordersCount: number;
  paymentsCount: number;
  byCreator: MonthlyCreatorBreakdown[];
}

export function formatMonthLabel(monthKey: string, lang: Lang): string {
  const match = /^(\d{4})-(\d{2})$/.exec(normalizeMonthKey(monthKey));
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return monthKey;
  const date = new Date(year, monthIdx, 1);
  const localeMap: Record<Lang, string> = {
    fr: 'fr-FR',
    en: 'en-US',
    ar: 'ar-u-nu-latn',
    ff: 'fr-FR',
    wo: 'fr-FR',
    bas: 'fr-FR',
    baf: 'fr-FR',
    bul: 'fr-FR',
    pcm: 'en-NG',
    ewo: 'fr-FR',
    dua: 'fr-FR',
    bbj: 'fr-FR',
    ha: 'ha-NG',
    sw: 'sw-KE',
    yo: 'yo-NG',
    zh: 'zh-CN',
    es: 'es-ES',
    de: 'de-DE',
  };
  const locale = localeMap[lang] ?? 'fr-FR';
  const raw = date.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function computeMonthlyWorkHistory(
  orders: TailorOrder[],
  lang: Lang,
  includeCurrentMonth = currentMonthKey(),
): MonthlyWorkSummary[] {
  const map = new Map<
    string,
    {
      total: number;
      orderIds: Set<string>;
      paymentsCount: number;
      creators: Map<string, { amount: number; count: number }>;
    }
  >();

  const ensureBucket = (mk: string) => {
    const key = normalizeMonthKey(mk);
    let bucket = map.get(key);
    if (!bucket) {
      bucket = {
        total: 0,
        orderIds: new Set<string>(),
        paymentsCount: 0,
        creators: new Map(),
      };
      map.set(key, bucket);
    }
    return bucket;
  };

  // Always include current month even if 0 F (so monthly reset to 0 is clearly visible)
  if (/^\d{4}-\d{1,2}$/.test(includeCurrentMonth)) {
    ensureBucket(includeCurrentMonth);
  }

  for (const order of orders) {
    if (!Array.isArray(order.hist)) continue;
    const creatorLabel =
      order.createdByName?.trim() ||
      (lang === 'en' ? 'Owner' : lang === 'ar' ? 'صاحب الورشة' : 'Atelier principal');

    for (const entry of order.hist) {
      if (!entry || !Number.isFinite(entry.v) || typeof entry.m !== 'string') {
        continue;
      }
      const mk = normalizeMonthKey(entry.m);
      if (!/^\d{4}-\d{2}$/.test(mk)) continue;
      const bucket = ensureBucket(mk);
      bucket.total += entry.v;
      bucket.orderIds.add(order.id);
      if (entry.v > 0) {
        bucket.paymentsCount += 1;
      }
      const prevCreator = bucket.creators.get(creatorLabel) ?? { amount: 0, count: 0 };
      prevCreator.amount += entry.v;
      if (entry.v > 0) prevCreator.count += 1;
      bucket.creators.set(creatorLabel, prevCreator);
    }
  }

  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthKey, bucket]) => ({
      monthKey,
      label: formatMonthLabel(monthKey, lang),
      totalCollected: Math.round(bucket.total),
      ordersCount: bucket.orderIds.size,
      paymentsCount: bucket.paymentsCount,
      byCreator: Array.from(bucket.creators.entries())
        .map(([name, stats]) => ({
          name,
          amount: Math.round(stats.amount),
          paymentsCount: stats.count,
        }))
        .sort((a, b) => b.amount - a.amount),
    }));
}

export function normalizeEmployeeIdentifier(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

export function validateEmployeeInput(input: {
  name: string;
  identifier: string;
  pin?: string;
  requirePin?: boolean;
}): string | null {
  if (!input.name.trim() || input.name.trim().length < 2) {
    return 'Le nom de l’employé est requis.';
  }
  const id = normalizeEmployeeIdentifier(input.identifier);
  if (!id || id.length < 3 || id.length > 160) {
    return 'Saisissez un e-mail ou identifiant valide (min. 3 caractères).';
  }
  if (!/^[a-z0-9@._+-]+$/.test(id)) {
    return 'L’identifiant ne doit contenir que lettres, chiffres, @, ., _, + ou -.';
  }
  if (input.requirePin || (input.pin !== undefined && input.pin !== '')) {
    if (!input.pin || !/^\d{4}$/.test(input.pin.trim())) {
      return 'Le code PIN de l’employé doit contenir exactement 4 chiffres.';
    }
  }
  return null;
}
