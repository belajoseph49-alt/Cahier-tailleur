/**
 * Real Internet Model Search helpers (shared pure logic + SSRF host allowlist).
 * Safe to import from both client components and server.ts (no binary/image imports).
 */

import { apiFetch } from '../lib/apiBase';

export type ModelWebStyleId =
  | 'all'
  | 'africain'
  | 'europeen'
  | 'tendance'
  | 'mariage'
  | 'homme'
  | 'femme'
  | 'enfant';

export interface ModelWebStyleDef {
  id: ModelWebStyleId;
  label: string;
}

export const MODEL_WEB_STYLES: ModelWebStyleDef[] = [
  { id: 'all', label: 'Tous' },
  { id: 'africain', label: 'Africain' },
  { id: 'europeen', label: 'Européen' },
  { id: 'tendance', label: 'Tendance' },
  { id: 'mariage', label: 'Mariage & Dot' },
  { id: 'homme', label: 'Homme' },
  { id: 'femme', label: 'Femme' },
  { id: 'enfant', label: 'Enfant' },
];

export interface QuickWebSearchChip {
  id: string;
  label: string;
  query: string;
  style: Exclude<ModelWebStyleId, 'all'>;
}

export const MODEL_WEB_QUICK_SEARCHES: QuickWebSearchChip[] = [
  { id: 'q-boubou', label: 'Grand Boubou', query: 'boubou african fashion', style: 'africain' },
  { id: 'q-agbada', label: 'Agbada royal', query: 'agbada', style: 'africain' },
  { id: 'q-dashiki', label: 'Dashiki / Wax', query: 'dashiki', style: 'africain' },
  { id: 'q-kaftan', label: 'Kaftan / Caftan', query: 'caftan fashion', style: 'africain' },
  { id: 'q-kente', label: 'Tenue Kente', query: 'kente cloth fashion', style: 'africain' },
  { id: 'q-abaya', label: 'Abaya moderne', query: 'abaya fashion', style: 'africain' },
  { id: 'q-suit', label: 'Costume européen', query: 'tailored suit fashion', style: 'europeen' },
  { id: 'q-blazer', label: 'Tailleur / Blazer', query: 'women blazer fashion', style: 'europeen' },
  { id: 'q-evening', label: 'Robe de soirée', query: 'evening gown fashion dress', style: 'tendance' },
  { id: 'q-wedding', label: 'Robe de mariée', query: 'wedding dress bride fashion', style: 'mariage' },
  { id: 'q-african-wed', label: 'Mariage africain', query: 'african traditional wedding', style: 'mariage' },
  { id: 'q-kids', label: 'Tenue enfant', query: 'african child traditional dress', style: 'enfant' },
];

export interface RealLookbookModel {
  id: string;
  label: string;
  styleTags: Array<Exclude<ModelWebStyleId, 'all'>>;
  categoryId: 'traditionnel' | 'femme' | 'homme' | 'ceremonie' | 'enfant';
  origin: string;
  fabricHint: string;
  imageUrl: string;
  keywords: string[];
}

export interface WebModelResult {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  source: string;
  width: number | null;
  height: number | null;
  attribution: string;
}

export interface WebModelSearchResponse {
  items: WebModelResult[];
  query: string;
  sourceUsed: string;
  cached?: boolean;
  rateLimited?: boolean;
}

/**
 * Strict SSRF allowlist for proxying/importing real public fashion photography.
 * Only HTTPS URLs from reputable public image hosts are permitted.
 */
export const ALLOWED_MODEL_IMAGE_HOSTS = new Set<string>([
  'api.openverse.org',
  'live.staticflickr.com',
  'farm1.staticflickr.com',
  'farm2.staticflickr.com',
  'farm3.staticflickr.com',
  'farm4.staticflickr.com',
  'farm5.staticflickr.com',
  'farm6.staticflickr.com',
  'farm7.staticflickr.com',
  'farm8.staticflickr.com',
  'farm9.staticflickr.com',
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'ids.si.edu',
  'images.unsplash.com',
  'images.pexels.com',
  'cdn.pixabay.com',
  'collectionapi.metmuseum.org',
  'images.metmuseum.org',
]);

