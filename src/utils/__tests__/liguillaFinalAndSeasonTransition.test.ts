import { ALL_DATABASE_CLUBS, ALL_TOURNAMENT_RULES } from '../../data/clubs';
import { setActiveGameSeed, wipeAllGameSaves, clearStorageCache, getItemForCurrentSave } from '../saveManager';
import { generateLeagueSchedule, clearScheduleCache } from '../scheduleGenerator';
import { calculateLeagueStandings } from '../standingsEngine';
import { computePlayoffBracket, getTotalSeasonRounds } from '../playoffEngine';
import { getCompleteClubRoster, clearRosterMemoryCache } from '../players';
import { simulateFullMatch } from '../matchSimulator';
import { processMatchRound, recordSingleMatchResult } from '../../services/matchOrchestrator';
import { processSeasonTransition } from '../../services/seasonOrchestrator';
import { getSavedRecordedResults, clearCupEngineMemoryCache } from '../cupTournamentEngine';
import { clearBlockedMatchesCache, saveBlockedMatch, getBlockedMatches } from '../blockedMatchesManager';
import { savePostponedMatchesRecords, getPostponedMatchesRecords } from '../matchRescheduler';
import { initializeClubTreasury } from '../../services/treasuryService';

class MockLocalStorage {
  private store = new Map<string, string>();
  getItem(k: string) { return this.store.has(k) ? this.store.get(k)! : null; }
  setItem(k: string, v: string) { this.store.set(k, String(v)); }
  removeItem(k: string) { this.store.delete(k); }
  clear() { this.store.clear(); }
  key(i: number) { return Array.from(this.store.keys())[i] ?? null; }
  get length() { return this.store.size; }
}

const mockLS = new MockLocalStorage();
(globalThis as any).localStorage = mockLS;
(globalThis as any).window = { localStorage: mockLS };

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log(`  ✅ ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ ${msg}`);
    failed++;
  }
}

console.log('===================================================================');
console.log('  ETAPA 1 — PRUEBAS DE FINAL DE LIGUILLA Y CIERRE DE TEMPORADA');
console.log('===================================================================');

// =========================================================================
// 1. Temporada completa con liguilla (Guatemala Apertura 2026)
// =========================================================================
console.log('\n[1] Simulación completa Guatemala Apertura 2026 (22 regulares + 6 liguilla = 28 semanas)');
mockLS.clear();
wipeAllGameSaves();
clearStorageCache();
clearScheduleCache();
clearRosterMemoryCache();
clearCupEngineMemoryCache();
clearBlockedMatchesCache();

const seed = 98765;
mockLS.setItem('cm_game_seed', String(seed));
setActiveGameSeed(String(seed));

const guateClubs = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala')));
const userClub = guateClubs[0];
mockLS.setItem('cm_saved_club', userClub.id);
mockLS.setItem('cm_season_year', '2026');
mockLS.setItem('cm_tournament_type', 'Apertura');
initializeClubTreasury(userClub.id, 350000, true);

const maxR = getTotalSeasonRounds('guatemala');
assert(maxR === 28, `Guatemala Apertura tiene exactamente 28 semanas totales (got ${maxR})`);

let round = 1;
let prematureCompletionSeen = false;

// Advance weeks 1 through 27 (regular season + cuartos + semis + final ida)
while (round < maxR) {
  const results = getSavedRecordedResults();
  const regSched = generateLeagueSchedule('guatemala', guateClubs, round, 2026, 'Apertura', seed, results, userClub.id);
  const standings = calculateLeagueStandings(guateClubs, regSched);
  const pb = computePlayoffBracket('guatemala', standings, round, 2026, 'Apertura', seed, results);

  if (pb.isSeasonCompleted) {
    prematureCompletionSeen = true;
  }

  const fullSched = [...regSched, ...pb.liguillaMatches];
  const userMatches = fullSched.filter(
    m =>
      (m.homeTeam.id === userClub.id || m.awayTeam.id === userClub.id) &&
      (m.week ?? m.round) === round &&
      m.status !== 'FINISHED' &&
      m.status !== 'POSTPONED'
  );

  for (const m of userMatches) {
    const sim = simulateFullMatch(m, getCompleteClubRoster(m.homeTeam), getCompleteClubRoster(m.awayTeam), userClub.id);
    recordSingleMatchResult(m.id, sim.homeGoals, sim.awayGoals, sim.matchState, userClub, seed);
  }

  const out = processMatchRound({
    selectedClub: userClub,
    gameRound: round,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed: seed,
    gameDate: `Sem ${round}`,
    treasuryBalanceUSD: 350000,
    recordedResults: getSavedRecordedResults(),
    latestCompletedMatchState: undefined,
    maxRoundsLimit: maxR
  });

  if (out.aborted) {
    throw new Error(`processMatchRound aborted unexpectedly on round ${round}: ${out.abortReason}`);
  }
  round = out.nextRound;
}

assert(!prematureCompletionSeen, 'isSeasonCompleted NO se activó prematuramente en semanas 1..27');
assert(round === 28, `Al llegar a la final vuelta estamos en semana 28 (got ${round})`);

