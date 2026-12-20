import {
  migrateRecord,
  recordMatchStats,
  getCombinedPlayerStats,
  saveStoredPlayerStats,
  resetStoredPlayerStats
} from './src/utils/playerStats';
import { setActiveGameSeed } from './src/utils/saveManager';
import { Player, ClubProfile, MatchState } from './src/types';

// Setup Mock localStorage for Node.js test runner environment
const storage: Record<string, string> = {};
(global as any).localStorage = {
  getItem: (key: string) => storage[key] || null,
  setItem: (key: string, value: string) => { storage[key] = value; },
  removeItem: (key: string) => { delete storage[key]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); },
  key: (index: number) => Object.keys(storage)[index] || null,
  get length() { return Object.keys(storage).length; }
} as any;

console.log("==================================================");
console.log("⚡ INICIANDO BATERÍA DE PRUEBAS DE ESTADÍSTICAS POR COMPETICIÓN ⚡");
console.log("==================================================");

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`✅ [PASSED] ${message}`);
    testsPassed++;
  } else {
    console.error(`❌ [FAILED] ${message}`);
    testsFailed++;
  }
}

// Mock structures
const mockPlayer: Player = {
  id: 'player-test-999',
  name: 'Oliver Atom',
  position: 'DEL',
  rating: 85,
  age: 20,
  nationality: 'Japón',
  growthPotential: 10,
  growthProgress: 0,
  form: 7,
  energy: 100,
  salary: 50000,
  value: 12000000,
  growthHistory: []
};

const mockClub: ClubProfile = {
  id: 'club-test-1',
  name: 'Niupi FC',
  country: 'Japón',
  countryFlag: '🇯🇵',
  leagueId: 'liga-test-1',
  reputation: 80,
  tier: 2,
  budget: 50000000,
  wageBudget: 1500000,
  stadiumCapacity: 35000,
  stadiumName: 'Estadio Niupi',
  ticketPrice: 25,
  sponsorIncome: 12000000,
  tvIncome: 10000000,
  youthAcademyLevel: 3,
  medicalStaffLevel: 3,
  scoutingNetworkLevel: 2,
  fanBaseSize: 500000,
  seasonHistory: []
};

const mockClubs = [mockClub];

// Helper to create live state
function createLivePlayerState(player: Player, goals = 0, assists = 0, yellowCard = false, redCard = false): any {
  return {
    player,
    goals,
    assists,
    yellowCard,
    redCard,
    ratingMatch: 8.5,
    isSubbedOut: false,
    isSubbedIn: false
  };
}

// Helper to create a MatchState for testing
function createMatchState(competitionType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL', livePlayerState: any): MatchState {
  return {
    match: {
      id: `match-test-${Math.random()}`,
      leagueId: 'liga-test-1',
      round: 1,
      roundName: 'Jornada 1',
      date: '2026-09-15',
      homeTeam: mockClub,
      awayTeam: mockClub,
      stadium: 'Estadio Niupi',
      competitionType,
      competitionName: 'Test Cup',
      status: 'FINISHED',
      homeScore: 3,
      awayScore: 0
    },
    minute: 90,
    status: 'FINISHED',
    speed: 1,
    homeScore: 3,
    awayScore: 0,
    homeShots: 10,
    awayShots: 2,
    homeShotsOnTarget: 6,
    awayShotsOnTarget: 1,
    homePossession: 60,
    awayPossession: 40,
    homeFouls: 5,
    awayFouls: 8,
    homeYellowCards: livePlayerState.yellowCard ? 1 : 0,
    awayYellowCards: 0,
    homeRedCards: livePlayerState.redCard ? 1 : 0,
    awayRedCards: 0,
    homeMentality: 'BALANCED',
    awayMentality: 'BALANCED',
    homeFormation: '4-3-3',
    awayFormation: '4-3-3',
    homeLineup: [livePlayerState],
    awayLineup: [],
    homeBench: [],
    awayBench: [],
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    events: []
  };
}

