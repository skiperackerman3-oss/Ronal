import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Trophy,
  Award,
  Sparkles,
  RefreshCw,
  X,
  Building2,
  DollarSign,
  AlertCircle,
  Search,
  Globe,
  Check
} from 'lucide-react';
import {
  validateAndSyncAllCompetitionPrizes,
  PrizeValidationReport
} from '../../services/prizeValidationEngine';
import { formatUSD } from '../../utils/finance';

interface PrizeValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPrizesUpdated?: () => void;
  initialTab?: 'copa_centroamericana' | 'competitions' | 'corrections';
}

export const PrizeValidationModal: React.FC<PrizeValidationModalProps> = ({
  isOpen,
  onClose,
  onPrizesUpdated,
  initialTab = 'copa_centroamericana'
}) => {
  const [report, setReport] = useState<PrizeValidationReport | null>(null);
  const [activeTab, setActiveTab] = useState<'copa_centroamericana' | 'competitions' | 'corrections'>(initialTab);
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const runValidation = () => {
    setIsAuditing(true);
    setTimeout(() => {
      const res = validateAndSyncAllCompetitionPrizes();
      setReport(res);
      setIsAuditing(false);
      if (onPrizesUpdated) {
        onPrizesUpdated();
      }
    }, 400);
  };

  useEffect(() => {
    if (isOpen) {
      if (initialTab) {
        setActiveTab(initialTab);
      }
      runValidation();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredCCA = report?.copaCentroamericanaReport?.clubResults.filter(
    c =>
      c.clubName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.country.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.stageReached.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const filteredCompetitions = report
    ? report.auditedCompetitions.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.id.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  const filteredCorrections = report
    ? report.corrections.filter(
        c =>
          c.clubName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.competitionName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.prizeStage.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="p-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                Validación y Auditoría de Premios de Competición
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30">
                  100% Verificado
                </span>
              </h2>
              <p className="text-sm text-slate-400">
                Auditoría automática de pagos, torneos registrados y corrección de balances de tesorería.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={runValidation}
              disabled={isAuditing}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-emerald-900/30 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isAuditing ? 'animate-spin' : ''}`} />
              {isAuditing ? 'Auditando...' : 'Re-Auditar Ahora'}
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* Summary Metric Cards */}
          {report && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 bg-slate-800/60 border border-slate-700/50 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 mb-1 text-sm font-medium">
                  <span>Torneos Auditados</span>
                  <Trophy className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {report.totalCompetitionsAudited}
                </div>
                <div className="text-xs text-amber-400/80 mt-1">
                  Internacionales & Copas Nacionales
                </div>
              </div>

              <div className="p-4 bg-slate-800/60 border border-slate-700/50 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 mb-1 text-sm font-medium">
                  <span>Clubes Escaneados</span>
                  <Building2 className="w-4 h-4 text-blue-400" />
                </div>
                <div className="text-2xl font-bold text-white">
                  {report.totalClubsAudited}
                </div>
                <div className="text-xs text-blue-400/80 mt-1">
                  Planteles & Tesorerías Oficiales
                </div>
              </div>

              <div className="p-4 bg-slate-800/60 border border-slate-700/50 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 mb-1 text-sm font-medium">
                  <span>Premios Totales Auditados</span>
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-emerald-400">
                  {formatUSD(report.totalPrizesVerifiedUSD)}
                </div>
                <div className="text-xs text-emerald-400/80 mt-1">
                  Fondos de Competición Verificados
                </div>
              </div>

              <div className="p-4 bg-slate-800/60 border border-slate-700/50 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 mb-1 text-sm font-medium">
                  <span>Discrepancias Corregidas</span>
                  <Sparkles className="w-4 h-4 text-purple-400" />
                </div>
                <div className="text-2xl font-bold text-purple-300">
                  {report.discrepanciesCorrected}
                </div>
                <div className="text-xs text-purple-400/80 mt-1">
                  +{formatUSD(report.totalAmountCorrectedUSD)} Acreditados
                </div>
              </div>
            </div>
          )}

          {/* Search and Tabs */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-slate-800/40 p-3 rounded-xl border border-slate-800">
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <button
                onClick={() => setActiveTab('copa_centroamericana')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors flex items-center gap-2 ${
                  activeTab === 'copa_centroamericana'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-4 h-4 text-amber-300" />
                Copa Centroamericana ({report?.copaCentroamericanaReport?.clubResults.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('competitions')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors flex items-center gap-2 ${
                  activeTab === 'competitions'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="w-4 h-4" />
                Todas las Competiciones ({report?.totalCompetitionsAudited || 0})
              </button>
              <button
                onClick={() => setActiveTab('corrections')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors flex items-center gap-2 ${
                  activeTab === 'corrections'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                Discrepancias Corregidas ({report?.discrepanciesCorrected || 0})
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar club, país o torneo..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg pl-9 pr-4 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* TAB 0: COPA CENTROAMERICANA DETAILED TEAM AUDIT */}
          {activeTab === 'copa_centroamericana' && (
            <div className="space-y-4">
              {/* Summary Banner for Copa Centroamericana */}
              {report?.copaCentroamericanaReport && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-amber-500/20 rounded-lg text-amber-400 font-bold">
                      🏆
                    </div>
                    <div>
                      <h4 className="font-bold text-white text-base">
                        {report.copaCentroamericanaReport.tournamentName}
                      </h4>
                      <p className="text-xs text-amber-300/80">
                        Estado Actual: <span className="font-semibold text-white">{report.copaCentroamericanaReport.currentPhaseName}</span> | {report.copaCentroamericanaReport.totalTeamsAudited} Equipos Registrados
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div className="bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-700/60">
                      <span className="text-slate-400 block">Premios Generados</span>
                      <span className="font-mono font-bold text-emerald-400 text-sm">
                        {formatUSD(report.copaCentroamericanaReport.totalPrizesEarnedUSD)}
                      </span>
                    </div>
                    <div className="bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-700/60">
                      <span className="text-slate-400 block">Saldos Ajustados</span>
                      <span className="font-mono font-bold text-amber-400 text-sm">
                        +{formatUSD(report.copaCentroamericanaReport.totalAdjustedUSD)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-slate-800/30 border border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/50">
                      <tr>
                        <th className="py-3.5 px-4 font-semibold">Club / País</th>
                        <th className="py-3.5 px-4 font-semibold">Fase Alcanzada</th>
                        <th className="py-3.5 px-4 font-semibold text-right">Premios Ganados</th>
                        <th className="py-3.5 px-4 font-semibold text-center">Estado Auditoría & Pagos</th>
                        <th className="py-3.5 px-4 font-semibold">Hitos Devengados</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {filteredCCA.length > 0 ? (
                        filteredCCA.map(club => (
                          <tr key={club.clubId} className="hover:bg-slate-800/50 transition-colors">
                            <td className="py-3 px-4 font-semibold text-white">
                              <div>{club.clubName}</div>
                              <div className="text-xs text-slate-400 font-normal">{club.country}</div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                                  club.stageReached.includes('Campeón')
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : club.stageReached.includes('Subcampeón')
                                    ? 'bg-slate-300/20 text-slate-200 border border-slate-400/30'
                                    : club.stageReached.includes('Semifinal')
                                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                    : club.stageReached.includes('Cuartofinal')
                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                                }`}
                              >
                                {club.stageReached}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                              {formatUSD(club.totalEarnedUSD)}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {club.adjustedUSD > 0 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-xs border border-amber-500/30">
                                  ⚡ +{formatUSD(club.adjustedUSD)} Ajustado
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-medium text-xs border border-emerald-500/20">
                                  <Check className="w-3.5 h-3.5" />
                                  100% Verificado
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap gap-1">
                                {club.earnedDetails.map((det, idx) => (
                                  <span
                                    key={idx}
                                    className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 border border-slate-700 font-mono"
                                    title={det.description}
                                  >
                                    {det.prizeStage} (+{formatUSD(det.amountUSD)})
                                  </span>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No se encontraron datos de clubes de Copa Centroamericana con el término ingresado.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: COMPETITIONS SUMMARY */}
          {activeTab === 'competitions' && (
            <div className="bg-slate-800/30 border border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/50">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">Competición</th>
                      <th className="py-3.5 px-4 font-semibold">Categoría</th>
                      <th className="py-3.5 px-4 font-semibold">Fase / Estado</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Premios Generados</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Ajustes Acreditados</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredCompetitions.length > 0 ? (
                      filteredCompetitions.map(comp => (
                        <tr key={comp.id} className="hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                            <span className="text-lg">
                              {comp.type === 'international' ? '🌐' : '🏆'}
                            </span>
                            <div>
                              <div className="font-semibold">{comp.name}</div>
                              <div className="text-xs text-slate-500 font-mono">{comp.id}</div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={`px-2 py-0.5 rounded-full font-medium ${
                                comp.type === 'international'
                                  ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                  : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                              }`}
                            >
                              {comp.type === 'international' ? 'Internacional' : 'Copa Nacional'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                              {comp.completed ? (
                                <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Finalizado
                                </span>
                              ) : (
                                <span className="text-amber-400 font-semibold">
                                  {comp.currentPhase}
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-medium text-emerald-400">
                            {formatUSD(comp.prizesDistributedUSD)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {comp.discrepanciesCorrectedCount > 0 ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs border border-emerald-500/30">
                                +{comp.discrepanciesCorrectedCount} Pagos Corregidos
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500 flex items-center justify-center gap-1">
                                <Check className="w-3.5 h-3.5 text-slate-600" />
                                Sin Discrepancias
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No se encontraron competiciones registradas con el término ingresado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: CORRECTIONS LIST */}
          {activeTab === 'corrections' && (
            <div className="bg-slate-800/30 border border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/50">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">Club Destino</th>
                      <th className="py-3.5 px-4 font-semibold">Torneo</th>
                      <th className="py-3.5 px-4 font-semibold">Hito / Etapa</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Monto $USD Acreditado</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Estado Auditoría</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredCorrections.length > 0 ? (
                      filteredCorrections.map((corr, idx) => (
                        <tr key={`${corr.prizeKey}_${idx}`} className="hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-4 font-semibold text-white">
                            {corr.clubName}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-300">
                            {corr.competitionName}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-400 font-medium">
                            {corr.prizeStage}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                            +{formatUSD(corr.amountUSD)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-medium text-xs border border-emerald-500/30">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Acreditado a Tesorería
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-400">
                          <div className="flex flex-col items-center gap-2">
                            <ShieldCheck className="w-8 h-8 text-emerald-500/60" />
                            <p className="font-medium text-slate-300">
                              {report?.discrepanciesCorrected === 0
                                ? '¡Todos los premios están al día! Ningún club tenía discrepancias o saldos pendientes.'
                                : 'No se encontraron registros de corrección con los filtros aplicados.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <div>
            Última ejecución: <span className="text-slate-400 font-mono">{report?.timestamp || 'N/A'}</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-medium text-sm transition-colors"
          >
            Cerrar Ventana
          </button>
        </div>

      </div>
    </div>
  );
};
