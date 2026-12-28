import React from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  KeyRound,
  Lock,
  Megaphone,
  MessageCircle,
  Plus,
  ReceiptText,
  UserPlus,
} from 'lucide-react';
import { buildWhatsAppUrl, formatMoney } from '../../utils/tailor';
import type { AdminWorkshop } from '../AdminWorkshopDrawer';
import { workshopsToFollowUp, type AdminSection } from './adminSections';

type Icon = React.ComponentType<{ className?: string }>;
type StatusFilter = 'all' | 'active' | 'trial' | 'expired' | 'suspended';

interface OverviewStats {
  totalWorkshops: number;
  activeCount: number;
  trialCount: number;
  expiredCount: number;
  totalOrders: number;
  totalSubscriptionRevenue: number;
}

export interface AdminOverviewSectionProps {
  stats: OverviewStats | undefined;
  workshops: AdminWorkshop[];
  pendingCount: number;
  statusOf: (workshop: AdminWorkshop) => { text: string; tone: string };
  onOpenSection: (section: AdminSection) => void;
  onOpenWorkshops: (filter: StatusFilter) => void;
  onManage: (workshopId: number) => void;
  onCreate: () => void;
}

const CARD = 'rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916]';
const MUTED = 'text-[#5b665f] dark:text-[#a9b5ae]';

function Metric(props: { label: string; value: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`${CARD} text-left p-4 sm:p-5 hover:border-[#14382c] dark:hover:border-[#d8b268] transition-colors`}
    >
      <span className={`block text-xs font-medium ${MUTED}`}>{props.label}</span>
      <span className="block mt-1.5 text-2xl sm:text-3xl font-display font-semibold font-mono-num">
        {props.value}
      </span>
      <span className={`block mt-1 text-xs ${MUTED}`}>{props.detail}</span>
    </button>
  );
}

function Task(props: { icon: Icon; title: string; detail: string; onClick: () => void }) {
  const TaskIcon = props.icon;
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="w-full text-left px-5 py-4 flex items-center gap-3 hover:bg-[#faf7f2] dark:hover:bg-[#19211d] transition-colors"
    >
      <span className="w-10 h-10 shrink-0 rounded-xl bg-[#fbf6ea] dark:bg-[#262116] text-[#8c641c] dark:text-[#d8b268] flex items-center justify-center">
        <TaskIcon className="w-5 h-5" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold">{props.title}</span>
        <span className={`block text-xs ${MUTED}`}>{props.detail}</span>
      </span>
      <ChevronRight className="w-4 h-4 shrink-0 text-[#6c7770]" />
    </button>
  );
}