// Check state at start of week 28 BEFORE Final Vuelta is played/recorded
const resultsBeforeFinalVuelta = getSavedRecordedResults();
const regSched28 = generateLeagueSchedule('guatemala', guateClubs, 28, 2026, 'Apertura', seed, resultsBeforeFinalVuelta, userClub.id);
const standings28 = calculateLeagueStandings(guateClubs, regSched28);
const pbBeforeFinalVuelta = computePlayoffBracket('guatemala', standings28, 28, 2026, 'Apertura', seed, resultsBeforeFinalVuelta);

assert(pbBeforeFinalVuelta.finalSeries !== null, 'Serie de Gran Final construida correctamente');
assert(pbBeforeFinalVuelta.finalSeries!.idaMatch.status === 'FINISHED', 'Gran Final (Ida) ya está finalizada al llegar a semana 28');
assert(pbBeforeFinalVuelta.finalSeries!.vueltaMatch.status === 'SCHEDULED', 'Gran Final (Vuelta) sigue SCHEDULED antes de jugarse');
assert(pbBeforeFinalVuelta.isSeasonCompleted === false, 'isSeasonCompleted es FALSE antes de jugar/registrar Gran Final (Vuelta)');
assert(pbBeforeFinalVuelta.champion === null, 'champion es NULL antes de jugar/registrar Gran Final (Vuelta)');

// Play/simulate Final Vuelta:
const vueltaMatch = pbBeforeFinalVuelta.finalSeries!.vueltaMatch;
const userIsInFinal = vueltaMatch.homeTeam.id === userClub.id || vueltaMatch.awayTeam.id === userClub.id;
console.log(`  ℹ️ Final Vuelta: ${vueltaMatch.homeTeam.name} vs ${vueltaMatch.awayTeam.name} (usuario en final: ${userIsInFinal})`);

if (userIsInFinal) {
  // User plays/simulates Final Vuelta explicitly
  const sim = simulateFullMatch(
    vueltaMatch,
    getCompleteClubRoster(vueltaMatch.homeTeam),
    getCompleteClubRoster(vueltaMatch.awayTeam),
    userClub.id
  );
  recordSingleMatchResult(vueltaMatch.id, sim.homeGoals, sim.awayGoals, sim.matchState, userClub, seed);
}

// Advance week 28 (simulates CPU vs CPU Final Vuelta if user isn't in final, processes finances & completes round)
const out28 = processMatchRound({
  selectedClub: userClub,
  gameRound: 28,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: seed,
  gameDate: 'Sem 28',
  treasuryBalanceUSD: 350000,
  recordedResults: getSavedRecordedResults(),
  latestCompletedMatchState: undefined,
  maxRoundsLimit: maxR
});

assert(!out28.aborted, 'Avance de semana 28 completado sin abortar');
assert(out28.nextRound === 29, `nextRound tras semana 28 es 29 (got ${out28.nextRound})`);

const resultsAfterFinalVuelta = getSavedRecordedResults();
assert(Boolean(resultsAfterFinalVuelta[vueltaMatch.id]), 'Gran Final (Vuelta) quedó persistida en recorded_results');

const pbAfterFinalVuelta = computePlayoffBracket('guatemala', standings28, out28.nextRound, 2026, 'Apertura', seed, resultsAfterFinalVuelta);
assert(pbAfterFinalVuelta.finalSeries!.vueltaMatch.status === 'FINISHED', 'Gran Final (Vuelta) marca status FINISHED');
assert(pbAfterFinalVuelta.isSeasonCompleted === true, 'isSeasonCompleted es TRUE tras completar la Vuelta');
assert(pbAfterFinalVuelta.champion !== null, `Campeón declarado: ${pbAfterFinalVuelta.champion?.name}`);
assert(pbAfterFinalVuelta.runnerUp !== null, `Subcampeón declarado: ${pbAfterFinalVuelta.runnerUp?.name}`);

// Test processSeasonTransition with real champion & runnerUp
const allClubsBefore = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS));
const champBefore = allClubsBefore.find((c: any) => c.id === pbAfterFinalVuelta.champion!.id);
const prevTitles = champBefore.titles;

const transition = processSeasonTransition({
  selectedClub: userClub,
  allClubsState: allClubsBefore,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: seed,
  gameDate: 'Sem 28',
  gameRound: out28.nextRound,
  recordedResults: resultsAfterFinalVuelta,
  seasonHistory: [],
  champion: pbAfterFinalVuelta.champion!,
  runnerUp: pbAfterFinalVuelta.runnerUp,
  leagueId: 'guatemala',
  leagueName: userClub.leagueName,
  countryFlag: userClub.countryFlag
});

assert(transition.updatedSeasonHistory.length === 1, 'Historial de temporada registró 1 entrada');
assert(transition.updatedSeasonHistory[0].championId === pbAfterFinalVuelta.champion!.id, 'Campeón en historial coincide');
const champAfter = transition.updatedAllClubsState.find(c => c.id === pbAfterFinalVuelta.champion!.id)!;
assert(champAfter.titles === prevTitles + 1, `Título sumado al campeón (${prevTitles} -> ${champAfter.titles})`);
assert(transition.nextType === 'Clausura' && transition.nextYear === 2026, 'Siguiente torneo es Clausura 2026');
assert(transition.nextRound === 1, 'Siguiente torneo reinicia en semana 1');
assert(Object.keys(transition.updatedRecordedResults).length === 0, 'recordedResults reiniciado para nueva temporada');
assert(getItemForCurrentSave('season_history') !== null, 'season_history persistido en saveManager');

