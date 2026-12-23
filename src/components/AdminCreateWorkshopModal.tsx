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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071824]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workshop-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#d4e3ee] dark:border-[#24445a] bg-white dark:bg-[#0f2433] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eef6fc] dark:bg-[#0b1b26] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2]">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="create-workshop-title"
                className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]"
              >
                Créer un nouvel atelier
              </h3>
              <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                Créez un compte prêt à l’emploi avec PIN et formule.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-9 h-9 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1a364a] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                Nom de l’atelier *
              </span>
              <input
                type="text"
                required
                value={atelierName}
                onChange={(e) => setAtelierName(e.target.value)}
                placeholder="Ex. Couture La Grâce"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                Adresse e-mail de connexion *
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="atelier@gmail.com"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                Téléphone WhatsApp
              </span>
              <input
                type="tel"
                value={atelierPhone}
                onChange={(e) => setAtelierPhone(e.target.value)}
                placeholder="+237 6XX XX XX XX"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                Code PIN initial (4 chiffres)
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Optionnel"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num tracking-[0.2em] text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                Formule initiale
              </span>
              <select
                value={initialPlan}
                onChange={(e) =>
                  setInitialPlan(e.target.value as 'trial' | SubscriptionPlanId)
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              >
                <option value="trial">Essai gratuit (7 jours)</option>
                <option value="1m">Abonnement 1 mois</option>
                <option value="6m">Abonnement 6 mois</option>
                <option value="1y">Abonnement 1 an</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                Langue
              </span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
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
            <p className="text-xs font-medium text-[#b42318] dark:text-[#ffb4ab]">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1a364a]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold disabled:opacity-50"
            >
              {busy ? 'Création...' : 'Créer l’atelier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
