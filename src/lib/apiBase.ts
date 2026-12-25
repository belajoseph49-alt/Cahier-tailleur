export const DEFAULT_REMOTE_API_ORIGIN =
  'https://ais-pre-q7oxf5tzg237otq5qn27dv-630167341032.europe-west2.run.app';

export interface LocationLike {
  protocol?: string;
  hostname?: string;
  port?: string;
  origin?: string;
}

export function sanitizeApiOrigin(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    // Only allow http on local dev hosts
    if (
      parsed.protocol === 'http:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    ) {
      return '';
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function isNativeCapacitorApp(
  win: (typeof globalThis & { Capacitor?: { isNativePlatform?: () => boolean }; location?: LocationLike }) | undefined =
    typeof window !== 'undefined' ? window : undefined,
): boolean {
  if (!win) return false;
  try {
    if (typeof win.Capacitor?.isNativePlatform === 'function' && win.Capacitor.isNativePlatform()) {
      return true;
    }
  } catch {
    // ignore
  }
  const loc = win.location;
  if (!loc) return false;
  const proto = (loc.protocol || '').toLowerCase();
  const host = (loc.hostname || '').toLowerCase();
  const port = loc.port || '';
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') {
    return true;
  }
  // Capacitor Android serves bundled dist/ from https://localhost (no port)
  if (proto === 'https:' && host === 'localhost' && !port) {
    return true;
  }
  return false;
}

export function resolveApiBaseUrl(options?: {
  envApiBaseUrl?: string;
  isNative?: boolean;
  location?: LocationLike;
}): string {
  const envOrigin = sanitizeApiOrigin(
    options?.envApiBaseUrl ??
      (typeof import.meta !== 'undefined'
        ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
            ?.VITE_API_BASE_URL
        : ''),
  );
  const native =
    typeof options?.isNative === 'boolean'
      ? options.isNative
      : isNativeCapacitorApp(
          options?.location
            ? ({ location: options.location } as typeof globalThis & { location: LocationLike })
            : undefined,
        );

  // In a normal browser / PWA served by our Express server, keep same-origin relative URLs
  // so dev preview, published Cloud Run, and custom domains all work without extra CORS hops.
  if (!native) {
    return '';
  }

  return envOrigin || DEFAULT_REMOTE_API_ORIGIN;
}

export function resolveApiUrl(
  path: string,
  options?: {
    envApiBaseUrl?: string;
    isNative?: boolean;
    location?: LocationLike;
  },
): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const base = resolveApiBaseUrl(options);
  if (!base) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(resolveApiUrl(input), {
    credentials: 'include',
    ...init,
  });
}
