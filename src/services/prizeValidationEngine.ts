/**
 * MOTOR DE VALIDACIÓN Y AUDITORÍA DE PREMIOS DE COMPETICIÓN
 * Ubicación: src/services/prizeValidationEngine.ts
 *
 * Recorre todas las competiciones registradas (internacionales y copas nacionales),
 * evalúa el progreso y resultados de cada torneo, audita los premios devengados por
 * cada club y corrige cualquier discrepancia o pago pendiente asegurando que los
 * fondos se acrediten al balance de tesorería y se registren en el historial financiero.
 */

import { ALL_INTERNATIONAL_COMPETITIONS, ALL_DATABASE_CLUBS } from '../data/clubs';
import { ALL_NATIONAL_CUPS } from '../data/rules/nationalCups';
import {
  DynamicCupTournamentState,
  getCupPrizeMatrix,
  getSingleCupStateFromStorage,
  syncAndAdvanceCupTournamentState,
  saveSingleCupTournamentState,
  getSavedRecordedResults,
  isSameTeam
} from '../utils/cupTournamentEngine';
import { COPA_CENTROAMERICANA_CONFIG } from '../competitions/Internacionales/Concacaf/CopaCentroamericana/config';
import { COPA_CENTROAMERICANA_GROUPS } from '../competitions/Internacionales/Concacaf/CopaCentroamericana/teams';
import { checkAndAwardCopaCentroamericanaPrizes } from '../competitions/Internacionales/Concacaf/CopaCentroamericana/prizes';
import { getItemForCurrentSave, setItemForCurrentSave } from '../utils/saveManager';
import { parseFormattedCurrency } from '../utils/finance';
import { FinancialLogEntry } from './financialEngine';
import { ClubProfile } from '../types';

export interface CorrectedDiscrepancy {
  clubId: string;
  clubName: string;
  competitionId: string;
  competitionName: string;
  prizeKey: string;
  prizeStage: string;
  amountUSD: number;
  status: 'CORRECTED';
  timestamp: string;
}

export interface AuditedCompetitionSummary {
  id: string;
  name: string;
  type: 'international' | 'national_cup';
  teamsCount: number;
  completed: boolean;
  currentPhase: string;
  prizesDistributedUSD: number;
  discrepanciesCorrectedCount: number;
}

export interface PrizeValidationReport {
  timestamp: string;
  totalCompetitionsAudited: number;
  totalClubsAudited: number;
  totalPrizesVerifiedUSD: number;
  discrepanciesFound: number;
  discrepanciesCorrected: number;
  totalAmountCorrectedUSD: number;
  auditedCompetitions: AuditedCompetitionSummary[];
  corrections: CorrectedDiscrepancy[];
  copaCentroamericanaReport?: CopaCentroamericanaAuditReport;
}

export interface CopaCentroamericanaAuditClubResult {
  clubId: string;
  clubName: string;
  country: string;
  stageReached: string;
  earnedPrizesCount: number;
  totalEarnedUSD: number;
  totalPaidUSD: number;
  adjustedUSD: number;
  status: 'AUDITED_OK' | 'DISCREPANCY_CORRECTED';
  earnedDetails: EarnedPrizeItem[];
  corrections: CorrectedDiscrepancy[];
}

export interface CopaCentroamericanaAuditReport {
  timestamp: string;
  tournamentId: string;
  tournamentName: string;
  isCompleted: boolean;
  currentPhaseName: string;
  totalTeamsAudited: number;
  totalPrizesEarnedUSD: number;
  totalPrizesPaidUSD: number;
  discrepanciesFound: number;
  totalAdjustedUSD: number;
  clubResults: CopaCentroamericanaAuditClubResult[];
}

export interface EarnedPrizeItem {
  prizeKey: string;
  prizeStage: string;
  amountUSD: number;
  description: string;
}

/**
 * Normaliza y empareja nombres de clubes con alta tolerancia
 */