export function isAllowedModelImageHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) {
      return false;
    }
    return ALLOWED_MODEL_IMAGE_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function normalizeWebText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function translateQueryForWebSearch(rawQuery: string, style: ModelWebStyleId): string {
  const cleaned = rawQuery.trim();
  const base = normalizeWebText(cleaned);

  if (!base) {
    switch (style) {
      case 'africain':
        return 'african fashion dress';
      case 'europeen':
        return 'tailored suit blazer fashion';
      case 'tendance':
        return 'modern evening gown fashion';
      case 'mariage':
        return 'wedding dress fashion';
      case 'homme':
        return 'mens suit fashion';
      case 'femme':
        return 'evening gown fashion dress';
      case 'enfant':
        return 'child dress traditional fashion';
      default:
        return 'african fashion dress';
    }
  }

  // Friendly French → English keyword hints for richer global fashion photo results
  const replacements: Array<[RegExp, string]> = [
    [/\bgrand boubou\b/g, 'boubou dress'],
    [/\bboubou\b/g, 'boubou'],
    [/\bmode africaine\b/g, 'african fashion'],
    [/\btenue africaine\b/g, 'african fashion'],
    [/\bpagne wax\b/g, 'wax print dress'],
    [/\brobe sirene\b/g, 'mermaid evening gown'],
    [/\brobe de mariee\b/g, 'wedding dress bride'],
    [/\brobe de soiree\b/g, 'evening gown dress'],
    [/\btailleur femme\b/g, 'women blazer suit'],
    [/\bcostume homme\b/g, 'mens tailored suit'],
    [/\bcostume 3 pieces\b/g, 'three piece suit'],
    [/\bcostume europeen\b/g, 'tailored suit fashion'],
    [/\bcostume\b/g, 'tailored suit'],
    [/\brobe\b/g, 'dress fashion'],
    [/\bchemise\b/g, 'shirt fashion'],
    [/\bmariage\b/g, 'wedding dress'],
    [/\benfant\b/g, 'child dress'],
    [/\bkaftan\b/g, 'caftan'],
  ];

  let out = base;
  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }
  return out.trim().slice(0, 80);
}

export function filterRealPhotoModels(
  items: RealLookbookModel[],
  query: string,
  style: ModelWebStyleId = 'all',
): RealLookbookModel[] {
  const q = normalizeWebText(query);
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  return items.filter((item) => {
    if (style !== 'all' && !item.styleTags.includes(style)) return false;
    if (terms.length === 0) return true;
    const hay = normalizeWebText(
      [item.label, item.origin, item.fabricHint, ...item.styleTags, ...item.keywords].join(' '),
    );
    return terms.every((t) => hay.includes(t));
  });
}

export interface ExternalInspirationLink {
  id: 'pinterest' | 'google' | 'pexels' | 'unsplash';
  label: string;
  href: string;
}

export function buildExternalInspirationLinks(rawQuery: string): ExternalInspirationLink[] {
  const q = rawQuery.trim() || 'modele couture africaine moderne';
  const encoded = encodeURIComponent(q);
  return [
    {
      id: 'pinterest',
      label: 'Pinterest',
      href: `https://www.pinterest.com/search/pins/?q=${encoded}`,
    },
    {
      id: 'google',
      label: 'Google Images',
      href: `https://www.google.com/search?tbm=isch&q=${encoded}`,
    },
    {
      id: 'pexels',
      label: 'Pexels',
      href: `https://www.pexels.com/search/${encoded}/`,
    },
    {
      id: 'unsplash',
      label: 'Unsplash',
      href: `https://unsplash.com/s/photos/${encoded}`,
    },
  ];
}

export async function searchRealWebModels(
  query: string,
  style: ModelWebStyleId = 'all',
): Promise<WebModelSearchResponse> {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (style !== 'all') params.set('style', style);
  const res = await apiFetch(`/api/models/search?${params.toString()}`);
  if (!res.ok) {
    throw new Error('search_failed');
  }
  return (await res.json()) as WebModelSearchResponse;
}

export async function importWebModelImage(url: string): Promise<string> {
  const res = await apiFetch('/api/models/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    throw new Error('import_failed');
  }
  const data = (await res.json()) as { dataUrl?: string };
  if (!data.dataUrl) {
    throw new Error('empty_data_url');
  }
  return data.dataUrl;
}
