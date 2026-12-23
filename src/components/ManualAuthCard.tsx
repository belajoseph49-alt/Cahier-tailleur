import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Delete,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import type { ManualSessionUser } from '../lib/firebase';
import { t, type Lang } from '../utils/tailor';

type AuthMode = 'pin' | 'code' | 'google';

interface ManualAuthCardProps {
  lang: Lang;
  title?: string;
  subtitle?: string;
  defaultMode?: AuthMode;
  onGoogleSignIn: () => Promise<void>;
  onManualSession: (token: string, user: ManualSessionUser, pinUpdated?: boolean) => Promise<void>;
  onOpenPrivacy?: () => void;
  compact?: boolean;
  initialEmail?: string;
}

export function PinDigitsInput({
  value,
  onChange,
  label,
  autoFocus = false,
  disabled = false,
  idPrefix = 'pin',
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  idPrefix?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(4, '').slice(0, 4).split('');

  const handleDigit = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = value.slice(0, idx) + value.slice(idx + 1);
      onChange(next.slice(0, 4));
      return;
    }
    if (clean.length > 1) {
      const merged = (value.slice(0, idx) + clean).slice(0, 4);
      onChange(merged);
      const focusIdx = Math.min(3, merged.length);
      refs.current[focusIdx]?.focus();
      return;
    }
    const chars = value.padEnd(4, ' ').split('');
    chars[idx] = clean;
    const next = chars.join('').replace(/\s/g, '').slice(0, 4);
    onChange(next);
    if (idx < 3) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx]?.trim() && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 3) {
      refs.current[idx + 1]?.focus();
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <span className="block text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
          {label}
        </span>
      )}
      <div className="grid grid-cols-4 gap-2.5 max-w-[260px]" dir="ltr">
        {[0, 1, 2, 3].map((idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            id={`${idPrefix}-${idx}`}
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            autoFocus={autoFocus && idx === 0}
            disabled={disabled}
            value={digits[idx]?.trim() || ''}
            aria-label={`Chiffre ${idx + 1}`}
            onChange={(e) => handleDigit(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className="h-14 w-full rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-center text-2xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:border-[#0b6fa8] focus:ring-2 focus:ring-[#0b6fa8]/25 dark:focus:border-[#7cc9f2] dark:focus:ring-[#7cc9f2]/25 transition-colors disabled:opacity-50"
          />
        ))}
      </div>
    </div>
  );
}

