import { useState } from 'react';
import { ChevronDown, ChevronUp, MessageCircle, Plus, Ruler, Search } from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatMeasurementsText,
  formatMoney,
  t,
  type ClientGroup,
  type Lang,
} from '../utils/tailor';

interface ClientsViewProps {
  clients: ClientGroup[];
  lang: Lang;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNewOrderForClient: (client: ClientGroup) => void;
  onOpenClientOrders: (clientName: string) => void;
}

export function ClientsView({
  clients,
  lang,
  searchQuery,
  onSearchChange,
  onNewOrderForClient,
  onOpenClientOrders,
}: ClientsViewProps) {
  const [openMeasures, setOpenMeasures] = useState<Set<string>>(new Set());

  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? clients.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q),
      )
    : clients;

  const toggleMeasures = (key: string) => {
    setOpenMeasures((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
          {t(lang, 'Clients')}{' '}
          <span className="text-base font-medium font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
            ({visible.length})
          </span>
        </h2>

        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-[#698397] dark:text-[#86a8be] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t(lang, 'Chercher un client')}
            aria-label={t(lang, 'Chercher un client')}
            className="w-full min-h-[46px] ps-10 pe-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-8 text-center text-sm text-[#4b677d] dark:text-[#9dbdd2]">
          {t(lang, 'Aucune commande trouvée.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((client) => {
            const waUrl = buildWhatsAppUrl(
              client.phone,
              `${t(lang, 'Bonjour')} ${client.name}`,
            );
            const measurements = formatMeasurementsText(
              lang,
              client.latestMeasurements,
              client.latestAutres,
            );
            const isMeasuresOpen = openMeasures.has(client.key);

            return (
              <div
                key={client.key}
                className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-base font-bold uppercase ${
                        client.hasLate
                          ? 'bg-[#fee4e2] dark:bg-[#4a2020] text-[#b42318] dark:text-[#ffb4ab]'
                          : 'bg-[#e6f2fa] dark:bg-[#1c3d54] text-[#0b6fa8] dark:text-[#7cc9f2]'
                      }`}
                    >
                      {client.name.trim().charAt(0) || '?'}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {client.name}
                      </h3>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        {client.phone && (
                          <span className="font-mono-num ltr-num">{client.phone}</span>
                        )}
                        {client.phone && <span aria-hidden="true">·</span>}
                        <span>
                          {client.orders.length}{' '}
                          {client.orders.length > 1 ? t(lang, 'commandes') : t(lang, 'commande')}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <p
                      className={`text-sm sm:text-base font-bold font-mono-num whitespace-nowrap ${
                        client.totalDue > 0
                          ? 'text-[#0f2d42] dark:text-[#e6f4fc]'
                          : 'text-[#067647] dark:text-[#6ce9a6]'
                      }`}
                    >
                      {client.totalDue > 0 ? (
                        <span className="ltr-num">{formatMoney(client.totalDue)}</span>
                      ) : (
                        t(lang, 'Payé')
                      )}
                    </p>
                    {client.totalDue > 0 && (
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                        {t(lang, 'Reste')}
                      </p>
                    )}
                  </div>
                </div>

                {measurements && (
                  <div className="border-t border-[#e5eff6] dark:border-[#1f3c50] pt-2">
                    <button
                      type="button"
                      onClick={() => toggleMeasures(client.key)}
                      aria-expanded={isMeasuresOpen}
                      className="w-full min-h-[38px] flex items-center justify-between text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Ruler className="w-3.5 h-3.5" />
                        <span>{t(lang, 'Mesures')}</span>
                      </span>
                      {isMeasuresOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                    {isMeasuresOpen && (
                      <p className="mt-1.5 text-sm text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line font-mono-num leading-relaxed">
                        {measurements}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-2 border-t border-[#e5eff6] dark:border-[#1f3c50]">
                  <button
                    type="button"
                    onClick={() => onNewOrderForClient(client)}
                    className={`${waUrl ? 'col-span-2' : ''} sm:flex-1 min-h-[46px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t(lang, 'Nouveau')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenClientOrders(client.name)}
                    className={`${!waUrl ? 'col-span-1' : ''} min-h-[46px] px-4 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center justify-center transition-colors whitespace-nowrap`}
                  >
                    {t(lang, 'Commandes')}
                  </button>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp — ${client.name}`}
                      className="min-h-[46px] px-3.5 py-2 rounded-xl border border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-sm font-semibold text-[#067647] dark:text-[#6ce9a6] hover:bg-[#e5f6eb] dark:hover:bg-[#194030] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