// =========================================================================
// 2. Liga anual SIN liguilla (España — 38 jornadas)
// =========================================================================
console.log('\n[2] Verificación de liga SIN liguilla (España — 38 jornadas)');
const spainClubs = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'spain')));
const spainRules = ALL_TOURNAMENT_RULES['spain'];
assert(spainRules.playoffSpots === 0 && getTotalSeasonRounds('spain') === 38, 'España tiene 38 jornadas sin liguilla');

const spainStandings = calculateLeagueStandings(spainClubs, []);
const pbSpain38 = computePlayoffBracket('spain', spainStandings, 38, 2026, 'Anual', seed, {});
assert(pbSpain38.isSeasonCompleted === false, 'España en jornada 38 (antes de avanzar) tiene isSeasonCompleted = false');

const pbSpain39 = computePlayoffBracket('spain', spainStandings, 39, 2026, 'Anual', seed, {});
assert(pbSpain39.isSeasonCompleted === true, 'España tras avanzar jornada 38 (round 39) tiene isSeasonCompleted = true');
assert(pbSpain39.champion !== null, `España declara campeón al líder: ${pbSpain39.champion?.name}`);

// =========================================================================
// 3. Final de liguilla CPU vs CPU (usuario no clasificado a la final)
// =========================================================================
console.log('\n[3] Verificación de Final Vuelta CPU vs CPU (usuario fuera de la final)');
// Se elige dinámicamente en la semana 27 un club que NO esté en la final de ESTA simulación
let nonFinalistClub: any = guateClubs[0];
const seedCpuFinal = 54321;
mockLS.clear();
wipeAllGameSaves();
clearStorageCache();
clearScheduleCache();
clearRosterMemoryCache();
clearCupEngineMemoryCache();
clearBlockedMatchesCache();
mockLS.setItem('cm_game_seed', String(seedCpuFinal));
mockLS.setItem('cm_saved_club', nonFinalistClub.id);
setActiveGameSeed(String(seedCpuFinal));
initializeClubTreasury(nonFinalistClub.id, 300000, true);

// CIERRE QA: se simula la temporada COMPLETA (semanas 1..27) con el usuario fuera de la final,
// de modo que cuartos, semis y Final Ida queden realmente registrados (ya no existen marcadores sintéticos en la final).
let roundCpu = 1;
while (roundCpu < 28) {
  if (roundCpu === 27) {
    const pbSelCpu = bracketNow(guateClubs, 27, seedCpuFinal, nonFinalistClub.id);
    const idsCpu = [pbSelCpu.finalSeries!.highSeed.id, pbSelCpu.finalSeries!.lowSeed.id];
    nonFinalistClub = guateClubs.find((c: any) => !idsCpu.includes(c.id))!;
    mockLS.setItem('cm_saved_club', nonFinalistClub.id);
    console.log(`  ℹ️ [CPU vs CPU] Club gestionado (fuera de la final): ${nonFinalistClub.name}`);
  }
  const resCpu = getSavedRecordedResults();
  const schedCpu = generateLeagueSchedule('guatemala', guateClubs, roundCpu, 2026, 'Apertura', seedCpuFinal, resCpu, nonFinalistClub.id);
  const stCpu = calculateLeagueStandings(guateClubs, schedCpu);
  const pbCpu = computePlayoffBracket('guatemala', stCpu, roundCpu, 2026, 'Apertura', seedCpuFinal, resCpu);
  const mineCpu = [...schedCpu, ...pbCpu.liguillaMatches].filter(m =>
    (m.homeTeam.id === nonFinalistClub.id || m.awayTeam.id === nonFinalistClub.id) &&
    (m.week ?? m.round) === roundCpu && m.status !== 'FINISHED' && m.status !== 'POSTPONED' && !resCpu[m.id]);
  for (const m of mineCpu) {
    const sim = simulateFullMatch(m, getCompleteClubRoster(m.homeTeam), getCompleteClubRoster(m.awayTeam), nonFinalistClub.id);
    recordSingleMatchResult(m.id, sim.homeGoals, sim.awayGoals, sim.matchState, nonFinalistClub, seedCpuFinal);
  }
  const outCpu = processMatchRound({
    selectedClub: nonFinalistClub, gameRound: roundCpu, seasonYear: 2026, tournamentType: 'Apertura', gameSeed: seedCpuFinal,
    gameDate: `Sem ${roundCpu}`, treasuryBalanceUSD: 300000, recordedResults: getSavedRecordedResults(), latestCompletedMatchState: undefined, maxRoundsLimit: 28
  });
  if (outCpu.aborted) throw new Error(`CPU final setup aborted on round ${roundCpu}: ${outCpu.abortReason}`);
  roundCpu = outCpu.nextRound;
}
assert(roundCpu === 28, `[CPU vs CPU] Se alcanzó la semana 28 (got ${roundCpu})`);
const regSchedCpu = generateLeagueSchedule('guatemala', guateClubs, 28, 2026, 'Apertura', seedCpuFinal, getSavedRecordedResults(), nonFinalistClub.id);
const standingsCpu = calculateLeagueStandings(guateClubs, regSchedCpu);
const pbCpuBefore = computePlayoffBracket('guatemala', standingsCpu, 28, 2026, 'Apertura', seedCpuFinal, getSavedRecordedResults());
assert(Boolean(getSavedRecordedResults()[pbCpuBefore.finalSeries!.idaMatch.id]), '[CPU vs CPU] La Final Ida CPU vs CPU quedó registrada');
assert(!getSavedRecordedResults()[pbCpuBefore.finalSeries!.vueltaMatch.id], '[CPU vs CPU] La Final Vuelta aún no está registrada en semana 28');
const cpuFinalVuelta = pbCpuBefore.finalSeries!.vueltaMatch;
assert(
  cpuFinalVuelta.homeTeam.id !== nonFinalistClub.id && cpuFinalVuelta.awayTeam.id !== nonFinalistClub.id,
  'La Final Vuelta de prueba es estrictamente CPU vs CPU'
);
assert(pbCpuBefore.isSeasonCompleted === false, 'Antes de avanzar semana 28 (CPU vs CPU), isSeasonCompleted es FALSE');
assert(pbCpuBefore.champion === null, 'Antes de avanzar semana 28 (CPU vs CPU), champion es NULL');

