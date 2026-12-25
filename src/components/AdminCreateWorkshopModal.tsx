import React, { useState } from 'react';
import { Store, X } from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  validateAdminEmail,
  type SubscriptionPlanId,
} from '../utils/tailor';

interface AdminCreateWorkshopModalProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onCreate: (input: {
    email: string;
    atelierName: string;
    atelierPhone: string;
    lang: string;
    pin: string;
    initialPlan: 'trial' | SubscriptionPlanId;
  }) => Promise<boolean>;
}

export function AdminCreateWorkshopModal({
  open,
  busy,
  onClose,
  onCreate,
}: AdminCreateWorkshopModalProps) {
  const [email, setEmail] = useState('');
  const [atelierName, setAtelierName] = useState('');
  const [atelierPhone, setAtelierPhone] = useState('');
  const [lang, setLang] = useState('fr');
  const [pin, setPin] = useState('');
  const [initialPlan, setInitialPlan] = useState<'trial' | SubscriptionPlanId>('trial');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateAdminEmail(email, 'fr');
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (!atelierName.trim()) {
      setError('Indiquez le nom de l’atelier.');
      return;
    }
    if (pin && !/^\d{4}$/.test(pin)) {
      setError('Le code PIN doit contenir exactement 4 chiffres.');
      return;
    }
    setError(null);
    const ok = await onCreate({
      email: email.trim(),
      atelierName: atelierName.trim(),
      atelierPhone: atelierPhone.trim(),
      lang,
      pin,
      initialPlan,
    });
    if (ok) {
      setEmail('');
      setAtelierName('');
      setAtelierPhone('');
      setLang('fr');
      setPin('');
      setInitialPlan('trial');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0f0d]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workshop-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#8c641c] dark:text-[#d8b268]">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="create-workshop-title"
                className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2]"
              >
                Créer un nouvel atelier
              </h3>
              <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                Créez un compte prêt à l’emploi avec PIN et formule.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-9 h-9 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Nom de l’atelier *
              </span>
              <input
                type="text"
                required
                value={atelierName}
                onChange={(e) => setAtelierName(e.target.value)}
                placeholder="Ex. Couture La Grâce"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              />
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Adresse e-mail de connexion *
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="atelier@gmail.com"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Téléphone WhatsApp
              </span>
              <input
                type="tel"
                value={atelierPhone}
                onChange={(e) => setAtelierPhone(e.target.value)}
                placeholder="+237 6XX XX XX XX"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Code PIN initial (4 chiffres)
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Optionnel"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num tracking-[0.2em] text-[#101613] dark:text-[#f1f4f2]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Formule initiale
              </span>
              <select
                value={initialPlan}
                onChange={(e) =>
                  setInitialPlan(e.target.value as 'trial' | SubscriptionPlanId)
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              >
                <option value="trial">Essai gratuit (1 mois · 30 jours)</option>
                <option value="1m">Abonnement 1 mois (4 900 F)</option>
                <option value="1y">Abonnement 1 an (50 000 F)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Langue
              </span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#b92b27] dark:text-[#f27c75]">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-sm font-medium text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-50 transition-colors"
            >
              {busy ? 'Création...' : 'Créer l’atelier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
