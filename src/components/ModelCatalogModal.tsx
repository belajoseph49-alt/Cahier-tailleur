import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  ExternalLink,
  FolderHeart,
  Globe,
  ImagePlus,
  Loader2,
  Search,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  compressImageFileToDataUrl,
  filterSavedModels,
  inferModelCategoryFromHabit,
  shareModelImage,
  type ModelCategoryId,
  type SavedModelItem,
} from '../utils/modelBank';
import { ModelViewer, type ViewedModel } from './ModelViewer';
import {
  loadImageUrlToDataUrl,
  REAL_LOOKBOOK_MODELS,
} from '../utils/modelRealPhotos';
import {
  buildExternalInspirationLinks,
  filterRealPhotoModels,
  importWebModelImage,
  MODEL_WEB_QUICK_SEARCHES,
  MODEL_WEB_STYLES,
  searchRealWebModels,
  type ModelWebStyleId,
  type RealLookbookModel,
  type WebModelResult,
} from '../utils/modelWebSearch';
import { isSafeImageDataUrl, type Lang } from '../utils/tailor';
import { tf, type FeatureKey } from '../utils/i18nFeatures';

interface ModelCatalogModalProps {
  lang: Lang;
  open: boolean;
  habitHint: string;
  savedModels: SavedModelItem[];
  onClose: () => void;
  onSelectModel: (dataUrl: string, label: string) => void;
  onSaveCapturedModel: (item: {
    label: string;
    categoryId: Exclude<ModelCategoryId, 'all'>;
    imageDataUrl: string;
  }) => Promise<SavedModelItem | null>;
  onDeleteSavedModel: (id: string) => Promise<void>;
}

const LOOKBOOK_LABEL_KEY: Record<string, FeatureKey> = {
  'real-grand-boubou': 'lookbook_grand_boubou',
  'real-robe-sirene-wax': 'lookbook_robe_sirene',
  'real-kaba-traditionnel': 'lookbook_kaba',
  'real-costume-europeen': 'lookbook_costume_euro',
  'real-tailleur-femme': 'lookbook_tailleur_femme',
  'real-mariage-dot': 'lookbook_mariage_dot',
};

const LOOKBOOK_ORIGIN_KEY: Record<string, FeatureKey> = {
  'real-grand-boubou': 'origin_west_africa',
  'real-robe-sirene-wax': 'origin_modern_africa',
  'real-kaba-traditionnel': 'origin_cameroon',
  'real-costume-europeen': 'origin_classic_euro',
  'real-tailleur-femme': 'origin_modern_euro',
  'real-mariage-dot': 'origin_ceremony',
};

const LOOKBOOK_FABRIC_KEY: Record<string, FeatureKey> = {
  'real-grand-boubou': 'fabric_bazin_gold',
  'real-robe-sirene-wax': 'fabric_ankara_wax',
  'real-kaba-traditionnel': 'fabric_bazin_lace',
  'real-costume-europeen': 'fabric_navy_wool',
  'real-tailleur-femme': 'fabric_gabardine_silk',
  'real-mariage-dot': 'fabric_ivory_lace',
};

function getDateLocale(lang: Lang): string {
  if (lang === 'en' || lang === 'pcm') return 'en-US';
  if (lang === 'ar') return 'ar';
  if (lang === 'es') return 'es-ES';
  if (lang === 'de') return 'de-DE';
  if (lang === 'zh') return 'zh-CN';
  return 'fr-FR';
}

type ModalTab = 'real' | 'internet' | 'bank';

function mapWebStyleToBankCategory(
  style: ModelWebStyleId,
  fallbackText: string,
): Exclude<ModelCategoryId, 'all'> {
  if (style === 'mariage') return 'ceremonie';
  if (style === 'enfant') return 'enfant';
  if (style === 'homme' || style === 'europeen') return 'homme';
  if (style === 'africain') return 'traditionnel';
  return inferModelCategoryFromHabit(fallbackText);
}

async function compressDataUrl(
  rawDataUrl: string,
  maxSide = 560,
  quality = 0.78,
): Promise<string> {
  try {
    return await loadImageUrlToDataUrl(rawDataUrl, maxSide, quality);
  } catch {
    return rawDataUrl;
  }
}

