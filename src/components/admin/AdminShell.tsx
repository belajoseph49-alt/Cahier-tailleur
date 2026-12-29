import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  ReceiptText,
  RefreshCw,
  Settings2,
  Store,
  Sun,
  UserPlus,
  Users,
  X,
  Wallet,
} from 'lucide-react';
import type { AdminSection } from './adminSections';

type Icon = React.ComponentType<{ className?: string }>;
type NavItem = { id: AdminSection; label: string; icon: Icon };

const NAV_GROUPS: ReadonlyArray<{ title: string; items: NavItem[] }> = [
  {
    title: 'Pilotage',
    items: [{ id: 'overview', label: 'Accueil', icon: LayoutDashboard }],
  },
  {
    title: 'Clients',
    items: [
      { id: 'workshops', label: 'Ateliers', icon: Store },
      { id: 'map', label: 'Carte', icon: Globe },
      { id: 'agents', label: 'Agents terrain', icon: UserPlus },
    ],
  },
  {
    title: 'Argent',
    items: [
      { id: 'payments', label: 'Paiements', icon: ReceiptText },
      { id: 'finance', label: 'Finance du mois', icon: Wallet },
    ],
  },
  {
    title: 'Réglages',
    items: [
      { id: 'updates', label: 'Mises à jour', icon: Megaphone },
      { id: 'codes', label: 'Codes d’accès', icon: KeyRound },
      { id: 'admins', label: 'Administrateurs', icon: Users },
      { id: 'security', label: 'Outils et sécurité', icon: Settings2 },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
/** The three screens used every day stay under the thumb on a phone. */
const PHONE_TABS: AdminSection[] = ['overview', 'workshops', 'payments'];

const ICON_BUTTON =
  'w-10 h-10 shrink-0 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#131916] items-center justify-center hover:bg-[#f2eee6] dark:hover:bg-[#1e2722] transition-colors';

export interface AdminShellProps {
  section: AdminSection;
  onSelect: (section: AdminSection) => void;
  counts: Partial<Record<AdminSection, number>>;
  email: string;
  loading: boolean;
  darkMode: boolean;
  linkCopied: boolean;
  onRefresh: () => void;
  onCopyLink: () => void;
  onToggleDark: () => void;
  onSignOut: () => void;
  onBack: () => void;
  children: React.ReactNode;
}

function CountBadge({ value, urgent }: { value?: number; urgent: boolean }) {
  if (!value) return null;
  return (
    <span
      className={`min-w-[22px] px-1.5 py-0.5 rounded-full text-center text-[11px] font-semibold font-mono-num ${
        urgent ? 'bg-[#d8b268] text-[#0b0f0d]' : 'bg-white/10 text-[#cfe0d7]'
      }`}
    >
      {value}
    </span>
  );
}

function RailNav({
  section,
  counts,
  onSelect,
}: Pick<AdminShellProps, 'section' | 'counts' | 'onSelect'>) {
  return (
    <nav aria-label="Menu administration" className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7f9a8d]">
            {group.title}
          </p>
          {group.items.map(({ id, label, icon: ItemIcon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(id)}
                className={`w-full min-h-[42px] px-3 rounded-xl text-sm flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-[#f7f1e3] text-[#0b3a29] font-semibold'
                    : 'text-[#cfe0d7] hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <ItemIcon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                <CountBadge value={counts[id]} urgent={id === 'payments'} />
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <span className="w-10 h-10 rounded-xl bg-[#d8b268] text-[#0b3a29] font-display font-semibold text-xl flex items-center justify-center">
        C
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-display font-semibold text-white">
          Cahier du tailleur
        </span>
        <span className="block text-[11px] text-[#7f9a8d]">Administration</span>
      </span>
    </div>
  );
}

function TopBar(props: AdminShellProps & { title: string }) {
  return (
    <header className="sticky top-0 z-30 bg-[#faf7f2]/95 dark:bg-[#0b0f0d]/95 backdrop-blur-md border-b border-[#e9e3d7] dark:border-[#232d28]">
      <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-display font-semibold tracking-tight truncate">{props.title}</h1>
          <p className="text-[11px] text-[#5b665f] dark:text-[#a9b5ae] truncate">{props.email}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={props.onBack} aria-label="Retour au cahier" title="Retour au cahier" className={`flex ${ICON_BUTTON}`}>
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button type="button" disabled={props.loading} onClick={props.onRefresh} aria-label="Actualiser" title="Actualiser" className={`flex ${ICON_BUTTON}`}>
            <RefreshCw className={`w-4 h-4 ${props.loading ? 'animate-spin' : ''}`} />
          </button>
          <button type="button" onClick={props.onCopyLink} aria-label="Copier le lien de cette page" title="Copier le lien de cette page" className={`hidden sm:flex ${ICON_BUTTON}`}>
            {props.linkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
          <button type="button" onClick={props.onToggleDark} aria-label="Changer de thème" title="Changer de thème" className={`hidden sm:flex ${ICON_BUTTON}`}>
            {props.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button type="button" onClick={props.onSignOut} aria-label="Déconnexion" title="Déconnexion" className={`flex ${ICON_BUTTON} text-[#b92b27] dark:text-[#f27c75]`}>
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

function PhoneTabs({
  section,
  counts,
  onSelect,
  onMore,
}: Pick<AdminShellProps, 'section' | 'counts' | 'onSelect'> & { onMore: () => void }) {
  const idle = 'text-[#6c7770] dark:text-[#89988f]';
  return (
    <nav
      aria-label="Raccourcis"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 border-t border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] pb-[env(safe-area-inset-bottom,0px)]"
    >
      {ALL_ITEMS.filter((item) => PHONE_TABS.includes(item.id)).map(({ id, label, icon: ItemIcon }) => (
        <button
          key={id}
          type="button"
          aria-current={section === id ? 'page' : undefined}
          onClick={() => onSelect(id)}
          className={`relative min-h-[60px] flex flex-col items-center justify-center gap-1 text-[11px] ${
            section === id ? 'text-[#14382c] dark:text-[#d8b268] font-semibold' : idle
          }`}
        >
          <ItemIcon className="w-5 h-5" />
          <span>{label}</span>
          {id === 'payments' && !!counts[id] && (
            <span className="absolute top-1.5 ms-7 min-w-[18px] px-1 rounded-full bg-[#b92b27] text-white text-[10px] font-semibold">
              {counts[id]}
            </span>
          )}
        </button>
      ))}
      <button type="button" onClick={onMore} className={`min-h-[60px] flex flex-col items-center justify-center gap-1 text-[11px] ${idle}`}>
        <Menu className="w-5 h-5" />
        <span>Plus</span>
      </button>
    </nav>
  );
}

function PhoneMenu(props: AdminShellProps & { onClose: () => void }) {
  const action = 'flex-1 min-h-[40px] rounded-xl text-xs font-semibold text-[#cfe0d7] hover:bg-white/10';
  return (
    <div
      className="lg:hidden fixed inset-0 z-50 flex justify-end bg-[#0b0f0d]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div className="w-72 max-w-[85vw] h-full overflow-y-auto bg-[#0b3a29] dark:bg-[#080b0a] p-4 space-y-5">
        <div className="flex items-center justify-between">
          <Brand />
          <button type="button" onClick={props.onClose} aria-label="Fermer le menu" className="w-10 h-10 rounded-xl text-white hover:bg-white/10 flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
        <RailNav section={props.section} counts={props.counts} onSelect={props.onSelect} />
        <div className="flex gap-2 pt-2 border-t border-white/10">
          <button type="button" onClick={props.onToggleDark} className={action}>
            {props.darkMode ? 'Mode clair' : 'Mode sombre'}
          </button>
          <button type="button" onClick={props.onCopyLink} className={action}>
            {props.linkCopied ? 'Lien copié' : 'Copier le lien'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminShell(props: AdminShellProps) {
  const { section, counts, children } = props;
  const [menuOpen, setMenuOpen] = useState(false);
  const title = ALL_ITEMS.find((item) => item.id === section)?.label ?? 'Accueil';

  const select = (next: AdminSection) => {
    props.onSelect(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-[100dvh] flex bg-[#faf7f2] dark:bg-[#0b0f0d] text-[#17221e] dark:text-[#f1f4f2]">
      <aside className="hidden lg:flex sticky top-0 h-[100dvh] w-64 shrink-0 flex-col gap-6 overflow-y-auto bg-[#0b3a29] dark:bg-[#080b0a] p-4">
        <Brand />
        <RailNav section={section} counts={counts} onSelect={select} />
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar {...props} title={title} />
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 space-y-6">
          {children}
        </main>
      </div>

      <PhoneTabs section={section} counts={counts} onSelect={select} onMore={() => setMenuOpen(true)} />
      {menuOpen && <PhoneMenu {...props} onSelect={select} onClose={() => setMenuOpen(false)} />}
    </div>
  );
}
