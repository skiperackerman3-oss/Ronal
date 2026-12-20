import type { Player } from './index';

export type LineupResolutionStatus =
  | 'RESOLVED'
  | 'BLOCKED_INSUFFICIENT_ROSTER'
  | 'BLOCKED_INVALID_RATINGS'
  | 'BLOCKED_INVALID_POSITIONS'
  | 'BLOCKED_DUPLICATE_IDS'
  | 'BLOCKED_NO_GOALKEEPER';

export type CanonicalBlockedReason = LineupResolutionStatus;

export interface InvalidPlayerPositionDetail {
  playerId: string;
  playerName: string;
  invalidPosition: unknown;
  reason: 'NOT_A_VALID_POSITION';
}

export interface InvalidPlayerRatingDetail {
  playerId: string;
  playerName: string;
  invalidRating: unknown;
  reason: 'NOT_A_FINITE_NUMBER' | 'OUT_OF_RANGE_BELOW_35' | 'OUT_OF_RANGE_ABOVE_95';
}

export interface IneligiblePlayerDetail {
  player: Player;
  reasons: ('INJURED' | 'SUSPENDED')[];
}

export interface BlockedMatchClubDiagnostic {
  clubId: string;
  clubName: string;
  eligibleCount: number;
  ineligibleCount: number;
  rosterDeficit?: number;
  goalkeeperCount?: number;
  duplicateIds?: string[];
  invalidRatings?: InvalidPlayerRatingDetail[];
  invalidPositions?: InvalidPlayerPositionDetail[];
  ineligibleDetails?: IneligiblePlayerDetail[];
}

export interface BlockedMatchDetails {
  timestamp: string;
  teamWithIssue?: 'HOME' | 'AWAY' | 'BOTH';
  home?: BlockedMatchClubDiagnostic;
  away?: BlockedMatchClubDiagnostic;
}

export interface BlockedMatchRecord {
  matchId: string;
  status: 'BLOCKED';
  blockedReason: CanonicalBlockedReason | string;
  blockedDetails?: BlockedMatchDetails;
}
