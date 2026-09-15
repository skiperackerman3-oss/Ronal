/**
 * MOTOR DE PREMIOS Y RECOMPENSAS ECONÓMICAS - COPA CENTROAMERICANA DE CONCACAF
 * Ubicación: src/competitions/Internacionales/Concacaf/CopaCentroamericana/prizes.ts
 */

import { DynamicCupTournamentState, CupPrizeEvent } from '../../../../utils/cupTournamentEngine';
import { ALL_DATABASE_CLUBS } from '../../../../data/clubs';
import { isSameTeam } from '../../../../utils/cupTournamentEngine';
import { COPA_CENTROAMERICANA_CONFIG } from './config';
import { getItemForCurrentSave, setItemForCurrentSave } from '../../../../utils/saveManager';
import { parseFormattedCurrency } from '../../../../utils/finance';
import { FinancialLogEntry } from '../../../../services/financialEngine';

/**
 * Evalúa y otorga todos los premios económicos correspondientes a TODOS los clubes (usuario y IA) en Copa Centroamericana.
 * Previene duplicación registrando cada hito en `awarded_prizes_audit_${club.id}`.
 */
export function checkAndAwardCopaCentroamericanaPrizes(
  state: DynamicCupTournamentState,
  targetUserClubId: string = ''
): CupPrizeEvent[] {
  if (state.id !== COPA_CENTROAMERICANA_CONFIG.id) return [];

  const savedClubStorage = typeof localStorage !== 'undefined' ? localStorage.getItem('cm_saved_club') : null;
  const userClubId =
    targetUserClubId ||
    savedClubStorage ||
    getItemForCurrentSave('selected_club_id') ||
    '';
  const userPrizesAwarded: CupPrizeEvent[] = [];
  const pConfig = COPA_CENTROAMERICANA_CONFIG.prizes;

  ALL_DATABASE_CLUBS.forEach(club => {
    const isThisClub = (name: string): boolean => {
      if (!name) return false;
      return (
        isSameTeam(name, club.name) ||
        isSameTeam(name, club.shortName) ||
        isSameTeam(name, club.alias) ||
        (club.realReferenceHint ? isSameTeam(name, club.realReferenceHint) : false) ||
        (club.id === 'rojos' && (name.toLowerCase().includes('rojos') || name.toLowerCase().includes('municipal'))) ||
        (club.id === 'cremas-fc' && (name.toLowerCase().includes('cremas') || name.toLowerCase().includes('comunicaciones'))) ||
        (club.id === 'saprissa' && (name.toLowerCase().includes('morados') || name.toLowerCase().includes('saprissa'))) ||
        (club.id === 'alajuelense' && (name.toLowerCase().includes('manudos') || name.toLowerCase().includes('alajuela'))) ||
        (club.id === 'olimpia' && (name.toLowerCase().includes('olimpia') || name.toLowerCase().includes('olimpo')))
      );
    };

    const auditKey = `awarded_prizes_audit_${club.id}`;
    const savedAuditRaw = getItemForCurrentSave(auditKey);
    let awardedPrizeKeys: string[] = savedAuditRaw ? JSON.parse(savedAuditRaw) : [];
    if (!Array.isArray(awardedPrizeKeys)) awardedPrizeKeys = [];

    const awardPrizeToClub = (prizeKey: string, stageName: string, amountUSD: number, desc: string, isChampion: boolean = false) => {
      if (awardedPrizeKeys.includes(prizeKey) || state.awardedUserPrizes.includes(prizeKey)) return;
      awardedPrizeKeys.push(prizeKey);
      setItemForCurrentSave(auditKey, JSON.stringify(awardedPrizeKeys));

      // Update treasury
      const treasuryKey = `treasury_${club.id}`;
      const savedTreasuryRaw = getItemForCurrentSave(treasuryKey);
      let curTreasury = parseFormattedCurrency(club.budgetFormatted);
      if (savedTreasuryRaw) {
        const parsed = parseInt(savedTreasuryRaw, 10);
        if (!isNaN(parsed)) curTreasury = parsed;
      }
      const newTreasury = curTreasury + amountUSD;
      setItemForCurrentSave(treasuryKey, newTreasury.toString());

      // Add financial log
      const logKey = `financial_logs_${club.id}`;
      const savedLogsRaw = getItemForCurrentSave(logKey);
      let logs: FinancialLogEntry[] = savedLogsRaw ? JSON.parse(savedLogsRaw) : [];
      if (!Array.isArray(logs)) logs = [];
      const gameRoundNum = parseInt(getItemForCurrentSave('game_round') || '1', 10);
      logs.unshift({
        id: `prize_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        round: gameRoundNum,
        date: new Date().toISOString().split('T')[0],
        type: 'income',
        category: 'Premios de competición',
        amountUSD: amountUSD,
        balanceAfterUSD: newTreasury,
        description: desc
      });
      setItemForCurrentSave(logKey, JSON.stringify(logs));

      const event: CupPrizeEvent = {
        tournamentId: state.id,
        tournamentName: state.name,
        stageName,
        prizeUSD: amountUSD,
        description: desc,
        isChampion
      };

      if (club.id === userClubId) {
        userPrizesAwarded.push(event);
      }
    };

    // 1. Participación
    const prizeKeyPart = `${state.id}_part_${club.id}`;
    const isParticipant = state.groups.some(g => g.teams.some(t => isThisClub(t.teamName))) ||
                          state.bracket.some(r => r.matches.some(m => isThisClub(m.homeTeamName) || isThisClub(m.awayTeamName))) ||
                          state.fixtureMatches.some(m => isThisClub(m.homeTeamName) || isThisClub(m.awayTeamName));
    if (isParticipant) {
      const roundStr = getItemForCurrentSave('game_round') || '1';
      const gameRound = parseInt(roundStr, 10);
      const isFirstRound = gameRound === 1 || state.fixtureMatches.every(m => m.status === 'SCHEDULED');
      if (!isFirstRound || club.id !== userClubId) {
        awardPrizeToClub(prizeKeyPart, 'Bono de Participación Oficial', pConfig.participationUSD, `💰 Bono por Participación en ${state.name}`);
      }
    }

    // 2. Mejor Líder de Grupo
    const prizeKeyLeader = `${state.id}_best_leader_${club.id}`;
    const groupMatches = state.fixtureMatches.filter(m => !m.phase || m.phase.toLowerCase().includes('grupo') || m.phase.toLowerCase().includes('group'));
    const allGroupMatchesFinished = groupMatches.length > 0 && groupMatches.every(m => m.status === 'FINISHED');
    if (allGroupMatchesFinished) {
      const groupLeaders = state.groups.map(g => {
        const sorted = [...g.teams].sort((a, b) => (b.points !== a.points ? b.points - a.points : b.gd !== a.gd ? b.gd - a.gd : b.gf - a.gf));
        return sorted[0];
      }).filter(Boolean);
      if (groupLeaders.length === 4) {
        const bestLeaders = [...groupLeaders].sort((a, b) => (b.points !== a.points ? b.points - a.points : b.gd !== a.gd ? b.gd - a.gd : b.gf - a.gf));
        if (bestLeaders[0] && isThisClub(bestLeaders[0].teamName)) {
          awardPrizeToClub(prizeKeyLeader, 'Mejor Líder de Grupo General', pConfig.groupStageLeaderUSD, `🏆 Bono por ser el Mejor Líder de Grupo de la Copa Centroamericana`);
        }
      }
    }

    // 3. Clasificación a Cuartos de Final
    const prizeKeyGroupQualify = `${state.id}_qf_qualify_${club.id}`;
    const standing = state.groups.flatMap(g => g.teams).find(t => isThisClub(t.teamName));
    const isInBracketQF = state.bracket[0] && state.bracket[0].matches.some(m => isThisClub(m.homeTeamName) || isThisClub(m.awayTeamName));
    const isTop2 = standing ? (standing.status === 'QUALIFIED' || standing.pos <= 2) : false;
    if (isInBracketQF || (standing && isTop2 && state.fixtureMatches.every(m => m.status === 'FINISHED'))) {
      awardPrizeToClub(prizeKeyGroupQualify, 'Clasificación a Cuartos de Final', pConfig.groupStageQualifyUSD, `🏆 Premio por Clasificar a Cuartos de Final en ${state.name}`);
    }

    // 4. Victoria en Cuartos de Final
    const prizeKeyQF = `${state.id}_qf_win_${club.id}`;
    if (state.bracket[0]) {
      const wonQF = state.bracket[0].matches.some(m => m.status === 'FINISHED' && m.winnerTeamName && isThisClub(m.winnerTeamName));
      if (wonQF) {
        awardPrizeToClub(prizeKeyQF, 'Victoria en Cuartos de Final', pConfig.quarterFinalsWinUSD, `⭐ Premio por Ganar Serie de Cuartos en ${state.name}`);
      }
    }

    // 5. Victoria en Semifinales
    const prizeKeySF = `${state.id}_sf_win_${club.id}`;
    if (state.bracket[1]) {
      const wonSF = state.bracket[1].matches.some(m => m.status === 'FINISHED' && m.winnerTeamName && isThisClub(m.winnerTeamName));
      if (wonSF) {
        awardPrizeToClub(prizeKeySF, 'Clasificación a la Gran Final', pConfig.semiFinalsWinUSD, `🏆 Premio por Clasificar a la Gran Final de ${state.name}`);
      }
    }

    // 6. Victoria en Play-In
    const prizeKeyPlayIn = `${state.id}_playin_win_${club.id}`;
    if (state.playInBracket && state.playInBracket[0]) {
      const wonPlayIn = state.playInBracket[0].matches.some(m => m.status === 'FINISHED' && m.winnerTeamName && isThisClub(m.winnerTeamName));
      if (wonPlayIn) {
        awardPrizeToClub(prizeKeyPlayIn, 'Victoria en Repechaje / Play-In', pConfig.playInWinUSD, `⭐ Premio por Victoria en Repechaje de ${state.name}`);
      }
    }

    // 7. Campeón / Subcampeón
    const prizeKeyChamp = `${state.id}_champion_${club.id}`;
    const prizeKeyRunner = `${state.id}_runner_up_${club.id}`;
    const finalRound = state.bracket[state.bracket.length - 1];
    if (finalRound && finalRound.matches[0] && finalRound.matches[0].status === 'FINISHED') {
      const finalMatch = finalRound.matches[0];
      if (finalMatch.winnerTeamName) {
        if (isThisClub(finalMatch.winnerTeamName)) {
          awardPrizeToClub(prizeKeyChamp, '¡CAMPEÓN OFICIAL!', pConfig.championUSD, `👑 Premio Máximo por CAMPEÓN OFICIAL de ${state.name}`, true);
        } else {
          const isHomeWinner = isSameTeam(finalMatch.winnerTeamName, finalMatch.homeTeamName);
          const runnerUpName = isHomeWinner ? finalMatch.awayTeamName : finalMatch.homeTeamName;
          if (isThisClub(runnerUpName)) {
            awardPrizeToClub(prizeKeyRunner, 'Subcampeón del Torneo', pConfig.runnerUpUSD, `🥈 Premio por Subcampeón Oficial de ${state.name}`);
          }
        }
      }
    }

    // 8. Bono CCC
    const prizeKeyCCC = `${state.id}_qualified_ccc_${club.id}`;
    if (state.qualifiedToNextCup && state.qualifiedToNextCup.some(qTeam => isThisClub(qTeam))) {
      awardPrizeToClub(prizeKeyCCC, 'Boleto a Torneo Continental Superior', pConfig.cccQualificationBonusUSD, `🌐 Bono Extra por Clasificar a Torneo Continental desde ${state.name}`);
    }
  });

  return userPrizesAwarded;
}
