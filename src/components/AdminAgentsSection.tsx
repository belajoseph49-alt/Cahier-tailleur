import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  KeyRound,
  MessageCircle,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  buildWhatsAppUrl,
  currentMonthKey,
  formatMoney,
} from '../utils/tailor';
import {
  DEFAULT_AGENT_BASE_SALARY,
  DEFAULT_AGENT_BONUS_STEP,
  DEFAULT_AGENT_DAILY_TARGET,
  DEFAULT_AGENT_MONTHLY_TARGET,
  buildAgentPortalUrl,
  buildAgentReferralUrl,
  groupRecruitedAccountsByDate,
  type AgentCompensationBreakdown,
} from '../utils/agentCompensation';
import { buildCsvContent, downloadCsvFile } from '../utils/adminExport';

export interface AdminFieldAgentItem {
  id: number;
  name: string;
  code: string;
  phone: string;
  zone: string;
  active: boolean;
  monthlyTarget: number;
  dailyTarget: number;
  baseSalary: number;
  bonusPerStep: number;
  todayCount: number;
  monthCount: number;
  totalCount: number;
  compensation: AgentCompensationBreakdown;
  monthAccounts: Array<{
    id: number;
    atelierName: string;
    email: string;
    atelierPhone: string;
    status: 'trial' | 'active' | 'expired' | 'suspended';
    createdAt: string;
  }>;
  createdAt: string;
}

interface AdminAgentsPayload {
  monthKey: string;
  stats: {
    totalAgents: number;
    activeAgents: number;
    todayTotalAccounts: number;
    monthTotalAccounts: number;
    targetReachedCount: number;
    totalPayroll: number;
  };
  agents: AdminFieldAgentItem[];
}

interface AdminAgentsSectionProps {
  onFeedback: (msg: string, isError?: boolean) => void;
  refreshSignal?: number;
}

