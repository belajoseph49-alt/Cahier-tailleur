import React, { useEffect, useState } from 'react';
import {
  Ban,
  CalendarPlus,
  CheckCircle2,
  KeyRound,
  LogOut,
  MessageCircle,
  Save,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  buildWhatsAppUrl,
  formatMoney,
  formatPhoneDisplay,
  getSubscriptionPlan,
  t,
  type SubscriptionPlanId,
} from '../utils/tailor';
import { validateCustomExtensionDays } from '../utils/adminExport';

export interface AdminWorkshop {
  id: number;
  email: string;
  atelierName: string;
  atelierPhone: string;
  atelierAddress?: string;
  atelierCountry?: string;
  atelierCity?: string;
  atelierNeighborhood?: string;
  atelierStreet?: string;
  atelierLat?: string;
  atelierLng?: string;
  lang: string;
  hasPin: boolean;
  pinUpdatedAt: string | null;
  pinLockedUntil?: string | null;
  suspendedAt?: string | null;
  suspendedReason?: string;
  ordersCount: number;
  employeesCount?: number;
  recruitedByAgentId?: number | null;
  recruitedByAgentName?: string;
  recruitedByAgentCode?: string;
  totalBilled: number;
  totalPaid: number;
  trialStartedAt: string;
  subscriptionPlan: SubscriptionPlanId | null;
  subscriptionExpiresAt: string | null;
  status: 'trial' | 'active' | 'expired' | 'suspended';
  daysLeft: number;
  createdAt: string;
}

interface AdminWorkshopDrawerProps {
  workshop: AdminWorkshop | null;
  busy: boolean;
  currentAdminEmail: string;
  onClose: () => void;
  onExtendSubscription: (
    userId: number,
    action: SubscriptionPlanId | 'trial_reset' | 'expire' | 'custom_days',
    days?: number,
  ) => Promise<void>;
  onSetSuspended: (userId: number, suspended: boolean, reason?: string) => Promise<void>;
  onSetPin: (userId: number, pin: string) => Promise<boolean>;
  onClearPin: (userId: number) => Promise<void>;
  onUnlockAccount: (userId: number, revokeSessions: boolean) => Promise<void>;
  onGenerateCode: (email: string, purpose: 'login' | 'pin_reset') => Promise<void>;
  onUpdateProfile: (
    userId: number,
    patch: {
      atelierName: string;
      atelierPhone: string;
      atelierCountry?: string;
      atelierCity?: string;
      atelierNeighborhood?: string;
      atelierStreet?: string;
      lang: string;
    },
  ) => Promise<void>;
  onDeleteWorkshop: (userId: number) => Promise<boolean>;
}

function formatDateFr(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('fr-FR');
}

function statusLabel(w: AdminWorkshop): { text: string; tone: string } {
  if (w.status === 'suspended') {
    return {
      text: 'Suspendu',
      tone: 'text-[#b92b27] dark:text-[#f27c75]',
    };
  }
  if (w.status === 'active') {
    const planLabel = w.subscriptionPlan
      ? t('fr', getSubscriptionPlan(w.subscriptionPlan).labelKey)
      : 'Actif';
    return {
      text: `Actif · ${planLabel} (${w.daysLeft} j)`,
      tone: 'text-[#0f5c46] dark:text-[#36c18b]',
    };
  }
  if (w.status === 'trial') {
    return {
      text: `Essai gratuit (${w.daysLeft} j restants)`,
      tone: 'text-[#8c641c] dark:text-[#d8b268]',
    };
  }
  return {
    text: 'Expiré',
    tone: 'text-[#9e6e1d] dark:text-[#dfb55b]',
  };
}

