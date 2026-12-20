import { ScheduledMatch } from '../types';
import { getItemForCurrentSave, setItemForCurrentSave } from './saveManager';
import { getRoundDate } from './scheduleGenerator';

export interface PostponedMatchRecord {
  matchId: string;
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  originalRound: number;
  originalDate: string;
  competitionType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL';
  competitionName: string;
  status: 'POSTPONED' | 'SCHEDULED';
  rescheduledRound?: number;
  rescheduledDate?: string;
  postponedReason?: string;
  wasPostponed: boolean;
}

const STORAGE_KEY = 'postponed_matches';

/**
 * Loads all saved postponed match records from storage for the current save.
 */
export function getPostponedMatchesRecords(): Record<string, PostponedMatchRecord> {
  try {
    const raw = getItemForCurrentSave(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading postponed matches records:', e);
    return {};
  }
}

/**
 * Saves postponed match records to storage for the current save.
 */
export function savePostponedMatchesRecords(records: Record<string, PostponedMatchRecord>): void {
  try {
    setItemForCurrentSave(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Error saving postponed matches records:', e);
  }
}

/**
 * Helper to generate a deterministic midweek date for rescheduling in a given round.
 * Uses Wednesday (offset +3) for midweek slots.
 */
export function getMidweekRescheduleDate(
  roundNumber: number,
  seasonYear: number = 2026,
  tournamentType: string = 'Apertura'
): string {
  return getRoundDate(roundNumber, 'COPA_NACIONAL', seasonYear, tournamentType);
}

/**
 * Deterministically finds the next available slot (round & date) for a postponed match.
 * Priority rules:
 * 1. Must be after originalRound.
 * 2. Must be >= currentRound.
 * 3. Neither homeTeam nor awayTeam can have another match on that candidate date/round.
 * 4. Must avoid National Cup & International Cup conflicts.
 * 5. Must avoid conflicts with previously rescheduled matches.
 */
export function findNextAvailableSlot(
  record: PostponedMatchRecord,
  allScheduleMatches: ScheduledMatch[],
  currentRound: number,
  totalRounds: number,
  seasonYear: number,
  tournamentType: string,
  existingPostponedRecords: Record<string, PostponedMatchRecord>
): { rescheduledRound: number; rescheduledDate: string } | null {
  const startRound = Math.max(record.originalRound + 1, currentRound);
  const maxSearchRound = totalRounds + 4; // Allow makeup windows after standard season

  for (let r = startRound; r <= maxSearchRound; r++) {
    const candidateDate = getMidweekRescheduleDate(r, seasonYear, tournamentType);

    // Check conflict in allScheduleMatches
    const hasMatchConflictInSchedule = allScheduleMatches.some(m => {
      if (m.id === record.matchId) return false;

      // Check if either team plays on this date or in this round as part of a cup or league fixture
      const involvesTeam = m.homeTeam.id === record.homeTeamId || 
                           m.awayTeam.id === record.homeTeamId || 
                           m.homeTeam.id === record.awayTeamId || 
                           m.awayTeam.id === record.awayTeamId;

      if (!involvesTeam) return false;

      // Same exact date conflict
      if (m.date === candidateDate) return true;

      // Cup / International conflict in week r
      if ((m.week ?? m.round) === r && (m.competitionType === 'COPA_NACIONAL' || m.competitionType === 'INTERNACIONAL')) {
        return true;
      }

      return false;
    });

    if (hasMatchConflictInSchedule) continue;

    // Check conflict in existing postponed records
    const hasPostponedConflict = Object.values(existingPostponedRecords).some(pRec => {
      if (pRec.matchId === record.matchId) return false;
      const involvesTeam = pRec.homeTeamId === record.homeTeamId || 
                           pRec.awayTeamId === record.homeTeamId || 
                           pRec.homeTeamId === record.awayTeamId || 
                           pRec.awayTeamId === record.awayTeamId;

      if (!involvesTeam) return false;

      return pRec.rescheduledDate === candidateDate || pRec.rescheduledRound === r;
    });

    if (hasPostponedConflict) continue;

    // Found a clean deterministic slot!
    return {
      rescheduledRound: r,
      rescheduledDate: candidateDate
    };
  }

  return null; // No available slot found in search horizon
}

/**
 * Detects skipped/postponed matches and deterministically reschedules them.
 */
export function detectAndReschedulePostponedMatches(
  schedule: ScheduledMatch[],
  currentRound: number,
  seasonYear: number,
  tournamentType: string,
  recordedResults: Record<string, { homeScore: number; awayScore: number }>,
  userClubId: string | undefined,
  totalRounds: number = 22
): Record<string, PostponedMatchRecord> {
  const postponedMap = getPostponedMatchesRecords();
  let modified = false;

  // 1. Identify matches that should be marked POSTPONED
  schedule.forEach(m => {
    if (m.status === 'BLOCKED') {
      // Un partido bloqueado queda inmune: ni se posterga ni altera registros existentes
      return;
    }

    const isRecorded = !!recordedResults[m.id];
    if (isRecorded || m.status === 'FINISHED') {
      if (postponedMap[m.id] && postponedMap[m.id].status !== 'SCHEDULED') {
        // Match was finished; mark as resolved in record
        postponedMap[m.id].status = 'SCHEDULED';
        modified = true;
      }
      return;
    }

    const isUserMatch = !!userClubId && (m.homeTeam.id === userClubId || m.awayTeam.id === userClubId);
    
    const matchWeek = m.week ?? m.round;
    
    // Only user matches in past weeks with a real calendar conflict can be marked as POSTPONED
    if (isUserMatch && matchWeek < currentRound) {
      if (!postponedMap[m.id]) {
        // Check if there was an actual calendar conflict for either team in the original week/date
        const hasOriginalConflict = schedule.some(other => {
          if (other.id === m.id) return false;

          const involvesTeam = other.homeTeam.id === m.homeTeam.id ||
                               other.awayTeam.id === m.homeTeam.id ||
                               other.homeTeam.id === m.awayTeam.id ||
                               other.awayTeam.id === m.awayTeam.id;

          if (!involvesTeam) return false;

          // Conflict on exact same date
          if (other.date === m.date) return true;

          // Conflict in same week for Cup or International fixtures
          const otherWeek = other.week ?? other.round;
          if (otherWeek === matchWeek && (other.competitionType === 'COPA_NACIONAL' || other.competitionType === 'INTERNACIONAL')) {
            return true;
          }

          return false;
        });

        if (hasOriginalConflict) {
          postponedMap[m.id] = {
            matchId: m.id,
            leagueId: m.leagueId,
            homeTeamId: m.homeTeam.id,
            awayTeamId: m.awayTeam.id,
            originalRound: m.round,
            originalDate: m.date,
            competitionType: m.competitionType,
            competitionName: m.competitionName,
            status: 'POSTPONED',
            postponedReason: 'fixture pendiente por conflicto de calendario',
            wasPostponed: true
          };
          modified = true;
        }
      }
    }
  });

  // 2. Reschedule any POSTPONED match that needs a valid candidate slot
  Object.keys(postponedMap).forEach(matchId => {
    const record = postponedMap[matchId];
    if (recordedResults[matchId]) {
      return;
    }

    // If it's POSTPONED or if its rescheduled round is still in the past, attempt to find next available slot
    const isSlotInPast = record.rescheduledRound !== undefined && record.rescheduledRound < currentRound;
    if (record.status === 'POSTPONED' || isSlotInPast) {
      const nextSlot = findNextAvailableSlot(
        record,
        schedule,
        currentRound,
        totalRounds,
        seasonYear,
        tournamentType,
        postponedMap
      );

      if (nextSlot) {
        record.rescheduledRound = nextSlot.rescheduledRound;
        record.rescheduledDate = nextSlot.rescheduledDate;
        record.status = 'SCHEDULED';
        modified = true;
      } else {
        record.status = 'POSTPONED';
        record.rescheduledRound = undefined;
        record.rescheduledDate = undefined;
        modified = true;
      }
    }
  });

  if (modified) {
    savePostponedMatchesRecords(postponedMap);
  }

  return postponedMap;
}

/**
 * Applies postponed/rescheduled match metadata directly onto the generated schedule.
 * Modifies properties in-place or returns a updated list.
 */
export function applyPostponedMatchesToSchedule(
  schedule: ScheduledMatch[],
  postponedMap: Record<string, PostponedMatchRecord>,
  currentRound: number,
  recordedResults: Record<string, { homeScore: number; awayScore: number }>
): ScheduledMatch[] {
  return schedule.map(m => {
    if (m.status === 'BLOCKED') return m;
    const rec = postponedMap[m.id];
    if (!rec) return m;

    const isRecorded = !!recordedResults[m.id];
    const origDate = m.originalDate || rec.originalDate || m.date;
    const origRound = m.originalRound || rec.originalRound || m.round;

    if (isRecorded) {
      return {
        ...m,
        originalDate: origDate,
        originalRound: origRound,
        wasPostponed: true,
        status: 'FINISHED'
      };
    }

    if (rec.status === 'POSTPONED' || !rec.rescheduledDate) {
      return {
        ...m,
        originalDate: origDate,
        originalRound: origRound,
        wasPostponed: true,
        postponedReason: rec.postponedReason || 'fixture pendiente por conflicto de calendario',
        status: 'POSTPONED',
        homeScore: undefined,
        awayScore: undefined
      };
    }

    // It has a valid rescheduled date & round
    const resRound = rec.rescheduledRound || m.round;
    const isLive = resRound === currentRound && !isRecorded;
    const isPastRescheduled = resRound < currentRound;

    return {
      ...m,
      originalDate: origDate,
      originalRound: origRound,
      rescheduledDate: rec.rescheduledDate,
      rescheduledRound: resRound,
      date: rec.rescheduledDate,
      round: resRound,
      week: resRound,
      competitionRound: m.competitionRound ?? origRound,
      wasPostponed: true,
      postponedReason: rec.postponedReason || 'fixture pendiente por conflicto de calendario',
      status: isPastRescheduled ? 'POSTPONED' : (isLive ? 'LIVE' : 'SCHEDULED'),
      homeScore: isRecorded ? m.homeScore : undefined,
      awayScore: isRecorded ? m.awayScore : undefined
    };
  });
}
