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
}

export function AdminAgentsSection({ onFeedback }: AdminAgentsSectionProps) {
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
    async (mk: string) => {
      setLoading(true);
      try {
        const res = await authFetch(`/api/admin/agents?month=${encodeURIComponent(mk)}`);
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          onFeedback(body.error || 'Impossible de charger les agents terrain.', true);
          return;
        }
        const payload = (await res.json()) as AdminAgentsPayload;
        setData(payload);
      } catch {
        onFeedback('Impossible de charger les agents terrain.', true);
      } finally {
        setLoading(false);
      }
    },
    [onFeedback],
  );

  useEffect(() => {
    void loadAgents(monthKey);
  }, [monthKey, loadAgents]);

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
          <h2 className="text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
            Agents terrain & recrutement
          </h2>
          <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            Objectif mensuel : 120 comptes (5/jour) · Salaire de base 50 000 F + prime automatique de 5 000 F par compte au-delà de 120.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => e.target.value && setMonthKey(e.target.value)}
            aria-label="Mois de paie"
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-sm font-mono-num"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAgents(monthKey)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || data.agents.length === 0}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Recruter un agent</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
            Agents actifs
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">
            {data?.stats.activeAgents ?? 0}
            <span className="text-sm font-normal text-[#5e7a8f] dark:text-[#8db2c9]">
              {' '}
              / {data?.stats.totalAgents ?? 0}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
            Comptes créés ({monthKey})
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">
            {data?.stats.monthTotalAccounts ?? 0}
          </p>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 font-mono-num">
            Aujourd’hui : {data?.stats.todayTotalAccounts ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
            Objectif 120 atteint
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1 text-[#067647] dark:text-[#6ce9a6]">
            {data?.stats.targetReachedCount ?? 0}
          </p>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            agent(s) éligible(s) ce mois
          </p>
        </div>

        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
            Paie & primes estimées
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono-num mt-1 text-[#0b6fa8] dark:text-[#7cc9f2]">
            {formatMoney(data?.stats.totalPayroll ?? 0)}
          </p>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            Pour le mois {monthKey}
          </p>
        </div>
      </div>

      {/* Agents Table */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
        {!data || data.agents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <UserPlus className="w-8 h-8 text-[#7c99ae] mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold">Aucun agent terrain recruté</p>
              <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                Créez un agent pour lui donner son lien personnel et son tableau de bord de terrain.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Recruter mon premier agent</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] text-[11px] font-semibold uppercase tracking-wide text-[#5e7a8f] dark:text-[#8db2c9]">
                  <th className="py-3 px-4">Agent & zone</th>
                  <th className="py-3 px-4">Aujourd’hui</th>
                  <th className="py-3 px-4">Progression ({monthKey})</th>
                  <th className="py-3 px-4">Rémunération & prime</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b] text-sm">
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
                      className="hover:bg-[#f7fafd] dark:hover:bg-[#0e2230] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                          {ag.name}
                          {!ag.active && (
                            <span className="ms-2 text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                              Suspendu
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num">
                          {ag.code}
                          {ag.phone ? ` · ${ag.phone}` : ''}
                          {ag.zone ? ` · ${ag.zone}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono-num">
                        <span className="font-bold">{ag.todayCount}</span>
                        <span className="text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                          {' '}
                          / {ag.dailyTarget}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                          <span className="font-bold">
                            {ag.monthCount} / {ag.monthlyTarget}
                          </span>
                          <span className="text-[#5e7a8f] dark:text-[#8db2c9]">
                            Total : {ag.totalCount}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#e6f0f7] dark:bg-[#1a3447] overflow-hidden">
                          <div
                            className={`h-full ${
                              ag.monthCount >= ag.monthlyTarget
                                ? 'bg-[#067647] dark:bg-[#6ce9a6]'
                                : 'bg-[#0b6fa8] dark:bg-[#7cc9f2]'
                            }`}
                            style={{ width: `${ag.compensation.progressPercent}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6]">
                          {formatMoney(ag.compensation.totalPay)}
                        </div>
                        <div className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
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
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold flex items-center gap-1 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
                          >
                            {copiedKey === `ref-${ag.id}` ? (
                              <Check className="w-3.5 h-3.5 text-[#067647]" />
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
                              className="w-8 h-8 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-[#067647] dark:text-[#6ce9a6] hover:bg-[#ecfdf3] dark:hover:bg-[#133528] flex items-center justify-center"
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
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold flex items-center gap-1"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071824]/55"
          role="dialog"
          aria-modal="true"
          aria-label="Recruter un agent terrain"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#d4e3ee] dark:border-[#24445a] bg-white dark:bg-[#0f2433]">
            <div className="px-5 py-4 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Recruter un nouvel agent terrain</h3>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                  Son lien personnel et son accès /agent seront actifs immédiatement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateAgent(e)} className="p-5 space-y-4">
              {formError && (
                <p className="text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Nom complet *</span>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ex. Marc Nguema"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Téléphone WhatsApp</span>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+237 6XX XX XX XX"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Ville / Zone</span>
                  <input
                    type="text"
                    value={formZone}
                    onChange={(e) => setFormZone(e.target.value)}
                    placeholder="Ex. Douala - Akwa"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Code PIN 4 chiffres *</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={formPin}
                    onChange={(e) => setFormPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Ex. 4512"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num tracking-[0.2em]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Code agent (auto si vide)</span>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    placeholder="Ex. AG-MARC01"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num uppercase"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Objectif mensuel</span>
                  <input
                    type="number"
                    min={1}
                    value={formMonthlyTarget}
                    onChange={(e) => setFormMonthlyTarget(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Objectif / jour</span>
                  <input
                    type="number"
                    min={1}
                    value={formDailyTarget}
                    onChange={(e) => setFormDailyTarget(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Salaire base (120 comptes)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={formBaseSalary}
                    onChange={(e) => setFormBaseSalary(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Prime par compte (&gt;120)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={formBonusStep}
                    onChange={(e) => setFormBonusStep(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-sm font-mono-num"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold disabled:opacity-50"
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
          className="fixed inset-0 z-50 flex justify-end bg-[#071824]/55"
          role="dialog"
          aria-modal="true"
          aria-label={`Gestion de ${selectedAgent.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAgentId(null);
          }}
        >
          <div className="w-full max-w-xl h-full bg-white dark:bg-[#0f2433] border-l border-[#d4e3ee] dark:border-[#24445a] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">{selectedAgent.name}</h3>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num">
                  Code : {selectedAgent.code}
                  {selectedAgent.phone ? ` · ${selectedAgent.phone}` : ''}
                  {selectedAgent.zone ? ` · ${selectedAgent.zone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAgentId(null)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Pay summary */}
              <div className="rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f7fafd] dark:bg-[#0b1b26] p-4 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                    Mois ({monthKey})
                  </p>
                  <p className="text-lg font-bold font-mono-num">
                    {selectedAgent.monthCount} / {selectedAgent.monthlyTarget}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                    Base + Prime
                  </p>
                  <p className="text-sm font-semibold font-mono-num">
                    {formatMoney(selectedAgent.compensation.baseSalary)} +{' '}
                    {formatMoney(selectedAgent.compensation.bonus)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                    Total à verser
                  </p>
                  <p className="text-lg font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6]">
                    {formatMoney(selectedAgent.compensation.totalPay)}
                  </p>
                </div>
              </div>

              {/* Links & Access */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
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
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold flex items-center gap-1.5"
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
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier lien tableau de bord agent</span>
                  </button>
                </div>
              </div>

              {/* Reset PIN & Suspend */}
              <div className="space-y-3 pt-4 border-t border-[#e2ecf4] dark:border-[#1f3d52]">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                  <span>Sécurité & statut</span>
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
                    className="w-40 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0b1b26] text-xs font-mono-num"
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
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0b6fa8] text-white text-xs font-semibold disabled:opacity-50"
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
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] flex items-center gap-1.5"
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
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#067647] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Réactiver</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Accounts Created by This Agent */}
              <div className="space-y-2.5 pt-4 border-t border-[#e2ecf4] dark:border-[#1f3d52]">
                <h4 className="text-sm font-bold">
                  Comptes tailleurs créés en {monthKey} ({selectedAgent.monthAccounts.length})
                </h4>
                {selectedAgent.monthAccounts.length === 0 ? (
                  <p className="text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                    Aucun compte créé par cet agent sur ce mois.
                  </p>
                ) : (
                  <div className="rounded-xl border border-[#e2ecf4] dark:border-[#1f3d52] divide-y divide-[#ebf2f7] dark:divide-[#1c384b] max-h-64 overflow-y-auto">
                    {selectedAgent.monthAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">
                            {acc.atelierName || 'Atelier'}
                          </p>
                          <p className="text-[#4b677d] dark:text-[#9dbdd2] truncate">
                            {acc.email}
                            {acc.atelierPhone ? ` · ${acc.atelierPhone}` : ''}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono-num text-[#5e7a8f] dark:text-[#8db2c9] shrink-0">
                          {new Date(acc.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Delete Agent */}
              <div className="pt-4 border-t border-[#e2ecf4] dark:border-[#1f3d52]">
                {confirmDeleteId !== selectedAgent.id ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedAgent.id)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] flex items-center gap-1.5"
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
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b42318] text-white text-xs font-semibold"
                    >
                      Confirmer suppression
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs"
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
