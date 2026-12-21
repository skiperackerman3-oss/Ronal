import React, { useState , Suspense, lazy } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import {
  Shield,
  Trophy,
  Globe,
  Award,
  ChevronRight,
  Sparkles,
  Star,
  Layers,
  FileText,
  DollarSign,
  Clock,
  HelpCircle,
  CheckCircle2,
  Calendar,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  Target,
  Flame,
  Search,
  ArrowLeft,
  Compass,
  ShieldCheck
} from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { PrizeValidationModal } from '../components/economy/PrizeValidationModal';
import {
  ALL_INTERNATIONAL_COMPETITIONS,
  CONFEDERATIONS,
  ALL_TOURNAMENT_RULES,
  LEAGUES,
  ALL_NATIONAL_CUPS,
  NATIONAL_FEDERATIONS
} from '../data/clubs';
import { NationalCupInfo, InternationalCompetition, CupBracketRound } from '../types';
const TournamentDetailModal = lazy(() => import('../components/TournamentDetailModal').then(m => ({ default: m.TournamentDetailModal })));
import { getCupTournamentData, isSameTeam } from '../utils/cupTournamentEngine';

export const CopasPage: React.FC = () => {
  const { selectedClub, gameRound, gameSeed, treasuryBalanceUSD, refreshClubState } = useNavigation();

  // Tabs: 'mis_copas' | 'internacionales' | 'otras_nacionales' | 'reglamentos'
  const [activeTab, setActiveTab] = useState<'mis_copas' | 'internacionales' | 'otras_nacionales' | 'reglamentos'>('mis_copas');
  const [isPrizeModalOpen, setIsPrizeModalOpen] = useState(false);
  
  // Selected Country for National Cups filter (for 'otras_nacionales')
  const [selectedCountryLeagueId, setSelectedCountryLeagueId] = useState<string>(selectedClub.leagueId || 'costarica');

  // Selected Confederation for International Competitions filter
  const [selectedConfed, setSelectedConfed] = useState<string>('all');

  // Selected Cup for modal / detailed view
  const [inspectedCup, setInspectedCup] = useState<NationalCupInfo | null>(null);
  const [inspectedInternationalComp, setInspectedInternationalComp] = useState<InternationalCompetition | null>(null);

  const currentLeagueInfo = LEAGUES.find(l => l.id === selectedClub.leagueId) || LEAGUES[0];
  const userClubNationalCup = ALL_NATIONAL_CUPS.find(c => c.leagueId === selectedClub.leagueId) || ALL_NATIONAL_CUPS[0];
  const activeNationalCup = ALL_NATIONAL_CUPS.find(c => c.leagueId === selectedCountryLeagueId) || userClubNationalCup;

  // Helper to test if user club is actively in a dynamic cup
  const isClubInCup = (cupId: string): boolean => {
    try {
      const dynData = getCupTournamentData(cupId, gameSeed);
      const isUser = (name: string) => 
        isSameTeam(name, selectedClub.name) || 
        (selectedClub.shortName && isSameTeam(name, selectedClub.shortName)) || 
        (selectedClub.alias && isSameTeam(name, selectedClub.alias));
      
      const inGroups = dynData.groups.some(g => g.teams.some(t => isUser(t.teamName)));
      if (inGroups) return true;
      
      const inBracket = dynData.bracket.some(b => b.matches.some(m => isUser(m.homeTeamName) || isUser(m.awayTeamName)));
      if (inBracket) return true;

      const inFixtures = dynData.fixtureMatches.some(f => isUser(f.homeTeamName) || isUser(f.awayTeamName));
      if (inFixtures) return true;

      if (dynData.playInBracket && dynData.playInBracket.some(b => b.matches.some(m => isUser(m.homeTeamName) || isUser(m.awayTeamName)))) {
        return true;
      }
    } catch {}
    return false;
  };

  // Compute user club's active participating competitions
  const userParticipatingInternationalComps: InternationalCompetition[] = React.useMemo(() => {
    const leagueId = selectedClub.leagueId;
    const comps: InternationalCompetition[] = [];

    // Central American leagues (Costa Rica, Guatemala, Honduras, Panama, El Salvador, Nicaragua, Belize)
    if (['costarica', 'guatemala', 'honduras', 'panama', 'elsalvador', 'nicaragua', 'belize'].includes(leagueId)) {
      const cca = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'copa_centroamericana');
      if (cca) comps.push(cca);
      if (isClubInCup('concacaf_champions_cup')) {
        const ccc = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'concacaf_champions_cup');
        if (ccc) comps.push(ccc);
      }
    }
    // North American leagues (Mexico, USA, Canada)
    else if (['mexico', 'usa', 'canada'].includes(leagueId)) {
      if (leagueId === 'mexico' || leagueId === 'usa') {
        const lc = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'leagues_cup');
        if (lc) comps.push(lc);
      }
      if (isClubInCup('concacaf_champions_cup')) {
        const ccc = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'concacaf_champions_cup');
        if (ccc) comps.push(ccc);
      }
    }
    // South America (Argentina)
    else if (['argentina'].includes(leagueId)) {
      const lib = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'copa_libertadores');
      if (lib) comps.push(lib);
      if (isClubInCup('copa_sudamericana')) {
        const sud = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'copa_sudamericana');
        if (sud) comps.push(sud);
      }
    }
    // Europe (Spain)
    else if (['spain'].includes(leagueId)) {
      const ucl = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'uefa_champions_league');
      if (ucl) comps.push(ucl);
      if (isClubInCup('uefa_europa_league')) {
        const uel = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'uefa_europa_league');
        if (uel) comps.push(uel);
      }
    }

    // World Cup for Club only if participating
    if (isClubInCup('fifa_club_world_cup')) {
      const cwc = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === 'fifa_club_world_cup');
      if (cwc) comps.push(cwc);
    }

    return comps;
  }, [selectedClub, gameSeed]);

  const filteredInternationalCompetitions = selectedConfed === 'all'
    ? ALL_INTERNATIONAL_COMPETITIONS
    : ALL_INTERNATIONAL_COMPETITIONS.filter(c => c.confederationId === selectedConfed);

  return (
    <div id="screen-copas" className="space-y-6">
      {/* Modal de Detalle de Torneo Interactivo */}
      {(inspectedCup || inspectedInternationalComp) && (
        <Suspense fallback={null}><TournamentDetailModal
          cup={inspectedCup}
          internationalComp={inspectedInternationalComp}
          onClose={() => {
            setInspectedCup(null);
            setInspectedInternationalComp(null);
          }}
        /></Suspense>
      )}

      <PageHeader
        id="copas-header"
        title="Torneos, Copas y Competiciones Oficiales"
        subtitle={`Panel de competiciones activas de ${selectedClub.name} y explorador mundial por confederaciones`}
        iconName="Trophy"
        badgeText={`${selectedClub.name} • ${selectedClub.countryFlag}`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveTab('mis_copas')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                activeTab === 'mis_copas'
                  ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40 font-black scale-105'
                  : 'border border-stone-800 bg-[#161622] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
              }`}
            >
              <Trophy className="h-4 w-4" />
              <span>🏆 Mis Copas Activas ({1 + userParticipatingInternationalComps.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('internacionales')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                activeTab === 'internacionales'
                  ? 'bg-red-600 text-white shadow-md shadow-red-950/40 font-black scale-105'
                  : 'border border-stone-800 bg-[#161622] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>Copas Internacionales ({ALL_INTERNATIONAL_COMPETITIONS.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('otras_nacionales')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                activeTab === 'otras_nacionales'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40 font-black'
                  : 'border border-stone-800 bg-[#161622] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Otras Copas Nacionales</span>
            </button>

            <button
              onClick={() => setActiveTab('reglamentos')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                activeTab === 'reglamentos'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/40 font-black'
                  : 'border border-stone-800 bg-[#161622] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Normativas y Cupos</span>
            </button>

            <button
              onClick={() => setIsPrizeModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-all cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              <span>Auditar Premios</span>
            </button>
          </div>
        }
      />

      {/* ========================================================================= */}
      {/* PESTAÑA 1 (PREDETERMINADA): MIS COPAS Y TORNEOS ACTIVOS DEL CLUB */}
      {/* ========================================================================= */}
      {activeTab === 'mis_copas' && (
        <div className="space-y-6">
          {/* Banner de Estado del Club con Acceso Rápido a Copas Internacionales */}
          <div className="rounded-2xl border border-stone-800 bg-gradient-to-r from-[#141420] via-[#171724] to-[#12121a] p-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 h-full w-1/3 bg-amber-500/5 blur-3xl pointer-events-none" />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-900 border border-stone-800 text-3xl shadow-inner shrink-0">
                  {selectedClub.countryFlag}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 text-[10px] font-black uppercase">
                      Club Activo
                    </span>
                    <span className="text-xs text-stone-400 font-bold">
                      {currentLeagueInfo.name}
                    </span>
                  </div>
                  <h2 className="text-lg font-black text-white">{selectedClub.name}</h2>
                  <p className="text-xs text-stone-300 mt-0.5">
                    Participando en <strong className="text-amber-400">{1 + userParticipatingInternationalComps.length} competiciones oficiales</strong> durante la presente temporada 2026.
                  </p>
                </div>
              </div>

              {/* Botón Destacado: Copas Internacionales */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setActiveTab('internacionales')}
                  className="rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white px-5 py-3 text-xs font-black transition-all shadow-lg shadow-red-950/50 flex items-center gap-2.5 group"
                >
                  <Globe className="h-4 w-4 animate-spin-slow group-hover:scale-110 transition-transform" />
                  <span>Explorar Todas las Copas Internacionales</span>
                  <ChevronRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          </div>

          {/* Listado de las Copas en las que participa el Club */}
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-amber-400 flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>Copas y Torneos en Disputa para {selectedClub.name}</span>
              </h3>
              <span className="text-xs text-stone-400">
                Haz clic en cualquier torneo para ver sus <strong>grupos, llaves y goleadores</strong>
              </span>
            </div>

            {/* 1. COPA NACIONAL DEL CLUB */}
            {(() => {
              const dynCup = getCupTournamentData(userClubNationalCup.id, gameSeed);
              const topScorer = dynCup.topScorers[0];
              const totalMatches = dynCup.fixtureMatches.length +
                dynCup.bracket.reduce((acc, b) => acc + b.matches.length, 0);
              const playedMatches = dynCup.fixtureMatches.filter(m => m.status === 'FINISHED').length +
                dynCup.bracket.reduce((acc, b) => acc + b.matches.filter(m => m.status === 'FINISHED').length, 0);

              return (
                <div className="rounded-2xl border border-amber-500/30 bg-[#14141e] p-6 shadow-xl relative overflow-hidden">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-800/80">
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-stone-900 border border-amber-500/40 text-3xl shadow-inner shrink-0">
                        {userClubNationalCup.trophyIcon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="rounded-md bg-amber-500 text-stone-950 px-2 py-0.5 text-[10px] font-black uppercase">
                            Copa Doméstica Oficial
                          </span>
                          <h4 className="text-lg font-black text-white">{userClubNationalCup.name}</h4>
                          <span className="text-xs font-bold text-amber-300">
                            {userClubNationalCup.countryFlag} {userClubNationalCup.country}
                          </span>
                        </div>
                        <p className="text-xs text-stone-300 mt-1">
                          {userClubNationalCup.alias} • Organiza: <strong className="text-stone-200">{userClubNationalCup.organizer}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setInspectedCup(userClubNationalCup)}
                        className="rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-stone-950 px-4 py-2.5 text-xs font-black transition-all shadow-lg shadow-amber-950/40 flex items-center gap-2"
                      >
                        <Search className="h-4 w-4" />
                        <span>Explorar & Jugar ({playedMatches}/{totalMatches} partidos)</span>
                      </button>

                      <div className="rounded-xl bg-stone-900/80 border border-stone-800 px-3.5 py-2 text-right">
                        <span className="text-[10px] text-stone-400 block uppercase font-bold">Fase en Curso</span>
                        <span className="text-xs font-black text-emerald-400 flex items-center gap-1 justify-end">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          {dynCup.currentPhaseName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Detalles y Recompensas de la Copa Nacional */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 my-4 text-xs">
                    <div className="rounded-xl bg-stone-900/60 border border-stone-800 p-3">
                      <span className="text-[10px] text-stone-400 font-bold uppercase block mb-1">Formato</span>
                      <p className="text-stone-200 font-medium">{userClubNationalCup.format}</p>
                    </div>
                    <div className="rounded-xl bg-emerald-950/30 border border-emerald-800/50 p-3">
                      <span className="text-[10px] text-emerald-400 font-bold uppercase block mb-1">Boleto Internacional</span>
                      <p className="text-stone-200 font-medium">{userClubNationalCup.internationalSpotPrize}</p>
                    </div>
                    <div className="rounded-xl bg-amber-950/30 border border-amber-800/50 p-3">
                      <span className="text-[10px] text-amber-400 font-bold uppercase block mb-1">Bolsa de Premios</span>
                      <p className="text-stone-200 font-medium">{userClubNationalCup.cashPrizeFormatted}</p>
                    </div>
                    <div className="rounded-xl bg-indigo-950/30 border border-indigo-800/50 p-3">
                      <span className="text-[10px] text-indigo-400 font-bold uppercase block mb-1">Goleador del Torneo</span>
                      <p className="text-stone-200 font-bold truncate">
                        {topScorer ? `${topScorer.name} (${topScorer.goals} ⚽)` : 'Sin goles aún (0)'}
                      </p>
                    </div>
                  </div>

                  {/* Bracket preview dinámico */}
                  {dynCup.bracket && dynCup.bracket.length > 0 && (
                    <div className="pt-3 border-t border-stone-800/80">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[11px] font-bold uppercase text-stone-400">Cuadro Eliminatorio • {dynCup.bracket[0].name}</span>
                        <button
                          onClick={() => setInspectedCup(userClubNationalCup)}
                          className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
                        >
                          <span>Ver todas las llaves y estadísticas</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                        {dynCup.bracket[0].matches.map((m) => (
                          <div
                            key={`dyn_preview_${m.id}`}
                            onClick={() => setInspectedCup(userClubNationalCup)}
                            className="rounded-lg bg-stone-950/70 border border-stone-800/80 p-2.5 text-xs cursor-pointer hover:border-amber-500/50 transition-all"
                          >
                            <div className="flex justify-between items-center text-[10px] text-stone-500 mb-1">
                              <span>{m.legInfo}</span>
                              <span className={m.status === 'FINISHED' ? 'text-stone-400 font-bold' : 'text-amber-400 font-black'}>
                                {m.status === 'FINISHED' ? 'Finalizado' : 'Programado'}
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className={`truncate max-w-[70%] ${m.winnerTeamName === m.homeTeamName ? 'font-black text-white' : 'text-stone-300'}`}>
                                {m.homeTeamName}
                              </span>
                              <span className="font-mono font-bold">{m.homeScore ?? '-'}</span>
                            </div>
                            <div className="flex justify-between items-center mt-1">
                              <span className={`truncate max-w-[70%] ${m.winnerTeamName === m.awayTeamName ? 'font-black text-white' : 'text-stone-300'}`}>
                                {m.awayTeamName}
                              </span>
                              <span className="font-mono font-bold">{m.awayScore ?? '-'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 2. COPAS INTERNACIONALES DEL CLUB */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {userParticipatingInternationalComps.map((comp) => {
                const confed = CONFEDERATIONS.find(c => c.id === comp.confederationId);
                const dynData = getCupTournamentData(comp.id, gameSeed);
                const topScorer = dynData.topScorers[0];
                const totalMatches = dynData.fixtureMatches.length +
                  dynData.bracket.reduce((acc, b) => acc + b.matches.length, 0);
                const playedMatches = dynData.fixtureMatches.filter(m => m.status === 'FINISHED').length +
                  dynData.bracket.reduce((acc, b) => acc + b.matches.filter(m => m.status === 'FINISHED').length, 0);

                return (
                  <div
                    key={comp.id}
                    className="rounded-2xl border border-stone-800 bg-[#14141e] p-5 shadow-lg flex flex-col justify-between hover:border-amber-500/60 transition-all group"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-stone-900 border border-stone-800 text-2xl group-hover:scale-105 transition-transform">
                            {comp.trophyIcon}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-red-600/30 border border-red-500/40 px-1.5 py-0.5 text-[9px] font-black text-red-300 uppercase">
                                {confed?.shortName || 'Internacional'}
                              </span>
                              <span className="text-[11px] font-bold text-stone-400">
                                {comp.teamsCount} Clubes
                              </span>
                            </div>
                            <h4 className="text-base font-black text-white group-hover:text-amber-400 transition-colors mt-0.5">
                              {comp.name}
                            </h4>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] text-stone-400 block uppercase font-bold">Fase Actual</span>
                          <span className="text-xs font-black text-emerald-400">{dynData.currentPhaseName}</span>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-stone-300 font-medium">
                        {comp.alias}
                      </p>

                      {/* Detalles resumidos */}
                      <div className="mt-3 space-y-2 rounded-xl bg-stone-900/70 p-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-400">Progreso:</span>
                          <span className="text-amber-300 font-bold">{playedMatches} de {totalMatches} partidos jugados</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-400">Goleador del Torneo:</span>
                          <span className="text-stone-200 font-medium truncate max-w-[60%] text-right">
                            {topScorer ? `${topScorer.name} (${topScorer.goals} ⚽)` : 'Sin goles aún (0)'}
                          </span>
                        </div>
                        {comp.prizePool && (
                          <div className="flex justify-between border-t border-stone-800 pt-1.5">
                            <span className="text-stone-400">Premios Oficiales:</span>
                            <span className="text-emerald-400 font-bold text-right max-w-[65%]">{comp.prizePool}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Botón de inspección */}
                    <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between">
                      <span className="text-[11px] text-stone-400">
                        {comp.officialRegulations?.awayGoalRule || 'Reglamento Oficial Concacaf'}
                      </span>
                      <button
                        onClick={() => setInspectedInternationalComp(comp)}
                        className="rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 px-3.5 py-2 text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-amber-950/30"
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span>Ver Grupos & Llaves</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PESTAÑA 2: TODAS LAS COPAS INTERNACIONALES CLASIFICADAS POR CONFEDERACIÓN */}
      {/* ========================================================================= */}
      {activeTab === 'internacionales' && (
        <div className="space-y-6">
          {/* Cabecera de la sección Internacional */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2 border-b border-stone-800">
            <div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('mis_copas')}
                  className="rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 px-2.5 py-1 text-xs font-bold transition-all flex items-center gap-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Mis Copas</span>
                </button>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Globe className="h-5 w-5 text-red-500" />
                  <span>Copas Internacionales de Clubes por Confederación</span>
                </h3>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                Explora los torneos continentales y mundiales oficiales de CONCACAF, CONMEBOL, UEFA y FIFA con sus fases de grupos, cuadros y goleadores.
              </p>
            </div>

            <div className="text-xs text-amber-400 font-bold bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl">
              {ALL_INTERNATIONAL_COMPETITIONS.length} Torneos Continentales Registrados
            </div>
          </div>

          {/* Selector de Confederación */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121a] p-3 shadow-md">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => setSelectedConfed('all')}
                className={`rounded-xl px-4 py-2.5 text-xs font-black transition-all shrink-0 ${
                  selectedConfed === 'all'
                    ? 'bg-red-600 text-white shadow-md shadow-red-950'
                    : 'border border-stone-800 bg-[#171722] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                }`}
              >
                🌐 Todas ({ALL_INTERNATIONAL_COMPETITIONS.length})
              </button>
              {CONFEDERATIONS.map((c) => {
                const count = ALL_INTERNATIONAL_COMPETITIONS.filter(comp => comp.confederationId === c.id).length;
                if (count === 0 && c.id !== 'fifa') return null;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedConfed(c.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black transition-all shrink-0 ${
                      selectedConfed === c.id
                        ? 'bg-red-600 text-white shadow-md shadow-red-950'
                        : 'border border-stone-800 bg-[#171722] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                    }`}
                  >
                    <span>{c.iconFlag}</span>
                    <span>{c.name} ({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grilla de Torneos Internacionales */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filteredInternationalCompetitions.map((comp) => {
              const confed = CONFEDERATIONS.find(c => c.id === comp.confederationId);
              return (
                <div
                  key={comp.id}
                  onClick={() => setInspectedInternationalComp(comp)}
                  className="rounded-2xl border border-stone-800 bg-[#14141e] p-5 shadow-lg flex flex-col justify-between hover:border-amber-500/60 transition-all cursor-pointer group relative overflow-hidden"
                >
                  <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-amber-500 text-stone-950 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase shadow-md flex items-center gap-1">
                    <Search className="h-3 w-3" />
                    <span>Ver Grupos y Cuadros</span>
                  </div>

                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-stone-900 border border-stone-800 text-2xl group-hover:scale-105 transition-transform">
                          {comp.trophyIcon}
                        </div>
                        <div>
                          <h3 className="text-base font-black text-white group-hover:text-amber-400 transition-colors">{comp.name}</h3>
                          <span className="text-xs font-bold text-amber-400">
                            {confed?.name} • {comp.shortName}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full bg-stone-900 px-3 py-1 text-[11px] font-bold text-stone-300 border border-stone-800 shrink-0">
                        {comp.teamsCount} Clubes
                      </span>
                    </div>

                    <p className="mt-3 text-xs text-stone-300 font-medium">
                      {comp.alias}
                    </p>

                    {/* Datos clave de formato y fase */}
                    <div className="mt-4 space-y-2 rounded-xl bg-stone-900/70 p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-stone-400">Formato:</span>
                        <span className="text-stone-200 font-medium text-right max-w-[65%]">{comp.format}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-400">Fase Actual:</span>
                        <span className="text-emerald-400 font-black">{comp.currentPhase}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-400">Campeón Defensor:</span>
                        <span className="text-amber-300 font-bold">{comp.defendingChampionHint}</span>
                      </div>
                      {comp.prizePool && (
                        <div className="flex justify-between border-t border-stone-800 pt-1.5">
                          <span className="text-stone-400">Premios:</span>
                          <span className="text-emerald-400 font-bold text-right max-w-[65%]">{comp.prizePool}</span>
                        </div>
                      )}
                    </div>

                    {/* Regulaciones Oficiales */}
                    {comp.officialRegulations && (
                      <div className="mt-3 rounded-lg border border-stone-800/80 bg-[#101017] p-3 text-[11px] space-y-1.5">
                        <div className="text-amber-400 font-bold flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          <span>Reglamento Oficial:</span>
                        </div>
                        <p className="text-stone-300"><strong className="text-stone-400">Gol Visitante:</strong> {comp.officialRegulations.awayGoalRule}</p>
                        <p className="text-stone-300"><strong className="text-stone-400">Definición:</strong> {comp.officialRegulations.extraTimeAndPenalties}</p>
                        <p className="text-stone-300"><strong className="text-stone-400">Tecnología:</strong> {comp.officialRegulations.varRule}</p>
                      </div>
                    )}
                  </div>

                  {/* Cuadro de eliminatorias preview si existe */}
                  {comp.sampleBracket && comp.sampleBracket.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-stone-800/80">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[11px] font-bold uppercase text-stone-400">Última Llave en Disputa</span>
                        <span className="text-[10px] text-amber-400 font-bold">{comp.sampleBracket[0].name}</span>
                      </div>
                      <div className="space-y-1.5">
                        {comp.sampleBracket[0].matches.slice(0, 2).map((m) => (
                          <div key={`static_preview_${m.id}`} className="flex justify-between items-center rounded-lg bg-stone-900/50 p-2 text-xs">
                            <span className="text-stone-300 truncate max-w-[40%]">{m.homeTeamName}</span>
                            <span className="font-mono font-black text-amber-400">{m.aggregateScore || `${m.homeScore ?? '-'} - ${m.awayScore ?? '-'}`}</span>
                            <span className="text-stone-300 truncate max-w-[40%] text-right">{m.awayTeamName}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-stone-800/60 flex justify-between items-center text-xs font-black text-amber-400 group-hover:text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <Layers className="h-4 w-4" />
                      <span>Ver Fase de Grupos, Llaves & Goleadores</span>
                    </span>
                    <ChevronRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PESTAÑA 3: EXPLORADOR DE OTRAS COPAS NACIONALES (12 PAÍSES) */}
      {/* ========================================================================= */}
      {activeTab === 'otras_nacionales' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Shield className="h-5 w-5 text-emerald-400" />
              <span>Explorador de Copas Domésticas por País</span>
            </h3>
            <span className="text-xs text-stone-400">
              12 Países y Federaciones Nacionales
            </span>
          </div>

          {/* Selector Horizontal de Países */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121a] p-3 shadow-md">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {ALL_NATIONAL_CUPS.map((cup) => {
                const isSelected = selectedCountryLeagueId === cup.leagueId;
                const isUserLeague = selectedClub.leagueId === cup.leagueId;
                return (
                  <button
                    key={cup.id}
                    onClick={() => setSelectedCountryLeagueId(cup.leagueId)}
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all shrink-0 border ${
                      isSelected
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300 shadow-md shadow-amber-950/30 font-black'
                        : 'border-stone-800/80 bg-[#171722] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                    }`}
                  >
                    <span className="text-base">{cup.countryFlag}</span>
                    <span className="truncate max-w-[120px]">{cup.country}</span>
                    {isUserLeague && (
                      <span className="rounded-md bg-red-600/80 px-1.5 py-0.5 text-[9px] font-black text-white uppercase">
                        Tu Club
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tarjeta de la Copa Seleccionada */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141e] p-6 shadow-xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-stone-800/80">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-stone-900 to-[#1e1e2d] border border-amber-500/30 text-3xl shadow-inner">
                  {activeNationalCup.trophyIcon}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl">{activeNationalCup.countryFlag}</span>
                    <h2 className="text-xl font-black text-white tracking-tight">{activeNationalCup.name}</h2>
                    <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-bold text-amber-400 border border-stone-800">
                      Edición 2026 • Fundada en {activeNationalCup.foundedYear}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 font-medium">
                    {activeNationalCup.alias} • Organiza: <strong className="text-stone-300">{activeNationalCup.organizer}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setInspectedCup(activeNationalCup)}
                  className="rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 px-4 py-2.5 text-xs font-black transition-all shadow-lg shadow-amber-950/40 flex items-center gap-2"
                >
                  <Search className="h-4 w-4" />
                  <span>Explorar Llaves, Grupos & Goleadores</span>
                </button>

                <div className="rounded-xl bg-stone-900/80 border border-stone-800 px-3.5 py-2 text-right">
                  <span className="text-[10px] text-stone-400 block uppercase font-bold">Fase en Curso</span>
                  <span className="text-xs font-black text-emerald-400 flex items-center gap-1 justify-end">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {activeNationalCup.currentPhase}
                  </span>
                </div>
                <div className="rounded-xl bg-stone-900/80 border border-stone-800 px-3.5 py-2 text-right">
                  <span className="text-[10px] text-stone-400 block uppercase font-bold">Campeón Defensor</span>
                  <span className="text-xs font-black text-amber-300">{activeNationalCup.defendingChampion}</span>
                </div>
              </div>
            </div>

            {/* Recompensas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 my-5">
              <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-3.5 flex items-start gap-3">
                <Trophy className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wide">Premio Internacional & Título</span>
                  <p className="text-xs text-stone-200 mt-0.5 font-medium">{activeNationalCup.internationalSpotPrize}</p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-900/40 bg-amber-950/20 p-3.5 flex items-start gap-3">
                <DollarSign className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wide">Bolsa Económica Oficial</span>
                  <p className="text-xs text-stone-200 mt-0.5 font-medium">{activeNationalCup.cashPrizeFormatted}</p>
                </div>
              </div>
            </div>

            {/* Formato */}
            <div className="rounded-xl bg-stone-900/60 border border-stone-800/80 p-4 mb-6">
              <h3 className="text-xs font-bold uppercase text-stone-400 mb-1.5 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-stone-400" />
                <span>Formato de Competición ({activeNationalCup.teamsCount} Equipos)</span>
              </h3>
              <p className="text-xs text-stone-200 font-normal leading-relaxed">
                {activeNationalCup.format}
              </p>
              <p className="text-[11px] text-stone-400 mt-1.5">
                {activeNationalCup.formatDescription}
              </p>
            </div>

            {/* Bracket si existe */}
            {activeNationalCup.sampleBracket && activeNationalCup.sampleBracket.length > 0 && (
              <div className="pt-5 border-t border-stone-800/80">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-xs font-black uppercase text-white flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-400" />
                    <span>Cuadro de Eliminatorias</span>
                  </h3>
                  <button
                    onClick={() => setInspectedCup(activeNationalCup)}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
                  >
                    <span>Ver estadísticas completas</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {activeNationalCup.sampleBracket.map((round, idx) => (
                    <div
                      key={idx}
                      onClick={() => setInspectedCup(activeNationalCup)}
                      className="rounded-xl border border-stone-800 bg-[#101017] p-3.5 space-y-2.5 cursor-pointer hover:border-amber-500/50 transition-all"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-stone-800/60">
                        <span className="text-xs font-black text-amber-400">{round.name}</span>
                        <span className="text-[10px] font-bold text-stone-500">{round.matches.length} llaves</span>
                      </div>

                      <div className="space-y-2">
                        {round.matches.map((match) => (
                          <div
                            key={`sample_bracket_${match.id}`}
                            className="rounded-lg border border-stone-800 bg-stone-900/70 p-2.5 text-xs"
                          >
                            <div className="flex justify-between items-center text-[10px] text-stone-500 mb-1.5">
                              <span>{match.legInfo || 'Llave Oficial'}</span>
                              <span className={match.status === 'FINISHED' ? 'text-stone-400 font-bold' : 'text-amber-400 font-black'}>
                                {match.status === 'FINISHED' ? 'Finalizado' : 'Programado'}
                              </span>
                            </div>

                            <div className="flex justify-between items-center py-0.5">
                              <span className={`truncate max-w-[75%] ${match.winnerTeamName === match.homeTeamName ? 'font-black text-white' : 'text-stone-300'}`}>
                                {match.homeTeamName}
                              </span>
                              <span className="font-mono font-bold">{match.homeScore ?? '-'}</span>
                            </div>

                            <div className="flex justify-between items-center py-0.5">
                              <span className={`truncate max-w-[75%] ${match.winnerTeamName === match.awayTeamName ? 'font-black text-white' : 'text-stone-300'}`}>
                                {match.awayTeamName}
                              </span>
                              <span className="font-mono font-bold">{match.awayScore ?? '-'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PESTAÑA 4: NORMATIVAS, REGLAMENTOS Y CUPOS COMPARATIVOS */}
      {/* ========================================================================= */}
      {activeTab === 'reglamentos' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-800 bg-[#14141e] p-6 shadow-xl">
            <h3 className="text-base font-black text-white mb-2 flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-400" />
              <span>Matriz Oficial de Normativas de Liga y Cupos por País</span>
            </h3>
            <p className="text-xs text-stone-400 mb-5">
              Consulta las reglas disciplinarias, límites de extranjeros, reglas de menores y cupos internacionales de cada torneo.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400 bg-stone-900/60">
                    <th className="p-3 font-black">País / Liga</th>
                    <th className="p-3 font-black">Formato Oficial</th>
                    <th className="p-3 font-black text-center">Cupos Inter.</th>
                    <th className="p-3 font-black text-center">Extranjeros</th>
                    <th className="p-3 font-black">Regla Sub-20/23</th>
                    <th className="p-3 font-black text-center">VAR</th>
                    <th className="p-3 font-black">Copa Doméstica</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60 text-stone-300">
                  {LEAGUES.map((league) => {
                    const rules = ALL_TOURNAMENT_RULES[league.id];
                    const cup = ALL_NATIONAL_CUPS.find(c => c.leagueId === league.id);
                    const isCurrent = selectedClub.leagueId === league.id;
                    return (
                      <tr key={league.id} className={isCurrent ? 'bg-indigo-950/20 font-medium' : 'hover:bg-stone-900/30'}>
                        <td className="p-3 font-bold text-white flex items-center gap-2">
                          <span>{league.countryFlag}</span>
                          <span>{league.name}</span>
                          {isCurrent && (
                            <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                              Tu Club
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-stone-300">
                          {rules?.formatName || 'Apertura / Clausura'}
                        </td>
                        <td className="p-3 text-center">
                          <span className="rounded-full bg-emerald-950/70 border border-emerald-800 px-2 py-0.5 text-[11px] font-black text-emerald-400">
                            {rules?.internationalSpots || 3}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span className="rounded-full bg-amber-950/70 border border-amber-800 px-2 py-0.5 text-[11px] font-black text-amber-400">
                            {rules?.foreignPlayerLimit || 4}
                          </span>
                        </td>
                        <td className="p-3 text-stone-400 max-w-[220px] text-[11px]">
                          {rules?.youthRule || 'Normativa de desarrollo'}
                        </td>
                        <td className="p-3 text-center">
                          {rules?.varEnabled ? (
                            <span className="text-emerald-400 font-black">✓ Sí</span>
                          ) : (
                            <span className="text-stone-500 font-bold">✗ No</span>
                          )}
                        </td>
                        <td className="p-3 text-amber-300 font-medium">
                          {cup?.name || league.cupName}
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

      <PrizeValidationModal
        isOpen={isPrizeModalOpen}
        onClose={() => setIsPrizeModalOpen(false)}
        onPrizesUpdated={() => refreshClubState()}
      />
    </div>
  );
};
