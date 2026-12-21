import React, { useState, useMemo, useEffect } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { ModulePlaceholder } from '../components/common/ModulePlaceholder';
import { EscalaNivelesChart } from '../components/common/EscalaNivelesChart';
import { SponsorshipModule } from '../components/economy/SponsorshipModule';
import { GlobalTransactionHistoryTable } from '../components/economy/GlobalTransactionHistoryTable';
import {
  Wallet,
  DollarSign,
  TrendingUp,
  Building2,
  ChevronDown,
  CheckCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Globe,
  BarChart3,
  ShieldCheck,
  History,
  Filter,
  ShieldAlert,
  Scale,
  RefreshCw,
  Info,
  Lock,
  PieChart,
  CheckCircle2,
  SlidersHorizontal,
  Handshake,
  ExternalLink,
  Trophy
} from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { PrizeValidationModal } from '../components/economy/PrizeValidationModal';
import {
  calculateClubFinancials,
  formatUSD,
  LEAGUE_ECONOMIES,
  TIER_BUDGET_CAPS,
  getTierBudgetLimits,
  validateClubFinancialHealth,
  auditAndCalibrateAllClubs,
  ClubFinancialHealthAudit,
  parseFormattedCurrency
} from '../utils/finance';
import { syncAndAwardCupPrizesForUser } from '../utils/cupTournamentEngine';
import { getGlobalStorageItem } from '../utils/saveManager';
import { ALL_DATABASE_CLUBS } from '../data/clubs';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export const EconomiaPage: React.FC = () => {
  const { selectedClub, allClubs, treasuryBalanceUSD, financialLogs, refreshClubState } = useNavigation();
  const [showLocalCurrency, setShowLocalCurrency] = useState(true);
  const [activeTab, setActiveTab] = useState<'finanzas' | 'historico_global' | 'patrocinios' | 'validacion_global' | 'grafica_niveles'>('finanzas');
  const [logFilter, setLogFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [auditFilter, setAuditFilter] = useState<'all' | 'alerts' | 'healthy'>('all');
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState<string>(selectedClub.leagueId);
  const [auditSuccessMessage, setAuditSuccessMessage] = useState<string | null>(null);
  const [isPrizeModalOpen, setIsPrizeModalOpen] = useState(false);
  const [prizeModalInitialTab, setPrizeModalInitialTab] = useState<'copa_centroamericana' | 'competitions' | 'corrections'>('copa_centroamericana');

  const openAuditModal = (tab: 'copa_centroamericana' | 'competitions' | 'corrections' = 'copa_centroamericana') => {
    setPrizeModalInitialTab(tab);
    setIsPrizeModalOpen(true);
  };

  // Auditar y forzar la persistencia de premios pendientes para asegurar que se reflejen en los ingresos
  useEffect(() => {
    if (selectedClub) {
      const gameSeedStr = getGlobalStorageItem('cm_game_seed') || '0';
      const gameSeed = parseInt(gameSeedStr, 10);
      const cupsToCheck = ['copa_centroamericana', 'concacaf_champions_cup', `copa_${selectedClub.leagueId}`];
      cupsToCheck.forEach(cupId => {
        try {
          syncAndAwardCupPrizesForUser(cupId, gameSeed, selectedClub.id);
        } catch {}
      });
    }
  }, [selectedClub]);

  const financials = useMemo(() => {
    return calculateClubFinancials(selectedClub);
  }, [selectedClub, financialLogs, treasuryBalanceUSD]);
  const leagueConfig = LEAGUE_ECONOMIES[selectedClub.leagueId] || LEAGUE_ECONOMIES.guatemala;
  const currentTierLimits = getTierBudgetLimits(selectedClub.leagueId);

  // Financial Health of User's Selected Club
  const userClubAudit = useMemo(() => {
    return validateClubFinancialHealth(selectedClub, treasuryBalanceUSD);
  }, [selectedClub, treasuryBalanceUSD]);

  // List of clubs for the chosen league in the validation view
  const leagueClubsToAudit = useMemo(() => {
    const clubsSource = allClubs && allClubs.length > 0 ? allClubs : ALL_DATABASE_CLUBS;
    return clubsSource.filter(c => c.leagueId === selectedLeagueFilter);
  }, [allClubs, selectedLeagueFilter]);

  // Audit reports for all clubs in selected league
  const leagueAuditReports = useMemo(() => {
    return leagueClubsToAudit.map(club => {
      if (club.id === selectedClub.id) {
        return validateClubFinancialHealth(club, treasuryBalanceUSD);
      }
      return validateClubFinancialHealth(club);
    });
  }, [leagueClubsToAudit, selectedClub.id, treasuryBalanceUSD]);

  // Filtered reports
  const filteredAuditReports = useMemo(() => {
    if (auditFilter === 'alerts') {
      return leagueAuditReports.filter(r => r.status !== 'healthy');
    }
    if (auditFilter === 'healthy') {
      return leagueAuditReports.filter(r => r.status === 'healthy');
    }
    return leagueAuditReports;
  }, [leagueAuditReports, auditFilter]);

  // Global League Financial Stats
  const leagueStats = useMemo(() => {
    const totalClubs = leagueAuditReports.length;
    if (totalClubs === 0) return { totalClubs: 0, compliantCount: 0, avgTreasuryUSD: 0, avgWageUSD: 0, complianceRate: 100 };
    
    const compliantCount = leagueAuditReports.filter(r => r.isCompliant).length;
    const totalTreasury = leagueAuditReports.reduce((sum, r) => sum + r.treasuryUSD, 0);
    const totalWage = leagueAuditReports.reduce((sum, r) => sum + r.monthlyWageUSD, 0);

    return {
      totalClubs,
      compliantCount,
      avgTreasuryUSD: Math.round(totalTreasury / totalClubs),
      avgWageUSD: Math.round(totalWage / totalClubs),
      complianceRate: Math.round((compliantCount / totalClubs) * 100)
    };
  }, [leagueAuditReports]);

  const displayCurrency = (amountUSD: number, withPrefix = false) => {
    const isNegative = amountUSD < 0;
    const absAmount = Math.abs(amountUSD);
    const formatted = `€ ${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(absAmount)}`;
    if (isNegative) {
      return `-${formatted}`;
    }
    if (withPrefix && amountUSD > 0) {
      return `+${formatted}`;
    }
    return formatted;
  };

  const isProfitable = financials.netOperatingIncomeUSD >= 0;

  // Generate historical data combining dynamic treasury and estimates
  const historyData = useMemo(() => {
    const currentBudget = treasuryBalanceUSD;
    return [
      { year: '2022', budget: Math.round(currentBudget * 0.7) },
      { year: '2023', budget: Math.round(currentBudget * 0.85) },
      { year: '2024', budget: Math.round(currentBudget * 0.75) },
      { year: '2025', budget: Math.round(currentBudget * 0.9) },
      { year: '2026', budget: currentBudget },
    ];
  }, [treasuryBalanceUSD]);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return financialLogs;
    return financialLogs.filter(l => l.type === logFilter);
  }, [financialLogs, logFilter]);

  const handleRunGlobalAudit = () => {
    const result = auditAndCalibrateAllClubs(leagueClubsToAudit, { autoFix: true });
    setAuditSuccessMessage(
      `Auditoría completada con éxito. Se analizaron ${result.auditedClubs.length} clubes de la liga y se verificaron los topes presupuestarios según los estándares de Transfermarkt y Fair Play.`
    );
    setTimeout(() => {
      setAuditSuccessMessage(null);
    }, 6000);
  };

  // Calculate treasury position percentage for progress visualizer
  const treasuryFillPct = useMemo(() => {
    const ceiling = currentTierLimits.hardCeilingTreasuryUSD;
    return Math.min(100, Math.max(5, Math.round((treasuryBalanceUSD / ceiling) * 100)));
  }, [treasuryBalanceUSD, currentTierLimits.hardCeilingTreasuryUSD]);

  return (
    <div id="screen-economia" className="space-y-5">
      <PageHeader
        id="economia-header"
        title="Finanzas y Validación Global"
        subtitle={`Presupuesto real, masa salarial, control de inflación y límites del Tier para ${selectedClub.name} (${selectedClub.country})`}
        iconName="Wallet"
        badgeText={userClubAudit.status === 'healthy' ? 'Finanzas Reguladas y Estables' : 'En Supervisión Financiera'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => openAuditModal('copa_centroamericana')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/20 hover:bg-amber-500/30 px-3 py-2 text-xs font-bold text-amber-200 transition-colors shadow-sm cursor-pointer"
              title="Auditar distribución de premios de Copa Centroamericana entre todos los clubes"
            >
              <Globe className="h-3.5 w-3.5 text-amber-300" />
              <span>Auditar Copa Centroamericana</span>
            </button>

            <button
              onClick={() => openAuditModal('competitions')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-bold text-slate-200 transition-colors shadow-sm cursor-pointer"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span>Auditoría General</span>
            </button>
            <div
              id="badge-moneda-oficial"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-300 shadow-sm"
              title="Moneda oficial y unificada para todos los equipos del juego"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-400" />
              <span>Moneda Oficial: Euros (€)</span>
            </div>
          </div>
        }
      />

      {/* Sub-pestañas de navegación interna */}
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-800 pb-2">
        <button
          id="tab-economia-finanzas"
          onClick={() => setActiveTab('finanzas')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'finanzas'
              ? 'bg-red-600 text-white shadow-md'
              : 'bg-[#14141d] text-stone-400 hover:text-stone-200 hover:bg-stone-800'
          }`}
        >
          <Wallet className="h-4 w-4" />
          <span>Control Financiero del Club</span>
        </button>

        <button
          id="tab-economia-historico-global"
          onClick={() => setActiveTab('historico_global')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'historico_global'
              ? 'bg-amber-600 text-white shadow-md'
              : 'bg-[#14141d] text-stone-400 hover:text-stone-200 hover:bg-stone-800'
          }`}
        >
          <History className="h-4 w-4 text-amber-300" />
          <span>Histórico Global de Transacciones</span>
        </button>

        <button
          id="tab-economia-patrocinios"
          onClick={() => setActiveTab('patrocinios')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'patrocinios'
              ? 'bg-amber-600 text-white shadow-md'
              : 'bg-[#14141d] text-stone-400 hover:text-stone-200 hover:bg-stone-800'
          }`}
        >
          <Handshake className="h-4 w-4 text-amber-300" />
          <span>Gestión de Patrocinios</span>
        </button>

        <button
          id="tab-economia-validacion-global"
          onClick={() => setActiveTab('validacion_global')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'validacion_global'
              ? 'bg-red-600 text-white shadow-md'
              : 'bg-[#14141d] text-stone-400 hover:text-stone-200 hover:bg-stone-800'
          }`}
        >
          <Scale className="h-4 w-4" />
          <span>Límites Presupuestarios y Validación Global</span>
        </button>

        <button
          id="tab-economia-niveles"
          onClick={() => setActiveTab('grafica_niveles')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'grafica_niveles'
              ? 'bg-red-600 text-white shadow-md'
              : 'bg-[#14141d] text-stone-400 hover:text-stone-200 hover:bg-stone-800'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          <span>Gráfica de Niveles Mundiales (OVR)</span>
        </button>
      </div>

      {activeTab === 'grafica_niveles' && <EscalaNivelesChart />}

      {/* PESTAÑA: HISTÓRICO GLOBAL DE TRANSACCIONES */}
      {activeTab === 'historico_global' && (
        <GlobalTransactionHistoryTable currentClubId={selectedClub.id} />
      )}

      {/* PESTAÑA: GESTIÓN DE PATROCINIOS */}
      {activeTab === 'patrocinios' && (
        <SponsorshipModule
          club={selectedClub}
          showLocalCurrency={showLocalCurrency}
          onNavigateToFinanzas={() => setActiveTab('finanzas')}
        />
      )}

      {/* PESTAÑA 2: VALIDACIÓN GLOBAL Y LÍMITES PRESUPUESTARIOS */}
      {activeTab === 'validacion_global' && (
        <div className="space-y-4">
          {/* Header de Auditoría */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                  <h3 className="text-sm font-black uppercase text-white tracking-wide">
                    Módulo de Validación Global y Control de Inflación
                  </h3>
                </div>
                <p className="text-xs text-stone-400 max-w-3xl">
                  Supervisión del Fair Play Financiero, techos de liquidez y contención de inflación para todos los equipos de la competición.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="btn-run-audit-global"
                  onClick={handleRunGlobalAudit}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Auditar y Regular Liga</span>
                </button>
              </div>
            </div>

            {auditSuccessMessage && (
              <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-300 flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{auditSuccessMessage}</span>
              </div>
            )}

            {/* KPIs de la liga */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-stone-800/80">
              <div className="rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
                <span className="text-[10px] font-bold uppercase text-stone-400 block">Clubes Auditados</span>
                <span className="text-base font-black font-mono text-white">{leagueStats.totalClubs} equipos</span>
                <span className="text-[10px] text-stone-500 block mt-0.5">{leagueConfig.countryName}</span>
              </div>

              <div className="rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
                <span className="text-[10px] font-bold uppercase text-stone-400 block">Cumplimiento Fair Play</span>
                <span className="text-base font-black font-mono text-emerald-400">{leagueStats.complianceRate}%</span>
                <span className="text-[10px] text-stone-500 block mt-0.5">{leagueStats.compliantCount} de {leagueStats.totalClubs} conformes</span>
              </div>

              <div className="rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
                <span className="text-[10px] font-bold uppercase text-stone-400 block">Tesorería Promedio</span>
                <span className="text-base font-black font-mono text-white">{displayCurrency(leagueStats.avgTreasuryUSD)}</span>
                <span className="text-[10px] text-stone-500 block mt-0.5">Techo: {displayCurrency(currentTierLimits.hardCeilingTreasuryUSD)}</span>
              </div>

              <div className="rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
                <span className="text-[10px] font-bold uppercase text-stone-400 block">Nómina Media / Mes</span>
                <span className="text-base font-black font-mono text-amber-400">{displayCurrency(leagueStats.avgWageUSD)}</span>
                <span className="text-[10px] text-stone-500 block mt-0.5">Máx: {displayCurrency(currentTierLimits.maxMonthlyWageUSD)}</span>
              </div>
            </div>
          </div>

          {/* Tarjeta de Límites del Tier Activo y Posición del Club */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Panel de Topes Oficiales */}
            <div className="lg:col-span-1 rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md space-y-3">
              <div className="flex items-center gap-2 border-b border-stone-800 pb-2.5">
                <Lock className="h-4 w-4 text-red-500" />
                <h4 className="text-xs font-black uppercase text-white tracking-wider">
                  Topes Oficiales {currentTierLimits.tierName.split(':')[0]}
                </h4>
              </div>

              <p className="text-[11px] text-stone-400">
                Parámetros macroeconómicos obligatorios para evitar la inflación artificial en este escalón:
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center bg-[#171724] p-2.5 rounded-xl border border-stone-800/80">
                  <span className="text-stone-400">Presupuesto Inicial Típico:</span>
                  <span className="font-mono text-white font-bold">
                    {displayCurrency(currentTierLimits.minStartingBudgetUSD)} - {displayCurrency(currentTierLimits.maxStartingBudgetUSD)}
                  </span>
                </div>

                <div className="flex justify-between items-center bg-[#171724] p-2.5 rounded-xl border border-stone-800/80">
                  <span className="text-stone-400">Tope Máximo de Liquidez:</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {displayCurrency(currentTierLimits.hardCeilingTreasuryUSD)}
                  </span>
                </div>

                <div className="flex justify-between items-center bg-[#171724] p-2.5 rounded-xl border border-stone-800/80">
                  <span className="text-stone-400">Piso de Seguridad Mínimo:</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {displayCurrency(currentTierLimits.minSafetyReserveUSD)}
                  </span>
                </div>

                <div className="flex justify-between items-center bg-[#171724] p-2.5 rounded-xl border border-stone-800/80">
                  <span className="text-stone-400">Límite Salarial Fair Play:</span>
                  <span className="font-mono text-sky-400 font-bold">
                    {currentTierLimits.fairPlaySalaryCapSharePct}% max
                  </span>
                </div>

                <div className="flex justify-between items-center bg-[#171724] p-2.5 rounded-xl border border-stone-800/80">
                  <span className="text-stone-400">Tope Fichaje Individual:</span>
                  <span className="font-mono text-white font-bold">
                    {displayCurrency(currentTierLimits.maxTransferSpendSingleUSD)}
                  </span>
                </div>
              </div>
            </div>

            {/* Visualizador de Posición Presupuestaria de Tu Club */}
            <div className="lg:col-span-2 rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{selectedClub.countryFlag}</span>
                    <div>
                      <h4 className="text-xs font-black uppercase text-white tracking-wider">
                        Estado Presupuestario de {selectedClub.name}
                      </h4>
                      <p className="text-[11px] text-stone-400">
                        Evaluación continua respecto a los techos reglamentarios.
                      </p>
                    </div>
                  </div>

                  <span className={`rounded-xl px-3 py-1 text-xs font-black border ${
                    userClubAudit.status === 'healthy'
                      ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60'
                      : userClubAudit.status === 'warning'
                      ? 'bg-amber-950/60 text-amber-400 border-amber-800/60'
                      : 'bg-red-950/60 text-red-400 border-red-800/60'
                  }`}>
                    {userClubAudit.status === 'healthy' ? '✅ En Rango Óptimo' : userClubAudit.status === 'capped' ? '🛡️ Tope Anti-Inflación Activo' : '⚠️ Atención Requerida'}
                  </span>
                </div>

                {/* Barra de progreso de liquidez */}
                <div className="mt-5 space-y-2">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>Piso de Seguridad ({displayCurrency(currentTierLimits.minSafetyReserveUSD)})</span>
                    <span className="font-bold text-white">Saldo Actual: {displayCurrency(treasuryBalanceUSD)}</span>
                    <span>Tope del Tier ({displayCurrency(currentTierLimits.hardCeilingTreasuryUSD)})</span>
                  </div>

                  <div className="h-4 w-full rounded-full bg-stone-900 overflow-hidden p-0.5 border border-stone-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        treasuryFillPct > 90
                          ? 'bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500'
                          : treasuryFillPct > 60
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${treasuryFillPct}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-[10px] text-stone-500">
                    <span>0%</span>
                    <span>Rango Seguro Operativo</span>
                    <span>100% (Techo Máximo)</span>
                  </div>
                </div>
              </div>

              {/* Recomendaciones y Estado */}
              <div className="rounded-xl bg-[#171724] p-3.5 border border-stone-800/80 space-y-1.5">
                <span className="text-[10px] font-black uppercase text-stone-400 block tracking-wider flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 text-sky-400" />
                  Diagnóstico y Dictamen Económico:
                </span>
                {userClubAudit.violations.length === 0 ? (
                  <p className="text-xs text-emerald-400">
                    Las finanzas de tu club cumplen con todos los criterios de sostenibilidad de la liga. El crecimiento de caja y la masa salarial ({userClubAudit.wageSharePct}% de ingresos) están perfectamente equilibrados.
                  </p>
                ) : (
                  <ul className="text-xs text-amber-300 list-disc list-inside space-y-1">
                    {userClubAudit.violations.map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Tabla de Auditoría de Clubes */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-3">
              <div>
                <h3 className="text-sm font-black uppercase text-white tracking-wide flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
                  Auditoría Financiera de Equipos ({leagueConfig.countryName})
                </h3>
                <p className="text-xs text-stone-400">
                  Verificación de techos de liquidez y masa salarial de cada club en el torneo.
                </p>
              </div>

              {/* Filtros */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-[#1a1a26] p-1 rounded-xl border border-stone-800 text-xs">
                  <button
                    onClick={() => setAuditFilter('all')}
                    className={`px-3 py-1 rounded-lg font-bold transition ${
                      auditFilter === 'all' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Todos ({leagueAuditReports.length})
                  </button>
                  <button
                    onClick={() => setAuditFilter('healthy')}
                    className={`px-3 py-1 rounded-lg font-bold transition ${
                      auditFilter === 'healthy' ? 'bg-emerald-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Saludables ({leagueAuditReports.filter(r => r.status === 'healthy').length})
                  </button>
                  <button
                    onClick={() => setAuditFilter('alerts')}
                    className={`px-3 py-1 rounded-lg font-bold transition ${
                      auditFilter === 'alerts' ? 'bg-amber-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Alertas / Regulados ({leagueAuditReports.filter(r => r.status !== 'healthy').length})
                  </button>
                </div>
              </div>
            </div>

            {/* Tabla */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-3">Club</th>
                    <th className="py-2.5 px-2 text-center">Nivel (OVR)</th>
                    <th className="py-2.5 px-3 text-right">Tesorería</th>
                    <th className="py-2.5 px-3 text-right">Nómina / Mes</th>
                    <th className="py-2.5 px-2 text-center">% FFP</th>
                    <th className="py-2.5 px-3 text-center">Riesgo Inflación</th>
                    <th className="py-2.5 px-3 text-center">Estado Auditoría</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {filteredAuditReports.map(report => {
                    const isUserClub = report.clubId === selectedClub.id;
                    const clubObj = leagueClubsToAudit.find(c => c.id === report.clubId);
                    return (
                      <tr
                        key={report.clubId}
                        className={`hover:bg-stone-800/40 transition ${
                          isUserClub ? 'bg-red-950/20 border-l-2 border-red-500' : ''
                        }`}
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-3 w-3 rounded-full shrink-0"
                              style={{ backgroundColor: clubObj?.primaryColor || '#dc2626' }}
                            />
                            <div>
                              <span className="font-bold text-white flex items-center gap-1.5">
                                {report.clubName}
                                {isUserClub && (
                                  <span className="rounded bg-red-600/80 px-1.5 py-0.2 text-[9px] text-white">TÚ</span>
                                )}
                              </span>
                              <span className="text-[10px] text-stone-500">{clubObj?.realReferenceHint || clubObj?.city}</span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-2 text-center font-mono font-bold text-stone-300">
                          {clubObj?.rating || 60}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-white">
                          {displayCurrency(report.treasuryUSD)}
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-stone-300">
                          {displayCurrency(report.monthlyWageUSD)}
                        </td>

                        <td className="py-3 px-2 text-center font-mono font-bold">
                          <span
                            className={
                              report.wageSharePct <= currentTierLimits.fairPlaySalaryCapSharePct
                                ? 'text-emerald-400'
                                : 'text-red-400'
                            }
                          >
                            {report.wageSharePct}%
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              report.inflationRiskLevel === 'Bajo'
                                ? 'bg-emerald-950/60 text-emerald-400'
                                : report.inflationRiskLevel === 'Moderado'
                                ? 'bg-amber-950/60 text-amber-400'
                                : 'bg-sky-950/60 text-sky-400'
                            }`}
                          >
                            {report.inflationRiskLevel}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              report.status === 'healthy'
                                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60'
                                : report.status === 'capped'
                                ? 'bg-sky-950/80 text-sky-400 border border-sky-800/60'
                                : report.status === 'warning'
                                ? 'bg-amber-950/80 text-amber-400 border border-amber-800/60'
                                : 'bg-red-950/80 text-red-400 border border-red-800/60'
                            }`}
                          >
                            {report.status === 'healthy' && <CheckCircle className="h-3 w-3" />}
                            {report.status === 'capped' && <ShieldCheck className="h-3 w-3" />}
                            {report.status === 'warning' && <AlertTriangle className="h-3 w-3" />}
                            {report.status === 'critical' && <ShieldAlert className="h-3 w-3" />}
                            <span>
                              {report.status === 'healthy'
                                ? 'Saludable'
                                : report.status === 'capped'
                                ? 'Regulado'
                                : report.status === 'warning'
                                ? 'En Límite'
                                : 'Crítico'}
                            </span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 1: FINANZAS Y CONTROL DEL CLUB */}
      {activeTab === 'finanzas' && (
        <>
          {/* Indicador de realidad económica de la Liga & Semáforo FFP */}
          <div id="league-economy-badge" className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{selectedClub.countryFlag}</span>
                <div>
                  <h4 className="text-sm font-black uppercase text-white tracking-wider flex items-center gap-2">
                    Economía de Competición • {selectedClub.country}
                    <span className="rounded-md bg-stone-800 px-2 py-0.5 text-[10px] font-mono text-stone-300">
                      1 USD = {financials.exchangeRate} {financials.currencyCode}
                    </span>
                  </h4>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Parámetros calibrados según la estructura económica de la {selectedClub.leagueName}.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
                <div className="flex-1 md:flex-initial rounded-xl bg-[#1b1b26] border border-stone-800 px-4 py-2 text-left md:text-right">
                  <span className="text-[10px] font-bold uppercase text-stone-400 block">Normativa Fair Play (FFP)</span>
                  <div className="flex items-center md:justify-end gap-2 mt-0.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${
                      financials.wageShareOfRevenuePct <= 60 ? 'bg-emerald-400 animate-pulse' :
                      financials.wageShareOfRevenuePct <= Math.round(leagueConfig.salaryCapShareLimit * 100) ? 'bg-amber-400' : 'bg-red-500'
                    }`} />
                    <span className={`text-xs font-black font-mono ${
                      financials.isCompliantWithFFP ? 'text-emerald-400' : 'text-red-400'
                    }`}>
                      {financials.wageShareOfRevenuePct}% de {Math.round(leagueConfig.salaryCapShareLimit * 100)}% Max
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Visual FFP Progress Bar */}
            <div className="space-y-1.5 pt-1 border-t border-stone-800/80">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-stone-400 flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Estado Regulatorio FFP:
                  <strong className={financials.wageShareOfRevenuePct <= 60 ? 'text-emerald-400 font-bold' : financials.wageShareOfRevenuePct <= 70 ? 'text-amber-400 font-bold' : 'text-red-400 font-bold'}>
                    {financials.wageShareOfRevenuePct <= 60 ? ' Excelente (Sostenibilidad total)' : financials.wageShareOfRevenuePct <= 70 ? ' Aceptable (Margen moderado)' : ' En Riesgo de Sanción'}
                  </strong>
                </span>
                <span className="font-mono text-stone-300 text-[11px]">
                  Masa Salarial: {displayCurrency(financials.playerWagesUSD)} / Ingresos: {displayCurrency(financials.totalRevenueUSD)}
                </span>
              </div>
              <div className="h-2 w-full bg-stone-900 rounded-full overflow-hidden flex">
                <div 
                  className={`h-full transition-all duration-500 ${
                    financials.wageShareOfRevenuePct <= 60 ? 'bg-emerald-500' :
                    financials.wageShareOfRevenuePct <= 70 ? 'bg-amber-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${Math.min(100, financials.wageShareOfRevenuePct)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Grid de módulos ejecutivos */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Card 1: Fondo de Tesorería */}
            <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-sm hover:border-stone-700 transition flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                    <Wallet className="h-4 w-4 text-emerald-400" />
                    Tesorería Disponible
                  </span>
                  <span className="rounded-md bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    Fondos Fichajes
                  </span>
                </div>
                <div className="text-2xl font-black text-white font-mono tracking-tight">
                  {displayCurrency(treasuryBalanceUSD)}
                </div>
                <p className="text-xs text-stone-400 mt-2">
                  Tope regulatorio de caja: <span className="font-mono text-stone-300 font-bold">{displayCurrency(currentTierLimits.hardCeilingTreasuryUSD)}</span>
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-stone-800/80">
                <div className="flex justify-between text-[11px] text-stone-400 mb-1">
                  <span>Capacidad de Tesorería</span>
                  <span className="font-mono">{treasuryFillPct}%</span>
                </div>
                <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${treasuryFillPct}%` }} />
                </div>
              </div>
            </div>

            {/* Card 2: Masa Salarial */}
            <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-sm hover:border-stone-700 transition flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-red-400" />
                    Masa Salarial Anual
                  </span>
                  <span className="rounded-md bg-stone-800 border border-stone-700 px-2 py-0.5 text-[10px] font-mono text-stone-300">
                    {displayCurrency(Math.round(financials.playerWagesUSD / 12))} / mes
                  </span>
                </div>
                <div className="text-2xl font-black text-white font-mono tracking-tight">
                  {displayCurrency(financials.playerWagesUSD)}
                </div>
                <p className="text-xs text-stone-400 mt-2">
                  Plantel: <span className="text-white font-bold">{financials.playerCount} futbolistas</span> bajo contrato profesional.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between text-xs">
                <span className="text-stone-400">Impacto en Ingresos:</span>
                <span className="font-mono font-bold text-white">{financials.wageShareOfRevenuePct}%</span>
              </div>
            </div>

            {/* Card 3: Balance Operativo Anual */}
            <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-sm hover:border-stone-700 transition flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                    <BarChart3 className="h-4 w-4 text-amber-400" />
                    Balance Operativo Neto
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                    isProfitable ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60' : 'bg-red-950/60 text-red-400 border-red-800/60'
                  }`}>
                    {isProfitable ? 'Superávit Anual' : 'Déficit Operativo'}
                  </span>
                </div>
                <div className={`text-2xl font-black font-mono tracking-tight ${
                  isProfitable ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {displayCurrency(financials.netOperatingIncomeUSD, true)}
                </div>
                <p className="text-xs text-stone-400 mt-2">
                  Resultado ordinario anual proyectado de la temporada.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between text-xs">
                <span className="text-stone-400">Capacidad Estadio:</span>
                <span className="font-mono font-bold text-stone-200">{selectedClub.stadiumCapacity}</span>
              </div>
            </div>
          </div>

          {/* Valoración de Activos y Club (Metodología Transfermarkt) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 mt-4">
            {/* Card 4: Valor de la Plantilla */}
            <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-sm hover:border-stone-700 transition flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-sky-400" />
                    Valor Total de la Plantilla
                  </span>
                  <span className="rounded-md bg-sky-950/60 border border-sky-800/60 px-2 py-0.5 text-[10px] font-bold text-sky-400">
                    Activo Deportivo
                  </span>
                </div>
                <div className="text-2xl font-black text-white font-mono tracking-tight">
                  {displayCurrency(financials.squadValueUSD)}
                </div>
                <p className="text-xs text-stone-400 mt-2">
                  Valor acumulado de mercado de los <span className="text-white font-bold">{financials.playerCount} futbolistas</span> de la plantilla según rendimiento, edad y posición.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between text-xs">
                <span className="text-stone-400">Promedio por Jugador:</span>
                <span className="font-mono font-bold text-stone-200">
                  {displayCurrency(Math.round(financials.squadValueUSD / Math.max(1, financials.playerCount)))}
                </span>
              </div>
            </div>

            {/* Card 5: Valor del Club / Marca */}
            <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-sm hover:border-stone-700 transition flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-purple-400" />
                    Valoración Comercial del Club
                  </span>
                  <span className="rounded-md bg-purple-950/60 border border-purple-800/60 px-2 py-0.5 text-[10px] font-bold text-purple-400">
                    Valor de Marca
                  </span>
                </div>
                <div className="text-2xl font-black text-white font-mono tracking-tight">
                  {displayCurrency(financials.marketValueUSD)}
                </div>
                <p className="text-xs text-stone-400 mt-2">
                  Valor estimado de la entidad, ponderado por coeficiente de la liga, ingresos totales, patrimonio de plantilla e infraestructura.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between text-xs">
                <span className="text-stone-400">Multiplicador de Ingresos:</span>
                <span className="font-mono font-bold text-stone-200">x4.2 ingresos anuales</span>
              </div>
            </div>
          </div>

          {/* Resumen de ingresos y egresos con desglose porcentual */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="text-sm font-black uppercase text-white tracking-wide">Estado de Resultados Operativos</h3>
                <p className="text-xs text-stone-400">Estructura de ingresos y costes ordinarios anuales del club.</p>
              </div>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black ${
                isProfitable ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60' : 'bg-red-950/60 text-red-400 border border-red-800/60'
              }`}>
                {isProfitable ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                <span>Resultado Neto: {displayCurrency(financials.netOperatingIncomeUSD, true)} / año</span>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              {/* Ingresos */}
              <div className="rounded-xl bg-[#181824] p-4 border border-emerald-950/40 space-y-4">
                <div className="font-black text-emerald-400 uppercase tracking-wider flex items-center justify-between border-b border-stone-800/80 pb-3">
                  <span className="flex items-center gap-1.5">
                    <ArrowUpRight className="h-4 w-4" />
                    Ingresos Operativos Totales
                  </span>
                  <span className="font-mono text-sm font-black text-white">{displayCurrency(financials.totalRevenueUSD)}</span>
                </div>
                
                <div className="space-y-3 text-stone-300">
                  {/* Item 1: TV */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Derechos Televisivos & Retransmisión:</span>
                      <span className="font-mono text-white font-bold">{displayCurrency(financials.tvRightsUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.tvRightsUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Item 2: Matchday */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Abonados, Taquillas y Ticketing:</span>
                      <span className="font-mono text-white font-bold">{displayCurrency(financials.matchdayUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.matchdayUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Item 3: Sponsors */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="flex items-center gap-2">
                        <span>Patrocinios Comerciales:</span>
                        <button
                          onClick={() => setActiveTab('patrocinios')}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold hover:bg-amber-500/30 transition cursor-pointer"
                          title="Gestionar Patrocinios"
                        >
                          <Handshake className="h-2.5 w-2.5" />
                          Negociar
                        </button>
                      </span>
                      <span className="font-mono text-white font-bold">{displayCurrency(financials.sponsorshipsUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.sponsorshipsUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Item 4: Merch */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Tienda Oficial y Merchandising:</span>
                      <span className="font-mono text-white font-bold">{displayCurrency(financials.commercialMerchUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.commercialMerchUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Item 5: Competition Prizes */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="flex items-center gap-1.5">
                        <span>Premios de Competición (Copas y Torneos):</span>
                        <span className="rounded bg-amber-500/20 text-amber-300 px-1.5 py-0.2 text-[9px] font-bold border border-amber-500/30" title="Basado en los premios reales devengados en competiciones oficiales">Reglas Oficiales</span>
                      </span>
                      <span className="font-mono text-white font-bold">{displayCurrency(financials.competitionPrizesUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.competitionPrizesUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                    {financials.competitionPrizesUSD > 0 && (
                      <div className="mt-2 pl-2.5 border-l-2 border-stone-800 space-y-1.5 text-[11px] bg-stone-900/30 p-2 rounded-r-lg">
                        {financials.copaCentroamericanaPrizesUSD > 0 && (
                          <div className="flex justify-between items-center">
                            <span className="text-amber-300/90 flex items-center gap-1">
                              <span>🏆</span> Copa Centroamericana:
                            </span>
                            <span className="font-mono text-emerald-400 font-semibold">{displayCurrency(financials.copaCentroamericanaPrizesUSD)}</span>
                          </div>
                        )}
                        {financials.otherInternationalPrizesUSD > 0 && (
                          <div className="flex justify-between items-center">
                            <span className="text-blue-300/90 flex items-center gap-1">
                              <span>🌐</span> Otras Comp. Internacionales:
                            </span>
                            <span className="font-mono text-emerald-400 font-semibold">{displayCurrency(financials.otherInternationalPrizesUSD)}</span>
                          </div>
                        )}
                        {financials.nationalPrizesUSD > 0 && (
                          <div className="flex justify-between items-center">
                            <span className="text-emerald-300/90 flex items-center gap-1">
                              <span>🏅</span> Copas Nacionales / Liga:
                            </span>
                            <span className="font-mono text-emerald-400 font-semibold">{displayCurrency(financials.nationalPrizesUSD)}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Item 6: Venta de Jugadores (Traspasos) */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Ingresos por Venta de Jugadores (Traspasos):</span>
                      <span className="font-mono text-white font-bold">{displayCurrency(financials.transferRevenueUSD || 0)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round(((financials.transferRevenueUSD || 0) / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Gastos */}
              <div className="rounded-xl bg-[#181824] p-4 border border-red-950/40 space-y-4">
                <div className="font-black text-red-400 uppercase tracking-wider flex items-center justify-between border-b border-stone-800/80 pb-3">
                  <span className="flex items-center gap-1.5">
                    <ArrowDownRight className="h-4 w-4" />
                    Gastos Operativos Totales
                  </span>
                  <span className="font-mono text-sm font-black text-white">-{displayCurrency(financials.totalExpensesUSD)}</span>
                </div>

                <div className="space-y-3 text-stone-300">
                  {/* Expense 1: Player Wages */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Sueldos Plantel Profesional:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.playerWagesUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.playerWagesUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 2: Transfer Amortization */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Amortización de Fichajes y Plantel:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.transferAmortizationUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.transferAmortizationUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 3: Taxes & Social Charges */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Cargas Fiscales e Impuestos:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.taxAndSocialChargesUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.taxAndSocialChargesUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 4: Commercial Operations */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Explotación Comercial y Tiendas:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.commercialOperationsUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.commercialOperationsUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 5: Staff */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Cuerpo Técnico y Empleados:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.staffWagesUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.staffWagesUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 6: Stadium */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Mantenimiento Estadio e Instalaciones:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.stadiumMaintenanceUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.stadiumMaintenanceUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 7: Travel */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Logística de Viajes y Concentraciones:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.travelLogisticsUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.travelLogisticsUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 8: Academy */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Fuerzas Básicas y Cantera:</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.academyUSD)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round((financials.academyUSD / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  {/* Expense 9: Inversión en Fichajes (Traspasos) */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Inversión Real en Fichajes (Traspasos):</span>
                      <span className="font-mono text-white font-bold">-{displayCurrency(financials.transferExpenseUSD || 0)}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round(((financials.transferExpenseUSD || 0) / Math.max(1, financials.totalExpensesUSD)) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Evolución Histórica del Presupuesto */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md mt-4">
            <div className="mb-4">
              <h3 className="text-sm font-black uppercase text-white tracking-wide">Evolución del Presupuesto de Fichajes</h3>
              <p className="text-xs text-stone-400">Fluctuación del presupuesto del club en las últimas 5 temporadas.</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorBudget" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                  <XAxis dataKey="year" stroke="#78716c" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis 
                    stroke="#78716c" 
                    fontSize={10} 
                    tickFormatter={(value) => {
                      if (showLocalCurrency) {
                        const local = value * financials.exchangeRate;
                        return `${financials.currencySymbol}${local >= 1000000 ? (local / 1000000).toFixed(1) + 'M' : (local / 1000).toFixed(0) + 'k'}`;
                      }
                      return `$${value >= 1000000 ? (value / 1000000).toFixed(1) + 'M' : (value / 1000).toFixed(0) + 'k'}`;
                    }}
                    tickLine={false} 
                    axisLine={false} 
                    width={50}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1c1917', borderColor: '#44403c', borderRadius: '8px', fontSize: '12px' }}
                    itemStyle={{ color: '#10b981', fontWeight: 'bold' }}
                    formatter={(value: number) => [displayCurrency(value), 'Presupuesto']}
                    labelStyle={{ color: '#a8a29e' }}
                  />
                  <Area type="monotone" dataKey="budget" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorBudget)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Historial de Movimientos de Caja (Jornada a Jornada) */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md mt-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-3">
              <div>
                <h3 className="text-sm font-black uppercase text-white tracking-wide flex items-center gap-2">
                  <History className="h-4 w-4 text-amber-400" />
                  Historial de Movimientos de Caja (Jornada a Jornada)
                </h3>
                <p className="text-xs text-stone-400">
                  Registro en tiempo real de ingresos por taquilla, derechos TV, salarios y fichajes.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <button
                  onClick={() => setActiveTab('historico_global')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/30 text-xs font-bold hover:bg-amber-500/20 transition cursor-pointer"
                  title="Ver la tabla completa de transacciones reales para todos los clubes"
                >
                  <Globe className="h-3.5 w-3.5 text-amber-400" />
                  <span>Ver Histórico Global (Todos los Clubes)</span>
                </button>

                {/* Log filter buttons */}
                <div className="flex items-center gap-1.5 bg-[#1a1a26] p-1 rounded-xl border border-stone-800 text-xs">
                <button
                  id="btn-filter-log-all"
                  onClick={() => setLogFilter('all')}
                  className={`px-3 py-1 rounded-lg font-bold transition ${
                    logFilter === 'all' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Todos ({financialLogs.length})
                </button>
                <button
                  id="btn-filter-log-income"
                  onClick={() => setLogFilter('income')}
                  className={`px-3 py-1 rounded-lg font-bold transition ${
                    logFilter === 'income' ? 'bg-emerald-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Ingresos
                </button>
                <button
                  id="btn-filter-log-expense"
                  onClick={() => setLogFilter('expense')}
                  className={`px-3 py-1 rounded-lg font-bold transition ${
                    logFilter === 'expense' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Gastos
                </button>
              </div>
            </div>
          </div>

            {filteredLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-800 p-8 text-center text-stone-500 text-xs">
                No hay movimientos registrados aún. Avanza jornadas o realiza operaciones para ver la actividad financiera.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {filteredLogs.map(log => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-xl border border-stone-800/80 bg-[#171724] p-3 text-xs hover:border-stone-700 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg font-bold ${
                        log.type === 'income' ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60' : 'bg-red-950/80 text-red-400 border border-red-800/60'
                      }`}>
                        {log.type === 'income' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                      </div>
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          <span>{log.description}</span>
                          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[9px] text-stone-400 font-mono">
                            J{log.round}
                          </span>
                        </div>
                        <div className="text-[10px] text-stone-500">{log.date} • Categoría: {log.category}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`font-mono font-black text-sm block ${
                        log.type === 'income' ? 'text-emerald-400' : 'text-red-400'
                      }`}>
                        {log.type === 'income' ? '+' : '-'}{displayCurrency(log.amountUSD)}
                      </span>
                      <span className="text-[10px] font-mono text-stone-500">
                        Saldo: {displayCurrency(log.balanceAfterUSD)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <PrizeValidationModal
        isOpen={isPrizeModalOpen}
        onClose={() => setIsPrizeModalOpen(false)}
        onPrizesUpdated={() => refreshClubState()}
        initialTab={prizeModalInitialTab}
      />
    </div>
  );
};
