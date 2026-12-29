/** Totals and filters for the admin's list of received Mobile Money payments. */

export interface LedgerReceipt {
  id: string;
  provider: 'mtn_momo' | 'orange_money';
  transactionId: string;
  amount: number;
  senderPhone: string;
  status: 'unmatched' | 'matched' | 'ignored';
  receivedAt: string;
  matchedAt: string | null;
  rawMessage?: string;
}

export interface LedgerFilter {
  query: string;
  provider: 'all' | LedgerReceipt['provider'];
  /** 'YYYY-MM' to keep one month, '' for everything. */
  month: string;
}

export function monthKeyOf(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function filterReceipts<T extends LedgerReceipt>(receipts: readonly T[], filter: LedgerFilter): T[] {
  const query = filter.query.trim().toLowerCase();
  return receipts.filter(
    (receipt) =>
      (filter.provider === 'all' || receipt.provider === filter.provider) &&
      (!filter.month || monthKeyOf(receipt.receivedAt) === filter.month) &&
      (!query ||
        receipt.transactionId.toLowerCase().includes(query) ||
        receipt.senderPhone.includes(query)),
  );
}

/** Ignored messages are not payments, so they never count. */
export function totalReceived(receipts: readonly LedgerReceipt[]): number {
  return receipts.reduce((sum, r) => (r.status === 'ignored' ? sum : sum + r.amount), 0);
}
