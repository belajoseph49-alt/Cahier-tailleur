/**
 * Client-only module importing the real photorealistic editorial lookbook models
 * bundled cleanly by Vite. NEVER import this file from server.ts.
 */
import grandBoubouImg from '../assets/images/model_grand_boubou_1798188287141.jpg';
import robeSireneWaxImg from '../assets/images/model_robe_sirene_wax_1798188283228.jpg';
import kabaTraditionnelImg from '../assets/images/model_kaba_traditionnel_1798188287031.jpg';
import costumeEuropeenImg from '../assets/images/model_costume_europeen_1798188286187.jpg';
import tailleurFemmeImg from '../assets/images/model_tailleur_femme_1798188288227.jpg';
import mariageDotImg from '../assets/images/model_mariage_dot_1798188287118.jpg';
import type { RealLookbookModel } from './modelWebSearch';

export const REAL_LOOKBOOK_MODELS: RealLookbookModel[] = [
  {
    id: 'real-grand-boubou',
    label: 'Grand Boubou / Agbada brodé',
    styleTags: ['africain', 'homme', 'mariage'],
    categoryId: 'traditionnel',
    origin: 'Afrique de l’Ouest',
    fabricHint: 'Bazin riche & broderie dorée',
    imageUrl: grandBoubouImg,
    keywords: ['boubou', 'agbada', 'bazin', 'brode', 'traditionnel', 'ceremonie', 'homme', 'senegal', 'mali', 'nigeria'],
  },
  {
    id: 'real-robe-sirene-wax',
    label: 'Robe sirène en pagne wax',
    styleTags: ['africain', 'tendance', 'femme'],
    categoryId: 'femme',
    origin: 'Africain moderne',
    fabricHint: 'Pagne Ankara / Wax',
    imageUrl: robeSireneWaxImg,
    keywords: ['robe', 'sirene', 'wax', 'ankara', 'pagne', 'soiree', 'gala', 'femme', 'moderne', 'tendance'],
  },
  {
    id: 'real-kaba-traditionnel',
    label: 'Kaba Ngondo / Boubou papillon',
    styleTags: ['africain', 'femme', 'mariage'],
    categoryId: 'traditionnel',
    origin: 'Cameroun & Afrique',
    fabricHint: 'Bazin bleu royal & dentelle',
    imageUrl: kabaTraditionnelImg,
    keywords: ['kaba', 'ngondo', 'boubou', 'papillon', 'dentelle', 'gele', 'foulard', 'sawa', 'cameroun', 'femme'],
  },
  {
    id: 'real-costume-europeen',
    label: 'Costume européen 3 pièces',
    styleTags: ['europeen', 'tendance', 'homme', 'mariage'],
    categoryId: 'homme',
    origin: 'Européen classique',
    fabricHint: 'Laine fine marine & gilet',
    imageUrl: costumeEuropeenImg,
    keywords: ['costume', 'europeen', '3 pieces', 'veste', 'gilet', 'pantalon', 'smoking', 'bureau', 'mariage', 'homme'],
  },
  {
    id: 'real-tailleur-femme',
    label: 'Tailleur pantalon blazer chic',
    styleTags: ['europeen', 'tendance', 'femme'],
    categoryId: 'femme',
    origin: 'Européen moderne',
    fabricHint: 'Gabardine vert forêt & soie',
    imageUrl: tailleurFemmeImg,
    keywords: ['tailleur', 'blazer', 'veste', 'pantalon', 'europeen', 'chic', 'bureau', 'moderne', 'femme', 'tendance'],
  },
  {
    id: 'real-mariage-dot',
    label: 'Couple Mariage & Dot assorti',
    styleTags: ['africain', 'mariage', 'tendance', 'femme', 'homme'],
    categoryId: 'ceremonie',
    origin: 'Cérémonie & Dot',
    fabricHint: 'Dentelle ivoire & senator brodé',
    imageUrl: mariageDotImg,
    keywords: ['mariage', 'mariee', 'dot', 'couple', 'assorti', 'coutumier', 'dentelle', 'senator', 'kaftan', 'ceremonie'],
  },
];

/**
 * Loads a same-origin image URL (e.g. bundled Vite asset) and compresses it into
 * a lightweight JPEG dataUrl suitable for orders.model_photo and social sharing.
 */
export async function loadImageUrlToDataUrl(
  imageUrl: string,
  maxSide = 560,
  quality = 0.78,
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.referrerPolicy = 'no-referrer';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('image_load_failed'));
    el.src = imageUrl;
  });

  const w = img.naturalWidth || img.width || 420;
  const h = img.naturalHeight || img.height || 560;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}