try {
  // ==========================================
  // PRUEBA 20: MIGRACIÓN DE DATOS ANTIGUOS
  // ==========================================
  console.log("\n🧪 1. Probando Migración de Datos Antiguos (Legacy)...");
  const legacyRecord: any = {
    playerId: 'player-test-999',
    playerName: 'Oliver Atom',
    clubId: 'club-test-1',
    clubName: 'Niupi FC',
    clubFlag: '🇯🇵',
    leagueId: 'liga-test-1',
    position: 'DEL',
    rating: 85,
    goals: 7,
    assists: 3,
    yellowCards: 2,
    redCards: 0,
    matchesPlayed: 10,
    ratingAvgSum: 85,
    isSuspended: false,
    suspensionRoundsRemaining: 0,
    isInjured: false,
    injuryWeeksRemaining: 0
  };

  const migrated = migrateRecord(legacyRecord);
  assert(migrated.competitions !== undefined, "La migración crea la estructura de competiciones.");
  assert(migrated.competitions.LIGA.goals === 7, "Mueve los goles antiguos a LIGA (7).");
  assert(migrated.competitions.LIGA.assists === 3, "Mueve las asistencias antiguas a LIGA (3).");
  assert(migrated.competitions.LIGA.matchesPlayed === 10, "Mueve partidos jugados antiguos a LIGA (10).");
  assert(migrated.goals === 7, "Mantiene goles totales correctos (7).");
  assert(migrated.assists === 3, "Mantiene asistencias totales correctas (3).");
  assert(migrated.matchesPlayed === 10, "Mantiene partidos totales correctos (10).");

  // ==========================================
  // PRUEBA 21: ANTI-DUPLICACIÓN (IDEMPOTENCIA)
  // ==========================================
  console.log("\n🧪 2. Probando Anti-duplicación e Idempotencia...");
  const migratedTwice = migrateRecord(migrated);
  assert(migratedTwice.competitions.LIGA.goals === 7, "Ejecutar la migración dos veces mantiene goles consistentes (7).");
  assert(migratedTwice.goals === 7, "Mantiene goles totales correctos tras doble migración (7).");

  // ==========================================
  // PRUEBA 18: CARGA INICIAL Y PARTIDOS
  // ==========================================
  console.log("\n🧪 3. Probando Carga Inicial de Partidos y Registro Separado...");
  
  // Limpiar localStorage y fijar semilla activa
  localStorage.clear();
  setActiveGameSeed("test_stats_seed_1");
  resetStoredPlayerStats();

  // Guardar nuestro registro inicial
  const initialStatsMap = {
    'player-test-999': migrated
  };
  saveStoredPlayerStats(initialStatsMap);

  // Partido 1: LIGA (1 Gol, 1 Asist)
  const p1State = createLivePlayerState(mockPlayer, 1, 1);
  const match1 = createMatchState('LIGA', p1State);
  recordMatchStats(match1, mockClubs);
  let combined = getCombinedPlayerStats();
  let atom = combined[mockPlayer.id] || combined[`${mockPlayer.id}_${mockClub.id}`];

  assert(atom.competitions.LIGA.goals === 8, "Liga Goles incrementó de 7 a 8.");
  assert(atom.competitions.LIGA.assists === 4, "Liga Asistencias incrementó de 3 a 4.");
  assert(atom.competitions.LIGA.matchesPlayed === 11, "Liga Partidos Jugados incrementó de 10 a 11.");
  assert(atom.goals === 8, "Goles totales incrementaron a 8.");
  assert(atom.assists === 4, "Asistencias totales incrementaron a 4.");

  // Partido 2: INTERNACIONAL (2 Goles, 0 Asist)
  const p2State = createLivePlayerState(mockPlayer, 2, 0);
  const match2 = createMatchState('INTERNACIONAL', p2State);
  recordMatchStats(match2, mockClubs);
  combined = getCombinedPlayerStats();
  atom = combined[mockPlayer.id] || combined[`${mockPlayer.id}_${mockClub.id}`];

  assert(atom.competitions.INTERNACIONAL.goals === 2, "Internacional Goles es exactamente 2.");
  assert(atom.competitions.LIGA.goals === 8, "Liga Goles se mantuvo intacto en 8.");
  assert(atom.goals === 10, "Goles totales se sumaron correctamente (8 Liga + 2 Internacional = 10).");

  // Partido 3: COPA_NACIONAL (0 Goles, 1 Asist)
  const p3State = createLivePlayerState(mockPlayer, 0, 1);
  const match3 = createMatchState('COPA_NACIONAL', p3State);
  recordMatchStats(match3, mockClubs);
  combined = getCombinedPlayerStats();
  atom = combined[mockPlayer.id] || combined[`${mockPlayer.id}_${mockClub.id}`];

  assert(atom.competitions.COPA_NACIONAL.goals === 0, "Copa Nacional Goles es 0.");
  assert(atom.competitions.COPA_NACIONAL.assists === 1, "Copa Nacional Asistencias es 1.");
  assert(atom.competitions.INTERNACIONAL.goals === 2, "Internacional Goles se mantuvo intacto en 2.");
  assert(atom.competitions.LIGA.goals === 8, "Liga Goles se mantuvo intacto en 8.");
  assert(atom.goals === 10, "Goles totales siguen correctos en 10.");
  assert(atom.assists === 5, "Asistencias totales correctas (4 Liga + 0 Internacional + 1 Copa = 5).");

  // ==========================================
  // PRUEBA 19: TARJETAS Y SUSPENSIONES AISLADAS
  // ==========================================
  console.log("\n🧪 4. Probando Tarjetas y Suspensiones Aisladas...");
  
  // Limpiar y crear nuevo jugador de prueba
  localStorage.clear();
  setActiveGameSeed("test_stats_seed_2");
  resetStoredPlayerStats();

  const cardKey = `${mockPlayer.id}_${mockClub.id}`;

  // Recibir 2 amarillas en Liga
  let pCardState = createLivePlayerState(mockPlayer, 0, 0, true); // yellow card
  let matchCard = createMatchState('LIGA', pCardState);
  recordMatchStats(matchCard, mockClubs);

  pCardState = createLivePlayerState(mockPlayer, 0, 0, true); // yellow card 2
  matchCard = createMatchState('LIGA', pCardState);
  recordMatchStats(matchCard, mockClubs);
  let cardCombined = getCombinedPlayerStats();
  let cardRec = cardCombined[cardKey] || cardCombined[mockPlayer.id];

  assert(cardRec.competitions.LIGA.yellowCards === 2, "Tiene 2 amarillas en Liga.");
  assert(cardRec.isSuspended === false, "No está suspendido con 2 amarillas.");

  // Recibir 1 amarilla en Internacional (Total acumulado global = 3)
  pCardState = createLivePlayerState(mockPlayer, 0, 0, true); // yellow card en Internacional
  matchCard = createMatchState('INTERNACIONAL', pCardState);
  recordMatchStats(matchCard, mockClubs);
  cardCombined = getCombinedPlayerStats();
  cardRec = cardCombined[cardKey] || cardCombined[mockPlayer.id];

  assert(cardRec.competitions.LIGA.yellowCards === 2, "Sigue teniendo exactamente 2 amarillas en Liga.");
  assert(cardRec.competitions.INTERNACIONAL.yellowCards === 1, "Tiene exactamente 1 amarilla en Internacional.");
  assert(cardRec.yellowCards === 3, "Globalmente tiene 3 amarillas.");
  assert(cardRec.isSuspended === false, "¡No se suspende por acumulación entre competiciones distintas! (Correcto)");

  // Recibir 3ª amarilla en Liga -> Debería suspenderse en Liga
  pCardState = createLivePlayerState(mockPlayer, 0, 0, true); // 3ª yellow card en Liga
  matchCard = createMatchState('LIGA', pCardState);
  recordMatchStats(matchCard, mockClubs);
  cardCombined = getCombinedPlayerStats();
  cardRec = cardCombined[cardKey] || cardCombined[mockPlayer.id];

  assert(cardRec.competitions.LIGA.yellowCards === 3, "Tiene 3 amarillas en Liga.");
  assert(cardRec.isSuspended === true, "Se suspende tras la 3ª amarilla en la misma competición (Liga).");
  assert(cardRec.suspensionReason?.toLowerCase().includes("liga") === true, "Motivo indica acumulación en Liga.");

  // ==========================================
  // PRUEBA 22: CONTAMINACIÓN (COPA CENTROAMERICANA)
  // ==========================================
  console.log("\n🧪 5. Probando Contaminación de Goles (Copa Centroamericana / Internacional)...");
  
  localStorage.clear();
  setActiveGameSeed("test_stats_seed_3");
  resetStoredPlayerStats();
  // Simular marcar 3 goles en la Copa Centroamericana (Internacional)
  const pCopaState = createLivePlayerState(mockPlayer, 3, 0);
  const matchCopa = createMatchState('INTERNACIONAL', pCopaState);
  recordMatchStats(matchCopa, mockClubs);
  const finalStats = getCombinedPlayerStats();
  const testPlayer = finalStats[`${mockPlayer.id}_${mockClub.id}`] || finalStats[mockPlayer.id];
  assert(testPlayer.competitions.INTERNACIONAL.goals === 3, "Se registraron 3 goles en competición Internacional.");
  assert(testPlayer.competitions.LIGA.goals === 0, "Liga se mantuvo impecable y sin contaminación con 0 goles.");
  assert(testPlayer.goals === 3, "Los goles totales son 3.");

} catch (error: any) {
  console.error("❌ Ocurrió un error inesperado durante las pruebas:");
  console.error(error);
  testsFailed++;
}

console.log("\n==================================================");
console.log(`📊 RESUMEN DE PRUEBAS: ${testsPassed} Pasadas | ${testsFailed} Falladas`);
console.log("==================================================");

if (testsFailed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