const outCpu28 = processMatchRound({
  selectedClub: nonFinalistClub,
  gameRound: 28,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: seedCpuFinal,
  gameDate: 'Sem 28',
  treasuryBalanceUSD: 300000,
  recordedResults: getSavedRecordedResults(),
  latestCompletedMatchState: undefined,
  maxRoundsLimit: 28
});
const cpuResultsAfter = getSavedRecordedResults();
assert(!outCpu28.aborted, 'Avance de semana 28 (CPU vs CPU) no abortó');
assert(Boolean(cpuResultsAfter[cpuFinalVuelta.id]), 'Final Vuelta CPU vs CPU fue simulada y registrada en recorded_results');
const pbCpuAfter = computePlayoffBracket('guatemala', standingsCpu, outCpu28.nextRound, 2026, 'Apertura', seedCpuFinal, cpuResultsAfter);
assert(pbCpuAfter.isSeasonCompleted === true, 'Tras simular Final Vuelta CPU vs CPU, isSeasonCompleted es TRUE');
assert(pbCpuAfter.champion !== null && pbCpuAfter.runnerUp !== null, `Campeón CPU declarado: ${pbCpuAfter.champion?.name}`);


// =========================================================================
// 4. Final de liguilla CON EL USUARIO COMO FINALISTA (ida y vuelta jugadas por el usuario)
// =========================================================================
console.log('\n[4] Final de liguilla con el usuario como finalista');
function resetEnv(seedStr: string, clubId: string) {
  mockLS.clear();
  wipeAllGameSaves();
  clearStorageCache();
  clearScheduleCache();
  clearRosterMemoryCache();
  clearCupEngineMemoryCache();
  clearBlockedMatchesCache();
  mockLS.setItem('cm_game_seed', seedStr);
  mockLS.setItem('cm_saved_club', clubId);
  mockLS.setItem('cm_season_year', '2026');
  mockLS.setItem('cm_tournament_type', 'Apertura');
  setActiveGameSeed(seedStr);
  initializeClubTreasury(clubId, 350000, true);
}

function playUserMatchesOfRound(club: any, clubs: any[], r: number, sd: number) {
  const results = getSavedRecordedResults();
  const regSched = generateLeagueSchedule('guatemala', clubs, r, 2026, 'Apertura', sd, results, club.id);
  const standings = calculateLeagueStandings(clubs, regSched);
  const pb = computePlayoffBracket('guatemala', standings, r, 2026, 'Apertura', sd, results);
  const full = [...regSched, ...pb.liguillaMatches];
  const mine = full.filter(m =>
    (m.homeTeam.id === club.id || m.awayTeam.id === club.id) &&
    (m.week ?? m.round) === r &&
    m.status !== 'FINISHED' &&
    m.status !== 'POSTPONED' &&
    !getSavedRecordedResults()[m.id]
  );
  for (const m of mine) {
    const sim = simulateFullMatch(m, getCompleteClubRoster(m.homeTeam), getCompleteClubRoster(m.awayTeam), club.id);
    recordSingleMatchResult(m.id, sim.homeGoals, sim.awayGoals, sim.matchState, club, sd);
  }
  return mine.length;
}

function advance(club: any, r: number, sd: number) {
  const out = processMatchRound({
    selectedClub: club,
    gameRound: r,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed: sd,
    gameDate: `Sem ${r}`,
    treasuryBalanceUSD: 350000,
    recordedResults: getSavedRecordedResults(),
    latestCompletedMatchState: undefined,
    maxRoundsLimit: 28
  });
  if (out.aborted) throw new Error(`processMatchRound aborted on round ${r}: ${out.abortReason}`);
  return out;
}

