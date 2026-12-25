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
  Phone,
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
      <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#8c641c] dark:text-[#d8b268]" />
              <span>Carte des ateliers (Cameroun &amp; Monde)</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
              Visualisez les ateliers par pays, ville, quartier et rue.{' '}
              <strong className="text-[#101613] dark:text-[#f1f4f2]">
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
                className="min-h-[34px] px-3 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6c7770] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Atelier, ville, quartier, rue..."
              className="w-full min-h-[40px] ps-9 pe-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
            />
          </div>
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCityFilter('all');
            }}
            aria-label="Filtrer par pays"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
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
            className="min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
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
        <div className="h-[460px] sm:h-[520px] w-full rounded-xl overflow-hidden border border-[#dfe5e0] dark:border-[#232d28] bg-[#ebefec] dark:bg-[#0d1310]">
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
                          ? '#0f5c46'
                          : workshop.status === 'suspended'
                            ? '#b92b27'
                            : '#8c641c'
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
                    <div className="p-1.5 max-w-[260px] text-[#101613] space-y-1.5">
                      <p className="font-bold text-sm leading-tight">
                        {selectedPin.workshop.atelierName || 'Atelier sans nom'}
                      </p>
                      <p className="text-xs text-[#5b665f] break-all">
                        {selectedPin.workshop.email}
                      </p>
                      <p className="text-xs text-[#4e5953] flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#8c641c]" />
                        <span>{formatLocationLine(selectedPin.workshop)}</span>
                      </p>
                      {selectedPin.workshop.atelierPhone && (
                        <p className="text-xs font-mono-num flex items-center gap-1.5 text-[#101613]">
                          <Phone className="w-3.5 h-3.5 shrink-0 text-[#8c641c]" />
                          <span>{selectedPin.workshop.atelierPhone}</span>
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onSelectWorkshop(selectedPin.workshop.id)}
                          className="px-2.5 py-1 rounded-md bg-[#0f5c46] text-white text-xs font-semibold"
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
                            className="px-2.5 py-1 rounded-md bg-[#0f5c46] text-white text-xs font-semibold"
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
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-sm text-[#5b665f] dark:text-[#a9b5ae]">
              <Compass className="w-8 h-8 mb-2 opacity-60" />
              <p className="font-semibold">Carte Google Maps en attente de clé API.</p>
            </div>
          )}
        </div>
      </div>

      {/* City & Neighborhood Breakdown + Workshop Locator List */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        {/* Breakdown by City */}
        <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 space-y-3">
          <h3 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
            Répartition par ville &amp; quartier
          </h3>
          {citySummary.length === 0 ? (
            <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
              Aucun atelier enregistré.
            </p>
          ) : (
            <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
              {citySummary.map((row) => (
                <div
                  key={`${row.country}-${row.city}`}
                  className="py-2.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                      {row.city}{' '}
                      <span className="text-xs font-normal text-[#5b665f] dark:text-[#a9b5ae]">
                        ({row.country})
                      </span>
                    </p>
                    {row.neighborhoods.size > 0 && (
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] truncate mt-0.5">
                        Quartiers : {Array.from(row.neighborhoods).slice(0, 4).join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-bold font-mono-num text-[#8c641c] dark:text-[#d8b268] shrink-0">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Workshop Geolocation List */}
        <div className="xl:col-span-2 rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-2">
            <h3 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
              Localisation détaillée des ateliers ({filteredWorkshops.length})
            </h3>
          </div>
          <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] max-h-[420px] overflow-y-auto">
            {filteredWorkshops.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#6c7770] dark:text-[#89988f]">
                Aucun atelier enregistré pour ce filtre.
              </p>
            ) : (
              filteredWorkshops.map((w) => {
                const coords = parseCoords(w);
                const hasAddress = Boolean(
                  w.atelierCity || w.atelierNeighborhood || w.atelierStreet || w.atelierAddress,
                );
                return (
                  <div
                    key={w.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                        {w.atelierName || 'Atelier sans nom'}
                      </p>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#8c641c] dark:text-[#d8b268]" />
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
                          className="min-h-[34px] px-3 py-1 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] flex items-center gap-1.5"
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
                          className="min-h-[34px] px-3 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] disabled:opacity-45 flex items-center gap-1.5 transition-colors"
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
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#b9decb] dark:border-[#1f4f3c] text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b] flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectWorkshop(w.id)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1 transition-colors"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        <span>Éditer</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