function isMatchingClub(club: ClubProfile, teamName: string): boolean {
  if (!teamName || !club) return false;
  if (isSameTeam(teamName, club.name) || isSameTeam(teamName, club.shortName) || isSameTeam(teamName, club.alias)) {
    return true;
  }
  if (club.realReferenceHint && isSameTeam(teamName, club.realReferenceHint)) {
    return true;
  }
  for (const group of COPA_CENTROAMERICANA_GROUPS) {
    for (const t of group.teams) {
      if (t.clubIdHint === club.id && isSameTeam(teamName, t.teamName)) {
        return true;
      }
    }
  }
  const nameLow = teamName.toLowerCase();
  if (club.id === 'rojos' && (nameLow.includes('rojos') || nameLow.includes('municipal'))) return true;
  if (club.id === 'cremas' && (nameLow.includes('cremas') || nameLow.includes('comunicaciones'))) return true;
  if (club.id === 'saprissa' && (nameLow.includes('saprissa') || nameLow.includes('morados'))) return true;
  if (club.id === 'alajuelense' && (nameLow.includes('alajuelense') || nameLow.includes('manudos'))) return true;
  if (club.id === 'olimpia' && (nameLow.includes('olimpia') || nameLow.includes('olimpo'))) return true;
  return false;
}

/**
 * Calcula todos los premios que le corresponden a un club en un torneo dado según sus resultados
 */
