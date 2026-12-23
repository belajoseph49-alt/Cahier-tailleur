import { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  Globe,
  LocateFixed,
  MapPin,
  MessageCircle,
  Search,
  Settings2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { buildWhatsAppLink } from '../utils/updateBroadcast';
import type { AdminWorkshop } from './AdminWorkshopDrawer';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

interface CameraPreset {
  id: string;
  label: string;
  center: { lat: number; lng: number };
  zoom: number;
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'cameroon', label: 'Cameroun', center: { lat: 5.5, lng: 12.35 }, zoom: 6 },
  { id: 'douala', label: 'Douala', center: { lat: 4.0511, lng: 9.7679 }, zoom: 12 },
  { id: 'yaounde', label: 'Yaoundé', center: { lat: 3.848, lng: 11.5021 }, zoom: 12 },
  { id: 'bafoussam', label: 'Bafoussam', center: { lat: 5.4778, lng: 10.4176 }, zoom: 12 },
  { id: 'garoua', label: 'Garoua', center: { lat: 9.3014, lng: 13.3977 }, zoom: 12 },
  { id: 'world', label: 'Monde', center: { lat: 12.0, lng: 10.0 }, zoom: 2 },
];

interface MapCameraControllerProps {
  target: { lat: number; lng: number; zoom: number; seq: number } | null;
}

function MapCameraController({ target }: MapCameraControllerProps) {
  const map = useMap();
  useEffect(() => {
    if (!map || !target) return;
    map.panTo({ lat: target.lat, lng: target.lng });
    map.setZoom(target.zoom);
  }, [map, target]);
  return null;
}

interface AdminMapSectionProps {
  workshops: AdminWorkshop[];
  onSelectWorkshop: (id: number) => void;
  onOverviewUpdated: (overview: unknown) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}

function parseCoords(w: AdminWorkshop): { lat: number; lng: number } | null {
  const lat = Number(w.atelierLat);
  const lng = Number(w.atelierLng);
  if (
    w.atelierLat &&
    w.atelierLng &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    return { lat, lng };
  }
  return null;
}

function formatLocationLine(w: AdminWorkshop): string {
  const parts = [
    w.atelierStreet,
    w.atelierNeighborhood,
    w.atelierCity,
    w.atelierCountry,
  ]
    .map((p) => (p ?? '').trim())
    .filter(Boolean);
  if (parts.length > 0) return parts.join(' · ');
  return w.atelierAddress?.trim() || 'Adresse non renseignée';
}

