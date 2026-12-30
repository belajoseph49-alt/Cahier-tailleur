import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Delete,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { ManualSessionUser } from '../lib/firebase';
import { apiFetch, isNativeCapacitorApp } from '../lib/apiBase';
import { normalizeAgentCode } from '../utils/agentCompensation';
import { t, type Lang } from '../utils/tailor';
import { ts } from '../utils/i18nScreens';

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
  initialReferralCode?: string;
  showWorkshopWhatsApp?: boolean;
  borderless?: boolean;
  /** When false, emphasizes sign-up (Google / e-mail code) and keeps PIN behind a subtle "Déjà inscrit ?" toggle. */
  isReturningUser?: boolean;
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
        <span className="block text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
          {label}
        </span>
      )}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3 max-w-[296px]" dir="ltr">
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
            className="h-14 w-full rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-center text-2xl font-bold font-mono-num text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:bg-white dark:focus:bg-[#131916] focus:border-[#14382c] focus:ring-2 focus:ring-[#14382c]/20 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25 transition-all disabled:opacity-50"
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
  initialReferralCode = '',
  showWorkshopWhatsApp = true,
  borderless = false,
  isReturningUser = true,
}: ManualAuthCardProps) {
  const nativeApk = isNativeCapacitorApp();
  // Always keep Code PIN visible so tailors reinstalling or updating the APK can reconnect immediately.
  const [pinRevealed, setPinRevealed] = useState(true);
  const [mode, setMode] = useState<AuthMode>(
    nativeApk ? 'pin' : isReturningUser ? defaultMode : defaultMode,
  );
  useEffect(() => {
    if (isReturningUser || nativeApk) {
      setPinRevealed(true);
    }
  }, [isReturningUser, nativeApk]);
  const [email, setEmail] = useState(initialEmail);
  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  const [referralCode, setReferralCode] = useState(() => {
    const cleanInit = normalizeAgentCode(initialReferralCode);
    if (cleanInit) return cleanInit;
    try {
      return normalizeAgentCode(localStorage.getItem('ct_referral_agent_code') || '');
    } catch {
      return '';
    }
  });

  useEffect(() => {
    const cleanInit = normalizeAgentCode(initialReferralCode);
    if (cleanInit) {
      setReferralCode(cleanInit);
      try {
        localStorage.setItem('ct_referral_agent_code', cleanInit);
      } catch {
        // ignore
      }
    }
  }, [initialReferralCode]);

  const updateReferralCode = (raw: string) => {
    const clean = normalizeAgentCode(raw);
    setReferralCode(clean);
    try {
      if (clean) localStorage.setItem('ct_referral_agent_code', clean);
      else localStorage.removeItem('ct_referral_agent_code');
    } catch {
      // ignore
    }
  };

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
  const [showKeypad, setShowKeypad] = useState(false);
  const [showPinReferral, setShowPinReferral] = useState(Boolean(referralCode));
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
      setError(ts(lang, 'authNeedEmailErr'));
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError(ts(lang, 'pin4DigitsErr'));
      return;
    }
    setBusy(true);
    try {
      const cleanRef = normalizeAgentCode(referralCode);
      const res = await apiFetch('/api/auth/login-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          pin,
          ...(cleanRef ? { referralCode: cleanRef } : {}),
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? ((await res.json().catch(() => ({}))) as {
            token?: string;
            user?: ManualSessionUser;
            error?: string;
          })
        : {};
      if (!res.ok || !body.token || !body.user) {
        if (!contentType.includes('application/json') || res.status === 404 || res.status >= 502) {
          setError(ts(lang, 'authServerUnavailableErr'));
        } else {
          setError(body.error || ts(lang, 'networkError'));
        }
        return;
      }
      await onManualSession(body.token, body.user);
    } catch {
      setError(ts(lang, 'networkError'));
    } finally {
      setBusy(false);
    }
  };

  const handleRequestCode = async () => {
    resetMessages();
    if (!email.trim()) {
      setError(ts(lang, 'authNeedEmailErr'));
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          purpose: setPinOnCodeLogin ? 'pin_reset' : 'login',
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? ((await res.json().catch(() => ({}))) as {
            delivery?: 'email' | 'manual_required';
            message?: string;
            error?: string;
          })
        : {};
      if (!res.ok || !contentType.includes('application/json')) {
        if (!contentType.includes('application/json') || res.status === 404 || res.status >= 502) {
          setError(ts(lang, 'authServerUnavailableErr'));
        } else {
          setError(body.error || ts(lang, 'networkError'));
        }
        return;
      }
      setCodeRequested(true);
      setInfo(body.message || ts(lang, 'authNeedCode6Err'));
    } catch {
      setError(ts(lang, 'networkError'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!acceptedTerms) {
      setError(ts(lang, 'authAcceptTermsErr'));
      return;
    }
    if (!email.trim()) {
      setError(ts(lang, 'authNeedEmailErr'));
      return;
    }
    if (!/^\d{6}$/.test(authCode.trim())) {
      setError(ts(lang, 'authNeedCode6Err'));
      return;
    }
    if (setPinOnCodeLogin && !/^\d{4}$/.test(newPinAfterCode)) {
      setError(ts(lang, 'pin4DigitsErr'));
      return;
    }
    setBusy(true);
    try {
      const cleanRef = normalizeAgentCode(referralCode);
      const cleanWhatsApp = signupWhatsApp.trim();
      if (cleanWhatsApp) {
        try {
          localStorage.setItem('ct_pending_signup_whatsapp', cleanWhatsApp);
        } catch {
          // ignore
        }
      }
      const res = await apiFetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: authCode.trim(),
          ...(cleanWhatsApp ? { atelierPhone: cleanWhatsApp } : {}),
          ...(setPinOnCodeLogin ? { newPin: newPinAfterCode } : {}),
          ...(cleanRef ? { referralCode: cleanRef } : {}),
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? ((await res.json().catch(() => ({}))) as {
            token?: string;
            user?: ManualSessionUser;
            pinUpdated?: boolean;
            error?: string;
          })
        : {};
      if (!res.ok || !body.token || !body.user) {
        if (!contentType.includes('application/json') || res.status === 404 || res.status >= 502) {
          setError(ts(lang, 'authServerUnavailableErr'));
        } else {
          setError(body.error || ts(lang, 'authNeedCode6Err'));
        }
        return;
      }
      await onManualSession(body.token, body.user, Boolean(body.pinUpdated));
    } catch {
      setError(ts(lang, 'networkError'));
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

  const referralInputBlock = showWorkshopWhatsApp ? (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
        {ts(lang, 'authAgentCodeOpt')}
      </span>
      <div className="relative">
        <Tag
          className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={referralCode}
          onChange={(e) => updateReferralCode(e.target.value)}
          placeholder="AG-MARC01"
          className="w-full min-h-[44px] ps-10 pe-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-mono-num uppercase text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:border-[#a87e34] focus:ring-2 focus:ring-[#a87e34]/25 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25"
        />
      </div>
    </label>
  ) : null;

  return (
    <div
      className={`${
        borderless
          ? 'bg-transparent'
          : 'rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] shadow-sm'
      } ${borderless ? 'p-0' : compact ? 'p-5' : 'p-6 sm:p-8'} space-y-5`}
    >
      {(title || subtitle) && (
        <div className="space-y-1.5 pe-10">
          {title && (
            <h2 className="text-[22px] sm:text-[26px] leading-tight font-bold font-display tracking-tight text-[#17221e] dark:text-[#f1f4f2]">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm text-[#4e5953] dark:text-[#a9b5ae] leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Clean non-overlapping segmented auth method selector */}
      <div
        role="tablist"
        aria-label={ts(lang, 'authMethodAria')}
        className={`grid ${pinRevealed ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 p-1.5 rounded-2xl bg-[#eef2ef] dark:bg-[#0d1310] border border-[#dce3de] dark:border-[#232d28]`}
      >
        {pinRevealed && (
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pin'}
            onClick={() => {
              setMode('pin');
              resetMessages();
            }}
            className={`min-w-0 min-h-[48px] sm:min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs sm:text-[13px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-all overflow-hidden cursor-pointer ${
              mode === 'pin'
                ? 'bg-white dark:bg-[#1a241f] text-[#0e2a21] dark:text-[#f0c954] shadow-sm border border-[#cfe0d7] dark:border-[#395246]'
                : 'border border-transparent text-[#4e5953] dark:text-[#a9b5ae] hover:text-[#17221e] dark:hover:text-[#f1f4f2] hover:bg-white/50 dark:hover:bg-white/[0.04]'
            }`}
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span className="truncate leading-none sm:hidden">PIN</span>
            <span className="hidden sm:inline truncate leading-none">{ts(lang, 'authCodePin')}</span>
          </button>
        )}

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'google'}
          onClick={() => {
            setMode('google');
            resetMessages();
          }}
          className={`min-w-0 min-h-[48px] sm:min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs sm:text-[13px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-all overflow-hidden cursor-pointer ${
            mode === 'google'
              ? 'bg-white dark:bg-[#1a241f] text-[#0e2a21] dark:text-[#f0c954] shadow-sm border border-[#cfe0d7] dark:border-[#395246]'
              : 'border border-transparent text-[#4e5953] dark:text-[#a9b5ae] hover:text-[#17221e] dark:hover:text-[#f1f4f2] hover:bg-white/50 dark:hover:bg-white/[0.04]'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          <span className="truncate leading-none">Google</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'code'}
          onClick={() => {
            setMode('code');
            resetMessages();
          }}
          className={`min-w-0 min-h-[48px] sm:min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs sm:text-[13px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-all overflow-hidden cursor-pointer ${
            mode === 'code'
              ? 'bg-white dark:bg-[#1a241f] text-[#0e2a21] dark:text-[#f0c954] shadow-sm border border-[#cfe0d7] dark:border-[#395246]'
              : 'border border-transparent text-[#4e5953] dark:text-[#a9b5ae] hover:text-[#17221e] dark:hover:text-[#f1f4f2] hover:bg-white/50 dark:hover:bg-white/[0.04]'
          }`}
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          <span className="truncate leading-none sm:hidden">{ts(lang, 'authEmailShort')}</span>
          <span className="hidden sm:inline truncate leading-none">{ts(lang, 'authCodeEmail')}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-3.5 py-2.5 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]"
        >
          {error}
        </div>
      )}

      {info && (
        <div
          role="status"
          className="rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] px-3.5 py-2.5 text-sm text-[#17221e] dark:text-[#f1f4f2] leading-relaxed"
        >
          {info}
        </div>
      )}

      {mode === 'pin' && (
        <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
              {ts(lang, 'authEmailOrEmpLabel')}
            </span>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-[#6c7770] dark:text-[#89988f] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                placeholder="monatelier@gmail.com / kofi.atelier"
                className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:border-[#a87e34] focus:ring-2 focus:ring-[#a87e34]/25 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25"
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
              label={ts(lang, 'authPin4Label')}
              idPrefix="login-pin"
            />
            <button
              type="button"
              onClick={() => setShowKeypad((v) => !v)}
              className="text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:underline whitespace-nowrap pb-2"
            >
              {showKeypad ? ts(lang, 'authHideKeypad') : ts(lang, 'authTouchKeypad')}
            </button>
          </div>

          {showKeypad && (
            <div
              dir="ltr"
              className="grid grid-cols-3 gap-2 max-w-[260px] pt-1"
              aria-label={ts(lang, 'authTouchKeypad')}
            >
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => pushKeypadDigit(d)}
                  className="h-11 rounded-xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#faf7f2] dark:bg-[#0d1310] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722] text-base font-semibold font-mono-num text-[#17221e] dark:text-[#f1f4f2] transition-colors active:scale-[0.98]"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-11 rounded-xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#faf7f2] dark:bg-[#0d1310] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722] text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] transition-colors"
              >
                {ts(lang, 'authClearBtn')}
              </button>
              <button
                type="button"
                onClick={() => pushKeypadDigit('0')}
                className="h-11 rounded-xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#faf7f2] dark:bg-[#0d1310] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722] text-base font-semibold font-mono-num text-[#17221e] dark:text-[#f1f4f2] transition-colors active:scale-[0.98]"
              >
                0
              </button>
              <button
                type="button"
                onClick={popKeypadDigit}
                aria-label={ts(lang, 'delete')}
                className="h-11 rounded-xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#faf7f2] dark:bg-[#0d1310] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722] flex items-center justify-center text-[#4e5953] dark:text-[#a9b5ae] transition-colors"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>
          )}

          {showWorkshopWhatsApp && (
            <div>
              {showPinReferral ? (
                referralInputBlock
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPinReferral(true)}
                  className="text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae] hover:text-[#8c641c] dark:hover:text-[#d8b268] hover:underline"
                >
                  {ts(lang, 'authHaveReferral')}
                </button>
              )}
            </div>
          )}

          <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <span>{busy ? ts(lang, 'verifying') : ts(lang, 'authSignInBtn')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('code');
                setSetPinOnCodeLogin(true);
                resetMessages();
              }}
              className="text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:underline whitespace-nowrap"
            >
              {ts(lang, 'authForgotPin')}
            </button>
          </div>
        </form>
      )}

      {mode === 'code' && (
        <form onSubmit={(e) => void handleVerifyCode(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
              {ts(lang, 'authAccountEmailLabel')}
            </span>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail
                  className="w-4 h-4 text-[#6c7770] dark:text-[#89988f] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:border-[#a87e34] focus:ring-2 focus:ring-[#a87e34]/25 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRequestCode()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs sm:text-sm font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#2d2618] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
              >
                {codeRequested ? ts(lang, 'authResendCode') : ts(lang, 'authRequestCode')}
              </button>
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
              {ts(lang, 'authCode6Label')}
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
              className="w-full max-w-[220px] min-h-[48px] px-4 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-center text-xl font-bold font-mono-num tracking-[0.35em] text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:border-[#a87e34] focus:ring-2 focus:ring-[#a87e34]/25 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25"
            />
          </label>

          <label className="flex items-center gap-2.5 text-sm text-[#4e5953] dark:text-[#a9b5ae] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={setPinOnCodeLogin}
              onChange={(e) => setSetPinOnCodeLogin(e.target.checked)}
              className="w-4 h-4 rounded border-[#e9e3d7] accent-[#14382c] dark:accent-[#d8b268]"
            />
            <span>{ts(lang, 'authSetPinCheck')}</span>
          </label>

          {setPinOnCodeLogin && (
            <PinDigitsInput
              value={newPinAfterCode}
              onChange={setNewPinAfterCode}
              label={ts(lang, 'newPinLabel')}
              idPrefix="reset-pin"
            />
          )}

          {showWorkshopWhatsApp && (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-end gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
                  {ts(lang, 'authWorkshopWaLabel')}
                </span>
                <div className="relative">
                  <MessageCircle
                    className="w-4 h-4 text-[#14382c] dark:text-[#36c18b] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                    className="w-full min-h-[44px] ps-10 pe-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:border-[#a87e34] focus:ring-2 focus:ring-[#a87e34]/25 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25"
                  />
                </div>
              </label>
              {referralInputBlock}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{busy ? ts(lang, 'verifying') : ts(lang, 'validateCodeBtn')}</span>
          </button>
        </form>
      )}

      {mode === 'google' && (
        <div className="space-y-4">
          {nativeApk ? (
            <div className="rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] px-3.5 py-3 space-y-3">
              <p className="text-sm text-[#17221e] dark:text-[#f1f4f2] leading-relaxed">
                {ts(lang, 'authApkGoogleHint')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('pin');
                    resetMessages();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{ts(lang, 'authCodePin')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('code');
                    resetMessages();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-[#17221e] dark:text-[#f1f4f2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{ts(lang, 'authCodeEmail')}</span>
                </button>
              </div>
            </div>
          ) : showWorkshopWhatsApp ? (
            // L'invitation à s'inscrire ne concerne pas la connexion administrateur.
            <p className="text-sm text-[#4e5953] dark:text-[#a9b5ae] leading-relaxed">
              {ts(lang, 'authGoogleDesc')}
            </p>
          ) : null}
          {showWorkshopWhatsApp && !nativeApk && (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-end gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
                  {ts(lang, 'authWorkshopWaLabel')}
                </span>
                <div className="relative">
                  <MessageCircle
                    className="w-4 h-4 text-[#14382c] dark:text-[#36c18b] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                    className="w-full min-h-[44px] ps-10 pe-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:border-[#a87e34] focus:ring-2 focus:ring-[#a87e34]/25 dark:focus:border-[#d8b268] dark:focus:ring-[#d8b268]/25"
                  />
                </div>
              </label>
              {referralInputBlock}
            </div>
          )}
          {!nativeApk && (
            <button
              type="button"
              onClick={() => {
                resetMessages();
                if (!acceptedTerms) {
                  setError(ts(lang, 'authAcceptTermsErr'));
                  return;
                }
                if (signupWhatsApp.trim()) {
                  try {
                    localStorage.setItem('ct_pending_signup_whatsapp', signupWhatsApp.trim());
                  } catch {
                    // ignore
                  }
                }
                const cleanRef = normalizeAgentCode(referralCode);
                if (cleanRef) {
                  try {
                    localStorage.setItem('ct_referral_agent_code', cleanRef);
                  } catch {
                    // ignore
                  }
                }
                void onGoogleSignIn().catch((cause: { code?: string } | null) => {
                  const code = cause?.code ? ` (${cause.code})` : '';
                  setError(`${ts(lang, 'authGoogleFailedErr')}${code}`);
                });
              }}
              className="w-full min-h-[48px] px-6 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-white hover:bg-[#f6f8f6] dark:bg-[#19211d] dark:hover:bg-[#212b26] text-[#17221e] dark:text-[#f1f4f2] text-sm font-semibold flex items-center justify-center gap-2.5 shadow-xs transition-all whitespace-nowrap cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>{t(lang, 'Connexion Google')}</span>
            </button>
          )}
        </div>
      )}

      {/* Subtle link for already-registered users on a new device */}
      {!pinRevealed && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => {
              setPinRevealed(true);
              setMode('pin');
              resetMessages();
            }}
            className="text-xs font-semibold text-[#14382c] dark:text-[#d8b268] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{ts(lang, 'authAlreadyPinLink')}</span>
          </button>
        </div>
      )}

      {/* Privacy Policy & Terms validation at registration/sign-in */}
      <div className="pt-3 border-t border-[#efeae0] dark:border-[#1e2722]">
        <label className="flex items-start gap-2.5 text-xs text-[#5b665f] dark:text-[#a9b5ae] cursor-pointer leading-relaxed">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (e.target.checked && error) setError(null);
            }}
            className="mt-0.5 w-4 h-4 rounded border-[#e9e3d7] accent-[#14382c] dark:accent-[#d8b268] shrink-0"
          />
          <span>
            {ts(lang, 'authAcceptTermsPrefix')}{' '}
            {onOpenPrivacy ? (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="font-semibold text-[#8c641c] dark:text-[#d8b268] hover:underline"
              >
                {ts(lang, 'authPrivacyLinkText')}
              </button>
            ) : (
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#8c641c] dark:text-[#d8b268] hover:underline"
              >
                {ts(lang, 'authPrivacyLinkText')}
              </a>
            )}
            .
          </span>
        </label>
      </div>
    </div>
  );
}
