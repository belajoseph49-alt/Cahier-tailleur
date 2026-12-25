/**
 * Lightweight Model Catalog (vector tailor sketches — 0 external images, instant offline)
 * + Personal Model Bank persisted in IndexedDB (with safe localStorage fallback).
 * When a tailor photographs/captures a model, it is compressed and saved directly
 * into their permanent personal bank so they can reuse or share it anytime.
 */

export type ModelCategoryId =
  | 'all'
  | 'traditionnel'
  | 'femme'
  | 'homme'
  | 'ceremonie'
  | 'enfant';

export interface ModelCategoryDef {
  id: ModelCategoryId;
  label: string;
}

export const MODEL_CATEGORIES: ModelCategoryDef[] = [
  { id: 'all', label: 'Tous' },
  { id: 'traditionnel', label: 'Traditionnel' },
  { id: 'femme', label: 'Femme' },
  { id: 'homme', label: 'Homme' },
  { id: 'ceremonie', label: 'Mariage & Dot' },
  { id: 'enfant', label: 'Enfant' },
];

export type ModelSketchKind =
  | 'grand-boubou'
  | 'boubou-femme'
  | 'kaba-ngondo'
  | 'agbada'
  | 'dashiki'
  | 'kaftan'
  | 'ndop-toghu'
  | 'gandoura'
  | 'abaya'
  | 'robe-sirene'
  | 'robe-evasee'
  | 'robe-droite'
  | 'robe-bustier'
  | 'robe-portefeuille'
  | 'complet-pagne'
  | 'combinaison'
  | 'tailleur-jupe'
  | 'tailleur-pantalon'
  | 'jupe-sirene'
  | 'senator'
  | 'chemise-mao'
  | 'chemise-wax'
  | 'costume-2p'
  | 'costume-3p'
  | 'blazer-veste'
  | 'robe-mariee'
  | 'couple-dot'
  | 'enfant-tenue';

export interface CatalogModelPreset {
  id: string;
  label: string;
  categoryId: Exclude<ModelCategoryId, 'all'>;
  origin: string;
  fabricHint: string;
  accentColor: string;
  secondaryColor: string;
  sketch: ModelSketchKind;
  keywords: string[];
}

export interface SavedModelItem {
  id: string;
  label: string;
  categoryId: Exclude<ModelCategoryId, 'all'>;
  imageDataUrl: string;
  createdAt: number;
}

export const MODEL_BANK_DB_NAME = 'cahier-tailleur-model-bank';
export const MODEL_BANK_STORE_NAME = 'models';
export const MODEL_BANK_LS_FALLBACK_KEY = 'cahier-tailleur-model-bank-v1';
export const MAX_SAVED_MODELS = 200;

