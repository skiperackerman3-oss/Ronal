import { LeagueInfo, TournamentRules, NationalFederation } from '../../types';

// Federations
export * from './federations';

// National Cups
export * from './nationalCups';

// CONCACAF Rules
export * from './concacaf/guatemala/rules';
export * from './concacaf/costarica/rules';
export * from './concacaf/mexico/rules';
export * from './concacaf/usa/rules';
export * from './concacaf/canada/rules';
export * from './concacaf/honduras/rules';
export * from './concacaf/panama/rules';
export * from './concacaf/elsalvador/rules';
export * from './concacaf/nicaragua/rules';
export * from './concacaf/belize/rules';

// UEFA Rules
export * from './uefa/spain/rules';

// CONMEBOL Rules
export * from './conmebol/argentina/rules';

import { GUATEMALA_LEAGUE_INFO, GUATEMALA_RULES } from './concacaf/guatemala/rules';
import { COSTARICA_LEAGUE_INFO, COSTARICA_RULES } from './concacaf/costarica/rules';
import { MEXICO_LEAGUE_INFO, MEXICO_RULES } from './concacaf/mexico/rules';
import { USA_LEAGUE_INFO, USA_RULES } from './concacaf/usa/rules';
import { CANADA_LEAGUE_INFO, CANADA_RULES } from './concacaf/canada/rules';
import { HONDURAS_LEAGUE_INFO, HONDURAS_RULES } from './concacaf/honduras/rules';
import { PANAMA_LEAGUE_INFO, PANAMA_RULES } from './concacaf/panama/rules';
import { ELSALVADOR_LEAGUE_INFO, ELSALVADOR_RULES } from './concacaf/elsalvador/rules';
import { NICARAGUA_LEAGUE_INFO, NICARAGUA_RULES } from './concacaf/nicaragua/rules';
import { BELIZE_LEAGUE_INFO, BELIZE_RULES } from './concacaf/belize/rules';

import { SPAIN_LEAGUE_INFO, SPAIN_RULES } from './uefa/spain/rules';
import { ARGENTINA_LEAGUE_INFO, ARGENTINA_RULES } from './conmebol/argentina/rules';

export const ALL_RULES_LEAGUES: LeagueInfo[] = [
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

export const ALL_RULES_DICTIONARY: Record<string, TournamentRules> = {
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