function WorkshopLine(props: {
  workshop: AdminWorkshop;
  status: { text: string; tone: string };
  onManage: () => void;
}) {
  const { workshop: w, status } = props;
  const name = w.atelierName || 'Atelier sans nom';
  const whatsApp = w.atelierPhone
    ? buildWhatsAppUrl(w.atelierPhone, `Bonjour ${name}, votre accès Cahier du tailleur arrive à échéance.`)
    : null;
  return (
    <li className="px-5 py-3 flex items-center gap-3">
      <span className="w-10 h-10 shrink-0 rounded-full bg-[#ebf4f0] dark:bg-[#10241c] text-[#14382c] dark:text-[#36c18b] font-display font-semibold flex items-center justify-center">
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate">{name}</span>
        <span className={`block text-xs font-medium truncate ${status.tone}`}>{status.text}</span>
      </span>
      {whatsApp && (
        <a
          href={whatsApp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Relancer ${name} sur WhatsApp`}
          className="w-10 h-10 shrink-0 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-[#14382c] dark:text-[#36c18b] flex items-center justify-center"
        >
          <MessageCircle className="w-4 h-4" />
        </a>
      )}
      <button
        type="button"
        onClick={props.onManage}
        className="min-h-[40px] px-3.5 shrink-0 rounded-xl bg-[#14382c] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-semibold"
      >
        Gérer
      </button>
    </li>
  );
}

function WorkshopList(props: {
  title: string;
  empty: string;
  workshops: AdminWorkshop[];
  statusOf: AdminOverviewSectionProps['statusOf'];
  onManage: (id: number) => void;
}) {
  return (
    <section className={`${CARD} overflow-hidden`}>
      <h3 className="px-5 py-4 border-b border-[#efeae0] dark:border-[#1e2722] text-sm font-display font-semibold">
        {props.title}
      </h3>
      {props.workshops.length === 0 ? (
        <p className={`px-5 py-8 text-center text-xs ${MUTED}`}>{props.empty}</p>
      ) : (
        <ul className="divide-y divide-[#efeae0] dark:divide-[#1e2722]">
          {props.workshops.map((w) => (
            <WorkshopLine
              key={w.id}
              workshop={w}
              status={props.statusOf(w)}
              onManage={() => props.onManage(w.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminOverviewSection(props: AdminOverviewSectionProps) {
  const { stats, workshops, pendingCount, onOpenSection, onOpenWorkshops } = props;
  const followUp = workshopsToFollowUp(workshops);
  const locked = workshops.filter((w) => w.pinLockedUntil);
  const nothingToDo = pendingCount === 0 && locked.length === 0 && followUp.length === 0;

  const shortcuts: Array<{ label: string; icon: Icon; run: () => void }> = [
    { label: 'Nouvel atelier', icon: Plus, run: props.onCreate },
    { label: 'Code d’accès', icon: KeyRound, run: () => onOpenSection('codes') },
    { label: 'Annonce', icon: Megaphone, run: () => onOpenSection('updates') },
    { label: 'Agents', icon: UserPlus, run: () => onOpenSection('agents') },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Metric
          label="Revenus abonnements"
          value={formatMoney(stats?.totalSubscriptionRevenue ?? 0)}
          detail={`${pendingCount} paiement(s) en attente`}
          onClick={() => onOpenSection('payments')}
        />
        <Metric
          label="Abonnés actifs"
          value={String(stats?.activeCount ?? 0)}
          detail={`${stats?.trialCount ?? 0} en essai`}
          onClick={() => onOpenWorkshops('active')}
        />
        <Metric
          label="Ateliers inscrits"
          value={String(stats?.totalWorkshops ?? 0)}
          detail={`${stats?.totalOrders ?? 0} commandes`}
          onClick={() => onOpenWorkshops('all')}
        />
        <Metric
          label="Accès expirés"
          value={String(stats?.expiredCount ?? 0)}
          detail="À reconquérir"
          onClick={() => onOpenWorkshops('expired')}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {shortcuts.map(({ label, icon: ShortcutIcon, run }) => (
          <button
            key={label}
            type="button"
            onClick={run}
            className={`${CARD} min-h-[56px] px-4 flex items-center gap-3 text-sm font-semibold hover:bg-[#ebf4f0] dark:hover:bg-[#10241c] transition-colors`}
          >
            <ShortcutIcon className="w-5 h-5 text-[#14382c] dark:text-[#d8b268]" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <section className={`${CARD} overflow-hidden`}>
        <h3 className="px-5 py-4 border-b border-[#efeae0] dark:border-[#1e2722] text-sm font-display font-semibold">
          À faire aujourd’hui
        </h3>
        <div className="divide-y divide-[#efeae0] dark:divide-[#1e2722]">
          {pendingCount > 0 && (
            <Task icon={ReceiptText} title={`${pendingCount} paiement(s) à valider`} detail="Vérifiez le dépôt puis activez l’atelier." onClick={() => onOpenSection('payments')} />
          )}
          {locked.length > 0 && (
            <Task icon={Lock} title={`${locked.length} PIN bloqué(s)`} detail="Débloquez l’accès de l’atelier." onClick={() => props.onManage(locked[0].id)} />
          )}
          {followUp.length > 0 && (
            <Task icon={Clock} title={`${followUp.length} atelier(s) à relancer`} detail="Leur accès se termine dans 5 jours ou moins." onClick={() => onOpenWorkshops('all')} />
          )}
          {nothingToDo && (
            <p className={`px-5 py-6 flex items-center justify-center gap-2 text-sm ${MUTED}`}>
              <CheckCircle2 className="w-5 h-5 text-[#14382c] dark:text-[#36c18b]" />
              Tout est à jour.
            </p>
          )}
        </div>
      </section>

      <div className="grid xl:grid-cols-2 gap-6 items-start">
        <WorkshopList title="À relancer" empty="Aucun accès ne se termine bientôt." workshops={followUp.slice(0, 6)} statusOf={props.statusOf} onManage={props.onManage} />
        <WorkshopList title="Derniers inscrits" empty="Aucun atelier inscrit pour le moment." workshops={workshops.slice(0, 6)} statusOf={props.statusOf} onManage={props.onManage} />
      </div>
    </div>
  );
}