export function AdminAgentsSection({
  onFeedback,
  refreshSignal = 0,
}: AdminAgentsSectionProps) {
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [data, setData] = useState<AdminAgentsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formZone, setFormZone] = useState('');
  const [formPin, setFormPin] = useState('');
  const [formMonthlyTarget, setFormMonthlyTarget] = useState(
    String(DEFAULT_AGENT_MONTHLY_TARGET),
  );
  const [formDailyTarget, setFormDailyTarget] = useState(
    String(DEFAULT_AGENT_DAILY_TARGET),
  );
  const [formBaseSalary, setFormBaseSalary] = useState(
    String(DEFAULT_AGENT_BASE_SALARY),
  );
  const [formBonusStep, setFormBonusStep] = useState(
    String(DEFAULT_AGENT_BONUS_STEP),
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Inspect / Manage agent modal
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadAgents = useCallback(
    async (mk: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await authFetch(`/api/admin/agents?month=${encodeURIComponent(mk)}`);
        if (!res.ok) {
          if (!silent) {
            const body = (await res.json().catch(() => ({}))) as { error?: string };
            onFeedback(body.error || 'Impossible de charger les agents terrain.', true);
          }
          return;
        }
        const payload = (await res.json()) as AdminAgentsPayload;
        setData(payload);
      } catch {
        if (!silent) {
          onFeedback('Impossible de charger les agents terrain.', true);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onFeedback],
  );

  useEffect(() => {
    void loadAgents(monthKey, false);
  }, [monthKey, loadAgents]);

  useEffect(() => {
    if (refreshSignal > 0) {
      void loadAgents(monthKey, true);
    }
  }, [refreshSignal, monthKey, loadAgents]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const selectedAgent =
    data?.agents.find((a) => a.id === selectedAgentId) ?? null;

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formName.trim()) {
      setFormError('Indiquez le nom complet de l’agent.');
      return;
    }
    if (!/^\d{4}$/.test(formPin.trim())) {
      setFormError('Le code PIN doit contenir exactement 4 chiffres.');
      return;
    }
    setCreating(true);
    try {
      const res = await authFetch('/api/admin/agents', {
        method: 'POST',
        body: JSON.stringify({
          name: formName.trim(),
          code: formCode.trim() || undefined,
          phone: formPhone.trim(),
          zone: formZone.trim(),
          pin: formPin.trim(),
          monthlyTarget: Number(formMonthlyTarget) || DEFAULT_AGENT_MONTHLY_TARGET,
          dailyTarget: Number(formDailyTarget) || DEFAULT_AGENT_DAILY_TARGET,
          baseSalary: Number(formBaseSalary) || DEFAULT_AGENT_BASE_SALARY,
          bonusPerStep: Number(formBonusStep) || DEFAULT_AGENT_BONUS_STEP,
          month: monthKey,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as AdminAgentsPayload & {
        createdCode?: string;
        error?: string;
      };
      if (!res.ok) {
        setFormError(body.error || 'Impossible de recruter cet agent.');
        return;
      }
      setData(body);
      setCreateOpen(false);
      setFormName('');
      setFormCode('');
      setFormPhone('');
      setFormZone('');
      setFormPin('');
      onFeedback(
        body.createdCode
          ? `Agent recruté ! Code : ${body.createdCode}`
          : 'Agent recruté avec succès.',
      );
    } catch {
      setFormError('Erreur réseau.');
    } finally {
      setCreating(false);
    }
  };

  const handlePatchAgent = async (
    agentId: number,
    patch: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyId(agentId);
    try {
      const res = await authFetch(`/api/admin/agents/${agentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, month: monthKey }),
      });
      const body = (await res.json().catch(() => ({}))) as AdminAgentsPayload & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Action impossible.', true);
        return;
      }
      setData(body);
      onFeedback(successMsg);
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAgent = async (agentId: number) => {
    setBusyId(agentId);
    try {
      const res = await authFetch(
        `/api/admin/agents/${agentId}?month=${encodeURIComponent(monthKey)}`,
        { method: 'DELETE' },
      );
      const body = (await res.json().catch(() => ({}))) as AdminAgentsPayload & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de supprimer cet agent.', true);
        return;
      }
      setData(body);
      setConfirmDeleteId(null);
      if (selectedAgentId === agentId) setSelectedAgentId(null);
      onFeedback('Agent supprimé.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyId(null);
    }
  };

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onFeedback(label);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const csv = buildCsvContent(
      [
        'Nom agent',
        'Code',
        'Téléphone',
        'Zone',
        'Statut',
        'Aujourd’hui',
        `Mois (${data.monthKey})`,
        'Objectif mois',
        'Comptes bonus (>120)',
        'Total cumulé',
        'Salaire base (FCFA)',
        'Prime (5000 F/compte)',
        'Total à payer (FCFA)',
      ],
      data.agents.map((a) => [
        a.name,
        a.code,
        a.phone,
        a.zone,
        a.active ? 'Actif' : 'Suspendu',
        a.todayCount,
        a.monthCount,
        a.monthlyTarget,
        a.compensation.extraAccounts,
        a.totalCount,
        a.compensation.baseSalary,
        a.compensation.bonus,
        a.compensation.totalPay,
      ]),
    );
    downloadCsvFile(`agents-terrain-${data.monthKey}.csv`, csv);
    onFeedback('Rapport CSV des agents exporté.');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-[#101613] dark:text-[#f1f4f2]">
            Agents terrain &amp; recrutement
          </h2>
          <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
            Objectif mensuel : 120 comptes (5/jour) · Base 50 000 F + prime de 5 000 F par compte au-delà de 120.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => e.target.value && setMonthKey(e.target.value)}
            aria-label="Mois de paie"
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAgents(monthKey)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || data.agents.length === 0}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Recruter un agent</span>
          </button>
        </div>
      </div>

      {/* Unified 4-metric KPI strip */}
      <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-x divide-[#e8ede9] dark:divide-[#1e2722] overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
            Agents actifs
          </p>
          <p className="text-2xl font-semibold font-mono-num mt-1.5">
            {data?.stats.activeAgents ?? 0}
            <span className="text-sm font-normal text-[#6c7770] dark:text-[#89988f]">
              {' '}
              / {data?.stats.totalAgents ?? 0}
            </span>
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
            Comptes créés ({monthKey})
          </p>
          <p className="text-2xl font-semibold font-mono-num mt-1.5">
            {data?.stats.monthTotalAccounts ?? 0}
          </p>
          <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5 font-mono-num">
            Aujourd’hui : {data?.stats.todayTotalAccounts ?? 0}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
            Objectif 120 atteint
          </p>
          <p className="text-2xl font-semibold font-mono-num mt-1.5 text-[#0f5c46] dark:text-[#36c18b]">
            {data?.stats.targetReachedCount ?? 0}
          </p>
          <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
            agent(s) éligible(s) ce mois
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
            Paie &amp; primes estimées
          </p>
          <p className="text-xl sm:text-2xl font-semibold font-mono-num mt-1.5 text-[#8c641c] dark:text-[#d8b268]">
            {formatMoney(data?.stats.totalPayroll ?? 0)}
          </p>
          <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
            Pour le mois {monthKey}
          </p>
        </div>
      </div>

      {/* Agents Table */}
      <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
        {!data || data.agents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <UserPlus className="w-8 h-8 text-[#8c641c] dark:text-[#d8b268] mx-auto opacity-80" />
            <div className="space-y-1">
              <p className="text-sm font-display font-semibold">Aucun agent terrain recruté</p>
              <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                Créez un agent pour lui donner son lien personnel et son tableau de bord de terrain.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Recruter mon premier agent</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] text-[11px] font-semibold uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                  <th className="py-3 px-4">Agent &amp; zone</th>
                  <th className="py-3 px-4">Aujourd’hui</th>
                  <th className="py-3 px-4">Progression ({monthKey})</th>
                  <th className="py-3 px-4">Rémunération &amp; prime</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] text-sm">
                {data.agents.map((ag) => {
                  const refUrl = buildAgentReferralUrl(origin, ag.code);
                  const portalUrl = buildAgentPortalUrl(origin, ag.code);
                  const waHref = ag.phone
                    ? buildWhatsAppUrl(
                        ag.phone,
                        `Bonjour ${ag.name}, voici votre espace Agent Terrain Cahier du tailleur :\nTableau de bord : ${portalUrl}\nVotre code : ${ag.code}\nLien de parrainage tailleurs : ${refUrl}`,
                      )
                    : null;

                  return (
                    <tr
                      key={ag.id}
                      className="hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#101613] dark:text-[#f1f4f2]">
                          {ag.name}
                          {!ag.active && (
                            <span className="ms-2 text-xs font-semibold text-[#b92b27] dark:text-[#f27c75]">
                              Suspendu
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#5b665f] dark:text-[#a9b5ae] font-mono-num">
                          {ag.code}
                          {ag.phone ? ` · ${ag.phone}` : ''}
                          {ag.zone ? ` · ${ag.zone}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono-num">
                        <span className="font-bold">{ag.todayCount}</span>
                        <span className="text-xs text-[#6c7770] dark:text-[#89988f]">
                          {' '}
                          / {ag.dailyTarget}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                          <span className="font-bold">
                            {ag.monthCount} / {ag.monthlyTarget}
                          </span>
                          <span
                            className={`font-semibold ${
                              ag.monthCount >= ag.monthlyTarget
                                ? 'text-[#0f5c46] dark:text-[#36c18b]'
                                : 'text-[#8c641c] dark:text-[#d8b268]'
                            }`}
                          >
                            {ag.monthCount >= ag.monthlyTarget
                              ? 'Objectif atteint'
                              : `Reste ${ag.compensation.remainingForTarget}`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#e8ede9] dark:bg-[#232d28] overflow-hidden">
                          <div
                            className={`h-full ${
                              ag.monthCount >= ag.monthlyTarget
                                ? 'bg-[#0f5c46] dark:bg-[#36c18b]'
                                : 'bg-[#8c641c] dark:bg-[#d8b268]'
                            }`}
                            style={{ width: `${ag.compensation.progressPercent}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-[#6c7770] dark:text-[#89988f] mt-1 font-mono-num">
                          Cumul total : {ag.totalCount}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold font-mono-num text-[#0f5c46] dark:text-[#36c18b]">
                          {formatMoney(ag.compensation.totalPay)}
                        </div>
                        <div className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
                          {ag.compensation.tier === 'en_cours'
                            ? `Reste ${ag.compensation.remainingForTarget} comptes`
                            : `Base ${formatMoney(ag.compensation.baseSalary)} + Prime ${formatMoney(ag.compensation.bonus)}${
                                ag.compensation.extraAccounts > 0
                                  ? ` (+${ag.compensation.extraAccounts} × ${formatMoney(ag.bonusPerStep)})`
                                  : ''
                              }`}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyText(`ref-${ag.id}`, refUrl, 'Lien parrainage copié.')}
                            title="Copier le lien de parrainage"
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold flex items-center gap-1 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors"
                          >
                            {copiedKey === `ref-${ag.id}` ? (
                              <Check className="w-3.5 h-3.5 text-[#0f5c46]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Lien</span>
                          </button>
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Envoyer les accès à ${ag.name} sur WhatsApp`}
                              className="w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#ebf4f0] dark:hover:bg-[#10241c] flex items-center justify-center transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAgentId(ag.id);
                              setNewPinDraft('');
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Gérer</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Agent Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0f0d]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Recruter un agent terrain"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] shadow-2xl">
            <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-semibold">
                  Recruter un nouvel agent terrain
                </h3>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                  Son lien personnel et son accès /agent seront actifs immédiatement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateAgent(e)} className="p-5 space-y-4">
              {formError && (
                <p className="text-xs font-semibold text-[#b92b27] dark:text-[#f27c75]">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Nom complet *
                  </span>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ex. Marc Nguema"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Téléphone WhatsApp
                  </span>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+237 6XX XX XX XX"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Ville / Zone
                  </span>
                  <input
                    type="text"
                    value={formZone}
                    onChange={(e) => setFormZone(e.target.value)}
                    placeholder="Ex. Douala - Akwa"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Code PIN 4 chiffres *
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={formPin}
                    onChange={(e) => setFormPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Ex. 4512"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num tracking-[0.2em]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Code agent (auto si vide)
                  </span>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    placeholder="Ex. AG-MARC01"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num uppercase"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Objectif mensuel
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={formMonthlyTarget}
                    onChange={(e) => setFormMonthlyTarget(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Objectif / jour
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={formDailyTarget}
                    onChange={(e) => setFormDailyTarget(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Salaire base (120 comptes)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={formBaseSalary}
                    onChange={(e) => setFormBaseSalary(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Prime par compte (&gt;120)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={formBonusStep}
                    onChange={(e) => setFormBonusStep(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-sm"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-50 transition-colors"
                >
                  {creating ? 'Création...' : 'Recruter l’agent'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Agent Detail & Management Drawer */}
      {selectedAgent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0b0f0d]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Gestion de ${selectedAgent.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAgentId(null);
          }}
        >
          <div className="w-full max-w-xl h-full bg-white dark:bg-[#131916] border-l border-[#dfe5e0] dark:border-[#232d28] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-display font-semibold">{selectedAgent.name}</h3>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] font-mono-num">
                  Code : {selectedAgent.code}
                  {selectedAgent.phone ? ` · ${selectedAgent.phone}` : ''}
                  {selectedAgent.zone ? ` · ${selectedAgent.zone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAgentId(null)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Pay summary */}
              <div className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-4 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Mois ({monthKey})
                  </p>
                  <p className="text-lg font-semibold font-mono-num">
                    {selectedAgent.monthCount} / {selectedAgent.monthlyTarget}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Base + Prime
                  </p>
                  <p className="text-sm font-semibold font-mono-num">
                    {formatMoney(selectedAgent.compensation.baseSalary)} +{' '}
                    {formatMoney(selectedAgent.compensation.bonus)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Total à verser
                  </p>
                  <p className="text-lg font-semibold font-mono-num text-[#0f5c46] dark:text-[#36c18b]">
                    {formatMoney(selectedAgent.compensation.totalPay)}
                  </p>
                </div>
              </div>

              {/* Links & Access */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-display font-semibold flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
                  <span>Liens de l’agent</span>
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'drawer-ref',
                        buildAgentReferralUrl(origin, selectedAgent.code),
                        'Lien parrainage copié.',
                      )
                    }
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier lien parrainage tailleurs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'drawer-portal',
                        buildAgentPortalUrl(origin, selectedAgent.code),
                        'Lien espace agent copié.',
                      )
                    }
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier lien tableau de bord agent</span>
                  </button>
                </div>
              </div>

              {/* Reset PIN & Suspend */}
              <div className="space-y-3 pt-4 border-t border-[#e8ede9] dark:border-[#1e2722]">
                <h4 className="text-sm font-display font-semibold flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
                  <span>Sécurité &amp; statut</span>
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPinDraft}
                    onChange={(e) =>
                      setNewPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="Nouveau PIN (4 ch.)"
                    className="w-40 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs font-mono-num"
                  />
                  <button
                    type="button"
                    disabled={busyId === selectedAgent.id || newPinDraft.length !== 4}
                    onClick={async () => {
                      await handlePatchAgent(
                        selectedAgent.id,
                        { pin: newPinDraft },
                        'Nouveau PIN enregistré pour l’agent.',
                      );
                      setNewPinDraft('');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold disabled:opacity-50 transition-colors"
                  >
                    Changer PIN
                  </button>

                  {selectedAgent.active ? (
                    <button
                      type="button"
                      disabled={busyId === selectedAgent.id}
                      onClick={() =>
                        void handlePatchAgent(
                          selectedAgent.id,
                          { active: false },
                          'Agent suspendu.',
                        )
                      }
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] flex items-center gap-1.5"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Suspendre</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === selectedAgent.id}
                      onClick={() =>
                        void handlePatchAgent(
                          selectedAgent.id,
                          { active: true },
                          'Agent réactivé.',
                        )
                      }
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Réactiver</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Accounts Created by This Agent — Grouped by Date */}
              <div className="space-y-3 pt-4 border-t border-[#e8ede9] dark:border-[#1e2722]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-display font-semibold">
                    Carnet par date · {monthKey} ({selectedAgent.monthAccounts.length})
                  </h4>
                  <span
                    className={`text-xs font-semibold ${
                      selectedAgent.monthCount >= selectedAgent.monthlyTarget
                        ? 'text-[#0f5c46] dark:text-[#36c18b]'
                        : 'text-[#8c641c] dark:text-[#d8b268]'
                    }`}
                  >
                    {selectedAgent.monthCount >= selectedAgent.monthlyTarget
                      ? 'Objectif mensuel atteint'
                      : `Reste ${selectedAgent.compensation.remainingForTarget}`}
                  </span>
                </div>
                {selectedAgent.monthAccounts.length === 0 ? (
                  <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                    Aucun compte créé par cet agent sur ce mois.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pe-1">
                    {groupRecruitedAccountsByDate(
                      selectedAgent.monthAccounts,
                      selectedAgent.dailyTarget,
                    ).map((day) => (
                      <div
                        key={day.dateKey}
                        className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] overflow-hidden"
                      >
                        <div className="px-3.5 py-2 bg-[#f4f6f4] dark:bg-[#0d1310] border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                            {day.dateLabel}
                          </span>
                          <span
                            className={`font-mono-num font-semibold ${
                              day.dailyTargetReached
                                ? 'text-[#0f5c46] dark:text-[#36c18b]'
                                : 'text-[#6c7770] dark:text-[#89988f]'
                            }`}
                          >
                            {day.count} / {day.dailyTarget}
                            {day.dailyTargetReached ? ' · Jour validé' : ''}
                          </span>
                        </div>
                        <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                          {day.accounts.map((acc) => (
                            <div
                              key={acc.id}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold truncate">
                                  {acc.atelierName || 'Atelier'}
                                </p>
                                <p className="text-[#5b665f] dark:text-[#a9b5ae] truncate">
                                  {acc.email}
                                  {acc.atelierPhone ? ` · ${acc.atelierPhone}` : ''}
                                </p>
                              </div>
                              <span className="text-[11px] font-mono-num text-[#6c7770] dark:text-[#89988f] shrink-0">
                                {new Date(acc.createdAt).toLocaleTimeString('fr-FR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Delete Agent */}
              <div className="pt-4 border-t border-[#e8ede9] dark:border-[#1e2722]">
                {confirmDeleteId !== selectedAgent.id ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedAgent.id)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer cet agent</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === selectedAgent.id}
                      onClick={() => void handleDeleteAgent(selectedAgent.id)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b92b27] text-white text-xs font-semibold"
                    >
                      Confirmer suppression
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
