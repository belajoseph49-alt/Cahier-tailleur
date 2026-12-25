import React, { useState } from 'react';
import { Check, KeyRound, ShieldCheck } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { PinDigitsInput } from './ManualAuthCard';
import { ts, tsf } from '../utils/i18nScreens';
import type { Lang } from '../utils/tailor';

interface PinSettingsSectionProps {
  lang?: Lang;
  hasPin: boolean;
  pinUpdatedAt: string | null;
  authMethod: 'firebase' | 'pin' | 'code';
  userEmail: string;
  onPinUpdated: (pinUpdatedAt: string) => void;
  onFeedback?: (msg: string, isError?: boolean) => void;
}

export function PinSettingsSection({
  lang = 'fr',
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
      setError(ts(lang, 'pinOldReqErr'));
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setError(ts(lang, 'pin4DigitsErr'));
      return;
    }
    if (newPin !== confirmPin) {
      setError(ts(lang, 'pinMismatchErr'));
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
        setError(body.error || ts(lang, 'pinSaveErr'));
        return;
      }
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setSavedNotice(true);
      onPinUpdated(body.pinUpdatedAt || new Date().toISOString());
      onFeedback?.(ts(lang, 'pinSavedToast'));
    } catch {
      setError(ts(lang, 'networkError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
            <span>{ts(lang, 'pinTitle')}</span>
          </h3>
          <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae] leading-relaxed">
            {tsf(lang, 'pinDesc', { email: userEmail })}
          </p>
        </div>

        <span
          className={`text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
            hasPin
              ? 'text-[#0f5c46] dark:text-[#36c18b]'
              : 'text-[#9e6e1d] dark:text-[#dfb55b]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {hasPin
              ? pinUpdatedAt
                ? `${ts(lang, 'pinEnabled')} · ${new Date(pinUpdatedAt).toLocaleDateString()}`
                : ts(lang, 'pinEnabled')
              : ts(lang, 'pinNotSet')}
          </span>
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-3.5 py-2.5 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] px-3.5 py-2.5 text-sm font-medium text-[#0f5c46] dark:text-[#36c18b] flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>{ts(lang, 'pinSavedBanner')}</span>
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
            label={ts(lang, 'oldPinLabel')}
            idPrefix="curr-pin"
          />
        )}
        <PinDigitsInput
          value={newPin}
          onChange={(v) => {
            setNewPin(v);
            setSavedNotice(false);
          }}
          label={hasPin ? ts(lang, 'newPinLabel') : ts(lang, 'choosePinLabel')}
          idPrefix="new-pin"
        />
        <PinDigitsInput
          value={confirmPin}
          onChange={(v) => {
            setConfirmPin(v);
            setSavedNotice(false);
          }}
          label={ts(lang, 'confirmPinLabel')}
          idPrefix="conf-pin"
        />
      </div>

      <div className="pt-1 flex justify-start">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {saving
            ? ts(lang, 'saving')
            : hasPin
              ? ts(lang, 'updatePinBtn')
              : ts(lang, 'enablePinBtn')}
        </button>
      </div>
    </form>
  );
}
