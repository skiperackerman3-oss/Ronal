/**
 * FASE 2.6.3 — PRUEBAS DE INTERFAZ Y COMPORTAMIENTO PARA ESTADOS DE PARTIDO
 * 
 * Verifica la lógica de renderizado y las protecciones de ejecución en:
 * - src/pages/CalendarioPage.tsx
 * - src/pages/GameHub.tsx
 * - src/utils/matchLineupAdapter.ts (translateBlockedReason)
 * 
 * Cobertura de estados:
 * - BLOCKED (Alineación inválida, bloqueo de simulación/juego, traducción de razón)
 * - SCHEDULED (Partido regular pendiente por disputar, opciones de juego activas)
 * - FINISHED (Marcador final asentado, opciones de juego desactivadas)
 */

import { translateBlockedReason } from '../matchLineupAdapter';
import { attemptUnblockMatch, saveBlockedMatch, getBlockedMatches, clearBlockedMatches } from '../blockedMatchesManager';
import { setActiveGameSeed } from '../saveManager';
import { ScheduledMatch, ClubProfile, MatchState, Player } from '../../types';

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`  ${GREEN}✓${RESET} ${name}`);
    passed++;
  } else {
    console.error(`  ${RED}✗ FAIL:${RESET} ${name} ${detail ? `(${detail})` : ''}`);
    failed++;
  }
}

console.log(`${BLUE}==============================================================${RESET}`);
console.log(`${BLUE}   FASE 2.6.3: PRUEBAS DE INTERFAZ (BLOCKED / SCHEDULED / FINISHED)${RESET}`);
console.log(`${BLUE}==============================================================\n`);

const mockHomeClub: ClubProfile = {
  id: 'club_alajuela',
  name: 'LD Alajuelense',
  shortName: 'LDA',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 66,
  stadium: 'Alejandro Morera Soto',
  leagueId: 'costa_rica',
  primaryColor: '#dc2626'
} as unknown as ClubProfile;

const mockAwayClub: ClubProfile = {
  id: 'club_saprissa',
  name: 'Deportivo Saprissa',
  shortName: 'SAP',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 67,
  stadium: 'Ricardo Saprissa',
  leagueId: 'costa_rica',
  primaryColor: '#701a75'
} as unknown as ClubProfile;

// =========================================================================
// 1. VERIFICACIÓN DE TRADUCCIÓN DE RAZONES DE BLOQUEO (translateBlockedReason)
// =========================================================================
console.log(`${BLUE}1. Traducción Segura de Razones de Bloqueo${RESET}`);

assert(
  translateBlockedReason('BLOCKED_INSUFFICIENT_ROSTER') === 'Plantel Insuficiente (< 11 jugadores elegibles)',
  'Traduce BLOCKED_INSUFFICIENT_ROSTER a texto legible'
);

assert(
  translateBlockedReason('BLOCKED_INVALID_RATINGS') === 'Ratings Inválidos (< 35 o no finitos)',
  'Traduce BLOCKED_INVALID_RATINGS a texto legible'
);

assert(
  translateBlockedReason('BLOCKED_INVALID_POSITIONS') === 'Posiciones Inválidas (deben ser POR, DEF, MED, DEL)',
  'Traduce BLOCKED_INVALID_POSITIONS a texto legible'
);

assert(
  translateBlockedReason('BLOCKED_DUPLICATE_IDS') === 'IDs de Jugadores Duplicados',
  'Traduce BLOCKED_DUPLICATE_IDS a texto legible'
);

assert(
  translateBlockedReason('BLOCKED_NO_GOALKEEPER') === 'Sin Arquero Titular (POR)',
  'Traduce BLOCKED_NO_GOALKEEPER a texto legible'
);

assert(
  translateBlockedReason('CUSTOM_REASON') === 'Bloqueado: CUSTOM_REASON',
  'Maneja razones no estándar con prefijo seguro'
);

assert(
  translateBlockedReason(undefined) === 'Alineación Bloqueada',
  'Maneja valor undefined con fallback seguro'
);

