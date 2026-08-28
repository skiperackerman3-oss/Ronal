import React, { useState, useMemo, useEffect } from 'react';
import {
  History,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  Search,
  RefreshCw,
  Building2,
  DollarSign,
  Globe,
  Calendar,
  Layers,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Tag,
  Receipt,
  Download
} from 'lucide-react';
import { ClubProfile } from '../../types';
import { ALL_DATABASE_CLUBS, LEAGUES } from '../../data/clubs';
import { getItemForCurrentSave } from '../../utils/saveManager';
import { FinancialLogEntry } from '../../services/financialEngine';

export interface GlobalTransactionEntry extends FinancialLogEntry {
  clubId: string;
  clubName: string;
  clubCountry: string;
  clubFlag: string;
  clubPrimaryColor?: string;
  leagueId: string;
  leagueName: string;
  sequenceIndex: number;
}

interface GlobalTransactionHistoryTableProps {
  currentClubId?: string;
}

export const GlobalTransactionHistoryTable: React.FC<GlobalTransactionHistoryTableProps> = ({
  currentClubId
}) => {
  const [selectedLeague, setSelectedLeague] = useState<string>('all');
  const [selectedClub, setSelectedClub] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(25);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Load ALL real transactions recorded in local storage for ALL clubs
  const allRealTransactions = useMemo(() => {
    const transactions: GlobalTransactionEntry[] = [];
    const clubsSource = ALL_DATABASE_CLUBS;

    clubsSource.forEach(club => {
      const logKey = `financial_logs_${club.id}`;
      const savedLogsRaw = getItemForCurrentSave(logKey);

      if (savedLogsRaw) {
        try {
          const parsedLogs = JSON.parse(savedLogsRaw);
          if (Array.isArray(parsedLogs) && parsedLogs.length > 0) {
            parsedLogs.forEach((log: FinancialLogEntry, index: number) => {
              if (log.description && log.description.toLowerCase().includes('audit. correccion')) {
                return;
              }
              transactions.push({
                ...log,
                clubId: club.id,
                clubName: club.name,
                clubCountry: club.country,
                clubFlag: club.countryFlag,
                clubPrimaryColor: club.primaryColor || '#dc2626',
                leagueId: club.leagueId,
                leagueName: club.leagueName || club.leagueId,
                sequenceIndex: index
              });
            });
          }
        } catch {}
      }
    });

    return transactions;
  }, [refreshTrigger]);

  // Extract unique categories available in the recorded data
  const availableCategories = useMemo(() => {
    const categoriesSet = new Set<string>();
    allRealTransactions.forEach(t => {
      if (t.category) {
        categoriesSet.add(t.category);
      }
    });
    return Array.from(categoriesSet).sort();
  }, [allRealTransactions]);

  // Distinct clubs that have real recorded transactions
  const clubsWithActivityCount = useMemo(() => {
    const activeSet = new Set<string>();
    allRealTransactions.forEach(t => activeSet.add(t.clubId));
    return activeSet.size;
  }, [allRealTransactions]);

  // Filtered clubs for the selected league dropdown
  const filteredClubOptions = useMemo(() => {
    if (selectedLeague === 'all') {
      return ALL_DATABASE_CLUBS;
    }
    return ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedLeague);
  }, [selectedLeague]);

  // Filtered and sorted transactions
  const filteredTransactions = useMemo(() => {
    let result = [...allRealTransactions];

    // Filter by League
    if (selectedLeague !== 'all') {
      result = result.filter(t => t.leagueId === selectedLeague);
    }

    // Filter by Club
    if (selectedClub !== 'all') {
      result = result.filter(t => t.clubId === selectedClub);
    }

    // Filter by Type
    if (typeFilter !== 'all') {
      result = result.filter(t => t.type === typeFilter);
    }

    // Filter by Category
    if (categoryFilter !== 'all') {
      result = result.filter(t => t.category === categoryFilter);
    }

    // Search term
    if (searchTerm.trim().length > 0) {
      const q = searchTerm.toLowerCase().trim();
      result = result.filter(
        t =>
          t.description.toLowerCase().includes(q) ||
          t.clubName.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.date.toLowerCase().includes(q)
      );
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'newest') {
        if (b.round !== a.round) return b.round - a.round;
        return a.sequenceIndex - b.sequenceIndex;
      }
      if (sortBy === 'oldest') {
        if (a.round !== b.round) return a.round - b.round;
        return b.sequenceIndex - a.sequenceIndex;
      }
      if (sortBy === 'highest') {
        return b.amountUSD - a.amountUSD;
      }
      if (sortBy === 'lowest') {
        return a.amountUSD - b.amountUSD;
      }
      return 0;
    });

    return result;
  }, [allRealTransactions, selectedLeague, selectedClub, typeFilter, categoryFilter, searchTerm, sortBy]);

  // Financial summary metrics based on filtered transactions
  const metrics = useMemo(() => {
    let totalIncomesUSD = 0;
    let totalExpensesUSD = 0;

    filteredTransactions.forEach(t => {
      if (t.type === 'income') {
        totalIncomesUSD += t.amountUSD;
      } else {
        totalExpensesUSD += t.amountUSD;
      }
    });

    return {
      totalCount: filteredTransactions.length,
      totalIncomesUSD,
      totalExpensesUSD,
      netBalanceUSD: totalIncomesUSD - totalExpensesUSD
    };
  }, [filteredTransactions]);

  // Pagination logic
  const totalPages = Math.ceil(filteredTransactions.length / rowsPerPage) || 1;
  
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedLeague, selectedClub, typeFilter, categoryFilter, searchTerm, rowsPerPage]);

  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredTransactions.slice(start, start + rowsPerPage);
  }, [filteredTransactions, currentPage, rowsPerPage]);

  const formatDisplayCurrency = (amountUSD: number, withPrefix = false) => {
    const isNegative = amountUSD < 0;
    const absVal = Math.abs(amountUSD);
    const formatted = `€ ${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(absVal)}`;
    if (isNegative) return `-${formatted}`;
    if (withPrefix && amountUSD > 0) return `+${formatted}`;
    return formatted;
  };

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) return;

    const headers = ['Club', 'Liga', 'Pais', 'Jornada', 'Fecha', 'Tipo', 'Categoria', 'Descripcion', 'Monto_EUR', 'Saldo_Resultante_EUR'];
    const rows = filteredTransactions.map(t => [
      `"${t.clubName.replace(/"/g, '""')}"`,
      `"${t.leagueName.replace(/"/g, '""')}"`,
      `"${t.clubCountry.replace(/"/g, '""')}"`,
      t.round,
      `"${t.date.replace(/"/g, '""')}"`,
      t.type === 'income' ? 'Ingreso' : 'Gasto',
      `"${t.category.replace(/"/g, '""')}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      t.type === 'income' ? t.amountUSD : -t.amountUSD,
      t.balanceAfterUSD || 0
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Historico_Transacciones_Economia_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Header Panel */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-amber-400" />
              <h3 className="text-sm font-black uppercase text-white tracking-wide">
                Histórico Global de Transacciones Reales (Todos los Clubes)
              </h3>
            </div>
            <p className="text-xs text-stone-400 max-w-3xl">
              Registro auditado e individual de cada ingreso y gasto registrado desde el inicio de la partida. Sin estimaciones ni proyecciones ficticias.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setRefreshTrigger(prev => prev + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#1a1a26] hover:bg-stone-800 px-3 py-2 text-xs font-bold text-stone-200 transition shadow-sm cursor-pointer"
              title="Recargar histórico en tiempo real"
            >
              <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
              <span>Actualizar Datos</span>
            </button>

            <button
              onClick={handleExportCSV}
              disabled={filteredTransactions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 hover:bg-emerald-900/60 px-3 py-2 text-xs font-bold text-emerald-300 transition shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Exportar archivo CSV con las transacciones filtradas"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Financial Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 pt-4 border-t border-stone-800/80">
          <div className="rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
            <span className="text-[10px] font-bold uppercase text-stone-400 block flex items-center gap-1">
              <Receipt className="h-3 w-3 text-amber-400" /> Transacciones
            </span>
            <span className="text-base font-black font-mono text-white">
              {metrics.totalCount}
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">
              Registros guardados
            </span>
          </div>

          <div className="rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
            <span className="text-[10px] font-bold uppercase text-stone-400 block flex items-center gap-1">
              <Building2 className="h-3 w-3 text-sky-400" /> Clubes Activos
            </span>
            <span className="text-base font-black font-mono text-sky-300">
              {clubsWithActivityCount} / {ALL_DATABASE_CLUBS.length}
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">
              Con movimientos
            </span>
          </div>

          <div className="rounded-xl bg-[#1a1a26] p-3 border border-emerald-950/60">
            <span className="text-[10px] font-bold uppercase text-stone-400 block flex items-center gap-1">
              <ArrowUpRight className="h-3 w-3 text-emerald-400" /> Ingresos Totales
            </span>
            <span className="text-base font-black font-mono text-emerald-400">
              {formatDisplayCurrency(metrics.totalIncomesUSD)}
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">
              Abonos, TV, taquillas, etc.
            </span>
          </div>

          <div className="rounded-xl bg-[#1a1a26] p-3 border border-red-950/60">
            <span className="text-[10px] font-bold uppercase text-stone-400 block flex items-center gap-1">
              <ArrowDownRight className="h-3 w-3 text-red-400" /> Gastos Totales
            </span>
            <span className="text-base font-black font-mono text-red-400">
              -{formatDisplayCurrency(metrics.totalExpensesUSD)}
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">
              Salarios, viajes, fichajes
            </span>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#1a1a26] p-3 border border-stone-800">
            <span className="text-[10px] font-bold uppercase text-stone-400 block">
              Balance Neto
            </span>
            <span
              className={`text-base font-black font-mono ${
                metrics.netBalanceUSD >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {formatDisplayCurrency(metrics.netBalanceUSD, true)}
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">
              {metrics.netBalanceUSD >= 0 ? 'Superávit real' : 'Déficit acumulado'}
            </span>
          </div>
        </div>
      </div>

      {/* Control & Filter Toolbar */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 shadow-md space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-stone-800/80 pb-2.5">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-400" />
            <h4 className="text-xs font-black uppercase text-white tracking-wider">
              Filtros de Búsqueda y Selección
            </h4>
          </div>

          {(selectedLeague !== 'all' ||
            selectedClub !== 'all' ||
            typeFilter !== 'all' ||
            categoryFilter !== 'all' ||
            searchTerm.length > 0) && (
            <button
              onClick={() => {
                setSelectedLeague('all');
                setSelectedClub('all');
                setTypeFilter('all');
                setCategoryFilter('all');
                setSearchTerm('');
              }}
              className="text-[11px] font-bold text-red-400 hover:underline cursor-pointer"
            >
              Restablecer Filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          {/* League Select */}
          <div>
            <label className="block text-[10px] font-bold text-stone-400 mb-1 uppercase">Competición / Liga</label>
            <select
              value={selectedLeague}
              onChange={e => {
                setSelectedLeague(e.target.value);
                setSelectedClub('all');
              }}
              className="w-full rounded-xl bg-[#1a1a26] border border-stone-800 px-3 py-2 text-white font-medium focus:border-emerald-500 outline-none"
            >
              <option value="all">🌐 Todas las Ligas ({ALL_DATABASE_CLUBS.length} clubes)</option>
              {LEAGUES.map(league => (
                <option key={league.id} value={league.id}>
                  {league.countryFlag || '🏳️'} {league.name}
                </option>
              ))}
            </select>
          </div>

          {/* Club Select */}
          <div>
            <label className="block text-[10px] font-bold text-stone-400 mb-1 uppercase">Club Especifico</label>
            <select
              value={selectedClub}
              onChange={e => setSelectedClub(e.target.value)}
              className="w-full rounded-xl bg-[#1a1a26] border border-stone-800 px-3 py-2 text-white font-medium focus:border-emerald-500 outline-none"
            >
              <option value="all">⚽ Todos los Clubes</option>
              {filteredClubOptions.map(club => (
                <option key={club.id} value={club.id}>
                  {club.countryFlag} {club.name} {club.id === currentClubId ? '(Tu Club)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <label className="block text-[10px] font-bold text-stone-400 mb-1 uppercase">Tipo Operación</label>
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value as any)}
              className="w-full rounded-xl bg-[#1a1a26] border border-stone-800 px-3 py-2 text-white font-medium focus:border-emerald-500 outline-none"
            >
              <option value="all">🔁 Ingresos y Gastos</option>
              <option value="income">📈 Solo Ingresos (+)</option>
              <option value="expense">📉 Solo Gastos (-)</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label className="block text-[10px] font-bold text-stone-400 mb-1 uppercase">Categoría</label>
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl bg-[#1a1a26] border border-stone-800 px-3 py-2 text-white font-medium focus:border-emerald-500 outline-none"
            >
              <option value="all">🏷️ Todas las Categorías</option>
              {availableCategories.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div>
            <label className="block text-[10px] font-bold text-stone-400 mb-1 uppercase">Ordenamiento</label>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="w-full rounded-xl bg-[#1a1a26] border border-stone-800 px-3 py-2 text-white font-medium focus:border-emerald-500 outline-none"
            >
              <option value="newest">⏱️ Más recientes primero</option>
              <option value="oldest">⌛ Más antiguos primero</option>
              <option value="highest">💰 Mayor monto primero</option>
              <option value="lowest">🔻 Menor monto primero</option>
            </select>
          </div>

          {/* Search Term */}
          <div>
            <label className="block text-[10px] font-bold text-stone-400 mb-1 uppercase">Búsqueda Libre</label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-stone-500 absolute left-3 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar concepto, club..."
                className="w-full rounded-xl bg-[#1a1a26] border border-stone-800 pl-8 pr-3 py-2 text-white font-medium focus:border-emerald-500 outline-none placeholder:text-stone-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md space-y-4">
        {filteredTransactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-800 p-10 text-center space-y-3">
            <History className="h-10 w-10 text-stone-600 mx-auto" />
            <h4 className="text-sm font-bold text-white">No se encontraron transacciones en el histórico</h4>
            <p className="text-xs text-stone-400 max-w-md mx-auto">
              {allRealTransactions.length === 0
                ? 'Aún no existen registros financieros guardados en la partida actual. Avanza jornadas o realiza operaciones con los clubes para ver el histórico detallado.'
                : 'No hay transacciones que coincidan con los filtros seleccionados. Intenta cambiar o restablecer los criterios de búsqueda.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400 uppercase text-[10px] font-bold">
                    <th className="py-3 px-3">Club & Liga</th>
                    <th className="py-3 px-2 text-center">Jornada / Fecha</th>
                    <th className="py-3 px-3 text-center">Tipo & Categoría</th>
                    <th className="py-3 px-3">Concepto / Detalle de Operación</th>
                    <th className="py-3 px-3 text-right">Monto (€)</th>
                    <th className="py-3 px-3 text-right">Saldo Resultante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {paginatedTransactions.map((tx, idx) => {
                    const isUserClub = tx.clubId === currentClubId;
                    const isIncome = tx.type === 'income';

                    return (
                      <tr
                        key={`${tx.clubId}_${tx.id}_${idx}`}
                        className={`hover:bg-stone-800/40 transition ${
                          isUserClub ? 'bg-amber-950/10 border-l-2 border-amber-500' : ''
                        }`}
                      >
                        {/* Club & Liga */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{tx.clubFlag}</span>
                            <div>
                              <div className="font-bold text-white flex items-center gap-1.5">
                                <span>{tx.clubName}</span>
                                {isUserClub && (
                                  <span className="rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1 py-0.2 text-[9px] font-bold">
                                    TÚ
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-stone-500">{tx.leagueName}</span>
                            </div>
                          </div>
                        </td>

                        {/* Jornada / Fecha */}
                        <td className="py-3 px-2 text-center font-mono">
                          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-300 block w-max mx-auto">
                            J{tx.round}
                          </span>
                          <span className="text-[10px] text-stone-500 block mt-0.5">{tx.date}</span>
                        </td>

                        {/* Tipo & Categoría */}
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                isIncome
                                  ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60'
                                  : 'bg-red-950/80 text-red-400 border border-red-800/60'
                              }`}
                            >
                              {isIncome ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                              <span>{isIncome ? 'Ingreso' : 'Gasto'}</span>
                            </span>
                            <span className="text-[10px] text-stone-400 font-medium">{tx.category}</span>
                          </div>
                        </td>

                        {/* Concepto / Detalle */}
                        <td className="py-3 px-3 font-medium text-stone-200">
                          <div className="max-w-md line-clamp-2" title={tx.description}>
                            {tx.description}
                          </div>
                        </td>

                        {/* Monto */}
                        <td className="py-3 px-3 text-right font-mono font-black text-sm">
                          <span className={isIncome ? 'text-emerald-400' : 'text-red-400'}>
                            {isIncome ? '+' : '-'}{formatDisplayCurrency(tx.amountUSD)}
                          </span>
                        </td>

                        {/* Saldo Resultante */}
                        <td className="py-3 px-3 text-right font-mono font-bold text-stone-300">
                          {tx.balanceAfterUSD !== undefined && tx.balanceAfterUSD !== null
                            ? formatDisplayCurrency(tx.balanceAfterUSD)
                            : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-stone-800 text-xs">
              <div className="flex items-center gap-2 text-stone-400">
                <span>Filas por página:</span>
                <select
                  value={rowsPerPage}
                  onChange={e => setRowsPerPage(Number(e.target.value))}
                  className="rounded-lg bg-[#1a1a26] border border-stone-800 px-2 py-1 text-white font-bold outline-none"
                >
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="text-stone-500">
                  (Mostrando {Math.min(filteredTransactions.length, (currentPage - 1) * rowsPerPage + 1)} -{' '}
                  {Math.min(filteredTransactions.length, currentPage * rowsPerPage)} de {filteredTransactions.length})
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-stone-800 bg-[#1a1a26] text-stone-300 hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <span className="px-3 py-1 rounded-lg bg-stone-800 font-mono font-bold text-white text-xs">
                  Página {currentPage} de {totalPages}
                </span>

                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage >= totalPages}
                  className="p-1.5 rounded-lg border border-stone-800 bg-[#1a1a26] text-stone-300 hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
