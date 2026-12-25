export type SoundKind =
  | 'none'
  | 'tap'
  | 'primary'
  | 'snip'
  | 'coin'
  | 'success'
  | 'pop'
  | 'capture'
  | 'toggle'
  | 'delete'
  | 'expand';

export const SOUND_STORAGE_KEY = 'ct_sound_enabled_v1';

const VALID_SOUNDS = new Set<SoundKind>([
  'none',
  'tap',
  'primary',
  'snip',
  'coin',
  'success',
  'pop',
  'capture',
  'toggle',
  'delete',
  'expand',
]);

export function parseSoundKind(raw: string | null | undefined): SoundKind {
  if (!raw) return 'tap';
  const normalized = raw.trim().toLowerCase() as SoundKind;
  return VALID_SOUNDS.has(normalized) ? normalized : 'tap';
}

export function getHapticPattern(kind: SoundKind): number | number[] | null {
  switch (kind) {
    case 'none':
      return null;
    case 'tap':
    case 'pop':
    case 'expand':
      return 8;
    case 'toggle':
      return 12;
    case 'primary':
    case 'snip':
      return [10, 26, 12];
    case 'coin':
      return [12, 22, 16];
    case 'capture':
      return 18;
    case 'success':
      return [12, 30, 18];
    case 'delete':
      return 16;
  }
}

export interface SoundPreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readSoundEnabled(storage?: SoundPreferenceStorage | null): boolean {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return true;
  try {
    const val = target.getItem(SOUND_STORAGE_KEY);
    if (val === '0' || val === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeSoundEnabled(
  enabled: boolean,
  storage?: SoundPreferenceStorage | null,
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(SOUND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore quota or privacy mode errors
  }
}

let cachedCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let soundEnabledState: boolean | null = null;
let lastSoundAt = 0;
let listenersInstalled = false;
const soundSubscribers = new Set<(enabled: boolean) => void>();

export function isSoundEnabled(): boolean {
  if (soundEnabledState === null) {
    soundEnabledState = readSoundEnabled();
  }
  return soundEnabledState;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabledState = enabled;
  writeSoundEnabled(enabled);
  soundSubscribers.forEach((cb) => cb(enabled));
  if (enabled) {
    playUiSound('toggle', { force: true });
  }
}

export function subscribeSoundEnabled(cb: (enabled: boolean) => void): () => void {
  soundSubscribers.add(cb);
  return () => {
    soundSubscribers.delete(cb);
  };
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!cachedCtx) {
    try {
      cachedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (cachedCtx.state === 'suspended') {
    void cachedCtx.resume().catch(() => {});
  }
  return cachedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.14);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function tone(
  ctx: AudioContext,
  startAt: number,
  duration: number,
  freqStart: number,
  freqEnd: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startAt);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + duration);
  }
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + Math.min(0.008, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.015);
}

function noiseBurst(
  ctx: AudioContext,
  startAt: number,
  duration: number,
  filterFreq: number,
  q: number,
  gainPeak: number,
  filterType: BiquadFilterType = 'bandpass',
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, startAt);
  filter.Q.setValueAtTime(q, startAt);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(startAt);
  src.stop(startAt + duration + 0.01);
}

function triggerHaptics(kind: SoundKind): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const pattern = getHapticPattern(kind);
  if (!pattern) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported vibration API
  }
}