function calculateEarnedPrizesForClub(
  state: DynamicCupTournamentState,
  club: ClubProfile
): EarnedPrizeItem[] {
  const earnedPrizes: EarnedPrizeItem[] = [];
  const compId = state.id;
  const isCca = compId === COPA_CENTROAMERICANA_CONFIG.id || compId === 'copa_centroamericana';
  const matrix = getCupPrizeMatrix(compId, club.leagueId);

  // 1. Participación en el torneo / fase de grupos
  const inGroups = state.groups.some(g => g.teams.some(t => isMatchingClub(club, t.teamName)));
  const inBracket = state.bracket.some(r => r.matches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName)));
  const inFixtures = state.fixtureMatches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName));

  if (inGroups || inBracket || inFixtures) {
    const partPrizeUSD = isCca
      ? COPA_CENTROAMERICANA_CONFIG.prizes.participationUSD
      : (matrix.groupStageQualifyUSD || 20000);

    earnedPrizes.push({
      prizeKey: `${compId}_part_${club.id}`,
      prizeStage: 'Bono de Participación Oficial',
      amountUSD: partPrizeUSD,
      description: `💰 Bono por Participación en ${state.name}`
    });
  }

  // 2. Victorias y Empates en Partidos de Fase de Grupos
  state.fixtureMatches.forEach(fix => {
    if (isCca) return; // Copa Centroamericana does not award individual match bonuses in group stage
    if (fix.status === 'FINISHED' && fix.homeScore !== undefined && fix.awayScore !== undefined) {
      const isHome = isMatchingClub(club, fix.homeTeamName);
      const isAway = isMatchingClub(club, fix.awayTeamName);

      if (isHome || isAway) {
        const teamScore = isHome ? fix.homeScore : fix.awayScore;
        const oppScore = isHome ? fix.awayScore : fix.homeScore;

        if (teamScore > oppScore) {
          const winBonusUSD = isCca
            ? 0
            : Math.round((matrix.groupStageQualifyUSD || 20000) * 0.25);

          earnedPrizes.push({
            prizeKey: `${compId}_match_win_${fix.id}_${club.id}`,
            prizeStage: `Victoria en ${fix.phase}`,
            amountUSD: winBonusUSD,
            description: `⚽ Bono por Victoria de Partido en ${fix.phase} (${state.name})`
          });
        } else if (teamScore === oppScore) {
          const drawBonusUSD = isCca
            ? 0
            : Math.round((matrix.groupStageQualifyUSD || 20000) * 0.1);

          earnedPrizes.push({
            prizeKey: `${compId}_match_draw_${fix.id}_${club.id}`,
            prizeStage: `Empate en ${fix.phase}`,
            amountUSD: drawBonusUSD,
            description: `🤝 Bono por Empate de Partido en ${fix.phase} (${state.name})`
          });
        }
      }
    }
  });

  // 2.5 Mejor Líder de Grupo (Copa Centroamericana)
  if (isCca) {
    const groupMatches = state.fixtureMatches.filter(m => !m.phase || m.phase.toLowerCase().includes('grupo') || m.phase.toLowerCase().includes('group'));
    const allGroupMatchesFinished = groupMatches.length > 0 && groupMatches.every(m => m.status === 'FINISHED');
    if (allGroupMatchesFinished) {
      const groupLeaders = state.groups.map(g => {
        const sorted = [...g.teams].sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          if (b.gd !== a.gd) return b.gd - a.gd;
          return b.gf - a.gf;
        });
        return sorted[0];
      }).filter(Boolean);

      if (groupLeaders.length === 4) {
        const bestLeaders = [...groupLeaders].sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          if (b.gd !== a.gd) return b.gd - a.gd;
          return b.gf - a.gf;
        });

        const bestLeader = bestLeaders[0];
        if (bestLeader && isMatchingClub(club, bestLeader.teamName)) {
          earnedPrizes.push({
            prizeKey: `${compId}_best_leader_${club.id}`,
            prizeStage: 'Mejor Líder de Grupo General',
            amountUSD: COPA_CENTROAMERICANA_CONFIG.prizes.groupStageLeaderUSD,
            description: `🏆 Bono por ser el Mejor Líder de Grupo de la Copa Centroamericana`
          });
        }
      }
    }
  }

  // 3. Clasificación a Cuartos de Final
  const userStanding = state.groups.flatMap(g => g.teams).find(t => isMatchingClub(club, t.teamName));
  const qfRound = state.bracket.find(r => r.name.toLowerCase().includes('cuartos')) || state.bracket[0];
  const isInQFBracket = qfRound && qfRound.matches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName));

  if (isInQFBracket || (userStanding && userStanding.status === 'QUALIFIED')) {
    const qfQualifyUSD = isCca
      ? COPA_CENTROAMERICANA_CONFIG.prizes.groupStageQualifyUSD
      : matrix.quarterFinalsWinUSD;

    earnedPrizes.push({
      prizeKey: `${compId}_qf_qualify_${club.id}`,
      prizeStage: 'Clasificación a Cuartos de Final',
      amountUSD: qfQualifyUSD,
      description: `🏆 Premio por Clasificar a Cuartos de Final en ${state.name}`
    });
  }

  // 4. Victoria en Cuartos de Final
  if (qfRound) {
    const wonQF = qfRound.matches.some(m => m.status === 'FINISHED' && m.winnerTeamName && isMatchingClub(club, m.winnerTeamName));
    if (wonQF) {
      const qfWinUSD = isCca
        ? COPA_CENTROAMERICANA_CONFIG.prizes.quarterFinalsWinUSD
        : matrix.quarterFinalsWinUSD;

      earnedPrizes.push({
        prizeKey: `${compId}_qf_win_${club.id}`,
        prizeStage: 'Victoria en Cuartos de Final',
        amountUSD: qfWinUSD,
        description: `⭐ Premio por Ganar Serie de Cuartos en ${state.name}`
      });
    }
  }

  // 5. Victoria en Semifinales
  const sfRound = state.bracket.find(r => r.name.toLowerCase().includes('semifinal')) || state.bracket[1];
  if (sfRound) {
    const wonSF = sfRound.matches.some(m => m.status === 'FINISHED' && m.winnerTeamName && isMatchingClub(club, m.winnerTeamName));
    if (wonSF) {
      const sfWinUSD = isCca
        ? COPA_CENTROAMERICANA_CONFIG.prizes.semiFinalsWinUSD
        : matrix.semiFinalsWinUSD;

      earnedPrizes.push({
        prizeKey: `${compId}_sf_win_${club.id}`,
        prizeStage: 'Clasificación a la Gran Final',
        amountUSD: sfWinUSD,
        description: `🏆 Premio por Clasificar a la Gran Final de ${state.name}`
      });
    }
  }

  // 6. Victoria en Play-In / Repechaje
  if (state.playInBracket && state.playInBracket[0]) {
    const piRound = state.playInBracket[0];
    const wonPlayIn = piRound.matches.some(m => m.status === 'FINISHED' && m.winnerTeamName && isMatchingClub(club, m.winnerTeamName));
    if (wonPlayIn) {
      const playInUSD = isCca ? COPA_CENTROAMERICANA_CONFIG.prizes.playInWinUSD : 15000;
      earnedPrizes.push({
        prizeKey: `${compId}_playin_win_${club.id}`,
        prizeStage: 'Victoria en Repechaje / Play-In',
        amountUSD: playInUSD,
        description: `⭐ Premio por Victoria en Repechaje de ${state.name}`
      });
    }
  }

  // 7. Campeón o Subcampeón
  const finalRound = state.bracket[state.bracket.length - 1];
  if (state.isCompleted || (finalRound && finalRound.matches[0] && finalRound.matches[0].status === 'FINISHED')) {
    const champName = state.championTeamName || (finalRound?.matches[0]?.winnerTeamName);
    if (champName && isMatchingClub(club, champName)) {
      const champUSD = isCca ? COPA_CENTROAMERICANA_CONFIG.prizes.championUSD : matrix.championUSD;
      earnedPrizes.push({
        prizeKey: `${compId}_champion_${club.id}`,
        prizeStage: '¡CAMPEÓN OFICIAL!',
        amountUSD: champUSD,
        description: `👑 Premio Máximo por CAMPEÓN OFICIAL de ${state.name}`
      });
    } else if (state.runnerUpTeamName && isMatchingClub(club, state.runnerUpTeamName)) {
      const runnerUSD = isCca ? COPA_CENTROAMERICANA_CONFIG.prizes.runnerUpUSD : matrix.runnerUpUSD;
      earnedPrizes.push({
        prizeKey: `${compId}_runner_up_${club.id}`,
        prizeStage: 'Subcampeón del Torneo',
        amountUSD: runnerUSD,
        description: `🥈 Premio por Subcampeón Oficial de ${state.name}`
      });
    }
  }

  // 8. Bono por Clasificación a Torneo Internacional Superior
  if (state.qualifiedToNextCup && state.qualifiedToNextCup.some(qName => isMatchingClub(club, qName))) {
    const cccBonusUSD = isCca ? COPA_CENTROAMERICANA_CONFIG.prizes.cccQualificationBonusUSD : 25000;
    earnedPrizes.push({
      prizeKey: `${compId}_qualified_ccc_${club.id}`,
      prizeStage: 'Boleto a Torneo Continental Superior',
      amountUSD: cccBonusUSD,
      description: `🌐 Bono Extra por Clasificar a Torneo Continental desde ${state.name}`
    });
  }

  return earnedPrizes;
}

