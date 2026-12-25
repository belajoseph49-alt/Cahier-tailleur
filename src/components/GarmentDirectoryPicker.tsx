import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search, Trash2, X } from 'lucide-react';
import {
  GARMENT_CATALOG_CATEGORIES,
  groupGarmentDirectory,
  isGarmentInDirectory,
  normalizeGarmentSearch,
  sanitizeGarmentDirectoryLabel,
  searchGarmentDirectory,
  type GarmentCatalogCategoryId,
  type GarmentCatalogEntry,
} from '../utils/garmentCatalog';
import { tf, type FeatureKey } from '../utils/i18nFeatures';
import type { Lang } from '../utils/tailor';

interface GarmentDirectoryPickerProps {
  lang: Lang;
  value: string;
  placeholder: string;
  savedDirectory: GarmentCatalogEntry[];
  onChange: (value: string) => void;
  onAddDirectoryEntry: (label: string) => void;
  onRemoveDirectoryEntry: (id: string) => void;
  required?: boolean;
}

export function GarmentDirectoryPicker({
  lang,
  value,
  placeholder,
  savedDirectory,
  onChange,
  onAddDirectoryEntry,
  onRemoveDirectoryEntry,
  required,
}: GarmentDirectoryPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<GarmentCatalogCategoryId | 'all'>('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey, true);
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey, true);
      window.clearTimeout(t);
    };
  }, [open]);

  const effectiveQuery = search;
  const filteredEntries = useMemo(
    () => searchGarmentDirectory(effectiveQuery, savedDirectory, selectedCat),
    [effectiveQuery, savedDirectory, selectedCat],
  );
  const grouped = useMemo(() => groupGarmentDirectory(filteredEntries), [filteredEntries]);

  const trimmedCandidate = sanitizeGarmentDirectoryLabel(search || value);
  const canAddCandidate =
    trimmedCandidate.length >= 2 &&
    search.trim().length >= 2 &&
    !isGarmentInDirectory(trimmedCandidate, savedDirectory);

  const totalCount = useMemo(
    () => searchGarmentDirectory('', savedDirectory, 'all').length,
    [savedDirectory],
  );

  const handleSelect = (label: string) => {
    onChange(label);
    setOpen(false);
    setSearch('');
  };

  const handleAddAndSelect = (label: string) => {
    const clean = sanitizeGarmentDirectoryLabel(label);
    if (clean.length < 2) return;
    onAddDirectoryEntry(clean);
    onChange(clean);
    setOpen(false);
    setSearch('');
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="relative flex items-center">
        <input
          name="habit"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          className="w-full min-h-[44px] ps-3.5 pe-11 py-2.5 rounded-xl border border-[#d6ddd8] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-medium text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#f0c954]"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={tf(lang, 'openDirectoryAria')}
          aria-expanded={open}
          title={tf(lang, 'directoryTitle', { count: totalCount })}
          className={`absolute end-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            open
              ? 'bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
              : 'text-[#4e5d56] dark:text-[#a9b5ae] hover:bg-[#e7efe9] dark:hover:bg-[#1e2923]'
          }`}
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-[#061710]/35 backdrop-blur-[1px] sm:hidden"
          />
          <div
            role="listbox"
            aria-label={tf(lang, 'openDirectoryAria')}
            className="fixed inset-x-3 bottom-3 max-h-[72dvh] sm:max-h-none flex flex-col sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-full sm:start-0 sm:w-[440px] sm:max-w-[calc(100vw-2rem)] sm:mt-1.5 z-50 rounded-2xl border border-[#d2ddd6] dark:border-[#2b3831] bg-white dark:bg-[#131a16] shadow-2xl overflow-hidden"
          >
          {/* Search bar inside dropdown */}
          <div className="p-2.5 border-b border-[#e8ede9] dark:border-[#202b25] bg-[#f8faf8] dark:bg-[#0f1512] space-y-2">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#6d7a73] dark:text-[#89988f] absolute start-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredEntries.length === 1) {
                      handleSelect(filteredEntries[0].label);
                    } else if (canAddCandidate) {
                      handleAddAndSelect(search);
                    } else if (search.trim()) {
                      handleSelect(sanitizeGarmentDirectoryLabel(search));
                    }
                  }
                }}
                placeholder={tf(lang, 'searchGarmentPlaceholder')}
                className="w-full min-h-[38px] ps-9 pe-8 py-1.5 rounded-xl border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#141c18] text-xs sm:text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#d8b268]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label={tf(lang, 'clearSearchAria')}
                  className="absolute end-2 p-1 rounded-md text-[#6d7a73] hover:text-[#101613] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category filter row */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCat === 'all'
                    ? 'bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                    : 'bg-white dark:bg-[#18211c] text-[#4e5d56] dark:text-[#a9b5ae] border border-[#dce3de] dark:border-[#26322c]'
                }`}
              >
                {tf(lang, 'allCount', { count: totalCount })}
              </button>
              {GARMENT_CATALOG_CATEGORIES.filter(
                (c) => c.id !== 'custom' || savedDirectory.length > 0,
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCat === cat.id
                      ? 'bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                      : 'bg-white dark:bg-[#18211c] text-[#4e5d56] dark:text-[#a9b5ae] border border-[#dce3de] dark:border-[#26322c]'
                  }`}
                >
                  {tf(lang, `dirCat_${cat.id}` as FeatureKey)}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Add Manual Garment */}
          {canAddCandidate && (
            <button
              type="button"
              onClick={() => handleAddAndSelect(search)}
              className="w-full px-3.5 py-2.5 flex items-center gap-2 text-start text-xs sm:text-sm font-semibold text-[#0f5c46] dark:text-[#f0c954] bg-[#ebf4f0] dark:bg-[#13261e] hover:bg-[#dcebe4] dark:hover:bg-[#193328] border-b border-[#d5e5dc] dark:border-[#234033] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {tf(lang, 'addToDirectory', { name: trimmedCandidate })}
              </span>
            </button>
          )}

          {/* Categorized Directory List */}
          <div className="flex-1 min-h-0 sm:max-h-64 overflow-y-auto divide-y divide-[#eef2ef] dark:divide-[#1c2621]">
            {grouped.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2">
                <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                  {tf(lang, 'noGarmentFound', { query: search })}
                </p>
                {search.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => handleAddAndSelect(search)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tf(lang, 'useAndSave')}</span>
                  </button>
                )}
              </div>
            ) : (
              grouped.map(({ category, items }) => (
                <div key={category.id} className="py-1.5">
                  <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6d7a73] dark:text-[#89988f]">
                    {tf(lang, `dirCat_${category.id}` as FeatureKey)}
                  </div>
                  <div className="px-1.5 space-y-0.5">
                    {items.map((item) => {
                      const isSelected =
                        normalizeGarmentSearch(value) ===
                        normalizeGarmentSearch(item.label);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-2 rounded-xl transition-colors ${
                            isSelected
                              ? 'bg-[#ebf4f0] dark:bg-[#162921] text-[#0f5c46] dark:text-[#f0c954]'
                              : 'hover:bg-[#f4f7f5] dark:hover:bg-[#18211c] text-[#101613] dark:text-[#e9eeeb]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelect(item.label)}
                            className="flex-1 min-w-0 px-2.5 py-2 text-start flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="text-xs sm:text-sm font-medium truncate">
                              {item.label}
                            </span>
                            {item.origin && (
                              <span className="text-[10px] font-medium text-[#7c8881] dark:text-[#7c8c83] shrink-0 hidden sm:inline">
                                {item.origin}
                              </span>
                            )}
                          </button>
                          {item.isCustom && (
                            <button
                              type="button"
                              onClick={() => onRemoveDirectoryEntry(item.id)}
                              aria-label={tf(lang, 'removeFromDirectoryAria', { name: item.label })}
                              className="p-1.5 me-1 rounded-lg text-[#8c9891] hover:text-[#b92b27] dark:hover:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
          </div>
        </>
      )}
    </div>
  );
}
