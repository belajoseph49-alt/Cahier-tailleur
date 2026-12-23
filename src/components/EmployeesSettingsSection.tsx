import React, { useState } from 'react';
import {
  KeyRound,
  Link2,
  Plus,
  Share2,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { buildInstallShareMessage, buildInstallUrl } from '../utils/installLink';
import { formatMoney, type Lang } from '../utils/tailor';

export interface EmployeeItem {
  id: number;
  name: string;
  identifier: string;
  phone: string;
  active: boolean;
  ordersCount: number;
  totalCollected: number;
  monthCollected: number;
  createdAt: string;
}

interface EmployeesSettingsSectionProps {
  lang: Lang;
  employees: EmployeeItem[];
  onEmployeesChange: (next: EmployeeItem[]) => void;
  onFeedback: (message: string, isError?: boolean) => void;
}

export function EmployeesSettingsSection({
  lang,
  employees,
  onEmployeesChange,
  onFeedback,
}: EmployeesSettingsSectionProps) {
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAddForm, setShowAddForm] = useState(employees.length === 0);
  const [resetPinId, setResetPinId] = useState<number | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !identifier.trim()) {
      onFeedback('Saisissez le nom et l’identifiant de l’employé.', true);
      return;
    }
    if (!/^\d{4}$/.test(pin.trim())) {
      onFeedback('Le code PIN de l’employé doit contenir 4 chiffres.', true);
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          identifier: identifier.trim(),
          phone: phone.trim(),
          pin: pin.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        employees?: EmployeeItem[];
        error?: string;
      };
      if (!res.ok || !body.employees) {
        onFeedback(body.error || 'Impossible d’ajouter l’employé.', true);
        return;
      }
      onEmployeesChange(body.employees);
      setName('');
      setIdentifier('');
      setPhone('');
      setPin('');
      setShowAddForm(false);
      onFeedback('Employé ajouté avec succès.');
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (emp: EmployeeItem) => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/employees/${emp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !emp.active }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        employees?: EmployeeItem[];
        error?: string;
      };
      if (!res.ok || !body.employees) {
        onFeedback(body.error || 'Action impossible.', true);
        return;
      }
      onEmployeesChange(body.employees);
      onFeedback(emp.active ? 'Employé désactivé.' : 'Employé réactivé.');
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveResetPin = async (empId: number) => {
    if (!/^\d{4}$/.test(resetPinValue.trim())) {
      onFeedback('Le nouveau code PIN doit contenir 4 chiffres.', true);
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch(`/api/employees/${empId}`, {
        method: 'PATCH',
        body: JSON.stringify({ pin: resetPinValue.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        employees?: EmployeeItem[];
        error?: string;
      };
      if (!res.ok || !body.employees) {
        onFeedback(body.error || 'Impossible de changer le code PIN.', true);
        return;
      }
      onEmployeesChange(body.employees);
      setResetPinId(null);
      setResetPinValue('');
      onFeedback('Code PIN de l’employé mis à jour.');
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (empId: number) => {
    if (confirmDeleteId !== empId) {
      setConfirmDeleteId(empId);
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch(`/api/employees/${empId}`, {
        method: 'DELETE',
      });
      const body = (await res.json().catch(() => ({}))) as {
        employees?: EmployeeItem[];
        error?: string;
      };
      if (!res.ok || !body.employees) {
        onFeedback(body.error || 'Impossible de supprimer l’employé.', true);
        return;
      }
      onEmployeesChange(body.employees);
      setConfirmDeleteId(null);
      onFeedback('Employé supprimé.');
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setBusy(false);
    }
  };

  const isEn = lang === 'en';
  const isAr = lang === 'ar';

  return (
    <div className="rounded-2xl border border-[#dce8f1] dark:border-[#24445a] bg-[#f9fcfe] dark:bg-[#0f2533] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base sm:text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
            <span>
              {isEn ? 'Team & employees' : isAr ? 'الفريق والموظفون' : 'Équipe & employés'}
            </span>
          </h3>
          <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
            {isEn
              ? 'Each employee signs in with their identifier and 4-digit PIN and only sees their own orders. You see everyone’s work.'
              : isAr
                ? 'يسجّل كل موظف الدخول بمعرّفه ورمز PIN من 4 أرقام ويرى طلباته فقط، بينما ترى أنت عمل الجميع.'
                : 'Chaque employé se connecte avec son identifiant et son PIN à 4 chiffres. Il voit uniquement ses propres commandes ; vous voyez tout.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{showAddForm ? 'Fermer' : 'Ajouter un employé'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] p-4 space-y-3"
        >
          <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            Nouvel employé / apprenti
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Nom complet *
              </span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Kofi Mensah"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Identifiant ou e-mail de connexion *
              </span>
              <input
                type="text"
                required
                dir="ltr"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Ex : kofi.atelier"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Téléphone (optionnel)
              </span>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="690 00 00 00"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Code PIN à 4 chiffres *
              </span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                dir="ltr"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="1234"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-base font-mono-num tracking-[0.25em] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>
          </div>

          <div className="pt-1 flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold disabled:opacity-60"
            >
              {busy ? 'Ajout...' : 'Créer le compte employé'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {employees.length === 0 ? (
        <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] py-2">
          Aucun employé ajouté pour le moment.
        </p>
      ) : (
        <div className="divide-y divide-[#e4eef6] dark:divide-[#1f3c50] rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden">
          {employees.map((emp) => {
            const initial = (emp.name.trim()[0] || 'E').toUpperCase();
            return (
              <div key={emp.id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#e6f3fa] dark:bg-[#1b3d54] text-[#0b6fa8] dark:text-[#7cc9f2] font-bold flex items-center justify-center shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm sm:text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {emp.name}{' '}
                        <span
                          className={`text-xs font-semibold ${
                            emp.active
                              ? 'text-[#067647] dark:text-[#6ce9a6]'
                              : 'text-[#b42318] dark:text-[#ff9d9d]'
                          }`}
                        >
                          · {emp.active ? 'Actif' : 'Désactivé'}
                        </span>
                      </p>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] ltr-num break-all">
                        ID : <strong className="text-[#0f2d42] dark:text-[#d7edf9]">{emp.identifier}</strong>
                        {emp.phone ? ` · ${emp.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-end">
                    <div>
                      <span className="block text-[11px] font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                        Ce mois
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#0b6fa8] dark:text-[#7cc9f2] ltr-num">
                        {formatMoney(emp.monthCollected)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                        Total ({emp.ordersCount})
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
                        {formatMoney(emp.totalCollected)}
                      </span>
                    </div>
                  </div>
                </div>

                {resetPinId === emp.id && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#eef4f9] dark:border-[#1f3c50]">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      dir="ltr"
                      value={resetPinValue}
                      onChange={(e) =>
                        setResetPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="Nouveau PIN (4 chiffres)"
                      className="min-h-[42px] w-48 px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num tracking-[0.2em] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveResetPin(emp.id)}
                      className="min-h-[42px] px-4 py-1.5 rounded-xl bg-[#0b6fa8] text-white text-xs font-semibold hover:bg-[#095a89] disabled:opacity-60"
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetPinId(null);
                        setResetPinValue('');
                      }}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]"
                    >
                      Annuler
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const url = buildInstallUrl(window.location.origin, emp.identifier);
                      void navigator.clipboard?.writeText(url).then(
                        () => onFeedback(`Lien direct copié pour ${emp.name}.`),
                        () => onFeedback('Impossible de copier automatiquement.', true),
                      );
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8]/35 dark:border-[#7cc9f2]/35 bg-[#eef7fd] dark:bg-[#163448] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#dff0fb] dark:hover:bg-[#1f455e] flex items-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Copier lien</span>
                  </button>

                  <a
                    href={`https://wa.me/${emp.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                      typeof window !== 'undefined'
                        ? buildInstallShareMessage(
                            window.location.origin,
                            emp.name,
                            emp.identifier,
                          )
                        : '',
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setResetPinId((prev) => (prev === emp.id ? null : emp.id));
                      setResetPinValue('');
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#19364a] flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Changer PIN</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleActive(emp)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#19364a] flex items-center gap-1.5"
                  >
                    {emp.active ? (
                      <>
                        <UserX className="w-3.5 h-3.5 text-[#b54708] dark:text-[#fdb022]" />
                        <span>Désactiver</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5 text-[#067647] dark:text-[#6ce9a6]" />
                        <span>Activer</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(emp.id)}
                    onBlur={() => {
                      if (confirmDeleteId === emp.id) {
                        window.setTimeout(() => setConfirmDeleteId(null), 200);
                      }
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      confirmDeleteId === emp.id
                        ? 'border-[#b42318] bg-[#b42318] text-white'
                        : 'border-[#d9e6f0] dark:border-[#2a4a60] text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmDeleteId === emp.id ? 'Confirmer' : 'Supprimer'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
