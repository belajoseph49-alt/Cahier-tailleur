import React, { useState } from 'react';
import { Check, KeyRound, ShieldCheck } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { PinDigitsInput } from './ManualAuthCard';

interface PinSettingsSectionProps {
  hasPin: boolean;
  pinUpdatedAt: string | null;
  authMethod: 'firebase' | 'pin' | 'code';
  userEmail: string;
  onPinUpdated: (pinUpdatedAt: string) => void;
  onFeedback?: (msg: string, isError?: boolean) => void;
}

export function PinSettingsSection({
  hasPin,
  pinUpdatedAt,
  authMethod,
  userEmail,
  onPinUpdated,
  onFeedback,
}: PinSettingsSectionProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const needsCurrentPin = hasPin && authMethod === 'pin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (needsCurrentPin && !/^\d{4}$/.test(currentPin)) {
      setError('Saisissez votre ancien code PIN à 4 chiffres.');
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setError('Le nouveau code PIN doit contenir exactement 4 chiffres.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('Les deux codes PIN ne correspondent pas.');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch('/api/auth/pin', {
        method: 'PUT',
        body: JSON.stringify({
          newPin,
          ...(needsCurrentPin ? { currentPin } : {}),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        pinUpdatedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(body.error || 'Impossible d’enregistrer le code PIN.');
        return;
      }
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setSavedNotice(true);
      onPinUpdated(body.pinUpdatedAt || new Date().toISOString());
      onFeedback?.('Code PIN à 4 chiffres enregistré.');
    } catch {
      setError('Erreur réseau. Vérifiez votre connexion.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
            <span>Code PIN manuel (4 chiffres)</span>
          </h3>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
            Connectez-vous au compte <span className="font-medium text-[#0f2d42] dark:text-[#e6f4fc]">{userEmail}</span> avec ce code à 4 chiffres.
          </p>
        </div>

        <span
          className={`text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
            hasPin
              ? 'text-[#067647] dark:text-[#6ce9a6]'
              : 'text-[#b54708] dark:text-[#fdb022]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {hasPin
              ? pinUpdatedAt
                ? `Activé · ${new Date(pinUpdatedAt).toLocaleDateString('fr-FR')}`
                : 'Activé'
              : 'Non configuré'}
          </span>
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-3.5 py-2.5 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#a9dfc2] dark:border-[#245940] bg-[#ecfdf3] dark:bg-[#113124] px-3.5 py-2.5 text-sm font-medium text-[#067647] dark:text-[#6ce9a6] flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>Code PIN enregistré. Il fonctionne immédiatement pour votre connexion manuelle.</span>
        </div>
      )}

      <div className="flex flex-wrap gap-6">
        {needsCurrentPin && (
          <PinDigitsInput
            value={currentPin}
            onChange={(v) => {
              setCurrentPin(v);
              setSavedNotice(false);
            }}
            label="Ancien code PIN"
            idPrefix="curr-pin"
          />
        )}
        <PinDigitsInput
          value={newPin}
          onChange={(v) => {
            setNewPin(v);
            setSavedNotice(false);
          }}
          label={hasPin ? 'Nouveau code PIN (4 chiffres)' : 'Choisir un code PIN (4 chiffres)'}
          idPrefix="new-pin"
        />
        <PinDigitsInput
          value={confirmPin}
          onChange={(v) => {
            setConfirmPin(v);
            setSavedNotice(false);
          }}
          label="Confirmer le code PIN"
          idPrefix="conf-pin"
        />
      </div>

      <div className="pt-1 flex justify-start">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {saving
            ? 'Enregistrement...'
            : hasPin
              ? 'Mettre à jour le code PIN'
              : 'Activer mon code PIN'}
        </button>
      </div>
    </form>
  );
}