function bracketNow(clubs: any[], r: number, sd: number, clubId: string) {
  const results = getSavedRecordedResults();
  const sched = generateLeagueSchedule('guatemala', clubs, r, 2026, 'Apertura', sd, results, clubId);
  const standings = calculateLeagueStandings(clubs, sched);
  return computePlayoffBracket('guatemala', standings, r, 2026, 'Apertura', sd, results);
}

// La simulación NO es determinista entre ejecuciones (hay procesos con Math.random), por lo que el
// club gestionado se elige dinámicamente: se juega con clubsUF[0] hasta la semana 26 y, al inicio de
// la semana 27 (Final Ida), se toma como club del usuario a uno de los finalistas reales.
const clubsUF = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala')));
const seedUserFinal = seed;
resetEnv(String(seedUserFinal), clubsUF[0].id);

let rUF = 1;
let prematureUF = false;
let userFinalMatchesPlayed = 0;
let finalistClub: any = clubsUF[0];
while (rUF < 28) {
  if (rUF === 27) {
    const pbPre = bracketNow(clubsUF, 27, seedUserFinal, finalistClub.id);
    finalistClub = JSON.parse(JSON.stringify(pbPre.finalSeries!.highSeed));
    mockLS.setItem('cm_saved_club', finalistClub.id);
    console.log(`  ℹ️ [Finalista] Club gestionado para la Gran Final: ${finalistClub.name}`);
  }
  userFinalMatchesPlayed += playUserMatchesOfRound(finalistClub, clubsUF, rUF, seedUserFinal);
  const out = advance(finalistClub, rUF, seedUserFinal);
  rUF = out.nextRound;
  if (rUF < 29 && bracketNow(clubsUF, rUF, seedUserFinal, finalistClub.id).isSeasonCompleted) prematureUF = true;
}
assert(rUF === 28, `[Finalista] Se alcanzó la semana 28 (got ${rUF})`);
assert(!prematureUF, '[Finalista] isSeasonCompleted nunca fue TRUE antes de la semana 28');

const pbUF28 = bracketNow(clubsUF, 28, seedUserFinal, finalistClub.id);
const idaUF = pbUF28.finalSeries!.idaMatch;
const vueltaUF = pbUF28.finalSeries!.vueltaMatch;
assert(
  vueltaUF.homeTeam.id === finalistClub.id || vueltaUF.awayTeam.id === finalistClub.id,
  `[Finalista] El usuario (${finalistClub.name}) disputa la Gran Final`
);
assert(Boolean(getSavedRecordedResults()[idaUF.id]), '[Finalista] La Final IDA fue jugada y registrada');
assert(idaUF.status === 'FINISHED', '[Finalista] La Final IDA figura FINISHED');
assert(!getSavedRecordedResults()[vueltaUF.id], '[Finalista] La Final VUELTA aún NO está registrada al inicio de semana 28');
assert(vueltaUF.status === 'SCHEDULED', '[Finalista] La Final VUELTA sigue SCHEDULED (jugable por el usuario)');
assert(vueltaUF.homeScore === undefined && vueltaUF.awayScore === undefined, '[Finalista] La Final VUELTA no muestra marcador antes de jugarse');
assert(pbUF28.isSeasonCompleted === false, '[Finalista] isSeasonCompleted FALSE antes de registrar la vuelta');
assert(pbUF28.champion === null, '[Finalista] champion NULL antes de registrar la vuelta');

// Aunque la jornada avance más allá de la vuelta SIN registrarla, no debe cerrarse la temporada
const pbUFBeyond = bracketNow(clubsUF, 29, seedUserFinal, finalistClub.id);
assert(pbUFBeyond.finalSeries!.isFinished === false, '[Finalista] Con currentRound > rFinalVuelta y sin resultado, la vuelta NO se da por terminada');
assert(pbUFBeyond.finalSeries!.vueltaMatch.homeScore === undefined && pbUFBeyond.finalSeries!.vueltaMatch.awayScore === undefined, '[Finalista] Con currentRound > rFinalVuelta y sin resultado, NO hay marcador sintético');
assert(pbUFBeyond.champion === null && pbUFBeyond.isSeasonCompleted === false, '[Finalista] Con currentRound > rFinalVuelta y sin resultado: champion NULL e isSeasonCompleted FALSE');

// El usuario juega la vuelta
const playedVuelta = playUserMatchesOfRound(finalistClub, clubsUF, 28, seedUserFinal);
assert(playedVuelta === 1, `[Finalista] El usuario jugó exactamente 1 partido en semana 28 (got ${playedVuelta})`);
const recVueltaUF = getSavedRecordedResults()[vueltaUF.id];
assert(Boolean(recVueltaUF), '[Finalista] La Final VUELTA real quedó registrada');
const outUF28 = advance(finalistClub, 28, seedUserFinal);
assert(outUF28.nextRound === 29, `[Finalista] nextRound tras semana 28 es 29 (got ${outUF28.nextRound})`);

