import { Player, ClubProfile, MatchState } from '../types';
import { getCompleteClubRoster } from './players';
import { getItemForCurrentSave, setItemForCurrentSave } from './saveManager';

export interface PlayerStatsRecord {
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
  clubFlag: string;
  leagueId: string;
  position: 'POR' | 'DEF' | 'MED' | 'DEL';
  rating: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  matchesPlayed: number;
  ratingAvgSum: number;
  isSuspended?: boolean;
  suspensionReason?: string;
  suspensionRoundsRemaining?: number;
  isInjured?: boolean;
  injuryName?: string;
  injuryWeeksRemaining?: number;
}

export interface LeagueStatsMap {
  [playerId: string]: PlayerStatsRecord;
}

const STORAGE_KEY = 'player_league_stats';

export function getStoredPlayerStats(): LeagueStatsMap {
  try {
    const raw = getItemForCurrentSave(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return {};
}

export function saveStoredPlayerStats(stats: LeagueStatsMap) {
  try {
    const trimmed: LeagueStatsMap = {};
    Object.keys(stats).forEach(key => {
      const rec = stats[key];
      if (
        (rec.goals && rec.goals > 0) ||
        (rec.assists && rec.assists > 0) ||
        (rec.yellowCards && rec.yellowCards > 0) ||
        (rec.redCards && rec.redCards > 0) ||
        (rec.matchesPlayed && rec.matchesPlayed > 0) ||
        rec.isSuspended ||
        rec.isInjured
      ) {
        trimmed[key] = rec;
      }
    });
    setItemForCurrentSave(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {}
}

export function recordMatchStats(
  matchState: MatchState,
  allClubs: ClubProfile[]
): LeagueStatsMap {
  const statsMap = getStoredPlayerStats();

  const processTeam = (
    lineup: MatchState['homeLineup'],
    bench: MatchState['homeBench'] | undefined,
    club: ClubProfile | undefined,
    isHome: boolean
  ) => {
    if (!club) return;
    const teamPlayers = [...(lineup || []), ...(bench || [])];

    teamPlayers.forEach(pState => {
      if (!pState || !pState.player) return;
      const p = pState.player;
      if (!statsMap[p.id]) {
        statsMap[p.id] = {
          playerId: p.id,
          playerName: p.name,
          clubId: club.id,
          clubName: club.name,
          clubFlag: club.countryFlag,
          leagueId: club.leagueId,
          position: p.position,
          rating: p.rating,
          goals: 0,
          assists: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 0,
          ratingAvgSum: 0,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          isInjured: false,
          injuryWeeksRemaining: 0
        };
      }

      const record = statsMap[p.id];

      // Update played match
      if (!pState.isSubbedOut || pState.goals > 0 || pState.yellowCard) {
        record.matchesPlayed += 1;
        record.ratingAvgSum += pState.ratingMatch;
      }

      // Add goals & assists
      record.goals += pState.goals;
      record.assists += pState.assists;

      // Cards & Suspensions
      if (pState.yellowCard) {
        record.yellowCards += 1;
        if (record.yellowCards % 3 === 0) { // 3 yellow cards = 1 match suspension
          record.isSuspended = true;
          record.suspensionReason = 'Acumulación de 3 tarjetas amarillas';
          record.suspensionRoundsRemaining = 1;
        }
      }

      if (pState.redCard) {
        record.redCards += 1;
        record.isSuspended = true;
        record.suspensionReason = 'Tarjeta roja en partido previo';
        record.suspensionRoundsRemaining = 2; // 2 matches suspension
      }

      // Injuries
      if (pState.injured) {
        record.isInjured = true;
        record.injuryName = 'Lesión muscular en partido';
        record.injuryWeeksRemaining = Math.floor(Math.random() * 3) + 1; // 1 to 3 weeks
      }
    });
  };

  processTeam(matchState.homeLineup, matchState.homeBench, matchState.match.homeTeam, true);
  processTeam(matchState.awayLineup, matchState.awayBench, matchState.match.awayTeam, false);

  saveStoredPlayerStats(statsMap);
  return statsMap;
}

export function decrementSuspensionsAndInjuries(leagueId?: string) {
  const statsMap = getStoredPlayerStats();
  let changed = false;

  Object.values(statsMap).forEach(rec => {
    if (leagueId && rec.leagueId !== leagueId) return;

    if (rec.isSuspended && rec.suspensionRoundsRemaining && rec.suspensionRoundsRemaining > 0) {
      rec.suspensionRoundsRemaining -= 1;
      if (rec.suspensionRoundsRemaining <= 0) {
        rec.isSuspended = false;
        rec.suspensionReason = undefined;
      }
      changed = true;
    }

    if (rec.isInjured && rec.injuryWeeksRemaining && rec.injuryWeeksRemaining > 0) {
      rec.injuryWeeksRemaining -= 1;
      if (rec.injuryWeeksRemaining <= 0) {
        rec.isInjured = false;
        rec.injuryName = undefined;
      }
      changed = true;
    }
  });

  if (changed) {
    saveStoredPlayerStats(statsMap);
  }
}

export function resetStoredPlayerStats() {
  saveStoredPlayerStats({});
}

// Generate roster stats entries for all teams in a league
export function ensureSeededLeaguePlayerStats(leagueId: string, leagueClubs: ClubProfile[]): PlayerStatsRecord[] {
  const statsMap = getStoredPlayerStats();
  const result: PlayerStatsRecord[] = [];

  // Make sure every club player in this league has a stats entry initialized
  leagueClubs.forEach(club => {
    if (!club) return;
    const roster = getCompleteClubRoster(club);
    if (!roster) return;
    
    roster.forEach(p => {
      if (!p || !p.id) return;
      let rec = statsMap[p.id];
      if (!rec) {
        rec = {
          playerId: p.id,
          playerName: p.name,
          clubId: club.id,
          clubName: club.name,
          clubFlag: club.countryFlag,
          leagueId,
          position: p.position,
          rating: p.rating,
          goals: 0,
          assists: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 0,
          ratingAvgSum: 0,
          isSuspended: false,
          isInjured: false
        };
      }
      result.push(rec);
    });
  });

  saveStoredPlayerStats(statsMap);

  return result;
}
