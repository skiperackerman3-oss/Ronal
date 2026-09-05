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
  cupGoals?: number;
  cupAssists?: number;
  cupMatchesPlayed?: number;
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
const PROCESSED_MATCHES_KEY = 'processed_match_ids_stats';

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
        (rec.cupGoals && rec.cupGoals > 0) ||
        (rec.cupAssists && rec.cupAssists > 0) ||
        (rec.cupMatchesPlayed && rec.cupMatchesPlayed > 0) ||
        rec.isSuspended ||
        rec.isInjured
      ) {
        trimmed[key] = rec;
      }
    });
    setItemForCurrentSave(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {}
}

export function getProcessedMatchIds(): string[] {
  try {
    const raw = getItemForCurrentSave(PROCESSED_MATCHES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {}
  return [];
}

export function saveProcessedMatchIds(ids: string[]): void {
  try {
    setItemForCurrentSave(PROCESSED_MATCHES_KEY, JSON.stringify(ids));
  } catch {}
}

export function recordMatchStats(
  matchState: MatchState,
  allClubs: ClubProfile[]
): LeagueStatsMap {
  const statsMap = getStoredPlayerStats();

  const matchId = matchState.match?.id;
  if (matchId) {
    const processedIds = getProcessedMatchIds();
    if (processedIds.includes(matchId)) {
      // Idempotency protection: match was already processed, do not duplicate statistics
      return statsMap;
    }
  }

  const competitionType = matchState.match?.competitionType || 'LIGA';
  const isLeagueMatch = competitionType === 'LIGA';

  const processTeam = (
    lineup: MatchState['homeLineup'],
    bench: MatchState['homeBench'] | undefined,
    club: ClubProfile | undefined,
    isHome: boolean
  ) => {
    if (!club) return;
    const starterIds = new Set((lineup || []).map(lp => lp.player?.id).filter(Boolean));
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
          cupGoals: 0,
          cupAssists: 0,
          cupMatchesPlayed: 0,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          isInjured: false,
          injuryWeeksRemaining: 0
        };
      }

      const record = statsMap[p.id];
      const isStarter = starterIds.has(p.id);
      const hasPlayed = isStarter || Boolean(pState.isSubbedIn);

      // 1. Matches played and rating average
      if (hasPlayed) {
        if (isLeagueMatch) {
          record.matchesPlayed += 1;
        } else {
          record.cupMatchesPlayed = (record.cupMatchesPlayed || 0) + 1;
        }
        record.ratingAvgSum += pState.ratingMatch;
      }

      // 2. Goals and assists separated by competition
      if (isLeagueMatch) {
        record.goals += pState.goals;
        record.assists += pState.assists;
      } else {
        record.cupGoals = (record.cupGoals || 0) + pState.goals;
        record.cupAssists = (record.cupAssists || 0) + pState.assists;
      }

      // 3. Cards & Suspensions (apply in all official competitions)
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

      // 4. Injuries (apply in all official competitions)
      if (pState.injured) {
        record.isInjured = true;
        record.injuryName = 'Lesión muscular en partido';
        record.injuryWeeksRemaining = Math.floor(Math.random() * 3) + 1; // 1 to 3 weeks
      }
    });
  };

  processTeam(matchState.homeLineup, matchState.homeBench, matchState.match.homeTeam, true);
  processTeam(matchState.awayLineup, matchState.awayBench, matchState.match.awayTeam, false);

  // Register match as processed for idempotency
  if (matchId) {
    const processedIds = getProcessedMatchIds();
    if (!processedIds.includes(matchId)) {
      processedIds.push(matchId);
      saveProcessedMatchIds(processedIds);
    }
  }

  saveStoredPlayerStats(statsMap);
  return statsMap;
}

export function decrementSuspensionsAndInjuries(leagueId?: string) {
  const statsMap = getStoredPlayerStats();
  let changed = false;

  Object.values(statsMap).forEach(rec => {
    if (leagueId && rec.leagueId !== leagueId) return;

    if (rec.isSuspended) {
      const currentRemaining = typeof rec.suspensionRoundsRemaining === 'number' ? rec.suspensionRoundsRemaining : 0;
      const nextRemaining = Math.max(0, currentRemaining - 1);
      rec.suspensionRoundsRemaining = nextRemaining;
      if (nextRemaining === 0) {
        rec.isSuspended = false;
        rec.suspensionReason = undefined;
      }
      changed = true;
    }

    if (rec.isInjured) {
      const currentWeeks = typeof rec.injuryWeeksRemaining === 'number' ? rec.injuryWeeksRemaining : 0;
      const nextWeeks = Math.max(0, currentWeeks - 1);
      rec.injuryWeeksRemaining = nextWeeks;
      if (nextWeeks === 0) {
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
  saveProcessedMatchIds([]);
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
          cupGoals: 0,
          cupAssists: 0,
          cupMatchesPlayed: 0,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          isInjured: false,
          injuryWeeksRemaining: 0
        };
      }
      result.push(rec);
    });
  });

  saveStoredPlayerStats(statsMap);

  return result;
}
