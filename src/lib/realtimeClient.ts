import { parseSseFrames, type RealtimeEventPayload } from './realtimeBus';
import { resolveApiUrl } from './apiBase';

export interface SubscribeRealtimeOptions {
  url: string;
  getHeaders: () => Promise<Record<string, string> | null>;
  onEvent: (event: RealtimeEventPayload) => void;
  onReconnect?: () => void;
}

/**
 * Connects to an authenticated Server-Sent Events (SSE) endpoint using fetch streaming
 * (keeping Bearer tokens in Authorization headers or HttpOnly cookies rather than query strings)
 * with automatic exponential-backoff reconnection.
 */
export function subscribeRealtimeStream(options: SubscribeRealtimeOptions): () => void {
  let closed = false;
  let controller: AbortController | null = null;
  let retryTimer: number | null = null;
  let attempt = 0;
  let hasConnectedOnce = false;

  const scheduleReconnect = () => {
    if (closed) return;
    attempt += 1;
    const delayMs = Math.min(15000, 1500 * Math.pow(1.6, Math.min(attempt - 1, 5)));
    retryTimer = window.setTimeout(() => {
      void connect();
    }, delayMs);
  };

  const connect = async () => {
    if (closed) return;
    try {
      const headers = await options.getHeaders();
      if (closed) return;
      if (!headers) {
        scheduleReconnect();
        return;
      }

      controller = new AbortController();
      const response = await fetch(resolveApiUrl(options.url), {
        method: 'GET',
        credentials: 'include',
        headers: {
          ...headers,
          Accept: 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        // Unauthorized or forbidden -> do not hammer the server
        if (response.status === 401 || response.status === 403) {
          return;
        }
        scheduleReconnect();
        return;
      }

      attempt = 0;
      if (hasConnectedOnce) {
        options.onReconnect?.();
      }
      hasConnectedOnce = true;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseFrames(buffer);
        buffer = parsed.rest;
        for (const frame of parsed.frames) {
          if (frame.event === 'ready') continue;
          try {
            const payload = JSON.parse(frame.data) as RealtimeEventPayload;
            if (payload && typeof payload.type === 'string') {
              options.onEvent(payload);
            }
          } catch {
            // Ignore malformed SSE payload
          }
        }
      }
    } catch {
      // Aborted or network dropped; fall through to reconnect if still open
    }

    if (!closed) {
      scheduleReconnect();
    }
  };

  void connect();

  return () => {
    closed = true;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (controller) {
      controller.abort();
      controller = null;
    }
  };
}
