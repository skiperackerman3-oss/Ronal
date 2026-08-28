// Central Confederation & Tournament Registry
import { ConfederationInfo, LeagueInfo, TournamentRules, InternationalCompetition, ClubProfile } from '../../types';

// Rules & Federations
export * from '../rules';

// Confederations
export * from './info';

// Concacaf
export * from './concacaf/mexico/clubs';
export * from './concacaf/usa/clubs';
export * from './concacaf/canada/clubs';
export * from './concacaf/guatemala/clubs';
export * from './concacaf/costarica/clubs';
export * from './concacaf/honduras/clubs';
export * from './concacaf/panama/clubs';
export * from './concacaf/elsalvador/clubs';
export * from './concacaf/nicaragua/clubs';
export * from './concacaf/belize/clubs';
export * from './concacaf/competitions/international';

// UEFA
export * from './uefa/spain/clubs';
export * from './uefa/competitions/international';

// CONMEBOL
export * from './conmebol/argentina/clubs';
export * from './conmebol/competitions/international';

// FIFA
export * from './fifa/competitions/international';

// Imports for aggregations
import { MEXICO_LEAGUE_INFO, MEXICO_RULES } from '../rules/concacaf/mexico/rules';
import { MEXICO_CLUBS } from './concacaf/mexico/clubs';
import { USA_LEAGUE_INFO, USA_RULES } from '../rules/concacaf/usa/rules';
import { USA_CLUBS } from './concacaf/usa/clubs';
import { CANADA_LEAGUE_INFO, CANADA_RULES } from '../rules/concacaf/canada/rules';
import { CANADA_CLUBS } from './concacaf/canada/clubs';
import { GUATEMALA_LEAGUE_INFO, GUATEMALA_RULES } from '../rules/concacaf/guatemala/rules';
import { GUATEMALA_CLUBS } from './concacaf/guatemala/clubs';
import { COSTARICA_LEAGUE_INFO, COSTARICA_RULES } from '../rules/concacaf/costarica/rules';
import { COSTARICA_CLUBS } from './concacaf/costarica/clubs';
import { HONDURAS_LEAGUE_INFO, HONDURAS_RULES } from '../rules/concacaf/honduras/rules';
import { HONDURAS_CLUBS } from './concacaf/honduras/clubs';
import { PANAMA_LEAGUE_INFO, PANAMA_RULES } from '../rules/concacaf/panama/rules';
import { PANAMA_CLUBS } from './concacaf/panama/clubs';
import { ELSALVADOR_LEAGUE_INFO, ELSALVADOR_RULES } from '../rules/concacaf/elsalvador/rules';
import { ELSALVADOR_CLUBS } from './concacaf/elsalvador/clubs';
import { NICARAGUA_LEAGUE_INFO, NICARAGUA_RULES } from '../rules/concacaf/nicaragua/rules';
import { NICARAGUA_CLUBS } from './concacaf/nicaragua/clubs';
import { BELIZE_LEAGUE_INFO, BELIZE_RULES } from '../rules/concacaf/belize/rules';
import { BELIZE_CLUBS } from './concacaf/belize/clubs';
import { CONCACAF_INTERNATIONAL_COMPETITIONS } from './concacaf/competitions/international';

import { SPAIN_LEAGUE_INFO, SPAIN_RULES } from '../rules/uefa/spain/rules';
import { SPAIN_CLUBS } from './uefa/spain/clubs';
import { UEFA_INTERNATIONAL_COMPETITIONS } from './uefa/competitions/international';

import { ARGENTINA_LEAGUE_INFO, ARGENTINA_RULES } from '../rules/conmebol/argentina/rules';
import { ARGENTINA_CLUBS } from './conmebol/argentina/clubs';
import { CONMEBOL_INTERNATIONAL_COMPETITIONS } from './conmebol/competitions/international';

import { FIFA_INTERNATIONAL_COMPETITIONS } from './fifa/competitions/international';

// All Leagues Aggregated in orderly geographical sequence
export const ALL_LEAGUES: LeagueInfo[] = [
  MEXICO_LEAGUE_INFO,
  USA_LEAGUE_INFO,
  CANADA_LEAGUE_INFO,
  GUATEMALA_LEAGUE_INFO,
  COSTARICA_LEAGUE_INFO,
  HONDURAS_LEAGUE_INFO,
  PANAMA_LEAGUE_INFO,
  ELSALVADOR_LEAGUE_INFO,
  NICARAGUA_LEAGUE_INFO,
  BELIZE_LEAGUE_INFO,
  ARGENTINA_LEAGUE_INFO,
  SPAIN_LEAGUE_INFO
];

// All Tournament Rules by League ID
export const ALL_TOURNAMENT_RULES: Record<string, TournamentRules> = {
  mexico: MEXICO_RULES,
  usa: USA_RULES,
  canada: CANADA_RULES,
  guatemala: GUATEMALA_RULES,
  costarica: COSTARICA_RULES,
  honduras: HONDURAS_RULES,
  panama: PANAMA_RULES,
  elsalvador: ELSALVADOR_RULES,
  nicaragua: NICARAGUA_RULES,
  belize: BELIZE_RULES,
  argentina: ARGENTINA_RULES,
  spain: SPAIN_RULES
};

// All International Competitions Aggregated
export const ALL_INTERNATIONAL_COMPETITIONS: InternationalCompetition[] = [
  ...CONCACAF_INTERNATIONAL_COMPETITIONS,
  ...CONMEBOL_INTERNATIONAL_COMPETITIONS,
  ...UEFA_INTERNATIONAL_COMPETITIONS,
  ...FIFA_INTERNATIONAL_COMPETITIONS
];

import { standardizeClubProfile } from '../../utils/players';

// All Clubs Aggregated Across All Confederations
const rawClubs: ClubProfile[] = [
  ...MEXICO_CLUBS,
  ...USA_CLUBS,
  ...CANADA_CLUBS,
  ...GUATEMALA_CLUBS,
  ...COSTARICA_CLUBS,
  ...HONDURAS_CLUBS,
  ...PANAMA_CLUBS,
  ...ELSALVADOR_CLUBS,
  ...NICARAGUA_CLUBS,
  ...BELIZE_CLUBS,
  ...ARGENTINA_CLUBS,
  ...SPAIN_CLUBS
];

export const ALL_DATABASE_CLUBS: ClubProfile[] = rawClubs.map(c => standardizeClubProfile(c));