export function ModelCatalogModal({
  lang,
  open,
  habitHint,
  savedModels,
  onClose,
  onSelectModel,
  onSaveCapturedModel,
  onDeleteSavedModel,
}: ModelCatalogModalProps) {
  const [tab, setTab] = useState<ModalTab>('real');
  const [search, setSearch] = useState('');
  const [styleFilter, setStyleFilter] = useState<ModelWebStyleId>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Live Internet search state
  const [webResults, setWebResults] = useState<WebModelResult[]>([]);
  const [webLoading, setWebLoading] = useState(false);
  const [webSearchedOnce, setWebSearchedOnce] = useState(false);
  const [webRateLimited, setWebRateLimited] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);
  const [viewed, setViewed] = useState<ViewedModel | null>(null);
  const [failedImgIds, setFailedImgIds] = useState<Record<string, boolean>>({});

  // Pre-filter local real lookbook photos
  const realModels = useMemo(
    () => filterRealPhotoModels(REAL_LOOKBOOK_MODELS, search, styleFilter),
    [search, styleFilter],
  );

  // Map web style filter to bank category for personal bank filtering
  const bankItems = useMemo(() => {
    const bankCat: ModelCategoryId =
      styleFilter === 'mariage'
        ? 'ceremonie'
        : styleFilter === 'enfant'
          ? 'enfant'
          : styleFilter === 'homme'
            ? 'homme'
            : styleFilter === 'femme'
              ? 'femme'
              : styleFilter === 'africain'
                ? 'traditionnel'
                : 'all';
    return filterSavedModels(savedModels, search, bankCat);
  }, [savedModels, search, styleFilter]);

  const externalLinks = useMemo(
    () => buildExternalInspirationLinks(search.trim() || habitHint.trim() || 'modele couture africaine moderne'),
    [search, habitHint],
  );

  const runWebSearch = async (queryText: string, style: ModelWebStyleId) => {
    setWebLoading(true);
    setWebError(null);
    setWebRateLimited(false);
    setWebSearchedOnce(true);
    try {
      const data = await searchRealWebModels(queryText, style);
      setWebResults(Array.isArray(data.items) ? data.items : []);
      setWebRateLimited(Boolean(data.rateLimited));
    } catch {
      setWebError(tf(lang, 'webErrorMsg'));
      setWebResults([]);
    } finally {
      setWebLoading(false);
    }
  };

  // Auto-run an initial live web search the first time the user opens the Internet tab
  useEffect(() => {
    if (open && tab === 'internet' && !webSearchedOnce && !webLoading) {
      void runWebSearch(search.trim() || habitHint.trim(), styleFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab]);

  if (!open) return null;

  const showTempStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 2800);
  };

  const handleFileCapture = async (
    e: React.ChangeEvent<HTMLInputElement>,
    source: 'camera' | 'gallery',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyId('capture');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 560, 0.78);
      if (!dataUrl || !isSafeImageDataUrl(dataUrl)) {
        showTempStatus(tf(lang, 'invalidImageMsg'));
        return;
      }
      const label =
        habitHint.trim() ||
        `${tf(lang, 'modelDefaultLabel')} ${new Date().toLocaleDateString(getDateLocale(lang))}`;
      const cat = inferModelCategoryFromHabit(habitHint);
      await onSaveCapturedModel({
        label,
        categoryId: cat,
        imageDataUrl: dataUrl,
      });
      onSelectModel(dataUrl, label);
      showTempStatus(
        source === 'camera'
          ? tf(lang, 'autoSavedBank')
          : tf(lang, 'addedToBank'),
      );
      onClose();
    } finally {
      setBusyId(null);
    }
  };

  const getLookbookLabel = (model: RealLookbookModel) => {
    const key = LOOKBOOK_LABEL_KEY[model.id];
    return key ? tf(lang, key) : model.label;
  };
  const getLookbookOrigin = (model: RealLookbookModel) => {
    const key = LOOKBOOK_ORIGIN_KEY[model.id];
    return key ? tf(lang, key) : model.origin;
  };
  const getLookbookFabric = (model: RealLookbookModel) => {
    const key = LOOKBOOK_FABRIC_KEY[model.id];
    return key ? tf(lang, key) : model.fabricHint;
  };

  const handlePickRealLookbook = async (model: RealLookbookModel) => {
    setBusyId(model.id);
    try {
      const dataUrl = await loadImageUrlToDataUrl(model.imageUrl, 560, 0.78);
      onSelectModel(dataUrl, getLookbookLabel(model));
      onClose();
    } catch {
      showTempStatus(tf(lang, 'prepareErrorMsg'));
    } finally {
      setBusyId(null);
    }
  };

  const handleShareRealLookbook = async (
    model: RealLookbookModel,
    target: 'native' | 'download',
  ) => {
    setBusyId(`share-${model.id}`);
    try {
      const dataUrl = await loadImageUrlToDataUrl(model.imageUrl, 560, 0.8);
      const res = await shareModelImage(dataUrl, getLookbookLabel(model), target);
      if (res === 'downloaded') {
        showTempStatus(tf(lang, 'downloadedReadyMsg'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleImportWebResult = async (item: WebModelResult, mode: 'select' | 'save' | 'share') => {
    setBusyId(`web-${item.id}`);
    try {
      const rawDataUrl = await importWebModelImage(item.fullUrl || item.thumbUrl);
      const compressed = await compressDataUrl(rawDataUrl, 560, 0.78);
      if (!isSafeImageDataUrl(compressed)) {
        showTempStatus(tf(lang, 'importInvalidMsg'));
        return;
      }
      if (mode === 'share') {
        const res = await shareModelImage(compressed, item.title, 'native');
        if (res === 'downloaded') {
          showTempStatus(tf(lang, 'downloadedReadyMsg'));
        }
        return;
      }
      const bankCat = mapWebStyleToBankCategory(styleFilter, item.title);
      await onSaveCapturedModel({
        label: item.title,
        categoryId: bankCat,
        imageDataUrl: compressed,
      });
      if (mode === 'save') {
        showTempStatus(tf(lang, 'savedToBankMsg'));
        return;
      }
      onSelectModel(compressed, item.title);
      onClose();
    } catch {
      showTempStatus(tf(lang, 'importErrorMsg'));
    } finally {
      setBusyId(null);
    }
  };

  const handleShareSaved = async (
    item: SavedModelItem,
    target: 'native' | 'whatsapp' | 'facebook' | 'download',
  ) => {
    const res = await shareModelImage(item.imageDataUrl, item.label, target);
    if (res === 'downloaded') {
      showTempStatus(tf(lang, 'downloadedReadyMsg'));
    }
  };

  const visibleWebResults = webResults.filter((r) => !failedImgIds[r.id]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#061710]/75 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tf(lang, 'catalogTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#121916] text-[#17221e] dark:text-[#f1f4f2] rounded-t-3xl sm:rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 h-16 bg-gradient-to-r from-[#093826] via-[#0d4a33] to-[#093826] text-white shrink-0">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold font-display truncate">
              {tf(lang, 'catalogTitle')}
            </h3>
            <p className="text-[11px] text-white/75 truncate">
              {tf(lang, 'catalogSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tf(lang, 'closeCatalogAria')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-white/90 hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#efeae0] dark:border-[#1f2924] bg-[#fcfaf6] dark:bg-[#0d1310] space-y-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {/* Tabs */}
            <div className="inline-flex max-w-full overflow-x-auto p-1 rounded-xl bg-[#e7ede9] dark:bg-[#17201b] border border-[#e2dbcd] dark:border-[#26322c]">
              <button
                type="button"
                onClick={() => setTab('real')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === 'real'
                    ? 'bg-white dark:bg-[#14382c] text-[#14382c] dark:text-white shadow-xs'
                    : 'text-[#4e5d56] dark:text-[#a9b5ae]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{tf(lang, 'tabRealModels', { count: realModels.length })}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('internet')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === 'internet'
                    ? 'bg-white dark:bg-[#14382c] text-[#14382c] dark:text-white shadow-xs'
                    : 'text-[#4e5d56] dark:text-[#a9b5ae]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{tf(lang, 'tabInternet')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('bank')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === 'bank'
                    ? 'bg-white dark:bg-[#14382c] text-[#14382c] dark:text-white shadow-xs'
                    : 'text-[#4e5d56] dark:text-[#a9b5ae]'
                }`}
              >
                <FolderHeart className="w-3.5 h-3.5" />
                <span>{tf(lang, 'tabMyBank', { count: savedModels.length })}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto sm:ms-auto">
              <label className="flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1.5 rounded-xl bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] dark:hover:bg-[#e3c27f] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors">
                <Camera className="w-3.5 h-3.5" />
                <span>{busyId === 'capture' ? tf(lang, 'savingBtn') : tf(lang, 'capturePhotoBtn')}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFileCapture(e, 'camera')}
                  className="sr-only"
                />
              </label>

              <label className="flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1.5 rounded-xl border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-xs font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#ebf4f0] dark:hover:bg-[#1b2923] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors">
                <ImagePlus className="w-3.5 h-3.5 text-[#14382c] dark:text-[#d8b268]" />
                <span>{tf(lang, 'galleryBtn')}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleFileCapture(e, 'gallery')}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setTab('internet');
              void runWebSearch(search, styleFilter);
            }}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center gap-2 w-full min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#6d7a73] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tf(lang, 'searchModelsPlaceholder')}
                  className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#141c18] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#d8b268]"
                />
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{tf(lang, 'searchBtn')}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-0.5">
              {MODEL_WEB_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStyleFilter(st.id);
                    if (tab === 'internet') {
                      void runWebSearch(search, st.id);
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    styleFilter === st.id
                      ? 'bg-[#14382c] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                      : 'bg-white dark:bg-[#18211c] text-[#4e5d56] dark:text-[#a9b5ae] border border-[#dce3de] dark:border-[#26322c]'
                  }`}
                >
                  {tf(lang, `style_${st.id}` as FeatureKey)}
                </button>
              ))}
            </div>
          </form>

          {statusMsg && (
            <p className="text-xs font-semibold text-[#14382c] dark:text-[#4dd09a]">
              {statusMsg}
            </p>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {tab === 'real' && (
            <>
              {realModels.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-[#4e5d56] dark:text-[#a9b5ae]">
                    {tf(lang, 'noLookbookMatch', {
                      query: search || tf(lang, `style_${styleFilter}` as FeatureKey),
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('internet');
                      void runWebSearch(search, styleFilter);
                    }}
                    className="min-h-[38px] px-4 rounded-xl bg-[#14382c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                    <span>{tf(lang, 'searchInternetBtn')}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                  {realModels.map((model) => {
                    const isBusy = busyId === model.id || busyId === `share-${model.id}`;
                    const label = getLookbookLabel(model);
                    const origin = getLookbookOrigin(model);
                    const fabricHint = getLookbookFabric(model);
                    return (
                      <article
                        key={model.id}
                        className="rounded-2xl border border-[#e9e3d7] dark:border-[#25312b] bg-[#f9fbf9] dark:bg-[#151d19] overflow-hidden flex flex-col shadow-xs"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setViewed({
                              src: model.imageUrl,
                              title: label,
                              onChoose: () => void handlePickRealLookbook(model),
                              onShare: () => void handleShareRealLookbook(model, 'native'),
                            })
                          }
                          disabled={isBusy}
                          className="group relative aspect-[3/4] w-full bg-[#e9eeea] dark:bg-[#1b241f] overflow-hidden cursor-pointer"
                        >
                          <img
                            src={model.imageUrl}
                            alt={label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                          <span className="absolute top-2 start-2 px-2 py-0.5 rounded-md bg-[#093826]/85 text-white text-[10px] font-bold backdrop-blur-[2px]">
                            {origin}
                          </span>
                        </button>
                        <div className="p-2.5 sm:p-3 flex flex-col gap-2 flex-1">
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold leading-snug line-clamp-2">
                              {label}
                            </h4>
                            <p className="text-[10px] sm:text-[11px] text-[#6d7a73] dark:text-[#89988f] truncate mt-0.5">
                              {fabricHint}
                            </p>
                          </div>
                          <div className="mt-auto flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handlePickRealLookbook(model)}
                              disabled={isBusy}
                              className="flex-1 min-h-[34px] px-2 rounded-lg bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>{tf(lang, 'chooseBtn')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleShareRealLookbook(model, 'native')}
                              aria-label={tf(lang, 'shareAria', { name: label })}
                              title={tf(lang, 'shareModelTitle')}
                              className="min-h-[34px] w-8 rounded-lg border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#14382c] dark:text-[#d8b268] hover:bg-[#ebf4f0] dark:hover:bg-[#1f2d26] cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Direct bridge to Internet models */}
              <div className="rounded-2xl border border-[#d8e5de] dark:border-[#23322b] bg-[#f2f7f4] dark:bg-[#141f1a] p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[#14382c] dark:text-[#d8b268]">
                      {tf(lang, 'exploreMoreTitle')}
                    </h4>
                    <p className="text-[11px] text-[#55645c] dark:text-[#98a89f]">
                      {tf(lang, 'exploreMoreSubtitle')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('internet');
                      void runWebSearch(search || habitHint, styleFilter);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{tf(lang, 'openSearchBtn')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {MODEL_WEB_QUICK_SEARCHES.slice(0, 8).map((chip) => {
                    const chipLabel = tf(lang, `chip_${chip.id.replace(/-/g, '_')}` as FeatureKey);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          setSearch(chipLabel);
                          setStyleFilter(chip.style);
                          setTab('internet');
                          void runWebSearch(chip.query, chip.style);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18241e] border border-[#cfe0d7] dark:border-[#2a3b33] text-[11px] font-semibold text-[#1d342a] dark:text-[#e3ece7] hover:border-[#14382c] cursor-pointer"
                      >
                        {chipLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'internet' && (
            <div className="space-y-4">
              {/* Quick search chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {MODEL_WEB_QUICK_SEARCHES.map((chip) => {
                  const chipLabel = tf(lang, `chip_${chip.id.replace(/-/g, '_')}` as FeatureKey);
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setSearch(chipLabel);
                        setStyleFilter(chip.style);
                        void runWebSearch(chip.query, chip.style);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#edf4f0] dark:bg-[#18241e] border border-[#d2e0d8] dark:border-[#293931] text-[11px] font-semibold text-[#14382c] dark:text-[#d8b268] hover:bg-[#dcebe3] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {chipLabel}
                    </button>
                  );
                })}
              </div>

              {webLoading ? (
                <div className="py-14 flex flex-col items-center justify-center gap-2.5 text-[#14382c] dark:text-[#d8b268]">
                  <Loader2 className="w-7 h-7 animate-spin" />
                  <p className="text-xs font-semibold">{tf(lang, 'searchingWeb')}</p>
                </div>
              ) : visibleWebResults.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {visibleWebResults.map((item) => {
                    const isBusy = busyId === `web-${item.id}`;
                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-[#e9e3d7] dark:border-[#25312b] bg-[#f9fbf9] dark:bg-[#151d19] overflow-hidden flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setViewed({
                              src: item.thumbUrl,
                              title: item.title,
                              onChoose: () => void handleImportWebResult(item, 'select'),
                              onShare: () => void handleImportWebResult(item, 'share'),
                              onKeep: () => void handleImportWebResult(item, 'save'),
                            })
                          }
                          disabled={isBusy}
                          className="group relative aspect-[3/4] w-full bg-[#e9eeea] dark:bg-[#1b241f] overflow-hidden cursor-pointer"
                        >
                          <img
                            src={item.thumbUrl}
                            alt={item.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImgIds((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                          <span className="absolute top-2 end-2 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[9px] font-semibold">
                            {item.source}
                          </span>
                        </button>
                        <div className="p-2 flex flex-col gap-2 flex-1">
                          <h4 className="text-[11px] font-bold leading-snug line-clamp-2">
                            {item.title}
                          </h4>
                          <div className="mt-auto flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleImportWebResult(item, 'select')}
                              disabled={isBusy}
                              className="flex-1 min-h-[30px] px-1.5 rounded-lg bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Check className="w-3 h-3" />
                              )}
                              <span>{tf(lang, 'chooseBtn')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleImportWebResult(item, 'save')}
                              disabled={isBusy}
                              aria-label={tf(lang, 'saveToBankAria', { name: item.title })}
                              title={tf(lang, 'saveToBankTitle')}
                              className="min-h-[30px] w-7 rounded-lg border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#14382c] dark:text-[#d8b268] cursor-pointer"
                            >
                              <FolderHeart className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleImportWebResult(item, 'share')}
                              disabled={isBusy}
                              aria-label={tf(lang, 'shareAria', { name: item.title })}
                              title={tf(lang, 'shareModelAria')}
                              className="min-h-[30px] w-7 rounded-lg border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#4e5d56] dark:text-[#a9b5ae] cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#e9e3d7] dark:border-[#26322c] bg-[#fcfaf6] dark:bg-[#151d19] p-5 text-center space-y-2">
                  <p className="text-sm font-semibold">
                    {webRateLimited
                      ? tf(lang, 'webRateLimitedTitle')
                      : webError || tf(lang, 'webNoResultsTitle')}
                  </p>
                  <p className="text-xs text-[#6d7a73] dark:text-[#89988f]">
                    {tf(lang, 'webFallbackHint')}
                  </p>
                </div>
              )}

              {/* Direct links to global real fashion catalogs */}
              <div className="rounded-2xl border border-[#d8e5de] dark:border-[#23322b] bg-[#f2f7f4] dark:bg-[#141f1a] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#14382c] dark:text-[#d8b268]">
                  {tf(lang, 'openGalleriesLabel')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {externalLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 rounded-lg bg-white dark:bg-[#18241e] border border-[#cfe0d7] dark:border-[#2a3b33] text-xs font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:border-[#14382c] inline-flex items-center gap-1.5"
                    >
                      <span>{link.label}</span>
                      <ExternalLink className="w-3 h-3 text-[#14382c] dark:text-[#d8b268]" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'bank' &&
            (bankItems.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#ebf4f0] dark:bg-[#16261f] text-[#14382c] dark:text-[#d8b268] flex items-center justify-center mx-auto">
                  <FolderHeart className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    {tf(lang, 'bankEmptyTitle')}
                  </p>
                  <p className="text-xs text-[#6d7a73] dark:text-[#89988f] max-w-sm mx-auto">
                    {tf(lang, 'bankEmptyHint')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {bankItems.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#e9e3d7] dark:border-[#25312b] bg-[#f9fbf9] dark:bg-[#151d19] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setViewed({
                          src: item.imageDataUrl,
                          title: item.label,
                          onChoose: () => {
                            onSelectModel(item.imageDataUrl, item.label);
                            onClose();
                          },
                          onShare: () => void handleShareSaved(item, 'native'),
                        })
                      }
                      className="aspect-[3/4] w-full bg-[#eef3ef] dark:bg-[#1b241f] overflow-hidden cursor-pointer"
                    >
                      <img
                        src={item.imageDataUrl}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                    <div className="p-2.5 flex flex-col gap-2 flex-1">
                      <h4 className="text-xs font-bold leading-snug line-clamp-2">
                        {item.label}
                      </h4>
                      <div className="mt-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectModel(item.imageDataUrl, item.label);
                            onClose();
                          }}
                          className="flex-1 min-h-[30px] px-2 rounded-lg bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>{tf(lang, 'chooseBtn')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShareSaved(item, 'native')}
                          aria-label={tf(lang, 'shareAria', { name: item.label })}
                          title={tf(lang, 'shareModelAria')}
                          className="min-h-[30px] w-7 rounded-lg border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#14382c] dark:text-[#d8b268] cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShareSaved(item, 'download')}
                          aria-label={tf(lang, 'downloadAria', { name: item.label })}
                          title={tf(lang, 'downloadBtn')}
                          className="min-h-[30px] w-7 rounded-lg border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#4e5d56] dark:text-[#a9b5ae] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteSavedModel(item.id)}
                          aria-label={tf(lang, 'deleteFromBankAria', { name: item.label })}
                          title={tf(lang, 'deleteFromBankAria', { name: item.label })}
                          className="min-h-[30px] w-7 rounded-lg border border-[#f2c4c2] dark:border-[#6e3030] bg-white dark:bg-[#1d1414] flex items-center justify-center text-[#b92b27] dark:text-[#f27c75] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ))}
        </div>
      </div>
      {viewed && <ModelViewer model={viewed} onClose={() => setViewed(null)} />}
    </div>
  );
}
