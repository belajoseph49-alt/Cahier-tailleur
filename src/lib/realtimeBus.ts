export type RealtimeEventType =
  | 'workshop:created'
  | 'workshop:updated'
  | 'referral:linked'
  | 'payment:submitted'
  | 'payment:reviewed'
  | 'subscription:updated'
  | 'agent:updated'
  | 'distribution:updated'
  | 'atelier-pro:updated';

export interface RealtimeEventPayload {
  type: RealtimeEventType;
  ts: string;
  actor?: 'user' | 'employee' | 'agent' | 'admin' | 'system';
  message?: string;
  userEmail?: string;
  agentId?: number;
  workshopId?: number;
  status?: string;
}

export interface RealtimeTargets {
  admin?: boolean;
  agentId?: number | null;
  agentIds?: number[];
  userUid?: string | null;
  userEmail?: string | null;
  allUsers?: boolean;
}

export interface RealtimeSubscriber {
  id: string;
  kind: 'user' | 'agent';
  uid?: string;
  email?: string;
  isAdmin?: boolean;
  agentId?: number;
  send: (chunk: string) => void;
}

export function formatSseFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function parseSseFrames(
  buffer: string,
): { frames: Array<{ event: string; data: string }>; rest: string } {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const parts = normalized.split('\n\n');
  const rest = parts.pop() ?? '';
  const frames: Array<{ event: string; data: string }> = [];

  for (const block of parts) {
    const trimmed = block.trim();
    if (!trimmed || trimmed.startsWith(':')) continue;
    let event = 'message';
    const dataLines: string[] = [];
    for (const line of trimmed.split('\n')) {
      if (line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        event = line.slice(6).trim() || 'message';
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length > 0) {
      frames.push({ event, data: dataLines.join('\n') });
    }
  }

  return { frames, rest };
}

export function createRealtimeBus() {
  const subscribers = new Map<string, RealtimeSubscriber>();
  let seq = 0;

  function subscribe(sub: Omit<RealtimeSubscriber, 'id'>): () => void {
    seq += 1;
    const id = `sub_${seq}`;
    const entry: RealtimeSubscriber = {
      ...sub,
      id,
      email: sub.email ? sub.email.trim().toLowerCase() : undefined,
    };
    subscribers.set(id, entry);
    return () => {
      subscribers.delete(id);
    };
  }

  function publish(payload: Omit<RealtimeEventPayload, 'ts'>, targets: RealtimeTargets): number {
    const fullPayload: RealtimeEventPayload = {
      ...payload,
      ts: new Date().toISOString(),
    };
    const frame = formatSseFrame(fullPayload.type, fullPayload);
    const targetEmail = targets.userEmail
      ? targets.userEmail.trim().toLowerCase()
      : null;
    const targetAgents = new Set<number>();
    if (typeof targets.agentId === 'number' && targets.agentId > 0) {
      targetAgents.add(targets.agentId);
    }
    if (Array.isArray(targets.agentIds)) {
      for (const id of targets.agentIds) {
        if (typeof id === 'number' && id > 0) targetAgents.add(id);
      }
    }

    let delivered = 0;
    for (const [id, sub] of subscribers.entries()) {
      let match = false;
      if (sub.kind === 'user') {
        if (targets.allUsers) match = true;
        if (targets.admin && sub.isAdmin) match = true;
        if (targets.userUid && sub.uid && sub.uid === targets.userUid) match = true;
        if (targetEmail && sub.email && sub.email === targetEmail) match = true;
      } else if (sub.kind === 'agent') {
        if (sub.agentId && targetAgents.has(sub.agentId)) match = true;
      }

      if (!match) continue;
      try {
        sub.send(frame);
        delivered += 1;
      } catch {
        subscribers.delete(id);
      }
    }
    return delivered;
  }

  function subscriberCount(): number {
    return subscribers.size;
  }

  return {
    subscribe,
    publish,
    subscriberCount,
  };
}

export const realtimeBus = createRealtimeBus();
