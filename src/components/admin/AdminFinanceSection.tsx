import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '../../lib/firebase';
import { downloadCsvFile } from '../../utils/adminExport';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  financeCsv,
  type AgentDue,
  type ExpenseCategory,
  type MonthFinance,
} from '../../utils/finance';

const money = (amount: number) => `${amount.toLocaleString('fr-FR')} F`;
const CARD = 'rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916]';
const PRIMARY =
  'min-h-[44px] px-4 rounded-xl bg-[#14382c] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-bold disabled:opacity-50';
const FIELD = `${CARD} w-full min-h-[44px] px-3 text-sm`;

const today = () => new Date().toISOString().slice(0, 10);

/** The current month and the five before it. */
function recentMonths(): { key: string; label: string }[] {
  const now = new Date();
  return Array.from({ length: 6 }, (_, back) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    };
  });
}

function AgentPay({ agent, busy, onPaid }: { agent: AgentDue; busy: boolean; onPaid: () => void }) {
  return (
    <li className="p-3 flex items-center justify-between gap-3 text-sm">
      <span className="min-w-0">
        <span className="block font-semibold">{agent.name}</span>
        <span className="block text-xs text-[#6c7770] dark:text-[#89988f]">{agent.accounts} atelier(s) inscrit(s)</span>
      </span>
      <span className="text-end shrink-0">
        <span className="block font-bold ltr-num">{money(agent.paid || agent.due)}</span>
        {agent.paid > 0 && <span className="block text-xs font-semibold text-[#14382c] dark:text-[#36c18b]">Payé</span>}
        {agent.paid === 0 && agent.due > 0 && (
          <button type="button" className={PRIMARY} disabled={busy} onClick={onPaid}>J’ai payé</button>
        )}
      </span>
    </li>
  );
}

function ExpenseForm({ busy, onSave }: { busy: boolean; onSave: (body: object) => Promise<boolean> }) {
  const [amount, setAmount] = useState('');
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('internet');
  const [spentOn, setSpentOn] = useState(today);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await onSave({ label, category, amount: Number(amount), spentOn })) {
      setAmount('');
      setLabel('');
    }
  };

  return (
    <form onSubmit={submit} className={`${CARD} p-3 space-y-3`}>
      <h3 className="font-display font-semibold">Nouvelle dépense</h3>
      <input className={FIELD} inputMode="numeric" placeholder="Montant en F" aria-label="Montant"
        value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
      <input className={FIELD} maxLength={80} placeholder="Pour quoi" aria-label="Pour quoi"
        value={label} onChange={(e) => setLabel(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {EXPENSE_CATEGORIES.map((c) => (
          <button key={c} type="button" aria-pressed={c === category} onClick={() => setCategory(c)}
            className={c === category ? PRIMARY : `${CARD} min-h-[44px] px-4 text-sm font-semibold`}>
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>
      <input className={FIELD} type="date" aria-label="Date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} />
      <button type="submit" className={`${PRIMARY} w-full`} disabled={busy || !amount || !label.trim()}>
        Enregistrer
      </button>
    </form>
  );
}

export function AdminFinanceSection({ onFeedback }: { onFeedback: (message: string, isError?: boolean) => void }) {
  const [months] = useState(recentMonths);
  const [month, setMonth] = useState(months[0].key);
  const [finance, setFinance] = useState<MonthFinance | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await authFetch(`/api/admin/finance?month=${month}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Impossible de charger les comptes.');
      setFinance(body as MonthFinance);
    } catch (cause) {
      setFinance(null);
      setError(cause instanceof Error ? cause.message : 'Impossible de charger les comptes.');
    }
  }, [month]);

  useEffect(() => {
    void load();
  }, [load]);

  const send = async (path: string, body: object, done: string): Promise<boolean> => {
    setBusy(true);
    try {
      const res = await authFetch(path, { method: 'POST', body: JSON.stringify(body) });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(answer.error || 'Enregistrement impossible.');
      onFeedback(done);
      await load();
      return true;
    } catch (cause) {
      onFeedback(cause instanceof Error ? cause.message : 'Enregistrement impossible.', true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl sm:text-2xl font-display font-semibold">Finance du mois</h2>
      <select className={FIELD} aria-label="Mois" value={month} onChange={(e) => setMonth(e.target.value)}>
        {months.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
      </select>
      {error && <p role="alert" className="text-sm text-[#8d201c]">{error}</p>}
      {finance && (
        <>
          <div className="rounded-3xl bg-[#14382c] text-white p-5">
            <p className="text-sm opacity-80">Il reste ce mois</p>
            <p className="font-display text-4xl font-semibold ltr-num">{money(finance.balance)}</p>
            <p className="text-sm text-[#e3c07a]">Entré {money(finance.totalIn)} · Sorti {money(finance.totalOut)}</p>
          </div>
          <h3 className="font-display font-semibold">Entrées, comptées automatiquement</h3>
          <ul className={`${CARD} divide-y divide-[#efeae0] dark:divide-[#1e2722]`}>
            {finance.income.length === 0 && <li className="p-3 text-sm">Aucune entrée ce mois.</li>}
            {finance.income.map((r) => (
              <li key={r.plan} className="p-3 flex justify-between gap-3 text-sm">
                <span>{r.label} · {r.count}</span>
                <span className="font-bold ltr-num">+{money(r.total)}</span>
              </li>
            ))}
          </ul>
          <h3 className="font-display font-semibold">Sorties</h3>
          <ul className={`${CARD} divide-y divide-[#efeae0] dark:divide-[#1e2722]`}>
            {finance.expenses.length === 0 && <li className="p-3 text-sm">Aucune dépense ce mois.</li>}
            {finance.expenses.map((e) => (
              <li key={e.id} className="p-3 flex justify-between gap-3 text-sm">
                <span>{e.spentOn.split('-').reverse().slice(0, 2).join('/')} · {e.label}</span>
                <span className="font-bold ltr-num shrink-0">−{money(e.amount)}</span>
              </li>
            ))}
          </ul>
          <h3 className="font-display font-semibold">Paie des agents</h3>
          <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
            Calculée d’après les ateliers inscrits. Vous envoyez l’argent vous-même, puis vous notez ici.
          </p>
          <ul className={`${CARD} divide-y divide-[#efeae0] dark:divide-[#1e2722]`}>
            {finance.agents.length === 0 && (
              <li className="p-3 text-sm">Aucun atelier inscrit par un agent ce mois.</li>
            )}
            {finance.agents.map((a) => (
              <AgentPay key={a.agentId} agent={a} busy={busy}
                onPaid={() => {
                  if (window.confirm(`Noter ${money(a.due)} payés à ${a.name} ?`)) {
                    void send('/api/admin/finance/agent-pay', { agentId: a.agentId, month }, 'Paie notée.');
                  }
                }} />
            ))}
          </ul>
          <ExpenseForm busy={busy} onSave={(body) => send('/api/admin/finance/expenses', body, 'Dépense enregistrée.')} />
          <button type="button" className={`${CARD} w-full min-h-[48px] text-sm font-semibold`}
            onClick={() => downloadCsvFile(`comptabilite-${finance.monthKey}.csv`, financeCsv(finance))}>
            Exporter la comptabilité (CSV)
          </button>
        </>
      )}
    </div>
  );
}