export function AdminWorkshopDrawer({
  workshop,
  busy,
  currentAdminEmail,
  onClose,
  onExtendSubscription,
  onSetSuspended,
  onSetPin,
  onClearPin,
  onUnlockAccount,
  onGenerateCode,
  onUpdateProfile,
  onDeleteWorkshop,
}: AdminWorkshopDrawerProps) {
  const [customDays, setCustomDays] = useState('30');
  const [customDaysError, setCustomDaysError] = useState<string | null>(null);
  const [confirmExpire, setConfirmExpire] = useState(false);

  const [suspendReason, setSuspendReason] = useState('');
  const [showSuspendBox, setShowSuspendBox] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmClearPin, setConfirmClearPin] = useState(false);

  const [nameDraft, setNameDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [countryDraft, setCountryDraft] = useState('');
  const [cityDraft, setCityDraft] = useState('');
  const [neighborhoodDraft, setNeighborhoodDraft] = useState('');
  const [streetDraft, setStreetDraft] = useState('');
  const [langDraft, setLangDraft] = useState('fr');

  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!workshop) return;
    setCustomDays('30');
    setCustomDaysError(null);
    setConfirmExpire(false);
    setSuspendReason(workshop.suspendedReason ?? '');
    setShowSuspendBox(false);
    setPinInput('');
    setPinError(null);
    setConfirmClearPin(false);
    setNameDraft(workshop.atelierName || '');
    setPhoneDraft(workshop.atelierPhone || '');
    setCountryDraft(workshop.atelierCountry || '');
    setCityDraft(workshop.atelierCity || '');
    setNeighborhoodDraft(workshop.atelierNeighborhood || '');
    setStreetDraft(workshop.atelierStreet || '');
    setLangDraft(workshop.lang || 'fr');
    setConfirmDelete(false);
  }, [
    workshop?.id,
    workshop?.atelierName,
    workshop?.atelierPhone,
    workshop?.atelierCountry,
    workshop?.atelierCity,
    workshop?.atelierNeighborhood,
    workshop?.atelierStreet,
    workshop?.lang,
    workshop?.suspendedReason,
  ]);

  useEffect(() => {
    if (!workshop) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [workshop, onClose]);

  if (!workshop) return null;

  const st = statusLabel(workshop);
  const isSelf =
    workshop.email.trim().toLowerCase() === currentAdminEmail.trim().toLowerCase();
  const isLocked = Boolean(workshop.pinLockedUntil);
  const waHref = workshop.atelierPhone
    ? buildWhatsAppUrl(
        workshop.atelierPhone,
        `Bonjour ${workshop.atelierName || ''}, message de l’administration Cahier du tailleur.`,
      )
    : null;

  const handleApplyCustomDays = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = validateCustomExtensionDays(customDays);
    if (!valid) {
      setCustomDaysError('Indiquez entre 1 et 730 jours.');
      return;
    }
    setCustomDaysError(null);
    await onExtendSubscription(workshop.id, 'custom_days', valid);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput.trim())) {
      setPinError('Entrez exactement 4 chiffres.');
      return;
    }
    setPinError(null);
    const ok = await onSetPin(workshop.id, pinInput.trim());
    if (ok) {
      setPinInput('');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile(workshop.id, {
      atelierName: nameDraft.trim(),
      atelierPhone: phoneDraft.trim(),
      atelierCountry: countryDraft.trim(),
      atelierCity: cityDraft.trim(),
      atelierNeighborhood: neighborhoodDraft.trim(),
      atelierStreet: streetDraft.trim(),
      lang: langDraft,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0b0f0d]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-workshop-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-full bg-white dark:bg-[#131916] border-l border-[#dfe5e0] dark:border-[#232d28] flex flex-col overflow-hidden shadow-2xl">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="drawer-workshop-title"
              className="text-lg font-display font-semibold text-[#101613] dark:text-[#f1f4f2] truncate"
            >
              {workshop.atelierName || 'Atelier sans nom'}
            </h3>
            <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] break-all">
              {workshop.email}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className={`font-semibold ${st.tone}`}>{st.text}</span>
              {workshop.subscriptionExpiresAt && (
                <span className="text-[#6c7770] dark:text-[#89988f] font-mono-num">
                  Fin : {formatDateFr(workshop.subscriptionExpiresAt)}
                </span>
              )}
              {isLocked && (
                <span className="font-semibold text-[#b92b27] dark:text-[#f27c75]">
                  PIN bloqué
                </span>
              )}
              {workshop.recruitedByAgentName && (
                <span className="text-[#8c641c] dark:text-[#d8b268] font-medium">
                  Agent : {workshop.recruitedByAgentName} ({workshop.recruitedByAgentCode})
                </span>
              )}
            </div>
            {(workshop.atelierNeighborhood ||
              workshop.atelierCity ||
              workshop.atelierCountry ||
              workshop.atelierStreet) && (
              <p className="mt-1 text-xs text-[#6c7770] dark:text-[#89988f]">
                {[
                  workshop.atelierStreet,
                  workshop.atelierNeighborhood,
                  workshop.atelierCity,
                  workshop.atelierCountry,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Contacter sur WhatsApp"
                title="Contacter sur WhatsApp"
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#ebf4f0] dark:hover:bg-[#10241c] text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le panneau"
              className="w-9 h-9 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 divide-x divide-[#e8ede9] dark:divide-[#1e2722] border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] shrink-0">
          <div className="px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider font-medium text-[#6c7770] dark:text-[#89988f]">
              Commandes
            </p>
            <p className="text-base font-semibold font-mono-num text-[#101613] dark:text-[#f1f4f2]">
              {workshop.ordersCount}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider font-medium text-[#6c7770] dark:text-[#89988f]">
              Employés
            </p>
            <p className="text-base font-semibold font-mono-num text-[#101613] dark:text-[#f1f4f2]">
              {workshop.employeesCount ?? 0}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] uppercase tracking-wider font-medium text-[#6c7770] dark:text-[#89988f]">
              Encaissé atelier
            </p>
            <p className="text-sm sm:text-base font-semibold font-mono-num text-[#101613] dark:text-[#f1f4f2] truncate">
              {formatMoney(workshop.totalPaid)}
            </p>
          </div>
        </div>

        {/* Scrollable Action Sections */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Subscription & Status */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
              <h4 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                Abonnement &amp; statut
              </h4>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, '1m')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                +1 mois
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, '6m')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                +6 mois
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, '1y')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                +1 an
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, 'trial_reset')}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] disabled:opacity-50 transition-colors"
              >
                Essai 7 j
              </button>
            </div>

            {/* Custom days form */}
            <form
              onSubmit={(e) => void handleApplyCustomDays(e)}
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              <label className="text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]">
                Durée personnalisée :
              </label>
              <input
                type="number"
                min={1}
                max={730}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                aria-label="Nombre de jours à ajouter"
                className="w-24 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
              />
              <span className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">jours</span>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] disabled:opacity-50 transition-colors"
              >
                Ajouter
              </button>
              {customDaysError && (
                <p className="w-full text-xs text-[#b92b27] dark:text-[#f27c75]">
                  {customDaysError}
                </p>
              )}
            </form>

            {/* Expire & Suspend row */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e8ede9] dark:border-[#1e2722]">
              {!confirmExpire ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmExpire(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#e3d4b5] dark:border-[#5f4920] text-xs font-semibold text-[#9e6e1d] dark:text-[#dfb55b] hover:bg-[#fbf6ea] dark:hover:bg-[#241f14] disabled:opacity-50 transition-colors"
                >
                  Expirer immédiatement
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await onExtendSubscription(workshop.id, 'expire');
                      setConfirmExpire(false);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#9e6e1d] text-white text-xs font-semibold"
                  >
                    Confirmer expiration
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmExpire(false)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs text-[#4e5953] dark:text-[#a9b5ae]"
                  >
                    Annuler
                  </button>
                </div>
              )}

              {workshop.status === 'suspended' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onSetSuspended(workshop.id, false)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Réactiver l’atelier</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowSuspendBox((v) => !v)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Suspendre l’accès</span>
                </button>
              )}
            </div>

            {workshop.status === 'suspended' && workshop.suspendedReason && (
              <p className="text-xs text-[#b92b27] dark:text-[#f27c75] bg-[#fdf2f2] dark:bg-[#2d1616] border border-[#f2c4c2] dark:border-[#6e3030] rounded-xl px-3 py-2">
                Motif actuel : {workshop.suspendedReason}
              </p>
            )}

            {showSuspendBox && workshop.status !== 'suspended' && (
              <div className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] p-3.5 space-y-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#96211e] dark:text-[#f27c75]">
                    Motif de suspension (optionnel)
                  </span>
                  <input
                    type="text"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder="Ex. Abonnement impayé ou compte en doublon"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e7b1ad] dark:border-[#6e3030] bg-white dark:bg-[#241212] text-xs text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await onSetSuspended(workshop.id, true, suspendReason);
                      setShowSuspendBox(false);
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b92b27] hover:bg-[#96211e] text-white text-xs font-semibold"
                  >
                    Confirmer la suspension
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSuspendBox(false)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs text-[#4e5953] dark:text-[#a9b5ae]"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. Access & Troubleshooting */}
          <section className="space-y-3 pt-4 border-t border-[#e8ede9] dark:border-[#1e2722]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
                <h4 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                  Accès &amp; dépannage rapide
                </h4>
              </div>
              <span className="text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]">
                {workshop.hasPin ? 'PIN 4 chiffres actif' : 'Aucun PIN défini'}
              </span>
            </div>

            {/* Set 4-digit PIN directly */}
            <form
              onSubmit={(e) => void handleSavePin(e)}
              className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-3.5 space-y-2.5"
            >
              <p className="text-xs font-semibold text-[#101613] dark:text-[#f1f4f2]">
                Définir ou remplacer le PIN 4 chiffres du tailleur
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Ex. 2580"
                  aria-label="Nouveau code PIN à 4 chiffres"
                  className="w-32 min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num tracking-[0.25em] text-[#101613] dark:text-[#f1f4f2]"
                />
                <button
                  type="submit"
                  disabled={busy || pinInput.length !== 4}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  Enregistrer le PIN
                </button>
              </div>
              {pinError && (
                <p className="text-xs text-[#b92b27] dark:text-[#f27c75]">{pinError}</p>
              )}
            </form>

            {/* Quick troubleshooting buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onGenerateCode(workshop.email, 'login')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Générer code 6 chiffres</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void onUnlockAccount(workshop.id, false)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Débloquer le PIN</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void onUnlockAccount(workshop.id, true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnecter appareils</span>
              </button>

              {workshop.hasPin && (
                !confirmClearPin ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmClearPin(true)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] disabled:opacity-50 transition-colors"
                  >
                    Effacer le PIN
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await onClearPin(workshop.id);
                        setConfirmClearPin(false);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#b92b27] text-white text-xs font-semibold"
                    >
                      Confirmer suppression PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearPin(false)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs text-[#4e5953] dark:text-[#a9b5ae]"
                    >
                      Annuler
                    </button>
                  </div>
                )
              )}
            </div>
          </section>

          {/* 3. Edit Workshop Info */}
          <section className="space-y-3 pt-4 border-t border-[#e8ede9] dark:border-[#1e2722]">
            <h4 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
              Informations de l’atelier
            </h4>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Nom de l’atelier
                  </span>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Ex. Couture La Grâce"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Téléphone
                  </span>
                  <input
                    type="tel"
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder={formatPhoneDisplay(workshop.atelierPhone) || '+237 6XX XX XX XX'}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Langue
                  </span>
                  <select
                    value={langDraft}
                    onChange={(e) => setLangDraft(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Pays
                  </span>
                  <input
                    type="text"
                    value={countryDraft}
                    onChange={(e) => setCountryDraft(e.target.value)}
                    placeholder="Ex. Cameroun"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Ville
                  </span>
                  <input
                    type="text"
                    value={cityDraft}
                    onChange={(e) => setCityDraft(e.target.value)}
                    placeholder="Ex. Douala, Yaoundé..."
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Quartier
                  </span>
                  <input
                    type="text"
                    value={neighborhoodDraft}
                    onChange={(e) => setNeighborhoodDraft(e.target.value)}
                    placeholder="Ex. Akwa, Bastos..."
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Rue / Repère
                  </span>
                  <input
                    type="text"
                    value={streetDraft}
                    onChange={(e) => setStreetDraft(e.target.value)}
                    placeholder="Ex. Carrefour Ndokotti"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer les informations</span>
                </button>
              </div>
            </form>
          </section>

          {/* 4. Danger Zone */}
          {!isSelf && (
            <section className="space-y-3 pt-4 border-t border-[#e8ede9] dark:border-[#1e2722]">
              <div className="flex items-center gap-2 text-[#b92b27] dark:text-[#f27c75]">
                <ShieldAlert className="w-4 h-4" />
                <h4 className="text-sm font-display font-semibold">Suppression du compte</h4>
              </div>
              <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                Utile pour retirer un compte de test ou un doublon. Cette action supprime l’atelier et ses données de façon définitive.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer cet atelier</span>
                </button>
              ) : (
                <div className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#96211e] dark:text-[#f27c75]">
                    Confirmez-vous la suppression définitive de « {workshop.atelierName || workshop.email} » ?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const ok = await onDeleteWorkshop(workshop.id);
                        if (ok) onClose();
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b92b27] hover:bg-[#96211e] text-white text-xs font-semibold"
                    >
                      Oui, supprimer définitivement
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs text-[#4e5953] dark:text-[#a9b5ae]"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