export function playUiSound(kind: SoundKind = 'tap', opts?: { force?: boolean }): void {
  if (kind === 'none') return;
  if (!opts?.force && !isSoundEnabled()) return;

  const nowMs = Date.now();
  // Deduplicate rapid stacked clicks (e.g., component handler + global delegate)
  if (!opts?.force && nowMs - lastSoundAt < 45) return;
  lastSoundAt = nowMs;

  triggerHaptics(kind);

  const ctx = ensureAudioContext();
  if (!ctx) return;

  const t = ctx.currentTime + 0.002;
  switch (kind) {
    case 'tap':
      // Crisp, warm velvet wood-key click
      tone(ctx, t, 0.048, 520, 210, 0.055, 'triangle');
      noiseBurst(ctx, t, 0.018, 2200, 1.4, 0.022, 'bandpass');
      break;

    case 'pop':
      // Airy refined bubble pop
      tone(ctx, t, 0.068, 360, 740, 0.055, 'sine');
      tone(ctx, t + 0.008, 0.04, 720, 920, 0.02, 'triangle');
      break;

    case 'toggle':
      // Precision dual-pitch mechanical switch
      tone(ctx, t, 0.036, 620, 440, 0.05, 'triangle');
      tone(ctx, t + 0.028, 0.052, 880, 980, 0.038, 'sine');
      break;

    case 'primary':
      // Warm atelier chime (emerald/gold feel)
      tone(ctx, t, 0.09, 523.25, 523.25, 0.055, 'triangle');
      tone(ctx, t + 0.032, 0.19, 783.99, 783.99, 0.05, 'sine');
      noiseBurst(ctx, t, 0.014, 2800, 2, 0.015, 'highpass');
      break;

    case 'snip':
      // Crisp metallic double-blade tailor scissors snip
      noiseBurst(ctx, t, 0.032, 4600, 2.8, 0.065, 'bandpass');
      tone(ctx, t, 0.04, 1650, 920, 0.022, 'triangle');
      noiseBurst(ctx, t + 0.058, 0.04, 5400, 3.2, 0.055, 'bandpass');
      tone(ctx, t + 0.058, 0.045, 1980, 1180, 0.018, 'triangle');
      break;

    case 'coin':
      // Subtle brass harmonic clink (refined, never arcade-y)
      tone(ctx, t, 0.24, 1318.5, 1318.5, 0.042, 'sine');
      tone(ctx, t + 0.045, 0.3, 1975.5, 1975.5, 0.038, 'sine');
      tone(ctx, t + 0.045, 0.18, 2637.0, 2637.0, 0.012, 'triangle');
      break;

    case 'success':
      // Elegant ascending atelier chord
      tone(ctx, t, 0.18, 523.25, 523.25, 0.048, 'sine');
      tone(ctx, t + 0.055, 0.22, 659.25, 659.25, 0.048, 'sine');
      tone(ctx, t + 0.11, 0.32, 783.99, 783.99, 0.052, 'sine');
      tone(ctx, t + 0.11, 0.24, 1046.5, 1046.5, 0.018, 'triangle');
      break;

    case 'capture':
      // Precision quiet camera shutter
      noiseBurst(ctx, t, 0.024, 3400, 1.5, 0.075, 'bandpass');
      tone(ctx, t, 0.032, 260, 110, 0.06, 'triangle');
      noiseBurst(ctx, t + 0.042, 0.028, 2400, 1.2, 0.05, 'bandpass');
      break;

    case 'delete':
      // Soft low dampened thud
      tone(ctx, t, 0.11, 210, 88, 0.068, 'triangle');
      noiseBurst(ctx, t, 0.03, 700, 1.0, 0.025, 'lowpass');
      break;

    case 'expand':
      // Airy subtle glide
      tone(ctx, t, 0.085, 340, 560, 0.036, 'sine');
      noiseBurst(ctx, t, 0.035, 1800, 1.1, 0.012, 'bandpass');
      break;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function spawnRipple(target: HTMLElement, clientX: number, clientY: number): void {
  if (prefersReducedMotion()) return;
  const rect = target.getBoundingClientRect();
  if (rect.width < 12 || rect.height < 12) return;

  // Ensure clipping & positioning context only when safe
  const style = window.getComputedStyle(target);
  if (style.position === 'static') {
    target.dataset.fxPosTemp = '1';
    target.style.position = 'relative';
  }
  const size = Math.max(rect.width, rect.height) * 1.45;
  const x = (clientX > 0 ? clientX - rect.left : rect.width / 2) - size / 2;
  const y = (clientY > 0 ? clientY - rect.top : rect.height / 2) - size / 2;

  const ripple = document.createElement('span');
  ripple.className = 'fx-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;

  // Use a dark ink ripple on very bright backgrounds, light champagne ripple elsewhere
  const bg = style.backgroundColor || '';
  const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (match) {
    const r = Number(match[1]);
    const g = Number(match[2]);
    const b = Number(match[3]);
    const a = match[4] !== undefined ? Number(match[4]) : 1;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (a > 0.45 && lum > 0.65) {
      ripple.classList.add('fx-ripple-dark');
    }
  } else {
    ripple.classList.add('fx-ripple-dark');
  }

  target.appendChild(ripple);
  target.classList.add('fx-burst');

  window.setTimeout(() => {
    ripple.remove();
    if (target.dataset.fxPosTemp === '1' && !target.querySelector('.fx-ripple')) {
      target.style.position = '';
      delete target.dataset.fxPosTemp;
    }
    target.classList.remove('fx-burst');
  }, 540);
}

export function installGlobalUiFeedback(): () => void {
  if (typeof document === 'undefined' || listenersInstalled) return () => {};
  listenersInstalled = true;

  const onPointerDown = (e: PointerEvent) => {
    const el = (e.target as HTMLElement | null)?.closest?.('button, [role="button"]') as
      | (HTMLElement & { disabled?: boolean })
      | null;
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;

    // Only add ripple to elements that cleanly clip overflow (or non-input small icon buttons)
    const computed = window.getComputedStyle(el);
    if (computed.overflow === 'hidden' || el.classList.contains('fx-btn')) {
      spawnRipple(el, e.clientX, e.clientY);
    } else if (!prefersReducedMotion()) {
      // Still animate icon burst inside button without altering container overflow
      el.classList.add('fx-burst');
      window.setTimeout(() => el.classList.remove('fx-burst'), 520);
    }

    const kind = parseSoundKind(el.getAttribute('data-sound'));
    playUiSound(kind);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = (e.target as HTMLElement | null)?.closest?.('button, [role="button"]') as
      | (HTMLElement & { disabled?: boolean })
      | null;
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const kind = parseSoundKind(el.getAttribute('data-sound'));
    playUiSound(kind);
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
  document.addEventListener('keydown', onKeyDown, { passive: true, capture: true });

  return () => {
    document.removeEventListener('pointerdown', onPointerDown, { capture: true });
    document.removeEventListener('keydown', onKeyDown, { capture: true });
    listenersInstalled = false;
  };
}
