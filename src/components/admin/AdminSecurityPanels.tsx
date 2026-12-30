import { useCallback, useEffect, useState } from 'react';
import { authFetch } from '../../lib/firebase';

interface Action {
  id: number;
  email: string;
  action: string;
  at: string;
}

interface Device {
  id: number;
  email: string | null;
  role: string;
  lastSeenAt: string;
}

const CARD = 'rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 space-y-2';
const when = (value: string) => new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authFetch(path, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error || 'Chargement impossible.');
  return body as T;
}

export function AdminSecurityPanels({ onFeedback }: { onFeedback: (message: string, isError?: boolean) => void }) {
  const [actions, setActions] = useState<Action[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [journal, sessions] = await Promise.all([
        readJson<{ items: Action[] }>('/api/admin/security/journal'),
        readJson<{ items: Device[] }>('/api/admin/security/devices'),
      ]);
      setActions(journal.items);
      setDevices(sessions.items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chargement impossible.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const disconnect = async (device: Device) => {
    if (!window.confirm(`Déconnecter l’appareil de ${device.email ?? 'cet atelier'} ?`)) return;
    try {
      await readJson(`/api/admin/security/devices/${device.id}`, { method: 'DELETE' });
      onFeedback('Appareil déconnecté.');
      await load();
    } catch (cause) {
      onFeedback(cause instanceof Error ? cause.message : 'Déconnexion impossible.', true);
    }
  };

  return (
    <>
      {error && <p role="alert" className="text-sm text-[#8d201c]">{error}</p>}
      <section className={CARD}>
        <h3 className="font-display font-semibold">📱 Appareils connectés</h3>
        <ul className="max-h-80 overflow-y-auto divide-y divide-[#efeae0] dark:divide-[#1e2722] text-sm">
          {devices.length === 0 && <li className="py-2">Aucun appareil connecté.</li>}
          {devices.map((d) => (
            <li key={d.id} className="py-2 flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{d.email ?? 'Sans e-mail'}</span>
                <span className="block text-xs text-[#6c7770]">
                  {d.role === 'employee' ? 'Employé' : 'Patron'} · vu le {when(d.lastSeenAt)}
                </span>
              </span>
              <button type="button" onClick={() => void disconnect(d)}
                className="min-h-[44px] px-3 rounded-xl border border-[#f2c4c2] text-[#8d201c] text-xs font-bold shrink-0">
                Déconnecter
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className={CARD}>
        <h3 className="font-display font-semibold">📜 Journal des actions</h3>
        <ul className="max-h-80 overflow-y-auto divide-y divide-[#efeae0] dark:divide-[#1e2722] text-sm">
          {actions.length === 0 && <li className="py-2">Aucune action notée pour le moment.</li>}
          {actions.map((a) => (
            <li key={a.id} className="py-2">
              <span className="block break-all">{a.action}</span>
              <span className="block text-xs text-[#6c7770]">{a.email} · {when(a.at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
