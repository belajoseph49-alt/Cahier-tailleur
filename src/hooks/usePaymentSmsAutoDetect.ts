import { useEffect, useRef } from 'react';
import {
  isNativeAndroidSmsSupported,
  readRecentNativePaymentSms,
  startNativeSmsRelayListener,
  type NativeSmsMessage,
} from '../lib/mobileMoneyNative';
import {
  selectAutoPaymentSms,
  type MobileMoneyDirection,
  type ParsedMobileMoneySms,
} from '../utils/mobileMoneySms';
import type { PaymentSettings } from '../utils/tailor';

const LOOKBACK_MS = 48 * 60 * 60 * 1000;
const PROCESSED_KEY = 'ct_auto_sms_processed';
const PROCESSED_LIMIT = 100;

function readProcessed(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PROCESSED_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function rememberProcessed(id: string): void {
  try {
    const next = [...readProcessed(), id].slice(-PROCESSED_LIMIT);
    localStorage.setItem(PROCESSED_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the server still refuses a transaction used twice.
  }
}

export interface AutoSmsOptions {
  enabled: boolean;
  /** 'received' on the phone holding the deposit numbers, 'sent' on a tailor's phone. */
  direction: MobileMoneyDirection;
  settings: Pick<PaymentSettings, 'mtnNumber' | 'orangeNumber'>;
  /** Resolves to true once the server has taken the payment into account. */
  submit: (sms: NativeSmsMessage, parsed: ParsedMobileMoneySms) => Promise<boolean>;
}

/** Reads Mobile Money payment messages on Android and submits them without any tap. */
export function usePaymentSmsAutoDetect(options: AutoSmsOptions): void {
  const latest = useRef(options);
  latest.current = options;
  const { enabled, direction } = options;

  useEffect(() => {
    if (!enabled || !isNativeAndroidSmsSupported()) return;
    let cancelled = false;
    let stopListening: (() => Promise<void>) | null = null;
    const inFlight = new Set<string>();
    // One message at a time, so that the first payment is always handled first.
    let queue: Promise<void> = Promise.resolve();

    const handle = (messages: NativeSmsMessage[]) => {
      const picked = selectAutoPaymentSms(messages, direction, latest.current.settings);
      for (const { sms, parsed } of picked) {
        const id = `${parsed.provider}:${parsed.transactionId}`;
        if (inFlight.has(id) || readProcessed().includes(id)) continue;
        inFlight.add(id);
        queue = queue.then(async () => {
          try {
            if (!cancelled && (await latest.current.submit(sms, parsed))) rememberProcessed(id);
          } catch (error) {
            console.error('Automatic payment message failed:', error);
          }
          // The id stays in `inFlight`: a refused message is not retried (nor announced
          // again) until the app is opened anew.
        });
      }
    };

    const scan = async () => {
      handle(await readRecentNativePaymentSms({ limit: 20, sinceMs: Date.now() - LOOKBACK_MS }));
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        scan().catch((error) => console.error('Reading payment messages failed:', error));
      }
    };

    const start = async () => {
      await scan();
      const stop = await startNativeSmsRelayListener((sms) => handle([sms]));
      if (cancelled) await stop();
      else stopListening = stop;
    };

    start().catch((error) => console.error('Automatic payment detection unavailable:', error));
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void stopListening?.();
    };
  }, [enabled, direction]);
}
