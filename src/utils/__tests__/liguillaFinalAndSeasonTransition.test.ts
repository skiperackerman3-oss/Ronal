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
import { clearBlockedMatchesCache } from '../blockedMatchesManager';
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
const nonFinalistClub = guateClubs.find(
  (c: any) =>
    c.id !== pbBeforeFinalVuelta.finalSeries!.highSeed.id &&
    c.id !== pbBeforeFinalVuelta.finalSeries!.lowSeed.id
)!;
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

// Set up week 28 state with Final Ida already finished and Final Vuelta pending (CPU vs CPU)
const regSchedCpu = generateLeagueSchedule('guatemala', guateClubs, 28, 2026, 'Apertura', seedCpuFinal, {}, nonFinalistClub.id);
const standingsCpu = calculateLeagueStandings(guateClubs, regSchedCpu);
const pbCpuBefore = computePlayoffBracket('guatemala', standingsCpu, 28, 2026, 'Apertura', seedCpuFinal, {});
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

console.log('\n===================================================================');
console.log(`  RESUMEN: ${passed} pasadas | ${failed} falladas`);
console.log('===================================================================');

if (failed > 0) {
  process.exit(1);
}
process.exit(0);