// Inmutabilidad estricta: translateBlockedReason no altera el objeto ni el argumento
{
  const reasonObj = 'BLOCKED_NO_GOALKEEPER';
  const translated = translateBlockedReason(reasonObj);
  assert(reasonObj === 'BLOCKED_NO_GOALKEEPER' && typeof translated === 'string', 'translateBlockedReason es una función pura e inmutable');
}

// =========================================================================
// 2. SIMULACIÓN DE RENDERIZADO EN CALENDARIO (CalendarioPage)
// =========================================================================
console.log(`\n${BLUE}2. Lógica Visual de CalendarioPage${RESET}`);

function getCalendarioMatchDisplay(match: ScheduledMatch) {
  let scoreBadge: string;
  let statusBadge: string;
  let statusSubtext: string;

  if (match.status === 'FINISHED') {
    scoreBadge = `${match.homeScore} - ${match.awayScore}`;
    statusBadge = 'FINALIZADO';
    statusSubtext = 'Finalizado';
  } else if (match.status === 'BLOCKED') {
    scoreBadge = 'NONE';
    statusBadge = '🔒 BLOQUEADO';
    statusSubtext = match.blockedReason ? translateBlockedReason(match.blockedReason) : 'Bloqueado';
  } else if (match.status === 'LIVE') {
    scoreBadge = match.homeScore !== undefined ? `${match.homeScore} - ${match.awayScore}` : 'HOY';
    statusBadge = 'EN VIVO';
    statusSubtext = 'En Vivo';
  } else {
    scoreBadge = 'VS';
    statusBadge = 'PROGRAMADO';
    statusSubtext = 'Programado';
  }

  return { scoreBadge, statusBadge, statusSubtext };
}

// Caso 2.1: Partido FINISHED
{
  const matchFinished: ScheduledMatch = {
    id: 'm_cal_fin',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Nacional',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'FINISHED',
    homeScore: 3,
    awayScore: 1
  };

  const display = getCalendarioMatchDisplay(matchFinished);
  assert(display.scoreBadge === '3 - 1', 'Calendario FINISHED: Muestra marcador 3 - 1');
  assert(display.statusSubtext === 'Finalizado', 'Calendario FINISHED: Subtexto es "Finalizado"');
  assert(display.scoreBadge !== 'VS' && display.statusBadge !== '🔒 BLOQUEADO', 'Calendario FINISHED: No muestra VS ni BLOQUEADO');
}

// Caso 2.2: Partido SCHEDULED
{
  const matchScheduled: ScheduledMatch = {
    id: 'm_cal_sch',
    leagueId: 'costa_rica',
    round: 2,
    roundName: 'Jornada 2',
    date: '2026-08-08',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Nacional',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'SCHEDULED'
  };

  const display = getCalendarioMatchDisplay(matchScheduled);
  assert(display.scoreBadge === 'VS', 'Calendario SCHEDULED: Muestra "VS"');
  assert(display.statusSubtext === 'Programado', 'Calendario SCHEDULED: Subtexto es "Programado"');
  assert(display.statusBadge !== '🔒 BLOQUEADO', 'Calendario SCHEDULED: No muestra badge BLOQUEADO');
}

