import { registerSW } from 'virtual:pwa-register';
import { shouldReloadForNewVersion } from './appVersionCheck';
import { apiFetch, isNativeCapacitorApp } from '../lib/apiBase';

const VERSION_STORAGE_KEY = 'ct_active_app_version_v1';
const RELOAD_GUARD_KEY = 'ct_reloaded_for_version_v1';
const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

async function fetchServerVersion(): Promise<string | null> {
  try {
    const res = await apiFetch('/api/app-version', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { version?: unknown };
    return typeof body.version === 'string' && body.version.trim() ? body.version.trim() : null;
  } catch {
    return null;
  }
}

async function clearRuntimeCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(
      keys
        .filter((k) => !k.includes('google-fonts') && !k.includes('gstatic-fonts'))
        .map((k) => window.caches.delete(k)),
    );
  } catch {
    // ignore cache cleanup errors
  }
}

let updaterStarted = false;

export function startAutoAppUpdater(): void {
  if (updaterStarted || typeof window === 'undefined') return;
  // Native Capacitor APK bundles its own static assets and updates via APK installation;
  // reloading https://localhost on web version changes would reset in-memory state unnecessarily.
  if (isNativeCapacitorApp()) return;
  updaterStarted = true;

  let swRegistration: ServiceWorkerRegistration | undefined;
  let reloading = false;

  const triggerCleanReload = async (nextVersion?: string) => {
    if (reloading) return;
    reloading = true;
    try {
      if (nextVersion) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, nextVersion);
        localStorage.setItem(VERSION_STORAGE_KEY, nextVersion);
      }
    } catch {
      // ignore storage errors
    }
    await clearRuntimeCaches();
    window.location.reload();
  };

  const checkAppUpdate = async () => {
    if (!navigator.onLine) return;
    // 1. Ask Service Worker to check for updated bundle
    try {
      await swRegistration?.update();
    } catch {
      // ignore SW update check failures offline
    }

    // 2. Compare server build fingerprint (works on iOS Safari, Android WebView & Capacitor)
    const serverVersion = await fetchServerVersion();
    if (!serverVersion) return;

    try {
      const known = localStorage.getItem(VERSION_STORAGE_KEY);
      const alreadyReloaded = sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (!known) {
        localStorage.setItem(VERSION_STORAGE_KEY, serverVersion);
        return;
      }
      if (shouldReloadForNewVersion(known, serverVersion, alreadyReloaded)) {
        await triggerCleanReload(serverVersion);
      }
    } catch {
      // ignore storage errors
    }
  };

  // Register VitePWA Service Worker with automatic activation
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        swRegistration = registration;
        void checkAppUpdate();
      },
      onNeedRefresh() {
        void triggerCleanReload();
      },
    });
  } catch {
    // Graceful fallback if SW is unavailable in restricted browser context
  }

  // Reload seamlessly when a new Service Worker takes control
  if ('serviceWorker' in navigator) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      void triggerCleanReload();
    });
  }

  // Re-check whenever user resumes the app or regains internet connectivity
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkAppUpdate();
    }
  });
  window.addEventListener('focus', () => {
    void checkAppUpdate();
  });
  window.addEventListener('online', () => {
    void checkAppUpdate();
  });

  // Periodic background check while app stays open
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkAppUpdate();
    }
  }, UPDATE_CHECK_INTERVAL_MS);

  // Initial check shortly after boot
  window.setTimeout(() => {
    void checkAppUpdate();
  }, 2500);
}