export function AdminMapSection({
  workshops,
  onSelectWorkshop,
  onOverviewUpdated,
  onFeedback,
}: AdminMapSectionProps) {
  const [countryFilter, setCountryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<number | null>(null);
  const [geocodingId, setGeocodingId] = useState<number | null>(null);
  const [cameraTarget, setCameraTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    seq: number;
  } | null>(null);

  const countries = useMemo(() => {
    const set = new Set<string>();
    for (const w of workshops) {
      if (w.atelierCountry?.trim()) set.add(w.atelierCountry.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [workshops]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const w of workshops) {
      if (countryFilter !== 'all' && (w.atelierCountry || '').trim() !== countryFilter) {
        continue;
      }
      if (w.atelierCity?.trim()) set.add(w.atelierCity.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [workshops, countryFilter]);

  const filteredWorkshops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workshops.filter((w) => {
      if (countryFilter !== 'all' && (w.atelierCountry || '').trim() !== countryFilter) {
        return false;
      }
      if (cityFilter !== 'all' && (w.atelierCity || '').trim() !== cityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (w.atelierName || '').toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        (w.atelierCountry || '').toLowerCase().includes(q) ||
        (w.atelierCity || '').toLowerCase().includes(q) ||
        (w.atelierNeighborhood || '').toLowerCase().includes(q) ||
        (w.atelierStreet || '').toLowerCase().includes(q)
      );
    });
  }, [workshops, countryFilter, cityFilter, search]);

  const pinnedWorkshops = useMemo(
    () =>
      filteredWorkshops
        .map((w) => {
          const coords = parseCoords(w);
          return coords ? { workshop: w, coords } : null;
        })
        .filter((item): item is { workshop: AdminWorkshop; coords: { lat: number; lng: number } } =>
          item !== null,
        ),
    [filteredWorkshops],
  );

  const citySummary = useMemo(() => {
    const counts = new Map<string, { country: string; city: string; count: number; neighborhoods: Set<string> }>();
    for (const w of workshops) {
      const city = (w.atelierCity || '').trim() || 'Ville non renseignée';
      const country = (w.atelierCountry || '').trim() || '—';
      const key = `${country}|${city}`;
      const prev = counts.get(key) ?? {
        country,
        city,
        count: 0,
        neighborhoods: new Set<string>(),
      };
      prev.count += 1;
      if (w.atelierNeighborhood?.trim()) {
        prev.neighborhoods.add(w.atelierNeighborhood.trim());
      }
      counts.set(key, prev);
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [workshops]);

  const selectedPin = useMemo(
    () => pinnedWorkshops.find((p) => p.workshop.id === selectedPinId) ?? null,
    [pinnedWorkshops, selectedPinId],
  );

  const moveCamera = (lat: number, lng: number, zoom: number) => {
    setCameraTarget((prev) => ({ lat, lng, zoom, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleGeocodeWorkshop = async (w: AdminWorkshop) => {
    setGeocodingId(w.id);
    try {
      const res = await authFetch(`/api/admin/users/${w.id}/geocode`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => ({}))) as {
        overview?: unknown;
        geocoded?: { lat?: string; lng?: string; formattedAddress?: string };
        error?: string;
        code?: string;
      };
      if (res.status === 429 || body.code === 'OVER_QUERY_LIMIT') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        onFeedback(body.error || 'Quota Google Maps atteint temporairement.', true);
        return;
      }
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de localiser cet atelier.', true);
        return;
      }
      if (body.overview) {
        onOverviewUpdated(body.overview);
      }
      const lat = Number(body.geocoded?.lat);
      const lng = Number(body.geocoded?.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setSelectedPinId(w.id);
        moveCamera(lat, lng, 14);
      }
      onFeedback('Atelier géolocalisé sur la carte.');
    } catch {
      onFeedback('Erreur réseau lors de la géolocalisation.', true);
    } finally {
      setGeocodingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Presets */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span>Carte des ateliers (Cameroun &amp; Monde)</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
              Visualisez les ateliers par pays, ville, quartier et rue.{' '}
              <strong className="text-[#0f2d42] dark:text-[#e6f4fc]">
                {pinnedWorkshops.length}
              </strong>{' '}
              atelier{pinnedWorkshops.length > 1 ? 's' : ''} placé
              {pinnedWorkshops.length > 1 ? 's' : ''} sur la carte sur {filteredWorkshops.length}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => moveCamera(preset.center.lat, preset.center.lng, preset.zoom)}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] hover:bg-[#e6f2fa] dark:hover:bg-[#1b3a4e] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#698397] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Atelier, ville, quartier, rue..."
              className="w-full min-h-[40px] ps-9 pe-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
            />
          </div>
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCityFilter('all');
            }}
            aria-label="Filtrer par pays"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
          >
            <option value="all">Tous les pays ({countries.length})</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Filtrer par ville"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
          >
            <option value="all">Toutes les villes ({cities.length})</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Google Map Canvas */}
        <div className="h-[460px] sm:h-[520px] w-full rounded-xl overflow-hidden border border-[#d9e6f0] dark:border-[#24445a] bg-[#e9f2f8] dark:bg-[#0c1d29]">
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY} language="fr" region="CM">
              <GoogleMap
                defaultCenter={{ lat: 5.5, lng: 12.35 }}
                defaultZoom={6}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
              >
                <MapCameraController target={cameraTarget} />
                {pinnedWorkshops.map(({ workshop, coords }) => (
                  <AdvancedMarker
                    key={workshop.id}
                    position={coords}
                    title={workshop.atelierName || workshop.email}
                    onClick={() => setSelectedPinId(workshop.id)}
                  >
                    <Pin
                      background={
                        workshop.status === 'active'
                          ? '#067647'
                          : workshop.status === 'suspended'
                            ? '#b42318'
                            : '#0b6fa8'
                      }
                      borderColor="#ffffff"
                      glyphColor="#ffffff"
                    />
                  </AdvancedMarker>
                ))}

                {selectedPin && (
                  <InfoWindow
                    position={selectedPin.coords}
                    onCloseClick={() => setSelectedPinId(null)}
                  >
                    <div className="p-1.5 max-w-[260px] text-[#0f2d42] space-y-1.5">
                      <p className="font-bold text-sm leading-tight">
                        {selectedPin.workshop.atelierName || 'Atelier sans nom'}
                      </p>
                      <p className="text-xs text-[#4b677d] break-all">
                        {selectedPin.workshop.email}
                      </p>
                      <p className="text-xs text-[#355269]">
                        📍 {formatLocationLine(selectedPin.workshop)}
                      </p>
                      {selectedPin.workshop.atelierPhone && (
                        <p className="text-xs font-mono">
                          📞 {selectedPin.workshop.atelierPhone}
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onSelectWorkshop(selectedPin.workshop.id)}
                          className="px-2.5 py-1 rounded-md bg-[#0b6fa8] text-white text-xs font-semibold"
                        >
                          Gérer
                        </button>
                        {selectedPin.workshop.atelierPhone && (
                          <a
                            href={buildWhatsAppLink(
                              selectedPin.workshop.atelierPhone,
                              `Bonjour ${selectedPin.workshop.atelierName || ''}, message de l’administration Cahier du tailleur.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-md bg-[#067647] text-white text-xs font-semibold"
                          >
                            WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-sm text-[#4b677d] dark:text-[#9dbdd2]">
              <Compass className="w-8 h-8 mb-2 opacity-60" />
              <p className="font-semibold">Carte Google Maps en attente de clé API.</p>
            </div>
          )}
        </div>
      </div>

      {/* City & Neighborhood Breakdown + Workshop Locator List */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        {/* Breakdown by City */}
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            Répartition par ville &amp; quartier
          </h3>
          {citySummary.length === 0 ? (
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
              Aucun atelier enregistré.
            </p>
          ) : (
            <div className="divide-y divide-[#e8f0f6] dark:divide-[#1f3c50]">
              {citySummary.map((row) => (
                <div
                  key={`${row.country}-${row.city}`}
                  className="py-2.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                      {row.city}{' '}
                      <span className="text-xs font-normal text-[#4b677d] dark:text-[#9dbdd2]">
                        ({row.country})
                      </span>
                    </p>
                    {row.neighborhoods.size > 0 && (
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] truncate mt-0.5">
                        Quartiers : {Array.from(row.neighborhoods).slice(0, 4).join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-bold font-mono-num text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Workshop Geolocation List */}
        <div className="xl:col-span-2 rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e5eff6] dark:border-[#1f3c50] flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              Localisation détaillée des ateliers ({filteredWorkshops.length})
            </h3>
          </div>
          <div className="divide-y divide-[#e8f0f6] dark:divide-[#1f3c50] max-h-[420px] overflow-y-auto">
            {filteredWorkshops.map((w) => {
              const coords = parseCoords(w);
              const hasAddress = Boolean(
                w.atelierCity || w.atelierNeighborhood || w.atelierStreet || w.atelierAddress,
              );
              return (
                <div
                  key={w.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#f7fafd] dark:hover:bg-[#173347]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                      {w.atelierName || 'Atelier sans nom'}
                    </p>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] flex items-center gap-1.5 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                      <span className="truncate">{formatLocationLine(w)}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {coords ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPinId(w.id);
                          moveCamera(coords.lat, coords.lng, 14);
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-[#eef7fd] dark:bg-[#163448] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] flex items-center gap-1.5"
                      >
                        <LocateFixed className="w-3.5 h-3.5" />
                        <span>Voir sur carte</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={geocodingId === w.id || !hasAddress}
                        onClick={() => void handleGeocodeWorkshop(w)}
                        title={
                          hasAddress
                            ? 'Calculer la position GPS depuis l’adresse'
                            : 'Ajoutez d’abord la ville ou le quartier dans Gérer'
                        }
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] disabled:opacity-45 flex items-center gap-1.5"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {geocodingId === w.id ? 'Recherche...' : 'Placer sur carte'}
                        </span>
                      </button>
                    )}

                    {w.atelierPhone && (
                      <a
                        href={buildWhatsAppLink(
                          w.atelierPhone,
                          `Bonjour ${w.atelierName || ''}, message de l’administration Cahier du tailleur.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#b7e4c7] dark:border-[#245940] text-xs font-semibold text-[#067647] dark:text-[#6ce9a6] flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WA</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectWorkshop(w.id)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>Éditer</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