export function ManualAuthCard({
  lang,
  title,
  subtitle,
  defaultMode = 'pin',
  onGoogleSignIn,
  onManualSession,
  onOpenPrivacy,
  compact = false,
  initialEmail = '',
}: ManualAuthCardProps) {
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [email, setEmail] = useState(initialEmail);
  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);
  const [pin, setPin] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [signupWhatsApp, setSignupWhatsApp] = useState(() => {
    try {
      return localStorage.getItem('ct_pending_signup_whatsapp') || '';
    } catch {
      return '';
    }
  });
  const [newPinAfterCode, setNewPinAfterCode] = useState('');
  const [setPinOnCodeLogin, setSetPinOnCodeLogin] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [showKeypad, setShowKeypad] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [codeRequested, setCodeRequested] = useState(false);

  const resetMessages = () => {
    setError(null);
    setInfo(null);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!email.trim()) {
      setError('Saisissez votre adresse e-mail ou identifiant employé.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Saisissez votre code PIN à 4 chiffres.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), pin }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: ManualSessionUser;
        error?: string;
      };
      if (!res.ok || !body.token || !body.user) {
        setError(body.error || 'Connexion impossible.');
        return;
      }
      await onManualSession(body.token, body.user);
    } catch {
      setError('Erreur réseau. Vérifiez votre connexion.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestCode = async () => {
    resetMessages();
    if (!email.trim()) {
      setError('Saisissez d’abord votre adresse e-mail.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          purpose: setPinOnCodeLogin ? 'pin_reset' : 'login',
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        delivery?: 'email' | 'manual_required';
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(body.error || 'Impossible de demander un code.');
        return;
      }
      setCodeRequested(true);
      setInfo(
        body.message ||
          'Saisissez le code à 6 chiffres reçu par e-mail ou fourni par l’administrateur.',
      );
    } catch {
      setError('Erreur réseau. Vérifiez votre connexion.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!acceptedTerms) {
      setError('Veuillez accepter la politique de confidentialité et les conditions d’utilisation.');
      return;
    }
    if (!email.trim()) {
      setError('Saisissez votre adresse e-mail.');
      return;
    }
    if (!/^\d{6}$/.test(authCode.trim())) {
      setError('Saisissez le code à 6 chiffres.');
      return;
    }
    if (setPinOnCodeLogin && !/^\d{4}$/.test(newPinAfterCode)) {
      setError('Choisissez un nouveau code PIN à 4 chiffres.');
      return;
    }
    setBusy(true);
    try {
      let referralCode = '';
      try {
        referralCode = localStorage.getItem('ct_referral_agent_code') || '';
      } catch {
        referralCode = '';
      }
      const cleanWhatsApp = signupWhatsApp.trim();
      if (cleanWhatsApp) {
        try {
          localStorage.setItem('ct_pending_signup_whatsapp', cleanWhatsApp);
        } catch {
          // ignore
        }
      }
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: authCode.trim(),
          ...(cleanWhatsApp ? { atelierPhone: cleanWhatsApp } : {}),
          ...(setPinOnCodeLogin ? { newPin: newPinAfterCode } : {}),
          ...(referralCode ? { referralCode } : {}),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: ManualSessionUser;
        pinUpdated?: boolean;
        error?: string;
      };
      if (!res.ok || !body.token || !body.user) {
        setError(body.error || 'Code invalide.');
        return;
      }
      await onManualSession(body.token, body.user, Boolean(body.pinUpdated));
    } catch {
      setError('Erreur réseau. Vérifiez votre connexion.');
    } finally {
      setBusy(false);
    }
  };

  const pushKeypadDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setPin((prev) => (prev + digit).slice(0, 4));
    if (error) setError(null);
  };

  const popKeypadDigit = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div
      className={`rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] ${
        compact ? 'p-5' : 'p-6 sm:p-8'
      } space-y-5`}
    >
      {(title || subtitle) && (
        <div className="space-y-1.5">
          {title && (
            <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Clean segmented auth method selector */}
      <div
        role="tablist"
        aria-label="Méthode de connexion"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#edf4f9] dark:bg-[#0c1d29]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'pin'}
          onClick={() => {
            setMode('pin');
            resetMessages();
          }}
          className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            mode === 'pin'
              ? 'bg-white dark:bg-[#19364a] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
              : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
          }`}
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span className="sm:hidden">Code PIN</span>
          <span className="hidden sm:inline">PIN 4 chiffres</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'code'}
          onClick={() => {
            setMode('code');
            resetMessages();
          }}
          className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            mode === 'code'
              ? 'bg-white dark:bg-[#19364a] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
              : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 shrink-0" />
          <span>Code e-mail</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'google'}
          onClick={() => {
            setMode('google');
            resetMessages();
          }}
          className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            mode === 'google'
              ? 'bg-white dark:bg-[#19364a] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
              : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
          }`}
        >
          <LogIn className="w-3.5 h-3.5 shrink-0" />
          <span>Google</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-3.5 py-2.5 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
        >
          {error}
        </div>
      )}

      {info && (
        <div
          role="status"
          className="rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-[#eef7fd] dark:bg-[#122e42] px-3.5 py-2.5 text-sm text-[#0f2d42] dark:text-[#d7edf9] leading-relaxed"
        >
          {info}
        </div>
      )}

      {mode === 'pin' && (
        <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
              E-mail ou identifiant employé
            </span>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-[#698397] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="monatelier@gmail.com ou kofi.atelier"
                className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:border-[#0b6fa8] focus:ring-2 focus:ring-[#0b6fa8]/25"
              />
            </div>
          </label>

          <div className="flex items-end justify-between gap-3 flex-wrap">
            <PinDigitsInput
              value={pin}
              onChange={(next) => {
                setPin(next);
                if (error) setError(null);
              }}
              label="Code PIN à 4 chiffres"
              idPrefix="login-pin"
            />
            <button
              type="button"
              onClick={() => setShowKeypad((v) => !v)}
              className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline whitespace-nowrap pb-2"
            >
              {showKeypad ? 'Masquer le clavier' : 'Clavier tactile'}
            </button>
          </div>

          {showKeypad && (
            <div
              dir="ltr"
              className="grid grid-cols-3 gap-2 max-w-[260px] pt-1"
              aria-label="Clavier numérique"
            >
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => pushKeypadDigit(d)}
                  className="h-12 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#0c1d29] hover:bg-[#e8f2f9] dark:hover:bg-[#19364a] text-lg font-semibold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] transition-colors active:scale-[0.98]"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-12 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#0c1d29] hover:bg-[#e8f2f9] dark:hover:bg-[#19364a] text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] transition-colors"
              >
                Effacer
              </button>
              <button
                type="button"
                onClick={() => pushKeypadDigit('0')}
                className="h-12 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#0c1d29] hover:bg-[#e8f2f9] dark:hover:bg-[#19364a] text-lg font-semibold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] transition-colors active:scale-[0.98]"
              >
                0
              </button>
              <button
                type="button"
                onClick={popKeypadDigit}
                aria-label="Supprimer le dernier chiffre"
                className="h-12 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#0c1d29] hover:bg-[#e8f2f9] dark:hover:bg-[#19364a] flex items-center justify-center text-[#4b677d] dark:text-[#9dbdd2] transition-colors"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <span>{busy ? 'Vérification...' : 'Se connecter'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('code');
                setSetPinOnCodeLogin(true);
                resetMessages();
              }}
              className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline whitespace-nowrap"
            >
              PIN oublié ? Utiliser un code
            </button>
          </div>
        </form>
      )}

      {mode === 'code' && (
        <form onSubmit={(e) => void handleVerifyCode(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
              Adresse e-mail du compte
            </span>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail
                  className="w-4 h-4 text-[#698397] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="monatelier@gmail.com"
                  className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:border-[#0b6fa8] focus:ring-2 focus:ring-[#0b6fa8]/25"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRequestCode()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-xs sm:text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#19364a] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {codeRequested ? 'Renvoyer un code' : 'Demander un code'}
              </button>
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
              Code d’authentification (6 chiffres)
            </span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              dir="ltr"
              value={authCode}
              onChange={(e) => {
                setAuthCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (error) setError(null);
              }}
              placeholder="000000"
              className="w-full max-w-[220px] min-h-[48px] px-4 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-center text-xl font-bold font-mono-num tracking-[0.35em] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:border-[#0b6fa8] focus:ring-2 focus:ring-[#0b6fa8]/25"
            />
          </label>

          <label className="flex items-center gap-2.5 text-sm text-[#355269] dark:text-[#b6d0e2] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={setPinOnCodeLogin}
              onChange={(e) => setSetPinOnCodeLogin(e.target.checked)}
              className="w-4 h-4 rounded border-[#b9d9ea] text-[#0b6fa8] focus:ring-[#0b6fa8]"
            />
            <span>Définir ou changer mon code PIN à 4 chiffres</span>
          </label>

          {setPinOnCodeLogin && (
            <PinDigitsInput
              value={newPinAfterCode}
              onChange={setNewPinAfterCode}
              label="Nouveau code PIN (4 chiffres)"
              idPrefix="reset-pin"
            />
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
              Numéro WhatsApp de l’atelier (suivi &amp; assistance)
            </span>
            <div className="relative">
              <MessageCircle
                className="w-4 h-4 text-[#067647] dark:text-[#6ce9a6] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="tel"
                inputMode="tel"
                value={signupWhatsApp}
                onChange={(e) => {
                  const val = e.target.value;
                  setSignupWhatsApp(val);
                  try {
                    if (val.trim()) localStorage.setItem('ct_pending_signup_whatsapp', val.trim());
                    else localStorage.removeItem('ct_pending_signup_whatsapp');
                  } catch {
                    // ignore
                  }
                }}
                placeholder="+237 6XX XX XX XX"
                className="w-full min-h-[44px] ps-10 pe-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:border-[#0b6fa8] focus:ring-2 focus:ring-[#0b6fa8]/25"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{busy ? 'Vérification...' : 'Valider le code'}</span>
          </button>
        </form>
      )}

      {mode === 'google' && (
        <div className="space-y-4">
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
            Créez votre compte ou connectez-vous en un clic avec Google.
          </p>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
              Numéro WhatsApp de votre atelier (pour le suivi et les nouveautés)
            </span>
            <div className="relative">
              <MessageCircle
                className="w-4 h-4 text-[#067647] dark:text-[#6ce9a6] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="tel"
                inputMode="tel"
                value={signupWhatsApp}
                onChange={(e) => {
                  const val = e.target.value;
                  setSignupWhatsApp(val);
                  try {
                    if (val.trim()) localStorage.setItem('ct_pending_signup_whatsapp', val.trim());
                    else localStorage.removeItem('ct_pending_signup_whatsapp');
                  } catch {
                    // ignore
                  }
                }}
                placeholder="+237 6XX XX XX XX"
                className="w-full min-h-[44px] ps-10 pe-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:border-[#0b6fa8] focus:ring-2 focus:ring-[#0b6fa8]/25"
              />
            </div>
          </label>
          <button
            type="button"
            onClick={() => {
              if (!acceptedTerms) {
                setError(
                  'Veuillez accepter la politique de confidentialité et les conditions d’utilisation.',
                );
                return;
              }
              if (signupWhatsApp.trim()) {
                try {
                  localStorage.setItem('ct_pending_signup_whatsapp', signupWhatsApp.trim());
                } catch {
                  // ignore
                }
              }
              void onGoogleSignIn();
            }}
            className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            <span>{t(lang, 'Connexion Google')}</span>
          </button>
        </div>
      )}

      {/* Privacy Policy & Terms validation at registration/sign-in */}
      <div className="pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50]">
        <label className="flex items-start gap-2.5 text-xs text-[#4b677d] dark:text-[#9dbdd2] cursor-pointer leading-relaxed">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (e.target.checked && error) setError(null);
            }}
            className="mt-0.5 w-4 h-4 rounded border-[#b9d9ea] text-[#0b6fa8] focus:ring-[#0b6fa8] shrink-0"
          />
          <span>
            J’accepte les conditions d’utilisation et la{' '}
            {onOpenPrivacy ? (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline"
              >
                politique de confidentialité
              </button>
            ) : (
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline"
              >
                politique de confidentialité
              </a>
            )}
            .
          </span>
        </label>
      </div>
    </div>
  );
}
