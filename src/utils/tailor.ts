export type Lang = 'fr' | 'en' | 'ar' | 'ff';

export interface LastPayment {
  v: number;
  j: string;
}

export interface PaymentHistoryEntry {
  v: number;
  m: string; // e.g. '2026-12'
}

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

export const FREE_TRIAL_DAYS = 7;

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  { id: '1m', labelKey: '1 mois', price: 1000, durationDays: 30, months: 1 },
  { id: '6m', labelKey: '6 mois', price: 6000, durationDays: 180, months: 6 },
  { id: '1y', labelKey: '1 an', price: 12000, durationDays: 365, months: 12 },
];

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
  date: string; // YYYY-MM-DD
  livre: boolean;
  m: Record<string, string>;
  autres: string;
  photo?: string;
  hist?: PaymentHistoryEntry[];
  dernier?: LastPayment | null;
  mesures?: string;
}

export interface AtelierProfile {
  name: string;
  logo?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface AtelierData {
  atelier: string;
  atelierLogo?: string;
  atelierPhone?: string;
  atelierEmail?: string;
  atelierAddress?: string;
  lang: Lang;
  cmd: TailorOrder[];
  trialStartedAt?: string;
  subscription?: SubscriptionState;
  isAdmin?: boolean;
}

export type DeadlineStatus = 'delivered' | 'late' | 'today' | 'soon' | 'upcoming';

export type OrderFilter = 'all' | 'late' | 'today' | 'soon' | 'pending' | 'delivered' | 'unpaid';

export const MEASUREMENT_GROUPS: Record<string, string[]> = {
  'Haut du corps': [
    'Tour de cou',
    'Largeur d’épaules',
    'Tour de poitrine',
    'Hauteur de poitrine',
    'Dessous de poitrine',
    'Tour de taille',
    'Longueur du dos',
    'Longueur du haut',
    'Longueur de manche',
    'Tour de bras',
    'Tour de poignet',
  ],
  'Bas du corps et longueurs': [
    'Tour de hanches',
    'Longueur de robe',
    'Longueur de jupe',
    'Longueur du pantalon',
    'Entrejambe',
    'Tour de cuisse',
    'Tour de genou',
    'Bas du pantalon',
  ],
};

export const ALL_MEASUREMENTS = Object.values(MEASUREMENT_GROUPS).flat();

const DIC: Record<string, [string, string, string]> = {
  'Photo du tissu ou du modèle': ['Fabric or style photo', 'صورة القماش أو الموديل', 'Foto limse'],
  'Retirer la photo': ['Remove photo', 'حذف الصورة', 'Ittu foto'],
  'Encaissé ce mois': ['Collected this month', 'المقبوض هذا الشهر', 'Ceede keɓaaɗe ndu lewru'],
  'Abonnement': ['Subscription', 'الاشتراك', 'Abonman'],
  'Abonnement mensuel': ['Monthly subscription', 'اشتراك شهري', 'Abonman lewru'],
  '7 jours gratuits': ['7 free days', '7 أيام مجانية', 'Balɗe 7 meere'],
  'Essai gratuit': ['Free trial', 'فترة تجريبية مجانية', 'Ƴeewndo meere'],
  'Essai gratuit terminé': ['Free trial ended', 'انتهت الفترة المجانية', 'Balɗe 7 meere timmii'],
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
    'Your 7-day free trial has ended.',
    'انتهت فترتك التجريبية المجانية (7 أيام).',
    'Balɗe maa 7 meere timmii.',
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
  'Facture / Reçu': ['Invoice / Receipt', 'فاتورة / وصل', 'Faktuur / Resi'],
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
};

export function isValidLang(value: unknown): value is Lang {
  return value === 'fr' || value === 'en' || value === 'ar' || value === 'ff';
}

export function t(lang: Lang, key: string): string {
  if (lang === 'fr') {
    if (key === 'help') {
      return 'Comment ça marche :\n1. Touchez « Ajouter une commande ».\n2. Écrivez le client, le vêtement, le prix et la date, puis enregistrez.\n3. Quand le client paie, écrivez le montant et touchez « Ajouter le paiement ».';
    }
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
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  // Normalize narrow no-break spaces to regular spaces for reliable display/tests
  return `${safe.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} F`;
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
  const lines = Object.entries(m)
    .filter(([, value]) => Boolean(String(value ?? '').trim()))
    .map(([key, value]) => `${t(lang, key)} : ${String(value).trim()} cm`);
  if (autres.trim()) lines.push(autres.trim());
  return lines.join('\n');
}

function normalizeAtelierProfile(atelier: string | AtelierProfile): AtelierProfile {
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
    lines.push(`${lang === 'en' ? 'Phone' : lang === 'ar' ? 'الهاتف' : lang === 'ff' ? 'Teleefoon' : 'Tél.'} : ${profile.phone}`);
  }
  if (profile.email) {
    lines.push(`${lang === 'en' ? 'Email' : lang === 'ar' ? 'البريد' : lang === 'ff' ? 'Imeel' : 'Email'} : ${profile.email}`);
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

export function buildReceiptMessage(
  order: TailorOrder,
  atelier: string | AtelierProfile,
  lang: Lang,
  receiptDate = new Date().toLocaleDateString('fr-FR'),
): string {
  const profile = normalizeAtelierProfile(atelier);
  const reste = Math.max(0, order.prix - order.paye);
  const header = profile.name ? `${t(lang, 'Facture / Reçu')} - ${profile.name}` : t(lang, 'Facture / Reçu');
  const contacts = formatAtelierContactLines(profile, lang);
  return [
    header,
    `${t(lang, 'Date')} : ${receiptDate}`,
    `${order.nom} (${order.habit})`,
    `${t(lang, 'Prix')} : ${formatMoney(order.prix)}`,
    order.dernier
      ? `${t(lang, 'Dernier paiement')} : ${formatMoney(order.dernier.v)} (${order.dernier.j})`
      : '',
    `${t(lang, 'Total versé')} : ${formatMoney(order.paye)}`,
    `${t(lang, 'Reste à payer')} : ${formatMoney(reste)}`,
    !order.livre && order.date ? `${t(lang, 'À livrer le')} ${formatDateDisplay(order.date)}` : '',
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
  m: Record<string, string>;
  autres: string;
  photo?: string;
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
): TailorOrder[] {
  const q = query.trim().toLowerCase();
  return orders
    .filter((c) => {
      if (q) {
        const hay = `${c.nom} ${c.habit} ${c.tel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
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
      livre: Boolean(c.livre),
      m: c.m && typeof c.m === 'object' ? sanitizeMeasurements(c.m) : {},
      autres: typeof c.autres === 'string' ? c.autres : typeof c.mesures === 'string' && !c.m ? c.mesures : '',
      photo: isSafeImageDataUrl(c.photo) ? c.photo : '',
      hist: Array.isArray(c.hist)
        ? c.hist
            .filter(
              (h): h is PaymentHistoryEntry =>
                Boolean(h) &&
                typeof h === 'object' &&
                Number.isFinite((h as PaymentHistoryEntry).v) &&
                typeof (h as PaymentHistoryEntry).m === 'string',
            )
            .map((h) => ({ v: Math.round(h.v), m: normalizeMonthKey(h.m) }))
        : undefined,
      dernier:
        c.dernier &&
        typeof c.dernier === 'object' &&
        Number.isFinite(c.dernier.v) &&
        typeof c.dernier.j === 'string'
          ? { v: Math.round(c.dernier.v), j: c.dernier.j }
          : null,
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
  for (const key of ALL_MEASUREMENTS) {
    const val = input[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      out[key] = String(val).trim().slice(0, 32);
    }
  }
  return out;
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
