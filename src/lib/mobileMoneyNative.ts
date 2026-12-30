import { Capacitor, registerPlugin,type PluginListenerHandle } from '@capacitor/core';

export interface NativeSmsMessage {
  sender: string;
  body: string;
  timestamp: number;
}

interface MobileMoneySmsPluginInterface {
  checkPermissions(): Promise<{ sms: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' }>;
  requestPermissions(): Promise<{ sms: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' }>;
  startListening(): Promise<{ listening: boolean }>;
  stopListening(): Promise<{ listening: boolean }>;
  readRecentPaymentSms(options?: {
    limit?: number;
    sinceMs?: number;
  }): Promise<{ messages: NativeSmsMessage[] }>;
  addListener(
    eventName: 'smsReceived',
    listenerFunc: (sms: NativeSmsMessage) => void,
  ): Promise<PluginListenerHandle>;
}

const MobileMoneySms = registerPlugin<MobileMoneySmsPluginInterface>('MobileMoneySms');

// Android refuses to install a downloaded APK that asks for SMS access, so the public
// app does not declare it: payment messages are pasted by hand instead.
const SMS_READING_IN_BUILD = false;

export function isNativeAndroidSmsSupported(): boolean {
  return SMS_READING_IN_BUILD && Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function ensureNativeSmsPermission(): Promise<boolean> {
  if (!isNativeAndroidSmsSupported()) return false;
  try {
    const current = await MobileMoneySms.checkPermissions();
    if (current.sms === 'granted') return true;
    const requested = await MobileMoneySms.requestPermissions();
    return requested.sms === 'granted';
  } catch {
    return false;
  }
}

export async function readRecentNativePaymentSms(
  options: { limit?: number; sinceMs?: number } = {},
): Promise<NativeSmsMessage[]> {
  if (!isNativeAndroidSmsSupported()) return [];
  const granted = await ensureNativeSmsPermission();
  if (!granted) {
    throw new Error('Autorisation SMS refusée sur ce téléphone.');
  }
  const res = await MobileMoneySms.readRecentPaymentSms({
    limit: options.limit ?? 20,
    sinceMs: options.sinceMs ?? Date.now() - 72 * 60 * 60 * 1000,
  });
  return Array.isArray(res.messages) ? res.messages : [];
}

export async function startNativeSmsRelayListener(
  onSms: (sms: NativeSmsMessage) => void,
): Promise<() => Promise<void>> {
  if (!isNativeAndroidSmsSupported()) {
    return async () => {};
  }
  const granted = await ensureNativeSmsPermission();
  if (!granted) {
    throw new Error('Autorisation SMS refusée sur ce téléphone.');
  }
  const handle = await MobileMoneySms.addListener('smsReceived', (sms) => {
    if (sms && typeof sms.body === 'string' && sms.body.trim()) {
      onSms(sms);
    }
  });
  await MobileMoneySms.startListening();

  return async () => {
    try {
      await handle.remove();
    } catch {
      // ignore
    }
    try {
      await MobileMoneySms.stopListening();
    } catch {
      // ignore
    }
  };
}