const pbUFDone = bracketNow(clubsUF, outUF28.nextRound, seedUserFinal, finalistClub.id);
const recIdaUF = getSavedRecordedResults()[idaUF.id];
assert(pbUFDone.finalSeries!.isFinished === true, '[Finalista] Serie final terminada tras registrar la vuelta');
assert(pbUFDone.finalSeries!.vueltaMatch.status === 'FINISHED', '[Finalista] Vuelta FINISHED');
assert(
  Boolean(recVueltaUF) && pbUFDone.finalSeries!.vueltaMatch.homeScore === recVueltaUF.homeScore && pbUFDone.finalSeries!.vueltaMatch.awayScore === recVueltaUF.awayScore,
  `[Finalista] Marcador de vuelta mostrado = resultado real registrado (${recVueltaUF.homeScore}-${recVueltaUF.awayScore})`
);
// Campeón esperado según reglas vigentes: global; en empate, mejor sembrado (highSeed)
const highUF = pbUFDone.finalSeries!.highSeed;
const lowUF = pbUFDone.finalSeries!.lowSeed;
const highAggUF = recIdaUF.awayScore + recVueltaUF.homeScore;
const lowAggUF = recIdaUF.homeScore + recVueltaUF.awayScore;
const expectedChampUF = lowAggUF > highAggUF ? lowUF : highUF;
assert(pbUFDone.champion?.id === expectedChampUF.id, `[Finalista] Campeón correcto según global real (${highUF.name} ${highAggUF} - ${lowAggUF} ${lowUF.name}) => ${pbUFDone.champion?.name}`);
assert(pbUFDone.isSeasonCompleted === true, '[Finalista] isSeasonCompleted TRUE tras registrar la vuelta');

const allClubsUF = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS));
const prevTitlesUF = allClubsUF.find((c: any) => c.id === pbUFDone.champion!.id).titles;
const trUF = processSeasonTransition({
  selectedClub: finalistClub,
  allClubsState: allClubsUF,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: seedUserFinal,
  gameDate: 'Sem 28',
  gameRound: outUF28.nextRound,
  recordedResults: getSavedRecordedResults(),
  seasonHistory: [],
  champion: pbUFDone.champion!,
  runnerUp: pbUFDone.runnerUp,
  leagueId: 'guatemala',
  leagueName: finalistClub.leagueName,
  countryFlag: finalistClub.countryFlag
});
assert(trUF.updatedAllClubsState.find(c => c.id === pbUFDone.champion!.id)!.titles === prevTitlesUF + 1, `[Finalista] Título +1 al campeón (${prevTitlesUF} -> ${prevTitlesUF + 1})`);
assert(trUF.updatedSeasonHistory.length === 1 && trUF.updatedSeasonHistory[0].championId === pbUFDone.champion!.id, '[Finalista] Historial guardado con el campeón real');
assert(getItemForCurrentSave('season_history') !== null, '[Finalista] season_history persistido');
assert(trUF.nextType === 'Clausura' && trUF.nextRound === 1, '[Finalista] Transición a Clausura 2026 semana 1');

// =========================================================================
// 5. Temporada completa de liga anual (España, 38 jornadas) + transición
// =========================================================================
console.log('\n[5] Temporada completa liga anual (España)');
const clubsES = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'spain')));
const clubES = clubsES[0];
const seedES = 24680;
resetEnv(String(seedES), clubES.id);
mockLS.setItem('cm_tournament_type', 'Anual');

function bracketES(r: number) {
  const results = getSavedRecordedResults();
  const sched = generateLeagueSchedule('spain', clubsES, r, 2026, 'Anual', seedES, results, clubES.id);
  const standings = calculateLeagueStandings(clubsES, sched);
  return { pb: computePlayoffBracket('spain', standings, r, 2026, 'Anual', seedES, results), standings, sched };
}

let rES = 1;
let prematureES = false;
let guard = 0;
while (rES <= 38 && guard++ < 60) {
  const results = getSavedRecordedResults();
  const sched = generateLeagueSchedule('spain', clubsES, rES, 2026, 'Anual', seedES, results, clubES.id);
  const mine = sched.filter(m =>
    (m.homeTeam.id === clubES.id || m.awayTeam.id === clubES.id) &&
    (m.week ?? m.round) === rES &&
    m.status !== 'FINISHED' && m.status !== 'POSTPONED' && !results[m.id]
  );
  for (const m of mine) {
    const sim = simulateFullMatch(m, getCompleteClubRoster(m.homeTeam), getCompleteClubRoster(m.awayTeam), clubES.id);
    recordSingleMatchResult(m.id, sim.homeGoals, sim.awayGoals, sim.matchState, clubES, seedES);
  }
  const out = processMatchRound({
    selectedClub: clubES,
    gameRound: rES,
    seasonYear: 2026,
    tournamentType: 'Anual',
    gameSeed: seedES,
    gameDate: `J ${rES}`,
    treasuryBalanceUSD: 350000,
    recordedResults: getSavedRecordedResults(),
    latestCompletedMatchState: undefined,
    maxRoundsLimit: 38
  });
  if (out.aborted) throw new Error(`España aborted on round ${rES}: ${out.abortReason}`);
  rES = out.nextRound;
  if (rES <= 38 && bracketES(rES).pb.isSeasonCompleted) prematureES = true;
}
assert(rES === 39, `[España] Tras la jornada 38 se avanza a la jornada 39 (got ${rES})`);
assert(!prematureES, '[España] isSeasonCompleted nunca TRUE antes de completar la jornada 38');
const esEnd = bracketES(rES);
const esLeagueMatches = esEnd.sched.filter(m => m.competitionType === 'LIGA');
const esUnplayed = esLeagueMatches.filter(m => m.status !== 'FINISHED');
assert(esUnplayed.length === 0, `[España] Todos los partidos de liga finalizados (pendientes: ${esUnplayed.length})`);
assert(esEnd.standings.every(s => s.played === 38), '[España] Todos los clubes disputaron 38 partidos');
assert(esEnd.pb.isSeasonCompleted === true, '[España] isSeasonCompleted TRUE al cierre');
assert(esEnd.pb.champion?.id === esEnd.standings[0].club.id, `[España] Campeón = líder de la tabla: ${esEnd.pb.champion?.name}`);
assert(esEnd.pb.runnerUp?.id === esEnd.standings[1].club.id, `[España] Subcampeón = 2º de la tabla: ${esEnd.pb.runnerUp?.name}`);