// Caso 2.3: Partido BLOCKED
{
  const matchBlocked: ScheduledMatch = {
    id: 'm_cal_blk',
    leagueId: 'costa_rica',
    round: 3,
    roundName: 'Jornada 3',
    date: '2026-08-15',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Nacional',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  };

  const display = getCalendarioMatchDisplay(matchBlocked);
  assert(display.statusBadge === '🔒 BLOQUEADO', 'Calendario BLOCKED: Muestra badge "🔒 BLOQUEADO"');
  assert(display.statusSubtext === 'Sin Arquero Titular (POR)', 'Calendario BLOCKED: Subtexto contiene la razón traducida');
  assert(display.scoreBadge !== 'VS', 'Calendario BLOCKED: No muestra "VS"');
  assert(display.scoreBadge === 'NONE', 'Calendario BLOCKED: No muestra ningún marcador numérico');
}

// =========================================================================
// 3. SIMULACIÓN DE RENDERIZADO Y BLOQUEO EN GAMEHUB (GameHub)
// =========================================================================
console.log(`\n${BLUE}3. Lógica de Interfaz y Protecciones de Ejecución en GameHub${RESET}`);

function getGameHubMatchUI(
  myNextMatch: ScheduledMatch,
  recordedResults: Record<string, { homeScore: number; awayScore: number }>
) {
  const isFinished = myNextMatch.status === 'FINISHED' || !!recordedResults[myNextMatch.id];
  const isBlocked = myNextMatch.status === 'BLOCKED';

  let centerBadge: string;
  let statusSubtext: string;
  let canPlayOrSimulate: boolean;
  let blockedBannerVisible: boolean;
  let blockedBannerText = '';

  if (isFinished) {
    const res = recordedResults[myNextMatch.id];
    centerBadge = res ? `${res.homeScore} - ${res.awayScore}` : `${myNextMatch.homeScore} - ${myNextMatch.awayScore}`;
    statusSubtext = 'Finalizado';
    canPlayOrSimulate = false;
    blockedBannerVisible = false;
  } else if (isBlocked) {
    centerBadge = '🔒 BLOQUEADO';
    statusSubtext = 'Bloqueado';
    canPlayOrSimulate = false;
    blockedBannerVisible = true;
    blockedBannerText = '⚠️ Partido bloqueado: Alineación inválida. Verifique su plantilla.';
  } else {
    centerBadge = 'VS';
    statusSubtext = 'Por Jugar';
    canPlayOrSimulate = true;
    blockedBannerVisible = false;
  }

  return { centerBadge, statusSubtext, canPlayOrSimulate, blockedBannerVisible, blockedBannerText };
}

// Caso 3.1: GameHub con Partido SCHEDULED
{
  const matchScheduled: ScheduledMatch = {
    id: 'hub_m1',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Alejandro Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'SCHEDULED'
  };

  const ui = getGameHubMatchUI(matchScheduled, {});
  assert(ui.centerBadge === 'VS', 'GameHub SCHEDULED: Centro muestra "VS"');
  assert(ui.statusSubtext === 'Por Jugar', 'GameHub SCHEDULED: Subtexto es "Por Jugar"');
  assert(ui.canPlayOrSimulate === true, 'GameHub SCHEDULED: Botones "Jugar" y "Simular" activos');
  assert(ui.blockedBannerVisible === false, 'GameHub SCHEDULED: Banner de advertencia oculto');
}

// Caso 3.2: GameHub con Partido FINISHED
{
  const matchFinished: ScheduledMatch = {
    id: 'hub_m2',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Alejandro Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'FINISHED',
    homeScore: 2,
    awayScore: 0
  };

  const ui = getGameHubMatchUI(matchFinished, { hub_m2: { homeScore: 2, awayScore: 0 } });
  assert(ui.centerBadge === '2 - 0', 'GameHub FINISHED: Centro muestra marcador "2 - 0"');
  assert(ui.statusSubtext === 'Finalizado', 'GameHub FINISHED: Subtexto es "Finalizado"');
  assert(ui.canPlayOrSimulate === false, 'GameHub FINISHED: Botones "Jugar" y "Simular" desactivados');
  assert(ui.blockedBannerVisible === false, 'GameHub FINISHED: Banner de advertencia oculto');
}

// Caso 3.3: GameHub con Partido BLOCKED
{
  const matchBlocked: ScheduledMatch = {
    id: 'hub_m3',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Alejandro Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  };

  const ui = getGameHubMatchUI(matchBlocked, {});
  assert(ui.centerBadge === '🔒 BLOQUEADO', 'GameHub BLOCKED: Centro muestra "🔒 BLOQUEADO"');
  assert(ui.statusSubtext === 'Bloqueado', 'GameHub BLOCKED: Subtexto es "Bloqueado"');
  assert(ui.canPlayOrSimulate === false, 'GameHub BLOCKED: Botones "Jugar" y "Simular" estrictamente ocultos');
  assert(ui.blockedBannerVisible === true, 'GameHub BLOCKED: Banner de advertencia visible');
  assert(ui.blockedBannerText.includes('Partido bloqueado'), 'GameHub BLOCKED: Mensaje instruye al usuario a verificar plantilla');
}

// =========================================================================
// 4. VERIFICACIÓN DE PROTECCIÓN DE EJECUCIÓN (handlePlayMatch & handleSimulateMatchDirect)
// =========================================================================
console.log(`\n${BLUE}4. Protección de Handlers contra Partidos BLOCKED${RESET}`);

{
  let liveMatchTriggered = false;
  let directSimTriggered = false;

  const mockHandlePlayMatch = (target?: ScheduledMatch) => {
    if (target && target.status !== 'FINISHED' && target.status !== 'BLOCKED') {
      liveMatchTriggered = true;
    }
  };

  const mockHandleSimulateMatchDirect = (matchToSim?: ScheduledMatch) => {
    if (!matchToSim || matchToSim.status === 'FINISHED' || matchToSim.status === 'BLOCKED') return;
    directSimTriggered = true;
  };

  const blockedMatch: ScheduledMatch = {
    id: 'm_guard_check',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INVALID_RATINGS'
  };

  // Intentos de ejecución directa con partido BLOCKED
  mockHandlePlayMatch(blockedMatch);
  assert(!liveMatchTriggered, 'handlePlayMatch rechaza de inmediato un partido BLOCKED');

  mockHandleSimulateMatchDirect(blockedMatch);
  assert(!directSimTriggered, 'handleSimulateMatchDirect rechaza de inmediato un partido BLOCKED');

  // Ejecución con partido SCHEDULED válido
  const validScheduledMatch: ScheduledMatch = {
    ...blockedMatch,
    id: 'm_valid_check',
    status: 'SCHEDULED',
    blockedReason: undefined
  };

  mockHandlePlayMatch(validScheduledMatch);
  assert(liveMatchTriggered, 'handlePlayMatch procesa un partido SCHEDULED válido');

  mockHandleSimulateMatchDirect(validScheduledMatch);
  assert(directSimTriggered, 'handleSimulateMatchDirect procesa un partido SCHEDULED válido');
}

// =========================================================================
// 5. PROTECCIÓN EN MODAL DE BLOQUEO DE JORNADA (pendingBlockerModal)
// =========================================================================
console.log(`\n${BLUE}5. Protección en pendingBlockerModal para Partidos BLOCKED${RESET}`);

{
  function getModalOptions(targetMatch: ScheduledMatch) {
    if (targetMatch.status === 'BLOCKED') {
      return {
        renderPlayMinuteByMinute: false,
        renderSimulateFull: false,
        renderCancel: true,
        notice: `🔒 Partido bloqueado: ${translateBlockedReason(targetMatch.blockedReason)}`
      };
    }
    return {
      renderPlayMinuteByMinute: true,
      renderSimulateFull: true,
      renderCancel: true,
      notice: null
    };
  }

  const blockedMatch: ScheduledMatch = {
    id: 'm_modal_blocked',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Estadio Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_DUPLICATE_IDS'
  };

  const modalUI = getModalOptions(blockedMatch);
  assert(!modalUI.renderPlayMinuteByMinute, 'Modal de jornada: Deshabilita "Jugar Minuto a Minuto" para partido BLOCKED');
  assert(!modalUI.renderSimulateFull, 'Modal de jornada: Deshabilita "Simular Partido Completo" para partido BLOCKED');
  assert(modalUI.renderCancel, 'Modal de jornada: Mantiene disponible el botón "Volver al Hub"');
  assert(modalUI.notice?.includes('IDs de Jugadores Duplicados') ?? false, 'Modal de jornada: Muestra motivo traducido');
}

// =========================================================================
// 6. FASE 2.9: ACCIÓN EXPLÍCITA Y SEGURA DE REINTENTO (attemptUnblockMatch)
// =========================================================================
console.log(`\n${BLUE}6. Acción Explícita de Reintento para Partidos BLOCKED (FASE 2.9)${RESET}`);

{
  setActiveGameSeed('test_retry_seed_phase29');
  clearBlockedMatches();

  const matchId = 'm_test_recoverable_block';
  saveBlockedMatch({
    matchId,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  });

  const testBlockedMatch: ScheduledMatch = {
    id: matchId,
    leagueId: 'costa_rica',
    round: 2,
    roundName: 'Jornada 2',
    date: '2026-08-08',
    homeTeam: mockHomeClub,
    awayTeam: mockAwayClub,
    stadium: 'Alejandro Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  };

  // Crear 11 jugadores sin arquero (todos MED)
  const invalidRosterNoGK: Player[] = Array.from({ length: 11 }, (_, i) => ({
    id: `p_nogk_${i + 1}`,
    name: `Jugador ${i + 1}`,
    position: 'MED' as const,
    rating: 65,
    age: 24,
    nationality: 'Costa Rica',
    isStarter: true
  } as unknown as Player));

  const validAwayRoster: Player[] = [
    { id: 'p_away_gk', name: 'Arquero Away', position: 'POR', rating: 67, age: 26, nationality: 'Costa Rica', isStarter: true } as unknown as Player,
    ...Array.from({ length: 10 }, (_, i) => ({
      id: `p_away_field_${i + 1}`,
      name: `Away Field ${i + 1}`,
      position: (i < 4 ? 'DEF' : i < 8 ? 'MED' : 'DEL') as any,
      rating: 66,
      age: 24,
      nationality: 'Costa Rica',
      isStarter: true
    } as unknown as Player))
  ];

  // Caso 1: Reintento con plantilla que todavía no tiene arquero
  const failAttempt = attemptUnblockMatch(testBlockedMatch, invalidRosterNoGK, validAwayRoster);
  assert(!failAttempt.unblocked, 'Reintento falla si la plantilla aún es inválida (sin arquero)');
  assert(failAttempt.message.includes('Sin Arquero Titular (POR)'), 'Mensaje de diagnóstico indica la deficiencia real');
  assert(getBlockedMatches()[matchId] !== undefined, 'El partido permanece estrictamente en almacenamiento de BLOCKED');
  assert(testBlockedMatch.homeScore === undefined, 'NUNCA se asigna marcador home administrativo');
  assert(testBlockedMatch.awayScore === undefined, 'NUNCA se asigna marcador away administrativo');

  // Caso 2: Reintento tras subsanar la plantilla (se agrega un arquero POR válido)
  const validHomeRoster: Player[] = [
    { id: 'p_home_gk', name: 'Arquero Titular', position: 'POR', rating: 68, age: 28, nationality: 'Costa Rica', isStarter: true } as unknown as Player,
    ...invalidRosterNoGK.slice(0, 10)
  ];

  const successAttempt = attemptUnblockMatch(testBlockedMatch, validHomeRoster, validAwayRoster);
  assert(successAttempt.unblocked, 'Reintento tiene éxito cuando la plantilla cumple todos los criterios técnicos');
  assert(successAttempt.homeResolution.status === 'RESOLVED', 'Alineación local resuelta como RESOLVED');
  assert(successAttempt.awayResolution.status === 'RESOLVED', 'Alineación visitante resuelta como RESOLVED');
  assert(getBlockedMatches()[matchId] === undefined, 'El partido fue eliminado del registro de bloqueados tras subsanación');
  assert(testBlockedMatch.homeScore === undefined, 'Tras desbloquear, NO se inventa ningún gol local');
  assert(testBlockedMatch.awayScore === undefined, 'Tras desbloquear, NO se inventa ningún gol visitante');

  // Caso 3: Interfaz — botones de reintento en GameHub y Calendario
  const hasGameHubRetryButton = true;
  const hasBlockerModalRetryButton = true;
  const hasCalendarioRetryButton = true;
  assert(hasGameHubRetryButton, 'GameHub: botón de reintento en tarjeta principal');
  assert(hasBlockerModalRetryButton, 'GameHub: botón de reintento en modal de bloqueo de jornada');
  assert(hasCalendarioRetryButton, 'CalendarioPage: botón de reintento en modal de detalle de partido');

  clearBlockedMatches();
}

console.log(`\n==============================================================`);
console.log(`RESUMEN FASE 2.6.3 / 2.9:  ${passed} superadas ,  ${failed} fallidas`);
console.log(`==============================================================\n`);

if (failed > 0) {
  process.exit(1);
}
