import { MessageCircle, Plus, Search } from 'lucide-react';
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
  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? clients.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q),
      )
    : clients;

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Clients')}
          </h2>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 font-mono-num">
            {visible.length} {t(lang, 'Clients').toLowerCase()}
          </p>
        </div>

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
            className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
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
            return (
              <div
                key={client.key}
                className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                      {client.name}
                    </h3>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>
                        {client.orders.length}{' '}
                        {client.orders.length > 1 ? t(lang, 'commandes') : t(lang, 'commande')}
                      </span>
                      {client.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num ltr-num">{client.phone}</span>
                        </>
                      )}
                      {client.hasLate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#b42318] dark:text-[#ff9d9d]">
                            {t(lang, 'En retard')}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                      {client.totalDue > 0 ? (
                        <span className="ltr-num">{formatMoney(client.totalDue)}</span>
                      ) : (
                        t(lang, 'Tout est payé')
                      )}
                    </p>
                    {client.totalDue > 0 && (
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                        {t(lang, 'Reste à payer')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="border-t border-[#e5eff6] dark:border-[#1f3c50] pt-3 flex-1">
                  <p className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] mb-1.5">
                    {t(lang, 'Mesures')}
                  </p>
                  {measurements ? (
                    <p className="text-xs text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line font-mono-num leading-relaxed line-clamp-5">
                      {measurements}
                    </p>
                  ) : (
                    <p className="text-xs text-[#698397] dark:text-[#86a8be]">
                      {t(lang, 'Aucune mesure renseignée.')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e5eff6] dark:border-[#1f3c50]">
                  <button
                    type="button"
                    onClick={() => onNewOrderForClient(client)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t(lang, 'Nouvelle commande')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenClientOrders(client.name)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] transition-colors whitespace-nowrap"
                  >
                    {t(lang, 'Commandes')}
                  </button>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp — ${client.name}`}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] text-sm font-medium text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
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
