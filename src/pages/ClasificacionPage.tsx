import React, { useState, useMemo } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { ModulePlaceholder } from '../components/common/ModulePlaceholder';
import { Trophy, TrendingUp, Shield, Activity, Flame, Globe, Crown, Sparkles, Award, Star, AlertCircle, UserCheck } from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { LEAGUES, ALL_DATABASE_CLUBS } from '../data/clubs';
import { generateLeagueSchedule } from '../utils/scheduleGenerator';
import { computePlayoffBracket } from '../utils/playoffEngine';
import { PlayoffBracketView } from '../components/common/PlayoffBracketView';
import { ClubProfile } from '../types';
import { ensureSeededLeaguePlayerStats } from '../utils/playerStats';

interface StandingRow {
  club: ClubProfile;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export const ClasificacionPage: React.FC = () => {
  const { selectedClub, gameRound, seasonYear, tournamentType, gameSeed, getTournamentTitle, recordedResults, viewingLeagueId, setViewingClubId, setActiveScreen, inspectClub } = useNavigation();
  const [activeLeagueId, setActiveLeagueId] = useState<string>(viewingLeagueId || selectedClub.leagueId || 'guatemala');

  // Update when viewingLeagueId changes externally
  React.useEffect(() => {
    if (viewingLeagueId) {
      setActiveLeagueId(viewingLeagueId);
    }
  }, [viewingLeagueId]);
  const [activeTab, setActiveTab] = useState<'tabla' | 'goleadores' | 'mvp' | 'liguilla'>('tabla');

  const activeTournamentName = getTournamentTitle(activeLeagueId);
  
  const handleClubClick = (clubId: string) => {
    inspectClub(clubId);
  };

  const currentLeagueInfo = LEAGUES.find(l => l.id === activeLeagueId) || LEAGUES[0];

  // Clubs in active league
  const leagueClubs = useMemo(() => {
    return ALL_DATABASE_CLUBS.filter(c => c.leagueId === activeLeagueId);
  }, [activeLeagueId]);

  // Load player stats for this league
  const leaguePlayerStats = useMemo(() => {
    return ensureSeededLeaguePlayerStats(activeLeagueId, leagueClubs);
  }, [activeLeagueId, leagueClubs, gameRound, seasonYear, tournamentType]);

  // Top scorers (Bota de Oro)
  const topScorers = useMemo(() => {
    return [...leaguePlayerStats].sort((a, b) => b.goals - a.goals || b.rating - a.rating).slice(0, 10);
  }, [leaguePlayerStats]);

  // Top assists
  const topAssists = useMemo(() => {
    return [...leaguePlayerStats].sort((a, b) => b.assists - a.assists || b.rating - a.rating).slice(0, 10);
  }, [leaguePlayerStats]);

  // MVP Candidates
  const mvpCandidates = useMemo(() => {
    return [...leaguePlayerStats].sort((a, b) => (b.goals * 3 + b.assists * 2 + b.rating) - (a.goals * 3 + a.assists * 2 + a.rating)).slice(0, 10);
  }, [leaguePlayerStats]);

  // Generate schedule for this league up to current gameRound
  const schedule = useMemo(() => {
    return generateLeagueSchedule(activeLeagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults);
  }, [activeLeagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults]);

  // Compute standings table based on finished league matches in schedule
  const standings = useMemo(() => {
    const tableMap = new Map<string, StandingRow>();

    leagueClubs.forEach(c => {
      tableMap.set(c.id, {
        club: c,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0
      });
    });

    // Process finished league matches
    schedule.forEach(m => {
      if (m.competitionType === 'LIGA' && m.status === 'FINISHED' && m.homeScore !== undefined && m.awayScore !== undefined) {
        const homeRow = tableMap.get(m.homeTeam.id);
        const awayRow = tableMap.get(m.awayTeam.id);

        if (homeRow && awayRow) {
          homeRow.played += 1;
          awayRow.played += 1;

          homeRow.gf += m.homeScore;
          homeRow.ga += m.awayScore;
          homeRow.gd = homeRow.gf - homeRow.ga;

          awayRow.gf += m.awayScore;
          awayRow.ga += m.homeScore;
          awayRow.gd = awayRow.gf - awayRow.ga;

          if (m.homeScore > m.awayScore) {
            homeRow.won += 1;
            homeRow.points += 3;
            awayRow.lost += 1;
          } else if (m.homeScore < m.awayScore) {
            awayRow.won += 1;
            awayRow.points += 3;
            homeRow.lost += 1;
          } else {
            homeRow.drawn += 1;
            homeRow.points += 1;
            awayRow.drawn += 1;
            awayRow.points += 1;
          }
        }
      }
    });

    // Convert map to array and sort
    const rows = Array.from(tableMap.values());
    rows.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return b.club.rating - a.club.rating;
    });

    return rows;
  }, [leagueClubs, schedule]);

  // Compute Liguilla Bracket and Playoffs Data
  const playoffData = useMemo(() => {
    return computePlayoffBracket(activeLeagueId, standings, gameRound, seasonYear, tournamentType, gameSeed, recordedResults);
  }, [activeLeagueId, standings, gameRound, seasonYear, tournamentType, gameSeed, recordedResults]);

  const userRowIndex = standings.findIndex(s => s.club.id === selectedClub.id);
  const userPosition = userRowIndex !== -1 ? userRowIndex + 1 : '-';
  const isPlayingInThisLeague = selectedClub.leagueId === activeLeagueId;

  return (
    <div id="screen-clasificacion" className="space-y-5 pb-8">
      <PageHeader
        id="clasificacion-header"
        title={currentLeagueInfo.name}
        subtitle={`Tabla de posiciones oficial • ${currentLeagueInfo.countryFlag} ${currentLeagueInfo.country} • ${activeTournamentName}`}
        iconName="Trophy"
        badgeText={isPlayingInThisLeague ? `${userPosition}º Puesto • ${playoffData.currentStageName}` : playoffData.currentStageName}
      />

      {/* Tabs Switcher: Tabla General vs Goleadores vs MVP vs Liguilla */}
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-800 pb-3">
        <button
          onClick={() => setActiveTab('tabla')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition-all cursor-pointer ${
            activeTab === 'tabla'
              ? 'bg-red-600 text-white shadow-md shadow-red-950'
              : 'border border-stone-800 bg-[#14141d] text-stone-400 hover:text-white'
          }`}
        >
          <Trophy className="h-4 w-4" />
          <span>Tabla General</span>
        </button>

        <button
          onClick={() => setActiveTab('goleadores')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition-all cursor-pointer ${
            activeTab === 'goleadores'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-950'
              : 'border border-stone-800 bg-[#14141d] text-stone-400 hover:text-white'
          }`}
        >
          <Award className="h-4 w-4 text-amber-400" />
          <span>Goleadores & Asistencias</span>
        </button>

        <button
          onClick={() => setActiveTab('mvp')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition-all cursor-pointer ${
            activeTab === 'mvp'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
              : 'border border-stone-800 bg-[#14141d] text-stone-400 hover:text-white'
          }`}
        >
          <Star className="h-4 w-4 text-emerald-400" />
          <span>MVP del Torneo</span>
        </button>

        <button
          onClick={() => setActiveTab('liguilla')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition-all cursor-pointer relative ${
            activeTab === 'liguilla'
              ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950'
              : 'border border-stone-800 bg-[#14141d] text-amber-400 hover:text-amber-300'
          }`}
        >
          <Crown className="h-4 w-4" />
          <span>Liguilla / Playoffs</span>
          {playoffData.champion ? (
            <span className="flex h-2 w-2 rounded-full bg-amber-300 animate-pulse" />
          ) : playoffData.isLiguillaActive ? (
            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] text-amber-300 font-bold uppercase">En juego</span>
          ) : null}
        </button>
      </div>

      {activeTab === 'liguilla' ? (
        <PlayoffBracketView playoffData={playoffData} userClubId={selectedClub.id} />
      ) : activeTab === 'goleadores' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Tabla de Goleadores (Bota de Oro) */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2 font-black text-white text-sm">
                <Award className="h-5 w-5 text-amber-400" />
                <span>Bota de Oro (Goleadores - {currentLeagueInfo.name})</span>
              </div>
              <span className="text-[10px] bg-amber-950 text-amber-300 px-2 py-0.5 rounded font-bold">⚽ Goles</span>
            </div>

            <div className="space-y-2">
              {topScorers.map((p, idx) => (
                <div 
                  key={p.playerId}
                  onClick={() => handleClubClick(p.clubId)}
                  className="p-2.5 rounded-xl bg-[#171722] border border-stone-800 flex items-center justify-between text-xs cursor-pointer hover:border-red-500/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-black text-amber-400 w-5 text-center">{idx + 1}º</span>
                    <div>
                      <div className="font-bold text-white">{p.playerName}</div>
                      <div className="text-[10px] text-stone-400">{p.clubFlag} {p.clubName} • {p.position}</div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="font-black text-amber-400 text-sm">{p.goals} goles</div>
                    <div className="text-[10px] text-stone-500">{p.matchesPlayed} partidos</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tabla de Asistencias */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2 font-black text-white text-sm">
                <Sparkles className="h-5 w-5 text-emerald-400" />
                <span>Líderes de Asistencias</span>
              </div>
              <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded font-bold">🅰️ Pases Gol</span>
            </div>

            <div className="space-y-2">
              {topAssists.map((p, idx) => (
                <div 
                  key={p.playerId}
                  onClick={() => handleClubClick(p.clubId)}
                  className="p-2.5 rounded-xl bg-[#171722] border border-stone-800 flex items-center justify-between text-xs cursor-pointer hover:border-red-500/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-black text-emerald-400 w-5 text-center">{idx + 1}º</span>
                    <div>
                      <div className="font-bold text-white">{p.playerName}</div>
                      <div className="text-[10px] text-stone-400">{p.clubFlag} {p.clubName} • {p.position}</div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="font-black text-emerald-400 text-sm">{p.assists} asist.</div>
                    <div className="text-[10px] text-stone-500">{p.matchesPlayed} partidos</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : activeTab === 'mvp' ? (
        <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-lg space-y-4 max-w-2xl mx-auto">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <div className="flex items-center gap-2 font-black text-white text-sm">
              <Star className="h-5 w-5 text-amber-400 fill-amber-400" />
              <span>Candidatos al Jugador MVP del Torneo</span>
            </div>
            <span className="text-[10px] bg-amber-500 text-stone-950 px-2.5 py-0.5 rounded-full font-black uppercase">
              ⭐ Valoración Global
            </span>
          </div>

          <div className="space-y-2.5">
            {mvpCandidates.map((p, idx) => (
              <div 
                key={p.playerId}
                className="p-3 rounded-xl bg-[#171724] border border-stone-800/80 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-amber-500 to-amber-300 text-stone-950 font-black text-sm flex items-center justify-center shadow-md">
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="font-black text-white text-sm">{p.playerName}</div>
                    <div className="text-[11px] text-stone-400">{p.clubFlag} {p.clubName} • <span className="text-amber-300 font-bold">{p.rating} OVR</span></div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-right">
                  <div>
                    <div className="text-[10px] text-stone-400">Contribuciones</div>
                    <div className="font-mono font-bold text-white">⚽ {p.goals} G | 🅰️ {p.assists} A</div>
                  </div>
                  <div className="bg-[#101018] px-3 py-1.5 rounded-xl border border-stone-800">
                    <div className="text-[9px] text-stone-500 uppercase font-bold">Puntaje MVP</div>
                    <div className="font-mono font-black text-amber-400 text-sm">{(p.goals * 3 + p.assists * 2 + p.rating).toFixed(0)} Pts</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Champion Banner on Main Table if season finished */}
          {playoffData.champion && (
            <div className="rounded-2xl border border-amber-500/80 bg-gradient-to-r from-amber-950/60 via-[#1a1726] to-amber-950/60 p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Crown className="h-8 w-8 text-amber-400 shrink-0" />
                <div>
                  <div className="text-[10px] uppercase font-black tracking-widest text-amber-400 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> ¡CAMPEÓN DE LIGA DEDICADO!
                  </div>
                  <h3 className="text-lg font-black text-white">{playoffData.champion.name}</h3>
                  <p className="text-xs text-stone-300">
                    Conquista el título oficial de {currentLeagueInfo.name} • Subcampeón: {playoffData.runnerUp?.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('liguilla')}
                className="px-3 py-1.5 rounded-xl bg-amber-500 text-stone-950 text-xs font-black hover:bg-amber-400 transition-colors shrink-0"
              >
                Ver Liguilla 🏆
              </button>
            </div>
          )}

          {/* Grid de módulos de la Liga */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <ModulePlaceholder
              id="module-tabla-general"
              title="Líder / Posición"
              iconName="Trophy"
              description="Estatus en la tabla general"
              statusBadge={isPlayingInThisLeague ? `${userPosition}º Puesto` : 'Líder: ' + (standings[0]?.club.shortName || 'TOP')}
            >
              <div className="rounded-xl border border-dashed border-stone-800 bg-[#111118] p-5 text-center">
                <Trophy className="mx-auto h-8 w-8 text-amber-400/80 mb-2" />
                <p className="text-sm font-black text-white">
                  {isPlayingInThisLeague ? selectedClub.name : standings[0]?.club.name}
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {isPlayingInThisLeague
                    ? `Puesto ${userPosition} de ${standings.length} en la jornada ${gameRound}.`
                    : `Líder de la liga en ${currentLeagueInfo.country}.`}
                </p>
              </div>
            </ModulePlaceholder>

            <ModulePlaceholder
              id="module-racha-rendimiento"
              title="Rendimiento de Temporada"
              iconName="Activity"
              description="Efectividad en la tabla"
              statusBadge={`Jornada ${gameRound}`}
            >
              <div className="rounded-xl border border-dashed border-stone-800 bg-[#111118] p-5 text-center">
                <Activity className="mx-auto h-8 w-8 text-emerald-400/80 mb-2" />
                <p className="text-sm font-black text-white">
                  {gameRound === 1 ? 'Inicio de Temporada' : `${standings.find(s => s.club.id === selectedClub.id)?.points || 0} Puntos`}
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {gameRound === 1 ? 'Todos los equipos arrancan en la Fecha 1 con 0 Pts.' : `Efectividad tras disputar ${gameRound - 1} jornadas.`}
                </p>
              </div>
            </ModulePlaceholder>

            <ModulePlaceholder
              id="module-objetivos-directiva"
              title="Objetivo de la Temporada"
              iconName="TrendingUp"
              description="Exigencia de la junta directiva"
              statusBadge="Cumpliendo"
            >
              <div className="rounded-xl border border-dashed border-stone-800 bg-[#111118] p-5 text-center">
                <Flame className="mx-auto h-8 w-8 text-red-500/80 mb-2" />
                <p className="text-sm font-black text-white">Clasificar a la Liguilla</p>
                <p className="text-xs text-stone-400 mt-1">
                  Confianza de la directiva y afición: 100% (Inicio de campaña).
                </p>
              </div>
            </ModulePlaceholder>
          </div>

          {/* Tabla Oficial de la Liga */}
          <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-black uppercase text-white flex items-center gap-2">
                  <span>{currentLeagueInfo.countryFlag}</span>
                  <span>Tabla de Posiciones - {currentLeagueInfo.name}</span>
                </h3>
                <p className="text-xs text-stone-400">
                  {gameRound === 1 ? 'Temporada recién iniciada • Fecha 1' : `Clasificación tras ${gameRound - 1} jornadas disputadas`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="flex items-center gap-1 text-amber-400 font-bold"><span className="h-2 w-2 rounded-full bg-amber-400" /> Clasificados Liguilla</span>
                <span className="flex items-center gap-1 text-red-400 font-bold"><span className="h-2 w-2 rounded-full bg-red-400" /> Descenso</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400 font-bold text-[11px] uppercase">
                    <th className="pb-2 pl-2">Pos</th>
                    <th className="pb-2">Club</th>
                    <th className="pb-2 text-center">PJ</th>
                    <th className="pb-2 text-center">G</th>
                    <th className="pb-2 text-center">E</th>
                    <th className="pb-2 text-center">P</th>
                    <th className="pb-2 text-center">GF</th>
                    <th className="pb-2 text-center">GC</th>
                    <th className="pb-2 text-center">DG</th>
                    <th className="pb-2 text-right pr-2">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60 font-medium">
                  {standings.map((row, idx) => {
                    const pos = idx + 1;
                    const isUserClub = row.club.id === selectedClub.id;

                    let rowBg = 'text-stone-300 hover:bg-stone-900/40';
                    if (isUserClub) {
                      rowBg = 'bg-red-950/40 text-white font-bold border-l-2 border-red-500';
                    }

                    let posColor = 'text-stone-400';
                    if (pos <= 4) posColor = 'text-amber-400 font-black';
                    else if (pos <= 8) posColor = 'text-emerald-400 font-bold';
                    else if (pos >= standings.length - 1) posColor = 'text-red-400 font-bold';

                    return (
                      <tr key={row.club.id} onClick={() => handleClubClick(row.club.id)} className={`cursor-pointer transition-colors ${rowBg}`}>
                        <td className={`py-2.5 pl-2 ${posColor}`}>{pos}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2">
                            <div
                              className="flex h-5 w-6 items-center justify-center rounded text-[10px] font-black shrink-0"
                              style={{ backgroundColor: row.club.primaryColor, color: row.club.secondaryColor || '#ffffff' }}
                            >
                              {row.club.shortName}
                            </div>
                            <div>
                              <div className="font-bold flex items-center gap-1.5">
                                {row.club.name}
                                {isUserClub && (
                                  <span className="rounded bg-red-600 px-1 py-0.2 text-[9px] text-white uppercase">
                                    Tú
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-400 font-normal">
                                {row.club.alias}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 text-center text-stone-300 font-mono">{row.played}</td>
                        <td className="py-2.5 text-center text-stone-400 font-mono">{row.won}</td>
                        <td className="py-2.5 text-center text-stone-400 font-mono">{row.drawn}</td>
                        <td className="py-2.5 text-center text-stone-400 font-mono">{row.lost}</td>
                        <td className="py-2.5 text-center text-stone-400 font-mono">{row.gf}</td>
                        <td className="py-2.5 text-center text-stone-400 font-mono">{row.ga}</td>
                        <td className={`py-2.5 text-center font-mono font-bold ${row.gd > 0 ? 'text-emerald-400' : (row.gd < 0 ? 'text-rose-400' : 'text-stone-400')}`}>
                          {row.gd > 0 ? `+${row.gd}` : row.gd}
                        </td>
                        <td className="py-2.5 text-right pr-2 font-black text-white text-sm font-mono">{row.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