/**
 * RUTINA PRINCIPAL DE VALIDACIÓN Y CORRECCIÓN DE PREMIOS
 * Recorre todas las competiciones registradas, audita los premios devengados por
 * cada equipo y corrige inmediatamente cualquier pago pendiente o faltante.
 */
export function validateAndSyncAllCompetitionPrizes(): PrizeValidationReport {
  const recordedResults = getSavedRecordedResults();

  // 1. Recopilar todas las competiciones registradas
  const registeredInternational = ALL_INTERNATIONAL_COMPETITIONS;
  const registeredNationalCups = ALL_NATIONAL_CUPS;

  const auditedCompetitions: AuditedCompetitionSummary[] = [];
  const corrections: CorrectedDiscrepancy[] = [];

  let totalPrizesVerifiedUSD = 0;
  let totalAmountCorrectedUSD = 0;
  let discrepanciesFound = 0;

  // Mapa de clubes auditados para estadísticas
  const auditedClubsSet = new Set<string>();

  // Auxiliar para procesar una competición
  const processCompetition = (
    compId: string,
    compName: string,
    compType: 'international' | 'national_cup'
  ) => {
    try {
      const state = getSingleCupStateFromStorage(compId, 0);

      // Sincronizar y avanzar estado según partidos jugados registrados
      const syncRes = syncAndAdvanceCupTournamentState(state, recordedResults);
      if (syncRes.awardedPrizes && syncRes.awardedPrizes.length > 0) {
        saveSingleCupTournamentState(compId, state);
      }

      let compPrizesTotalUSD = 0;
      let compDiscrepanciesCount = 0;

      // Collect team names involved in this competition to filter clubs efficiently
      const compTeamNames = new Set<string>();
      state.groups.forEach(g => g.teams.forEach(t => compTeamNames.add(t.teamName.toLowerCase())));
      state.bracket.forEach(b => b.matches.forEach(m => {
        if (m.homeTeamName) compTeamNames.add(m.homeTeamName.toLowerCase());
        if (m.awayTeamName) compTeamNames.add(m.awayTeamName.toLowerCase());
      }));
      state.fixtureMatches.forEach(m => {
        if (m.homeTeamName) compTeamNames.add(m.homeTeamName.toLowerCase());
        if (m.awayTeamName) compTeamNames.add(m.awayTeamName.toLowerCase());
      });

      if (compTeamNames.size === 0) return;

      const clubsToAudit = ALL_DATABASE_CLUBS.filter(club =>
        compTeamNames.has(club.name.toLowerCase()) ||
        (club.shortName && compTeamNames.has(club.shortName.toLowerCase()))
      );

      // Obtener todos los clubes participantes registrados
      clubsToAudit.forEach(club => {
        auditedClubsSet.add(club.id);

        const earnedPrizes = calculateEarnedPrizesForClub(state, club);
        if (earnedPrizes.length === 0) return;

        // Cargar registro de auditoría de premios otorgados al club
        const auditKey = `awarded_prizes_audit_${club.id}`;
        const savedAuditRaw = getItemForCurrentSave(auditKey);
        let awardedPrizeKeys: string[] = savedAuditRaw ? JSON.parse(savedAuditRaw) : [];
        if (!Array.isArray(awardedPrizeKeys)) awardedPrizeKeys = [];

        // Cargar registros financieros guardados del club
        const logKey = `financial_logs_${club.id}`;
        const savedLogsRaw = getItemForCurrentSave(logKey);
        let financialLogs: FinancialLogEntry[] = savedLogsRaw ? JSON.parse(savedLogsRaw) : [];
        if (!Array.isArray(financialLogs)) financialLogs = [];

        // Cargar tesorería guardada del club
        const treasuryKey = `treasury_${club.id}`;
        const savedTreasuryRaw = getItemForCurrentSave(treasuryKey);
        let currentTreasuryUSD = parseFormattedCurrency(club.budgetFormatted);
        if (savedTreasuryRaw) {
          const parsed = parseInt(savedTreasuryRaw, 10);
          if (!isNaN(parsed)) currentTreasuryUSD = parsed;
        }

        let updatedTreasuryUSD = currentTreasuryUSD;
        let hasNewCorrections = false;

        earnedPrizes.forEach(item => {
          compPrizesTotalUSD += item.amountUSD;

          // Verificar si el premio ya fue registrado en la auditoría, en el estado del torneo o en los logs
          const alreadyAudited = awardedPrizeKeys.includes(item.prizeKey) || state.awardedUserPrizes.includes(item.prizeKey);

          const itemDescNorm = item.description.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const itemStageNorm = item.prizeStage.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const compNameNorm = compName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

          const alreadyInLogs = financialLogs.some(l => {
            if (!l.description) return false;
            const logDescNorm = l.description.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const mentionsComp = logDescNorm.includes(compNameNorm) || logDescNorm.includes(compId);

            if (mentionsComp) {
              if (itemStageNorm.includes('participacion') && logDescNorm.includes('participacion')) return true;
              if (itemStageNorm.includes('cuartos') && (logDescNorm.includes('cuartos') || logDescNorm.includes('qf'))) return true;
              if (itemStageNorm.includes('semifinal') && (logDescNorm.includes('semifinal') || logDescNorm.includes('sf'))) return true;
              if (itemStageNorm.includes('campeon') && logDescNorm.includes('campeon')) return true;
              if (itemStageNorm.includes('subcampeon') && logDescNorm.includes('subcampeon')) return true;
              if (itemStageNorm.includes('repechaje') && logDescNorm.includes('repechaje')) return true;
            }

            return logDescNorm.includes(itemDescNorm.substring(2, 20));
          });

          if (!alreadyAudited && !alreadyInLogs) {
            // ¡DISCREPANCIA DETECTADA! El club no había recibido su pago correspondiente.
            discrepanciesFound++;
            compDiscrepanciesCount++;
            hasNewCorrections = true;

            updatedTreasuryUSD += item.amountUSD;
            awardedPrizeKeys.push(item.prizeKey);

            const newLogEntry: FinancialLogEntry = {
              id: `fin_log_prize_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              round: 1,
              date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
              type: 'income',
              category: 'Premios de competición',
              description: `✅ [Audit. Corrección] ${item.description}`,
              amountUSD: item.amountUSD,
              balanceAfterUSD: updatedTreasuryUSD
            };

            financialLogs = [newLogEntry, ...financialLogs].slice(0, 100);

            const correctionRecord: CorrectedDiscrepancy = {
              clubId: club.id,
              clubName: club.name,
              competitionId: compId,
              competitionName: compName,
              prizeKey: item.prizeKey,
              prizeStage: item.prizeStage,
              amountUSD: item.amountUSD,
              status: 'CORRECTED',
              timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
            };

            corrections.push(correctionRecord);
            totalAmountCorrectedUSD += item.amountUSD;
          }
        });

        // Guardar cambios en el almacenamiento si hubo correcciones
        if (hasNewCorrections) {
          setItemForCurrentSave(auditKey, JSON.stringify(awardedPrizeKeys));
          setItemForCurrentSave(logKey, JSON.stringify(financialLogs));
          setItemForCurrentSave(treasuryKey, updatedTreasuryUSD.toString());
        }
      });

      totalPrizesVerifiedUSD += compPrizesTotalUSD;

      const teamsCount = state.groups.reduce((acc, g) => acc + g.teams.length, 0) ||
        (state.bracket.length > 0 ? state.bracket[0].matches.length * 2 : 0);

      auditedCompetitions.push({
        id: compId,
        name: compName,
        type: compType,
        teamsCount: teamsCount || 16,
        completed: Boolean(state.isCompleted),
        currentPhase: state.currentPhaseName || 'En Curso',
        prizesDistributedUSD: compPrizesTotalUSD,
        discrepanciesCorrectedCount: compDiscrepanciesCount
      });
    } catch (err) {
      console.error(`Error auditando competición ${compId}:`, err);
    }
  };

  // 2. Ejecutar auditoría sobre todas las competiciones internacionales
  registeredInternational.forEach(comp => {
    processCompetition(comp.id, comp.name, 'international');
  });

  // 3. Ejecutar auditoría sobre todas las copas nacionales
  registeredNationalCups.forEach(cup => {
    processCompetition(cup.id, cup.name, 'national_cup');
  });

  const ccaReport = auditCopaCentroamericanaPrizes();

  return {
    timestamp: new Date().toLocaleString('es-ES'),
    totalCompetitionsAudited: auditedCompetitions.length,
    totalClubsAudited: auditedClubsSet.size,
    totalPrizesVerifiedUSD,
    discrepanciesFound,
    discrepanciesCorrected: corrections.length,
    totalAmountCorrectedUSD,
    auditedCompetitions,
    corrections,
    copaCentroamericanaReport: ccaReport
  };
}

/**
 * FUNCIÓN DE AUDITORÍA ESPECÍFICA PARA LA COPA CENTROAMERICANA
 * Verifica si los premios de la Copa Centroamericana se han distribuido correctamente a todos
 * los clubes elegibles, comparando el estado actual de cada equipo con los resultados de la fase final,
 * y ajusta los saldos automáticamente si faltan pagos.
 */
export function auditCopaCentroamericanaPrizes(): CopaCentroamericanaAuditReport {
  const compId = COPA_CENTROAMERICANA_CONFIG.id;
  const compName = COPA_CENTROAMERICANA_CONFIG.name;
  const recordedResults = getSavedRecordedResults();

  const state = getSingleCupStateFromStorage(compId, 0);

  // Sincronizar y evaluar hito por hito
  syncAndAdvanceCupTournamentState(state, recordedResults);
  saveSingleCupTournamentState(compId, state);

  // Ejecutar verificación de entrega previa en el torneo
  checkAndAwardCopaCentroamericanaPrizes(state);

  const clubResults: CopaCentroamericanaAuditClubResult[] = [];
  let totalPrizesEarnedUSD = 0;
  let totalPrizesPaidUSD = 0;
  let discrepanciesFound = 0;
  let totalAdjustedUSD = 0;

  // Filtrar todos los clubes registrados en la base de datos que participan o han participado
  const ccaClubs = ALL_DATABASE_CLUBS.filter(club => {
    const inGroups = state.groups.some(g => g.teams.some(t => isMatchingClub(club, t.teamName)));
    const inBracket = state.bracket.some(r => r.matches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName)));
    const inFixtures = state.fixtureMatches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName));
    return inGroups || inBracket || inFixtures;
  });

  ccaClubs.forEach(club => {
    const earnedPrizes = calculateEarnedPrizesForClub(state, club);
    const auditKey = `awarded_prizes_audit_${club.id}`;
    const savedAuditRaw = getItemForCurrentSave(auditKey);
    let awardedPrizeKeys: string[] = savedAuditRaw ? JSON.parse(savedAuditRaw) : [];
    if (!Array.isArray(awardedPrizeKeys)) awardedPrizeKeys = [];

    const logKey = `financial_logs_${club.id}`;
    const savedLogsRaw = getItemForCurrentSave(logKey);
    let financialLogs: FinancialLogEntry[] = savedLogsRaw ? JSON.parse(savedLogsRaw) : [];
    if (!Array.isArray(financialLogs)) financialLogs = [];

    const treasuryKey = `treasury_${club.id}`;
    const savedTreasuryRaw = getItemForCurrentSave(treasuryKey);
    let currentTreasuryUSD = parseFormattedCurrency(club.budgetFormatted);
    if (savedTreasuryRaw) {
      const parsed = parseInt(savedTreasuryRaw, 10);
      if (!isNaN(parsed)) currentTreasuryUSD = parsed;
    }

    let updatedTreasuryUSD = currentTreasuryUSD;
    let clubEarnedTotal = 0;
    let clubPaidTotal = 0;
    let clubAdjustedTotal = 0;
    const clubCorrections: CorrectedDiscrepancy[] = [];

    // Determinar la fase máxima alcanzada
    let stageReached = 'Fase de Grupos';
    const finalRound = state.bracket[state.bracket.length - 1];
    const finalMatch = finalRound?.matches[0];
    const champName = state.championTeamName || (finalMatch?.status === 'FINISHED' ? finalMatch?.winnerTeamName : undefined);
    const runnerUpName = state.runnerUpTeamName || (finalMatch?.status === 'FINISHED' && finalMatch?.winnerTeamName ? (isSameTeam(finalMatch.winnerTeamName, finalMatch.homeTeamName) ? finalMatch.awayTeamName : finalMatch.homeTeamName) : undefined);

    if (champName && isMatchingClub(club, champName)) {
      stageReached = '🏆 Campeón Oficial';
    } else if (runnerUpName && isMatchingClub(club, runnerUpName)) {
      stageReached = '🥈 Subcampeón';
    } else if (state.bracket[1]?.matches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName))) {
      stageReached = 'Semifinalista';
    } else if (state.bracket[0]?.matches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName))) {
      stageReached = 'Cuartofinalista';
    } else if (state.playInBracket?.[0]?.matches.some(m => isMatchingClub(club, m.homeTeamName) || isMatchingClub(club, m.awayTeamName))) {
      stageReached = 'Play-In (Repechaje)';
    }

    earnedPrizes.forEach(item => {
      clubEarnedTotal += item.amountUSD;
      totalPrizesEarnedUSD += item.amountUSD;

      const alreadyAudited = awardedPrizeKeys.includes(item.prizeKey) || state.awardedUserPrizes.includes(item.prizeKey);

      const itemDescNorm = item.description.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const itemStageNorm = item.prizeStage.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const compNameNorm = compName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

      const alreadyInLogs = financialLogs.some(l => {
        if (!l.description) return false;
        const logDescNorm = l.description.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const mentionsComp = logDescNorm.includes(compNameNorm) || logDescNorm.includes(compId);

        if (mentionsComp) {
          if (itemStageNorm.includes('participacion') && logDescNorm.includes('participacion')) return true;
          if (itemStageNorm.includes('cuartos') && (logDescNorm.includes('cuartos') || logDescNorm.includes('qf'))) return true;
          if (itemStageNorm.includes('semifinal') && (logDescNorm.includes('semifinal') || logDescNorm.includes('sf'))) return true;
          if (itemStageNorm.includes('campeon') && logDescNorm.includes('campeon')) return true;
          if (itemStageNorm.includes('subcampeon') && logDescNorm.includes('subcampeon')) return true;
          if (itemStageNorm.includes('repechaje') && logDescNorm.includes('repechaje')) return true;
        }

        return logDescNorm.includes(itemDescNorm.substring(2, 20));
      });

      if (alreadyAudited || alreadyInLogs) {
        clubPaidTotal += item.amountUSD;
        totalPrizesPaidUSD += item.amountUSD;
      } else {
        // DISCREPANCIA DETECTADA: AJUSTE AUTOMÁTICO DE SALDO
        discrepanciesFound++;
        clubAdjustedTotal += item.amountUSD;
        totalAdjustedUSD += item.amountUSD;
        updatedTreasuryUSD += item.amountUSD;
        awardedPrizeKeys.push(item.prizeKey);

        const newLogEntry: FinancialLogEntry = {
          id: `fin_log_cca_audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          round: parseInt(getItemForCurrentSave('game_round') || '1', 10),
          date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
          type: 'income',
          category: 'Premios de competición',
          description: `✅ [Audit CCA Corrección] ${item.description}`,
          amountUSD: item.amountUSD,
          balanceAfterUSD: updatedTreasuryUSD
        };

        financialLogs = [newLogEntry, ...financialLogs].slice(0, 100);

        const correction: CorrectedDiscrepancy = {
          clubId: club.id,
          clubName: club.name,
          competitionId: compId,
          competitionName: compName,
          prizeKey: item.prizeKey,
          prizeStage: item.prizeStage,
          amountUSD: item.amountUSD,
          status: 'CORRECTED',
          timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
        };

        clubCorrections.push(correction);
      }
    });

    if (clubAdjustedTotal > 0) {
      setItemForCurrentSave(auditKey, JSON.stringify(awardedPrizeKeys));
      setItemForCurrentSave(logKey, JSON.stringify(financialLogs));
      setItemForCurrentSave(treasuryKey, updatedTreasuryUSD.toString());
    }

    clubResults.push({
      clubId: club.id,
      clubName: club.name,
      country: club.country || 'Centroamérica',
      stageReached,
      earnedPrizesCount: earnedPrizes.length,
      totalEarnedUSD: clubEarnedTotal,
      totalPaidUSD: clubPaidTotal + clubAdjustedTotal,
      adjustedUSD: clubAdjustedTotal,
      status: clubAdjustedTotal > 0 ? 'DISCREPANCY_CORRECTED' : 'AUDITED_OK',
      earnedDetails: earnedPrizes,
      corrections: clubCorrections
    });
  });

  return {
    timestamp: new Date().toLocaleString('es-ES'),
    tournamentId: compId,
    tournamentName: compName,
    isCompleted: Boolean(state.isCompleted),
    currentPhaseName: state.currentPhaseName || 'En Curso',
    totalTeamsAudited: clubResults.length,
    totalPrizesEarnedUSD,
    totalPrizesPaidUSD,
    discrepanciesFound,
    totalAdjustedUSD,
    clubResults
  };
}