export const BUILT_IN_MODEL_PRESETS: CatalogModelPreset[] = [
  { id: 'm-grand-boubou', label: 'Boubou grand boubou brodé', categoryId: 'traditionnel', origin: 'Afrique de l’Ouest', fabricHint: 'Bazin riche', accentColor: '#0f5c46', secondaryColor: '#d8b268', sketch: 'grand-boubou', keywords: ['boubou', 'bazin', 'agbada', 'homme', 'brode'] },
  { id: 'm-boubou-femme', label: 'Boubou papillon dame', categoryId: 'traditionnel', origin: 'Sénégal / Mali', fabricHint: 'Bazin / Soie', accentColor: '#7c2d12', secondaryColor: '#eab308', sketch: 'boubou-femme', keywords: ['boubou', 'femme', 'ample', 'bazin'] },
  { id: 'm-kaba-ngondo', label: 'Kaba ngondo traditionnel', categoryId: 'traditionnel', origin: 'Cameroun', fabricHint: 'Pagne wax / Dentelle', accentColor: '#1d4ed8', secondaryColor: '#f59e0b', sketch: 'kaba-ngondo', keywords: ['kaba', 'sawa', 'duala', 'robe ample'] },
  { id: 'm-agbada', label: 'Agbada royal brodé', categoryId: 'traditionnel', origin: 'Nigeria / Bénin', fabricHint: 'Bazin / Coton épais', accentColor: '#1e3a5f', secondaryColor: '#d8b268', sketch: 'agbada', keywords: ['agbada', 'grand boubou', 'yoruba'] },
  { id: 'm-dashiki', label: 'Dashiki col brodé', categoryId: 'traditionnel', origin: 'Afrique de l’Ouest', fabricHint: 'Coton imprimé', accentColor: '#b45309', secondaryColor: '#0f5c46', sketch: 'dashiki', keywords: ['dashiki', 'tunique', 'wax'] },
  { id: 'm-kaftan', label: 'Kaftan manche longue', categoryId: 'traditionnel', origin: 'Afrique & Maghreb', fabricHint: 'Lin / Bazin', accentColor: '#134e4a', secondaryColor: '#e2b857', sketch: 'kaftan', keywords: ['kaftan', 'caftan', 'tunique longue'] },
  { id: 'm-ndop-toghu', label: 'Toghu / Ensemble Ndop', categoryId: 'traditionnel', origin: 'Cameroun', fabricHint: 'Velours / Ndop', accentColor: '#111827', secondaryColor: '#e11d48', sketch: 'ndop-toghu', keywords: ['toghu', 'ndop', 'bamileke', 'royal'] },
  { id: 'm-gandoura', label: 'Gandoura / Djellaba', categoryId: 'traditionnel', origin: 'Sahel & Maghreb', fabricHint: 'Coton / Laine fine', accentColor: '#374151', secondaryColor: '#c9a255', sketch: 'gandoura', keywords: ['gandoura', 'djellaba', 'nord', 'qamis'] },
  { id: 'm-abaya', label: 'Abaya fluide moderne', categoryId: 'traditionnel', origin: 'Afrique & Orient', fabricHint: 'Nidha / Crêpe', accentColor: '#1f2937', secondaryColor: '#d4af37', sketch: 'abaya', keywords: ['abaya', 'jilbab', 'longue', 'femme'] },

  { id: 'm-robe-sirene', label: 'Robe sirène pagne', categoryId: 'femme', origin: 'Afrique', fabricHint: 'Wax / Dentelle', accentColor: '#9f1239', secondaryColor: '#f59e0b', sketch: 'robe-sirene', keywords: ['robe', 'sirene', 'soiree', 'wax'] },
  { id: 'm-robe-evasee', label: 'Robe évasée ceinturée', categoryId: 'femme', origin: 'Afrique', fabricHint: 'Pagne wax', accentColor: '#0f766e', secondaryColor: '#f59e0b', sketch: 'robe-evasee', keywords: ['robe', 'evasee', 'patineuse', 'wax'] },
  { id: 'm-robe-droite', label: 'Robe droite col V', categoryId: 'femme', origin: 'Afrique', fabricHint: 'Wax / Crêpe', accentColor: '#1e40af', secondaryColor: '#fbbf24', sketch: 'robe-droite', keywords: ['robe', 'droite', 'bureau', 'crayon'] },
  { id: 'm-robe-bustier', label: 'Robe bustier soirée', categoryId: 'femme', origin: 'Gala & Fête', fabricHint: 'Satin / Guipure', accentColor: '#6d28d9', secondaryColor: '#fcd34d', sketch: 'robe-bustier', keywords: ['robe', 'bustier', 'soiree'] },
  { id: 'm-robe-portefeuille', label: 'Robe portefeuille midi', categoryId: 'femme', origin: 'Moderne', fabricHint: 'Wax fluide / Soie', accentColor: '#047857', secondaryColor: '#d97706', sketch: 'robe-portefeuille', keywords: ['robe', 'portefeuille', 'midi'] },
  { id: 'm-complet-pagne', label: 'Complet pagne / Taille basse', categoryId: 'femme', origin: 'Afrique', fabricHint: '3 pagnes wax', accentColor: '#c2410c', secondaryColor: '#0f5c46', sketch: 'complet-pagne', keywords: ['complet', 'pagne', 'taille basse', 'jupe', 'peplum'] },
  { id: 'm-combinaison', label: 'Combinaison pantalon wax', categoryId: 'femme', origin: 'Moderne', fabricHint: 'Wax / Crêpe', accentColor: '#0f5c46', secondaryColor: '#e2b857', sketch: 'combinaison', keywords: ['combinaison', 'jumpsuit', 'femme'] },
  { id: 'm-tailleur-jupe', label: 'Tailleur jupe droite', categoryId: 'femme', origin: 'Bureau', fabricHint: 'Gabardine / Toile', accentColor: '#1e293b', secondaryColor: '#d8b268', sketch: 'tailleur-jupe', keywords: ['tailleur', 'jupe', 'veste', 'bureau'] },
  { id: 'm-tailleur-pantalon', label: 'Tailleur pantalon dame', categoryId: 'femme', origin: 'Bureau', fabricHint: 'Crêpe / Toile', accentColor: '#312e81', secondaryColor: '#eab308', sketch: 'tailleur-pantalon', keywords: ['tailleur', 'pantalon', 'veste', 'femme'] },
  { id: 'm-jupe-sirene', label: 'Jupe sirène + haut péplum', categoryId: 'femme', origin: 'Afrique', fabricHint: 'Dentelle / Wax', accentColor: '#be185d', secondaryColor: '#fbbf24', sketch: 'jupe-sirene', keywords: ['jupe', 'sirene', 'peplum', 'pagne'] },

  { id: 'm-senator', label: 'Ensemble Senator / Atiku', categoryId: 'homme', origin: 'Nigeria / Cameroun', fabricHint: 'Cachemire / Atiku', accentColor: '#14532d', secondaryColor: '#d8b268', sketch: 'senator', keywords: ['senator', 'atiku', 'homme', 'tunique'] },
  { id: 'm-chemise-mao', label: 'Chemise col mao brodée', categoryId: 'homme', origin: 'Afrique & Moderne', fabricHint: 'Lin / Coton', accentColor: '#0f766e', secondaryColor: '#e2b857', sketch: 'chemise-mao', keywords: ['chemise', 'col mao', 'officier', 'homme'] },
  { id: 'm-chemise-wax', label: 'Chemise wax manche courte', categoryId: 'homme', origin: 'Afrique', fabricHint: 'Pagne wax', accentColor: '#b45309', secondaryColor: '#1d4ed8', sketch: 'chemise-wax', keywords: ['chemise', 'wax', 'pagne', 'homme'] },
  { id: 'm-costume-2p', label: 'Costume 2 pièces cintré', categoryId: 'homme', origin: 'Classique', fabricHint: 'Laine / Toile', accentColor: '#1e293b', secondaryColor: '#94a3b8', sketch: 'costume-2p', keywords: ['costume', 'veste', 'pantalon', 'homme'] },
  { id: 'm-costume-3p', label: 'Costume 3 pièces + gilet', categoryId: 'homme', origin: 'Classique', fabricHint: 'Laine fine', accentColor: '#0f172a', secondaryColor: '#d8b268', sketch: 'costume-3p', keywords: ['costume', 'gilet', '3 pieces', 'smoking'] },
  { id: 'm-blazer-veste', label: 'Veste africaine / Blazer', categoryId: 'homme', origin: 'Afrique centrale', fabricHint: 'Toile + parement wax', accentColor: '#3f3f46', secondaryColor: '#d8b268', sketch: 'blazer-veste', keywords: ['veste', 'blazer', 'abacost', 'ndop'] },

  { id: 'm-robe-mariee', label: 'Robe de mariée princesse', categoryId: 'ceremonie', origin: 'Mariage', fabricHint: 'Dentelle / Tulle', accentColor: '#475569', secondaryColor: '#e2b857', sketch: 'robe-mariee', keywords: ['mariee', 'mariage', 'blanche', 'robe'] },
  { id: 'm-couple-dot', label: 'Ensemble couple mariage / dot', categoryId: 'ceremonie', origin: 'Afrique', fabricHint: 'Ndop / Wax / Dentelle', accentColor: '#0f5c46', secondaryColor: '#d8b268', sketch: 'couple-dot', keywords: ['couple', 'dot', 'mariage', 'coutumier', 'assorti'] },
  { id: 'm-enfant-tenue', label: 'Tenue enfant pagne / fête', categoryId: 'enfant', origin: 'Enfant', fabricHint: 'Wax / Coton', accentColor: '#0369a1', secondaryColor: '#f59e0b', sketch: 'enfant-tenue', keywords: ['enfant', 'bebe', 'fille', 'garcon', 'uniforme'] },
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function inferModelCategoryFromHabit(
  habit: string,
): Exclude<ModelCategoryId, 'all'> {
  const h = normalizeText(habit);
  if (/mariag|mariee|dot|fianc|couple|cortege|bapteme|communion|tabaski/.test(h)) {
    return 'ceremonie';
  }
  if (/enfant|bebe|fille|garcon|scolaire|barboteuse/.test(h)) {
    return 'enfant';
  }
  if (/boubou|kaba|agbada|dashiki|kaftan|caftan|toghu|ndop|gandoura|djellaba|abaya|qamis|sanja|kanzu|bogolan|kente|liputa/.test(h)) {
    return 'traditionnel';
  }
  if (/costume|smoking|senator|atiku|chemise(?!r)|blazer|abacost|homme|sarouel/.test(h)) {
    return 'homme';
  }
  return 'femme';
}

export function filterCatalogModels(
  query: string,
  category: ModelCategoryId = 'all',
): CatalogModelPreset[] {
  const q = normalizeText(query);
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  return BUILT_IN_MODEL_PRESETS.filter((preset) => {
    if (category !== 'all' && preset.categoryId !== category) return false;
    if (terms.length === 0) return true;
    const hay = normalizeText(
      [preset.label, preset.origin, preset.fabricHint, ...preset.keywords].join(' '),
    );
    return terms.every((t) => hay.includes(t));
  });
}

export function filterSavedModels(
  items: SavedModelItem[],
  query: string,
  category: ModelCategoryId = 'all',
): SavedModelItem[] {
  const q = normalizeText(query);
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  return items.filter((item) => {
    if (category !== 'all' && item.categoryId !== category) return false;
    if (terms.length === 0) return true;
    const hay = normalizeText(item.label);
    return terms.every((t) => hay.includes(t));
  });
}

/**
 * Generates a crisp, self-contained lightweight SVG string for a catalog preset
 * (also convertible to PNG/JPEG dataUrl when selected on an order or shared).
 */
function sketchPathSvg(kind: ModelSketchKind, c1: string, c2: string): string {
  switch (kind) {
    case 'grand-boubou':
    case 'agbada':
      return `
        <path d="M52 46 L100 32 L148 46 L176 92 L152 108 L142 84 L142 212 L58 212 L58 84 L48 108 L24 92 Z" fill="${c1}" />
        <path d="M84 36 L100 62 L116 36" fill="none" stroke="${c2}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M100 62 L100 120 M82 78 L118 78 M86 96 L114 96" stroke="${c2}" stroke-width="3" stroke-linecap="round"/>
        <rect x="66" y="198" width="68" height="8" rx="3" fill="${c2}" opacity="0.85"/>
      `;
    case 'boubou-femme':
    case 'kaba-ngondo':
      return `
        <path d="M70 40 L100 30 L130 40 L166 86 L154 214 L46 214 L34 86 Z" fill="${c1}" />
        <path d="M76 42 Q100 72 124 42" fill="none" stroke="${c2}" stroke-width="5" stroke-linecap="round"/>
        <path d="M52 178 Q100 192 148 178" fill="none" stroke="${c2}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="100" cy="84" r="5" fill="${c2}"/>
        <circle cx="100" cy="102" r="3.5" fill="${c2}" opacity="0.8"/>
      `;
    case 'dashiki':
      return `
        <path d="M62 48 L100 36 L138 48 L166 82 L144 98 L134 80 L134 198 L66 198 L66 80 L56 98 L34 82 Z" fill="${c1}"/>
        <path d="M74 44 L100 94 L126 44" fill="none" stroke="${c2}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M66 178 L134 178" stroke="${c2}" stroke-width="5"/>
        <path d="M84 58 L100 84 L116 58" fill="none" stroke="#fff" stroke-width="2" opacity="0.7"/>
      `;
    case 'kaftan':
    case 'gandoura':
    case 'abaya':
      return `
        <path d="M74 42 L100 32 L126 42 L158 106 L140 112 L128 84 L138 216 L62 216 L72 84 L60 112 L42 106 Z" fill="${c1}"/>
        <path d="M88 38 L100 66 L112 38" fill="none" stroke="${c2}" stroke-width="4"/>
        <line x1="100" y1="66" x2="100" y2="128" stroke="${c2}" stroke-width="3" stroke-dasharray="4 4"/>
        <rect x="64" y="204" width="72" height="6" rx="2" fill="${c2}" opacity="0.75"/>
      `;
    case 'ndop-toghu':
      return `
        <path d="M66 46 L100 34 L134 46 L160 88 L142 100 L134 82 L136 168 L64 168 L66 82 L58 100 L40 88 Z" fill="${c1}"/>
        <path d="M74 170 L126 170 L130 218 L105 218 L100 184 L95 218 L70 218 Z" fill="${c1}" opacity="0.92"/>
        <path d="M82 40 L100 72 L118 40 M70 156 L130 156" fill="none" stroke="${c2}" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="100" cy="100" r="9" fill="none" stroke="${c2}" stroke-width="3"/>
        <circle cx="100" cy="100" r="3" fill="${c2}"/>
      `;
    case 'robe-sirene':
    case 'robe-mariee':
      return `
        <path d="M80 42 Q100 58 120 42 L126 92 L118 128 L148 214 Q100 226 52 214 L82 128 L74 92 Z" fill="${c1}"/>
        <path d="M78 102 L122 102" stroke="${c2}" stroke-width="4" stroke-linecap="round"/>
        <path d="M74 172 Q100 184 126 172" fill="none" stroke="${c2}" stroke-width="3" opacity="0.85"/>
        <path d="M84 44 L76 30 M116 44 L124 30" stroke="${c1}" stroke-width="4" stroke-linecap="round"/>
      `;
    case 'robe-evasee':
    case 'robe-droite':
    case 'robe-portefeuille':
    case 'robe-bustier':
      return `
        <path d="M80 48 L120 48 L122 98 L152 206 Q100 218 48 206 L78 98 Z" fill="${c1}"/>
        <path d="M78 100 L122 100" stroke="${c2}" stroke-width="5" stroke-linecap="round"/>
        ${
          kind === 'robe-portefeuille'
            ? `<path d="M82 48 L122 100 M118 48 L96 76" stroke="#fff" stroke-width="2.5" opacity="0.7"/>`
            : `<path d="M82 48 L100 72 L118 48" fill="none" stroke="${c2}" stroke-width="3"/>`
        }
        ${kind === 'robe-droite' ? `<line x1="100" y1="106" x2="100" y2="206" stroke="${c2}" stroke-width="2" opacity="0.55"/>` : ''}
      `;
    case 'complet-pagne':
    case 'jupe-sirene':
      return `
        <path d="M74 44 L126 44 L132 108 L68 108 Z" fill="${c1}"/>
        <path d="M68 108 L132 108 L142 126 L58 126 Z" fill="${c2}" opacity="0.9"/>
        <path d="M76 130 L124 130 L142 216 Q100 226 58 216 Z" fill="${c1}" opacity="0.94"/>
        <path d="M72 198 Q100 206 128 198" fill="none" stroke="${c2}" stroke-width="3.5"/>
      `;
    case 'combinaison':
      return `
        <path d="M80 42 L120 42 L126 106 L142 216 L108 216 L100 138 L92 216 L58 216 L74 106 Z" fill="${c1}"/>
        <rect x="74" y="102" width="52" height="7" rx="3" fill="${c2}"/>
        <path d="M82 42 L100 68 L118 42" fill="none" stroke="${c2}" stroke-width="3"/>
      `;
    case 'tailleur-jupe':
      return `
        <path d="M66 44 L100 36 L134 44 L152 102 L134 108 L128 84 L128 134 L72 134 L72 84 L66 108 L48 102 Z" fill="${c1}"/>
        <path d="M86 38 L100 84 L114 38" fill="#fff" opacity="0.88"/>
        <path d="M74 138 L126 138 L134 214 L66 214 Z" fill="${c1}" opacity="0.92"/>
        <line x1="100" y1="84" x2="100" y2="132" stroke="${c2}" stroke-width="3"/>
        <circle cx="100" cy="100" r="3" fill="${c2}"/>
        <circle cx="100" cy="116" r="3" fill="${c2}"/>
      `;
    case 'tailleur-pantalon':
    case 'costume-2p':
    case 'costume-3p':
    case 'blazer-veste':
      return `
        <path d="M64 44 L100 34 L136 44 L156 106 L138 112 L130 82 L132 140 L68 140 L70 82 L62 112 L44 106 Z" fill="${c1}"/>
        <path d="M86 36 L100 90 L114 36" fill="#fff" opacity="0.9"/>
        ${kind === 'costume-3p' ? `<path d="M88 64 L100 96 L112 64 L112 126 L88 126 Z" fill="${c2}" opacity="0.9"/>` : `<line x1="100" y1="90" x2="100" y2="138" stroke="${c2}" stroke-width="3"/>`}
        <path d="M72 144 L128 144 L134 218 L106 218 L100 162 L94 218 L66 218 Z" fill="${c1}" opacity="0.92"/>
        <circle cx="100" cy="104" r="3" fill="${c2}"/>
        <circle cx="100" cy="120" r="3" fill="${c2}"/>
      `;
    case 'senator':
    case 'chemise-mao':
    case 'chemise-wax':
      return `
        <path d="M66 46 L100 34 L134 46 L156 90 L138 100 L130 78 L130 164 L70 164 L70 78 L62 100 L44 90 Z" fill="${c1}"/>
        <path d="M90 36 L100 54 L110 36" fill="none" stroke="${c2}" stroke-width="4"/>
        <line x1="100" y1="54" x2="100" y2="108" stroke="${c2}" stroke-width="3"/>
        <rect x="78" y="88" width="16" height="12" rx="2" fill="none" stroke="${c2}" stroke-width="2.5"/>
        ${kind === 'senator' ? `<path d="M74 168 L126 168 L130 218 L105 218 L100 184 L95 218 L70 218 Z" fill="${c1}" opacity="0.9"/>` : ''}
      `;
    case 'couple-dot':
      return `
        <g transform="translate(-26,6) scale(0.84)">
          <path d="M66 46 L100 34 L134 46 L154 88 L136 98 L130 78 L130 154 L70 154 L70 78 L64 98 L46 88 Z" fill="${c1}"/>
          <path d="M88 38 L100 66 L112 38" fill="none" stroke="${c2}" stroke-width="4"/>
          <path d="M74 158 L126 158 L130 214 L105 214 L100 176 L95 214 L70 214 Z" fill="${c1}" opacity="0.9"/>
        </g>
        <g transform="translate(36,10) scale(0.82)">
          <path d="M78 44 Q100 56 122 44 L126 98 L152 212 Q100 222 48 212 L74 98 Z" fill="${c2}"/>
          <path d="M76 102 L124 102" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>
        </g>
      `;
    case 'enfant-tenue':
      return `
        <g transform="translate(10,18) scale(0.9)">
          <path d="M76 48 L124 48 L148 92 L130 100 L122 82 L144 188 Q100 202 56 188 L78 82 L70 100 L52 92 Z" fill="${c1}"/>
          <path d="M76 104 L124 104" stroke="${c2}" stroke-width="5" stroke-linecap="round"/>
          <circle cx="100" cy="76" r="4.5" fill="${c2}"/>
        </g>
      `;
  }
}

export function buildModelSketchSvg(preset: CatalogModelPreset): string {
  const shapes = sketchPathSvg(preset.sketch, preset.accentColor, preset.secondaryColor);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240" role="img" aria-label="${preset.label.replace(/"/g, '&quot;')}">
    <defs>
      <linearGradient id="bg-${preset.id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f7f9f7"/>
        <stop offset="100%" stop-color="#e8efe9"/>
      </linearGradient>
    </defs>
    <rect width="200" height="240" rx="20" fill="url(#bg-${preset.id})"/>
    ${shapes}
  </svg>`;
}

/**
 * Converts a catalog preset sketch into a crisp lightweight JPEG data URL
 * so it can be stored cleanly on the order (`modelPhoto`) and shared on WhatsApp/Facebook.
 */
export async function renderModelPresetToDataUrl(
  preset: CatalogModelPreset,
): Promise<string> {
  const svg = buildModelSketchSvg(preset);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#f7f9f7';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, 400, 480);
    // Subtle footer watermark on shared model cards
    ctx.fillStyle = '#0f5c46';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(preset.label, 200, 456);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Compresses an uploaded/captured image File to a lightweight JPEG data URL.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxSide = 560,
  quality = 0.72,
): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close?.();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  }
}

/* ─────────────────────────── IndexedDB Model Bank ─────────────────────────── */

function openModelBankDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(MODEL_BANK_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MODEL_BANK_STORE_NAME)) {
        const store = db.createObjectStore(MODEL_BANK_STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readLsFallback(): SavedModelItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(MODEL_BANK_LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLsFallback(items: SavedModelItem[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      MODEL_BANK_LS_FALLBACK_KEY,
      JSON.stringify(items.slice(0, 40)),
    );
  } catch {
    // ignore quota
  }
}

export async function listSavedModels(): Promise<SavedModelItem[]> {
  if (typeof indexedDB === 'undefined') {
    return readLsFallback().sort((a, b) => b.createdAt - a.createdAt);
  }
  try {
    const db = await openModelBankDb();
    return await new Promise<SavedModelItem[]>((resolve, reject) => {
      const tx = db.transaction(MODEL_BANK_STORE_NAME, 'readonly');
      const req = tx.objectStore(MODEL_BANK_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (Array.isArray(req.result) ? req.result : []) as SavedModelItem[];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readLsFallback().sort((a, b) => b.createdAt - a.createdAt);
  }
}

export async function saveModelToBank(item: {
  label: string;
  categoryId: Exclude<ModelCategoryId, 'all'>;
  imageDataUrl: string;
}): Promise<SavedModelItem> {
  const saved: SavedModelItem = {
    id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: item.label.trim().slice(0, 80) || 'Modèle atelier',
    categoryId: item.categoryId,
    imageDataUrl: item.imageDataUrl,
    createdAt: Date.now(),
  };

  if (typeof indexedDB === 'undefined') {
    const next = [saved, ...readLsFallback()].slice(0, 40);
    writeLsFallback(next);
    return saved;
  }
  try {
    const db = await openModelBankDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MODEL_BANK_STORE_NAME, 'readwrite');
      const store = tx.objectStore(MODEL_BANK_STORE_NAME);
      store.put(saved);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    // Trim oldest entries beyond MAX_SAVED_MODELS
    const all = await listSavedModels();
    if (all.length > MAX_SAVED_MODELS) {
      const overflow = all.slice(MAX_SAVED_MODELS);
      await Promise.all(overflow.map((old) => deleteModelFromBank(old.id)));
    }
  } catch {
    const next = [saved, ...readLsFallback()].slice(0, 40);
    writeLsFallback(next);
  }
  return saved;
}

export async function deleteModelFromBank(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    writeLsFallback(readLsFallback().filter((m) => m.id !== id));
    return;
  }
  try {
    const db = await openModelBankDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MODEL_BANK_STORE_NAME, 'readwrite');
      tx.objectStore(MODEL_BANK_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeLsFallback(readLsFallback().filter((m) => m.id !== id));
  }
}

/* ─────────────────────────── Social Share Helpers ─────────────────────────── */

export function dataUrlToFile(dataUrl: string, filename: string): File | null {
  try {
    const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) return null;
    const mime = match[1];
    const binStr = atob(match[2]);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return new File([bytes], filename, { type: mime });
  } catch {
    return null;
  }
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function shareModelImage(
  dataUrl: string,
  title: string,
  target: 'native' | 'whatsapp' | 'facebook' | 'download',
): Promise<'shared' | 'downloaded' | 'fallback'> {
  const safeSlug =
    normalizeText(title)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'modele-couture';
  const filename = `${safeSlug}.jpg`;

  if (target === 'download') {
    triggerDataUrlDownload(dataUrl, filename);
    return 'downloaded';
  }

  // Prefer native Web Share with image file on mobile / Android APK / supported browsers
  const file = dataUrlToFile(dataUrl, filename);
  if (
    target === 'native' &&
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (!navigator.canShare || navigator.canShare({ files: [file] }))
  ) {
    try {
      await navigator.share({
        title,
        text: `Modèle de couture : ${title}`,
        files: [file],
      });
      return 'shared';
    } catch {
      // User cancelled or share failed — fall through silently
      return 'fallback';
    }
  }

  // For WhatsApp / Facebook: download the real image so the tailor attaches it directly,
  // and open the target app/share screen smoothly (preferring native share first on mobile!).
  if (
    (target === 'whatsapp' || target === 'facebook') &&
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (!navigator.canShare || navigator.canShare({ files: [file] }))
  ) {
    try {
      await navigator.share({
        title,
        text: `Modèle : ${title}`,
        files: [file],
      });
      return 'shared';
    } catch {
      return 'fallback';
    }
  }

  triggerDataUrlDownload(dataUrl, filename);
  const openExternal = (href: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };
  if (target === 'whatsapp') {
    const text = encodeURIComponent(`Modèle : ${title}`);
    openExternal(`https://wa.me/?text=${text}`);
  } else if (target === 'facebook') {
    openExternal('https://www.facebook.com/sharer/sharer.php');
  }
  return 'downloaded';
}
