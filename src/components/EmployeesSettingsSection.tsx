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
import { ts, tsf } from '../utils/i18nScreens';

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
      onFeedback(ts(lang, 'fullNameReq'), true);
      return;
    }
    if (!/^\d{4}$/.test(pin.trim())) {
      onFeedback(ts(lang, 'pin4DigitsErr'), true);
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
        onFeedback(body.error || ts(lang, 'networkError'), true);
        return;
      }
      onEmployeesChange(body.employees);
      setName('');
      setIdentifier('');
      setPhone('');
      setPin('');
      setShowAddForm(false);
      onFeedback(ts(lang, 'empAddedToast'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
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
        onFeedback(body.error || ts(lang, 'networkError'), true);
        return;
      }
      onEmployeesChange(body.employees);
      onFeedback(emp.active ? ts(lang, 'empDisabledToast') : ts(lang, 'empEnabledToast'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveResetPin = async (empId: number) => {
    if (!/^\d{4}$/.test(resetPinValue.trim())) {
      onFeedback(ts(lang, 'pin4DigitsErr'), true);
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
        onFeedback(body.error || ts(lang, 'pinSaveErr'), true);
        return;
      }
      onEmployeesChange(body.employees);
      setResetPinId(null);
      setResetPinValue('');
      onFeedback(ts(lang, 'empPinUpdatedToast'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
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
        onFeedback(body.error || ts(lang, 'networkError'), true);
        return;
      }
      onEmployeesChange(body.employees);
      setConfirmDeleteId(null);
      onFeedback(ts(lang, 'empDeletedToast'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base sm:text-lg font-display font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#8c641c] dark:text-[#d8b268]" />
            <span>{ts(lang, 'teamTitle')}</span>
          </h3>
          <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] leading-relaxed">
            {ts(lang, 'teamDesc')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{showAddForm ? ts(lang, 'close') : ts(lang, 'addEmployeeBtn')}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f4f6f4] dark:bg-[#0d1310] p-4 space-y-3"
        >
          <p className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
            {ts(lang, 'newEmployeeTitle')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                {ts(lang, 'fullNameReq')}
              </span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Kofi Mensah"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                {ts(lang, 'empLoginIdLabel')}
              </span>
              <input
                type="text"
                required
                dir="ltr"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="kofi.atelier"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                {ts(lang, 'phoneOptLabel')}
              </span>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="690 00 00 00"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                {ts(lang, 'pin4ReqLabel')}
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
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-base font-mono-num tracking-[0.25em] text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
              />
            </label>
          </div>

          <div className="pt-1 flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-60"
            >
              {busy ? ts(lang, 'saving') : ts(lang, 'createEmployeeBtn')}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]"
            >
              {ts(lang, 'cancel')}
            </button>
          </div>
        </form>
      )}

      {employees.length === 0 ? (
        <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae] py-2">
          {ts(lang, 'noEmployeesYet')}
        </p>
      ) : (
        <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4]/50 dark:bg-[#0d1310]/60 overflow-hidden">
          {employees.map((emp) => {
            const initial = (emp.name.trim()[0] || 'E').toUpperCase();
            return (
              <div key={emp.id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] text-[#8c641c] dark:text-[#d8b268] font-display font-semibold flex items-center justify-center shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm sm:text-base font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                        {emp.name}{' '}
                        <span
                          className={`text-xs font-semibold ${
                            emp.active
                              ? 'text-[#0f5c46] dark:text-[#36c18b]'
                              : 'text-[#b92b27] dark:text-[#f27c75]'
                          }`}
                        >
                          · {emp.active ? ts(lang, 'activeBadge') : ts(lang, 'disabledBadge')}
                        </span>
                      </p>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] ltr-num break-all">
                        ID : <strong className="text-[#101613] dark:text-[#f1f4f2]">{emp.identifier}</strong>
                        {emp.phone ? ` · ${emp.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-end">
                    <div>
                      <span className="block text-[11px] font-medium text-[#6c7770] dark:text-[#89988f]">
                        {ts(lang, 'thisMonth')}
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#8c641c] dark:text-[#d8b268] ltr-num">
                        {formatMoney(emp.monthCollected)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[#6c7770] dark:text-[#89988f]">
                        Total ({emp.ordersCount})
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#101613] dark:text-[#f1f4f2] ltr-num">
                        {formatMoney(emp.totalCollected)}
                      </span>
                    </div>
                  </div>
                </div>

                {resetPinId === emp.id && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e8ede9] dark:border-[#1e2722]">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      dir="ltr"
                      value={resetPinValue}
                      onChange={(e) =>
                        setResetPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder={ts(lang, 'newPinLabel')}
                      className="min-h-[42px] w-48 px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num tracking-[0.2em] text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveResetPin(emp.id)}
                      className="min-h-[42px] px-4 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:text-[#0b0f0d] text-[#f4f6f4] text-xs font-semibold disabled:opacity-60"
                    >
                      {ts(lang, 'save')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetPinId(null);
                        setResetPinValue('');
                      }}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]"
                    >
                      {ts(lang, 'cancel')}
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
                        () => onFeedback(tsf(lang, 'empLinkCopiedToast', { name: emp.name })),
                        () => onFeedback(ts(lang, 'copyFailed'), true),
                      );
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] flex items-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{ts(lang, 'copyLinkBtn')}</span>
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
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold flex items-center gap-1.5"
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
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#232d28] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{ts(lang, 'changePinBtn')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleActive(emp)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#232d28] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5"
                  >
                    {emp.active ? (
                      <>
                        <UserX className="w-3.5 h-3.5 text-[#9e6e1d] dark:text-[#dfb55b]" />
                        <span>{ts(lang, 'disableBtn')}</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5 text-[#0f5c46] dark:text-[#36c18b]" />
                        <span>{ts(lang, 'enableBtn')}</span>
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
                        ? 'border-[#b92b27] bg-[#b92b27] text-white'
                        : 'border-[#dfe5e0] dark:border-[#232d28] text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmDeleteId === emp.id ? ts(lang, 'confirm') : ts(lang, 'delete')}</span>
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
