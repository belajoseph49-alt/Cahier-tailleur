import { Fragment, useState } from 'react';
import { filterReceipts, monthKeyOf, totalReceived, type LedgerReceipt } from '../../utils/paymentLedger';

const STATUS: Record<LedgerReceipt['status'], { label: string; tone: string }> = {
  matched: { label: 'Activé', tone: 'text-[#14382c] dark:text-[#36c18b]' },
  unmatched: { label: 'En attente', tone: 'text-[#9e6e1d] dark:text-[#d8b268]' },
  ignored: { label: 'Non reconnu', tone: 'text-[#6c7770]' },
};
const operator = (provider: LedgerReceipt['provider']) => (provider === 'orange_money' ? 'Orange' : 'MTN');
const money = (amount: number) => `${amount.toLocaleString('fr-FR')} F`;
const moment = (iso: string) => new Date(iso).toLocaleString('fr-FR');

const CARD = 'rounded-xl border border-[#e9e3d7] dark:border-[#2a3630]';
/** The server returns at most this many messages. */
const SERVER_LIMIT = 100;

function Detail({ receipt }: { receipt: LedgerReceipt }) {
  const rows = [
    ['Numéro de transaction', receipt.transactionId],
    ['Opérateur', operator(receipt.provider)],
    ['Envoyé par', receipt.senderPhone || 'Non indiqué'],
    ['Reçu le', moment(receipt.receivedAt)],
    ['Compte activé le', receipt.matchedAt ? moment(receipt.matchedAt) : 'Pas encore'],
  ];
  return (
    <div className="p-3 space-y-2 bg-[#faf7f2] dark:bg-[#0d1310] text-xs">
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        {rows.map(([name, value]) => (
          <Fragment key={name}>
            <dt className="text-[#6c7770] dark:text-[#89988f]">{name}</dt>
            <dd className="font-semibold text-end break-all">{value}</dd>
          </Fragment>
        ))}
      </dl>
      {receipt.rawMessage && <p className={`${CARD} p-2 break-words`}>{receipt.rawMessage}</p>}
    </div>
  );
}

export function AdminPaymentLedger({ receipts }: { receipts: readonly LedgerReceipt[] }) {
  const thisMonth = monthKeyOf(new Date().toISOString());
  const [month, setMonth] = useState(thisMonth);
  const [provider, setProvider] = useState<'all' | LedgerReceipt['provider']>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = filterReceipts(receipts, { query, provider, month });

  const chip = (label: string, active: boolean, onClick: () => void) => (
    <button key={label} type="button" aria-pressed={active} onClick={onClick}
      className={`min-h-[40px] px-3 rounded-full border text-xs font-semibold ${
        active
          ? 'bg-[#14382c] border-[#14382c] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
          : 'border-[#e9e3d7] dark:border-[#2a3630]'
      }`}>
      {label}
    </button>
  );

  return (
    <div className="space-y-3">
      <h3 className="font-display text-base font-semibold">Transactions</h3>
      <div className="rounded-2xl bg-[#14382c] text-white p-4">
        <p className="text-xs opacity-80">{month ? 'Total reçu ce mois' : 'Total des messages affichés'}</p>
        <p className="font-display text-3xl font-semibold ltr-num">{money(totalReceived(shown))}</p>
        <p className="text-xs text-[#e3c07a]">{shown.length} message(s)</p>
      </div>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder="Numéro de transaction ou de téléphone" aria-label="Chercher une transaction"
        className={`${CARD} w-full min-h-[44px] px-3 text-sm bg-transparent`} />
      <div className="flex flex-wrap gap-2">
        {chip('Ce mois', month !== '', () => setMonth(thisMonth))}
        {chip('Tout', month === '', () => setMonth(''))}
        <span className="w-2" />
        {chip('Tous', provider === 'all', () => setProvider('all'))}
        {chip('MTN', provider === 'mtn_momo', () => setProvider('mtn_momo'))}
        {chip('Orange', provider === 'orange_money', () => setProvider('orange_money'))}
      </div>
      {shown.length === 0 ? (
        <p className="text-xs text-[#6c7770] dark:text-[#89988f]">Aucun paiement pour ce choix.</p>
      ) : (
        <ul className={`${CARD} divide-y divide-[#efeae0] dark:divide-[#1e2722] overflow-hidden`}>
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" aria-expanded={openId === r.id}
                onClick={() => setOpenId((id) => (id === r.id ? null : r.id))}
                className="w-full p-3 flex items-center justify-between gap-3 text-start text-xs">
                <span className="min-w-0">
                  <span className="block font-semibold break-all">{operator(r.provider)} · {r.transactionId}</span>
                  <span className="block text-[#6c7770] dark:text-[#89988f]">{moment(r.receivedAt)}</span>
                </span>
                <span className="text-end shrink-0">
                  <span className="block font-bold ltr-num">{money(r.amount)}</span>
                  <span className={`block font-semibold ${STATUS[r.status].tone}`}>{STATUS[r.status].label}</span>
                </span>
              </button>
              {openId === r.id && <Detail receipt={r} />}
            </li>
          ))}
        </ul>
      )}
      {receipts.length >= SERVER_LIMIT && (
        <p className="text-xs text-[#9e6e1d]">Seuls les {SERVER_LIMIT} derniers messages sont comptés.</p>
      )}
    </div>
  );
}