const allClubsES = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS));
const prevTitlesES = allClubsES.find((c: any) => c.id === esEnd.pb.champion!.id).titles;
const trES = processSeasonTransition({
  selectedClub: clubES,
  allClubsState: allClubsES,
  seasonYear: 2026,
  tournamentType: 'Anual',
  gameSeed: seedES,
  gameDate: 'J 38',
  gameRound: rES,
  recordedResults: getSavedRecordedResults(),
  seasonHistory: [],
  champion: esEnd.pb.champion!,
  runnerUp: esEnd.pb.runnerUp,
  leagueId: 'spain',
  leagueName: clubES.leagueName,
  countryFlag: clubES.countryFlag
});
assert(trES.updatedAllClubsState.find(c => c.id === esEnd.pb.champion!.id)!.titles === prevTitlesES + 1, `[España] Título +1 al campeón (${prevTitlesES} -> ${prevTitlesES + 1})`);
assert(trES.updatedSeasonHistory.length === 1 && trES.updatedSeasonHistory[0].championId === esEnd.pb.champion!.id, '[España] Historial guardado con el campeón');
assert(trES.nextYear === 2027 && trES.nextRound === 1, `[España] Transición a temporada ${trES.nextYear} jornada ${trES.nextRound}`);
assert(Object.keys(trES.updatedRecordedResults).length === 0, '[España] recordedResults reiniciado');


// =========================================================================
// 6. Final Vuelta BLOCKED / POSTPONED (incluso con currentRound > rFinalVuelta)
// =========================================================================
console.log('\n[6] Final Vuelta BLOCKED y POSTPONED');
const clubsBP = JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala')));

let nonFinalistBP: any = clubsBP[0];
function setupFinalBeforeVuelta(seedBP: number) {
  resetEnv(String(seedBP), clubsBP[0].id);
  let r = 1;
  while (r < 28) {
    if (r === 27) {
      // Elegir dinámicamente un club que NO esté en la final (la simulación no es determinista entre ejecuciones)
      const pbSel = bracketNow(clubsBP, 27, seedBP, clubsBP[0].id);
      const ids = [pbSel.finalSeries!.highSeed.id, pbSel.finalSeries!.lowSeed.id];
      nonFinalistBP = clubsBP.find((c: any) => !ids.includes(c.id))!;
      mockLS.setItem('cm_saved_club', nonFinalistBP.id);
    }
    playUserMatchesOfRound(nonFinalistBP, clubsBP, r, seedBP);
    r = advance(nonFinalistBP, r, seedBP).nextRound;
  }
  return r;
}

function checkUnresolved(label: string, pb: any, expectedStatus: string, vueltaId: string) {
  const vm = pb.finalSeries!.vueltaMatch;
  assert(vm.id === vueltaId, `[${label}] El id de la Final Vuelta no cambió`);
  assert(vm.homeScore === undefined && vm.awayScore === undefined, `[${label}] NO se generó marcador sintético en la Final Vuelta (home=${vm.homeScore}, away=${vm.awayScore})`);
  assert(vm.status === expectedStatus, `[${label}] La Final Vuelta conserva estado ${expectedStatus} (got ${vm.status})`);
  assert(!getSavedRecordedResults()[vueltaId], `[${label}] La Final Vuelta NO tiene resultado en recorded_results`);
  assert(pb.finalSeries!.isFinished === false, `[${label}] isFinishedFinalVuelta es FALSE`);
  assert(pb.champion === null, `[${label}] champion es NULL`);
  assert(pb.runnerUp === null, `[${label}] runnerUp es NULL`);
  assert(pb.isSeasonCompleted === false, `[${label}] isSeasonCompleted es FALSE`);
}

