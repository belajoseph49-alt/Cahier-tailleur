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
      tone: 'text-[#b42318] dark:text-[#ffb4ab]',
    };
  }
  if (w.status === 'active') {
    const planLabel = w.subscriptionPlan
      ? t('fr', getSubscriptionPlan(w.subscriptionPlan).labelKey)
      : 'Actif';
    return {
      text: `Actif · ${planLabel} (${w.daysLeft} j)`,
      tone: 'text-[#067647] dark:text-[#6ce9a6]',
    };
  }
  if (w.status === 'trial') {
    return {
      text: `Essai gratuit (${w.daysLeft} j restants)`,
      tone: 'text-[#0b6fa8] dark:text-[#7cc9f2]',
    };
  }
  return {
    text: 'Expiré',
    tone: 'text-[#b54708] dark:text-[#fdb022]',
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
      className="fixed inset-0 z-50 flex justify-end bg-[#071824]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-workshop-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-full bg-white dark:bg-[#0f2433] border-l border-[#d4e3ee] dark:border-[#24445a] flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="drawer-workshop-title"
              className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate"
            >
              {workshop.atelierName || 'Atelier sans nom'}
            </h3>
            <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] break-all">
              {workshop.email}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className={`font-semibold ${st.tone}`}>{st.text}</span>
              {workshop.subscriptionExpiresAt && (
                <span className="text-[#698397] dark:text-[#89aec6] font-mono-num">
                  Fin : {formatDateFr(workshop.subscriptionExpiresAt)}
                </span>
              )}
              {isLocked && (
                <span className="font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                  PIN bloqué
                </span>
              )}
              {workshop.recruitedByAgentName && (
                <span className="text-[#0b6fa8] dark:text-[#7cc9f2] font-medium">
                  Agent : {workshop.recruitedByAgentName} ({workshop.recruitedByAgentCode})
                </span>
              )}
            </div>
            {(workshop.atelierNeighborhood ||
              workshop.atelierCity ||
              workshop.atelierCountry ||
              workshop.atelierStreet) && (
              <p className="mt-1 text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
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
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-[#067647] dark:text-[#6ce9a6] hover:bg-[#ecfdf3] dark:hover:bg-[#133528] text-xs font-semibold flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le panneau"
              className="w-9 h-9 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1a364a] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 divide-x divide-[#e2ecf4] dark:divide-[#1f3d52] border-b border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0b1b26] shrink-0">
          <div className="px-4 py-3">
            <p className="text-[11px] font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
              Commandes
            </p>
            <p className="text-base font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
              {workshop.ordersCount}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
              Employés
            </p>
            <p className="text-base font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
              {workshop.employeesCount ?? 0}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
              Encaissé atelier
            </p>
            <p className="text-sm sm:text-base font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] truncate">
              {formatMoney(workshop.totalPaid)}
            </p>
          </div>
        </div>

        {/* Scrollable Action Sections */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Subscription & Status */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <h4 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                Abonnement & statut
              </h4>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, '1m')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold disabled:opacity-50"
              >
                +1 mois
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, '6m')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold disabled:opacity-50"
              >
                +6 mois
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, '1y')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold disabled:opacity-50"
              >
                +1 an
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onExtendSubscription(workshop.id, 'trial_reset')}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1a364a] disabled:opacity-50"
              >
                Essai 7 j
              </button>
            </div>

            {/* Custom days form */}
            <form
              onSubmit={(e) => void handleApplyCustomDays(e)}
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              <label className="text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                Durée personnalisée :
              </label>
              <input
                type="number"
                min={1}
                max={730}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                aria-label="Nombre de jours à ajouter"
                className="w-24 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
              />
              <span className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">jours</span>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#19384d] disabled:opacity-50"
              >
                Ajouter
              </button>
              {customDaysError && (
                <p className="w-full text-xs text-[#b42318] dark:text-[#ffb4ab]">
                  {customDaysError}
                </p>
              )}
            </form>

            {/* Expire & Suspend row */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ebf2f7] dark:border-[#1c384b]">
              {!confirmExpire ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmExpire(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f5c79e] dark:border-[#634321] text-xs font-semibold text-[#b54708] dark:text-[#fdb022] hover:bg-[#fff8f0] dark:hover:bg-[#2f2011] disabled:opacity-50"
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
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#b54708] text-white text-xs font-semibold"
                  >
                    Confirmer expiration
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmExpire(false)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs text-[#4b677d] dark:text-[#9dbdd2]"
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
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Réactiver l’atelier</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowSuspendBox((v) => !v)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Suspendre l’accès</span>
                </button>
              )}
            </div>

            {workshop.status === 'suspended' && workshop.suspendedReason && (
              <p className="text-xs text-[#b42318] dark:text-[#ffb4ab] bg-[#fef3f2] dark:bg-[#331818] border border-[#f5c2be] dark:border-[#5e2623] rounded-xl px-3 py-2">
                Motif actuel : {workshop.suspendedReason}
              </p>
            )}

            {showSuspendBox && workshop.status !== 'suspended' && (
              <div className="rounded-xl border border-[#f3c2be] dark:border-[#6b2824] bg-[#fff8f8] dark:bg-[#2a1516] p-3.5 space-y-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#912018] dark:text-[#ffb4ab]">
                    Motif de suspension (optionnel)
                  </span>
                  <input
                    type="text"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder="Ex. Abonnement impayé ou compte en doublon"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e5b4b0] dark:border-[#6b2824] bg-white dark:bg-[#1a0d0e] text-xs text-[#0f2d42] dark:text-[#e6f4fc]"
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
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b42318] hover:bg-[#912018] text-white text-xs font-semibold"
                  >
                    Confirmer la suspension
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSuspendBox(false)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs text-[#4b677d] dark:text-[#9dbdd2]"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. Access & Troubleshooting */}
          <section className="space-y-3 pt-4 border-t border-[#e2ecf4] dark:border-[#1f3d52]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                <h4 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                  Accès & dépannage rapide
                </h4>
              </div>
              <span className="text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                {workshop.hasPin ? 'PIN 4 chiffres actif' : 'Aucun PIN défini'}
              </span>
            </div>

            {/* Set 4-digit PIN directly */}
            <form
              onSubmit={(e) => void handleSavePin(e)}
              className="rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-[#f7fafd] dark:bg-[#0b1b26] p-3.5 space-y-2.5"
            >
              <p className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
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
                  className="w-32 min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-mono-num tracking-[0.25em] text-[#0f2d42] dark:text-[#e6f4fc]"
                />
                <button
                  type="submit"
                  disabled={busy || pinInput.length !== 4}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold disabled:opacity-50"
                >
                  Enregistrer le PIN
                </button>
              </div>
              {pinError && (
                <p className="text-xs text-[#b42318] dark:text-[#ffb4ab]">{pinError}</p>
              )}
            </form>

            {/* Quick troubleshooting buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onGenerateCode(workshop.email, 'login')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#19384d] flex items-center gap-1.5 disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Générer code 6 chiffres</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void onUnlockAccount(workshop.id, false)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1a364a] flex items-center gap-1.5 disabled:opacity-50"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Débloquer le PIN</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void onUnlockAccount(workshop.id, true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1a364a] flex items-center gap-1.5 disabled:opacity-50"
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
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] disabled:opacity-50"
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
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#b42318] text-white text-xs font-semibold"
                    >
                      Confirmer suppression PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearPin(false)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs text-[#4b677d] dark:text-[#9dbdd2]"
                    >
                      Annuler
                    </button>
                  </div>
                )
              )}
            </div>
          </section>

          {/* 3. Edit Workshop Info */}
          <section className="space-y-3 pt-4 border-t border-[#e2ecf4] dark:border-[#1f3d52]">
            <h4 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              Informations de l’atelier
            </h4>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Nom de l’atelier
                  </span>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Ex. Couture La Grâce"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Téléphone
                  </span>
                  <input
                    type="tel"
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder={formatPhoneDisplay(workshop.atelierPhone) || '+237 6XX XX XX XX'}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Langue
                  </span>
                  <select
                    value={langDraft}
                    onChange={(e) => setLangDraft(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Pays
                  </span>
                  <input
                    type="text"
                    value={countryDraft}
                    onChange={(e) => setCountryDraft(e.target.value)}
                    placeholder="Ex. Cameroun"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Ville
                  </span>
                  <input
                    type="text"
                    value={cityDraft}
                    onChange={(e) => setCityDraft(e.target.value)}
                    placeholder="Ex. Douala, Yaoundé..."
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Quartier
                  </span>
                  <input
                    type="text"
                    value={neighborhoodDraft}
                    onChange={(e) => setNeighborhoodDraft(e.target.value)}
                    placeholder="Ex. Akwa, Bastos..."
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                    Rue / Repère
                  </span>
                  <input
                    type="text"
                    value={streetDraft}
                    onChange={(e) => setStreetDraft(e.target.value)}
                    placeholder="Ex. Carrefour Ndokotti"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer les informations</span>
                </button>
              </div>
            </form>
          </section>

          {/* 4. Danger Zone */}
          {!isSelf && (
            <section className="space-y-3 pt-4 border-t border-[#e2ecf4] dark:border-[#1f3d52]">
              <div className="flex items-center gap-2 text-[#b42318] dark:text-[#ffb4ab]">
                <ShieldAlert className="w-4 h-4" />
                <h4 className="text-sm font-bold">Suppression du compte</h4>
              </div>
              <p className="text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                Utile pour retirer un compte de test ou un doublon. Cette action supprime l’atelier et ses données de façon définitive.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer cet atelier</span>
                </button>
              ) : (
                <div className="rounded-xl border border-[#f3c2be] dark:border-[#6b2824] bg-[#fef3f2] dark:bg-[#331818] p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#912018] dark:text-[#ffb4ab]">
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
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b42318] hover:bg-[#912018] text-white text-xs font-semibold"
                    >
                      Oui, supprimer définitivement
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs text-[#4b677d] dark:text-[#9dbdd2]"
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