// --- 6a. BLOCKED ---
const seedBlocked = 31337;
setupFinalBeforeVuelta(seedBlocked);
const pbB0 = bracketNow(clubsBP, 28, seedBlocked, nonFinalistBP.id);
const vueltaB = pbB0.finalSeries!.vueltaMatch;
assert(Boolean(getSavedRecordedResults()[pbB0.finalSeries!.idaMatch.id]), '[BLOCKED] Final Ida registrada antes de la vuelta');
saveBlockedMatch({ matchId: vueltaB.id, status: 'BLOCKED', blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER' });
assert(Boolean(getBlockedMatches()[vueltaB.id]), '[BLOCKED] Final Vuelta registrada como BLOCKED');

// Intentar avanzar la semana 28 con la vuelta bloqueada (si el usuario tuviera partido pendiente, se registra antes)
playUserMatchesOfRound(nonFinalistBP, clubsBP, 28, seedBlocked);
const outB28 = processMatchRound({
  selectedClub: nonFinalistBP, gameRound: 28, seasonYear: 2026, tournamentType: 'Apertura', gameSeed: seedBlocked,
  gameDate: 'Sem 28', treasuryBalanceUSD: 300000, recordedResults: getSavedRecordedResults(), latestCompletedMatchState: undefined, maxRoundsLimit: 28
});
console.log(`  ℹ️ Avance semana 28 con vuelta BLOCKED: aborted=${outB28.aborted} nextRound=${outB28.nextRound}`);
for (const rr of [28, 29, 30]) {
  checkUnresolved(`BLOCKED r${rr}`, bracketNow(clubsBP, rr, seedBlocked, nonFinalistBP.id), 'BLOCKED', vueltaB.id);
}
assert(Boolean(getBlockedMatches()[vueltaB.id]), '[BLOCKED] El registro BLOCKED persiste');

// --- 6b. POSTPONED ---
const seedPost = 42424;
setupFinalBeforeVuelta(seedPost);
const pbP0 = bracketNow(clubsBP, 28, seedPost, nonFinalistBP.id);
const vueltaP = pbP0.finalSeries!.vueltaMatch;
savePostponedMatchesRecords({
  [vueltaP.id]: {
    matchId: vueltaP.id,
    leagueId: 'guatemala',
    homeTeamId: vueltaP.homeTeam.id,
    awayTeamId: vueltaP.awayTeam.id,
    originalRound: 28,
    originalDate: vueltaP.date,
    competitionType: 'LIGA',
    competitionName: vueltaP.competitionName || 'Liguilla • Gran Final Vuelta',
    status: 'POSTPONED',
    postponedReason: 'Aplazado por conflicto de calendario',
    wasPostponed: true
  }
});
assert(getPostponedMatchesRecords()[vueltaP.id]?.status === 'POSTPONED', '[POSTPONED] Final Vuelta registrada como POSTPONED');
playUserMatchesOfRound(nonFinalistBP, clubsBP, 28, seedPost);
const outP28 = processMatchRound({
  selectedClub: nonFinalistBP, gameRound: 28, seasonYear: 2026, tournamentType: 'Apertura', gameSeed: seedPost,
  gameDate: 'Sem 28', treasuryBalanceUSD: 300000, recordedResults: getSavedRecordedResults(), latestCompletedMatchState: undefined, maxRoundsLimit: 28
});
console.log(`  ℹ️ Avance semana 28 con vuelta POSTPONED: aborted=${outP28.aborted} nextRound=${outP28.nextRound}`);
for (const rr of [28, 29, 30]) {
  checkUnresolved(`POSTPONED r${rr}`, bracketNow(clubsBP, rr, seedPost, nonFinalistBP.id), 'POSTPONED', vueltaP.id);
}

// --- 6c. Vuelta registrada pero IDA sin resultado real: no declarar campeón ---
const seedNoIda = 51515;
setupFinalBeforeVuelta(seedNoIda);
const pbN0 = bracketNow(clubsBP, 28, seedNoIda, nonFinalistBP.id);
const idaN = pbN0.finalSeries!.idaMatch;
const vueltaN = pbN0.finalSeries!.vueltaMatch;
const resultsNoIda = { ...getSavedRecordedResults() };
delete resultsNoIda[idaN.id];
resultsNoIda[vueltaN.id] = { homeScore: 1, awayScore: 0 };
const standN = calculateLeagueStandings(clubsBP, generateLeagueSchedule('guatemala', clubsBP, 29, 2026, 'Apertura', seedNoIda, resultsNoIda, nonFinalistBP.id));
const pbN = computePlayoffBracket('guatemala', standN, 29, 2026, 'Apertura', seedNoIda, resultsNoIda);
assert(pbN.finalSeries!.idaMatch.homeScore === undefined && pbN.finalSeries!.idaMatch.status !== 'FINISHED', '[IDA sin registro] La Final Ida no recibe marcador sintético ni FINISHED');
assert(pbN.champion === null && pbN.isSeasonCompleted === false, '[IDA sin registro] champion NULL e isSeasonCompleted FALSE aunque la vuelta esté registrada');

console.log('\n===================================================================');
console.log(`  RESUMEN: ${passed} pasadas | ${failed} falladas`);
console.log('===================================================================');

if (failed > 0) {
  process.exit(1);
}
process.exit(0);
