import {
  ClubProfile,
  CompetitionGroup,
  CompetitionGroupStanding,
  CompetitionTopScorer,
  CompetitionFixtureMatch,
  CompetitionHistoricalChampion,
  CupBracketRound,
  CupBracketMatch,
  NationalCupInfo,
  InternationalCompetition,
  MatchState,
  ScheduledMatch,
  RecordedMatchResult,
  GoalEventRecord
} from '../types';
import { ALL_DATABASE_CLUBS, ALL_NATIONAL_CUPS, ALL_INTERNATIONAL_COMPETITIONS, LEAGUES } from '../data/clubs';
import { getCompleteClubRoster, calculateStartingXIOvr, resolveStartingXI } from './players';
import { generateScore } from './scheduleGenerator';
import { simulateFullMatch } from './matchSimulator';
import { recordMatchStats, getTopScorers } from './playerStats';
import { getItemForCurrentSave, setItemForCurrentSave, removeItemForCurrentSave } from './saveManager';
import {
  buildCopaCentroamericanaInitialState,
  recalculateCopaCentroamericanaStandings,
  advanceCopaCentroamericanaKnockout,
  checkAndAwardCopaCentroamericanaPrizes,
  updateCopaCentroamericanaQualifiersRank,
  COPA_CENTROAMERICANA_CONFIG
} from '../competitions/Internacionales/Concacaf/CopaCentroamericana';

export function determineCompetitionType(cupId: string): 'COPA_NACIONAL' | 'INTERNACIONAL' {
  if (!cupId) return 'COPA_NACIONAL';
  if (cupId.startsWith('cca_group_')) {
    return 'INTERNACIONAL';
  }
  const isInternational = ALL_INTERNATIONAL_COMPETITIONS.some(c => c.id === cupId);
  if (isInternational) {
    return 'INTERNACIONAL';
  }
  const isNational = ALL_NATIONAL_CUPS.some(c => c.id === cupId);
  if (isNational) {
    return 'COPA_NACIONAL';
  }
  if (cupId.includes('centroamericana') || cupId.includes('champions_cup') || cupId.includes('libertadores') || cupId.includes('champions_league') || cupId.includes('europa_league') || cupId.includes('sudamericana') || cupId.includes('leagues_cup') || cupId.includes('club_world_cup') || cupId.includes('cca_')) {
    return 'INTERNACIONAL';
  }
  return 'COPA_NACIONAL';
}

// In-Memory Cache for ultra-fast UI rendering without LocalStorage thrashing
const stateMemoryCache: Record<string, DynamicCupTournamentState> = {};
let recordedResultsCache: { raw: string | null; parsed: Record<string, { homeScore: number; awayScore: number }> } | null = null;
const lastSyncedRecordedResultsForCup: Record<string, string> = {};

const findClubCache = new Map<string, ClubProfile | undefined>();

// Precompute normalized database club names for fast lookups
interface NormalizedClub {
  club: ClubProfile;
  idLower: string;
  nameNorm: string;
  shortNorm: string;
  aliasNorm: string;
  refNorm: string;
}

let normalizedClubsCache: NormalizedClub[] = [];

function getNormalizedClubs(): NormalizedClub[] {
  if (normalizedClubsCache.length === 0 && ALL_DATABASE_CLUBS.length > 0) {
    normalizedClubsCache = ALL_DATABASE_CLUBS.map(c => ({
      club: c,
      idLower: c.id.toLowerCase(),
      nameNorm: c.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      shortNorm: c.shortName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      aliasNorm: c.alias.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      refNorm: c.realReferenceHint ? c.realReferenceHint.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : ''
    }));
  }
  return normalizedClubsCache;
}

export function clearCupEngineMemoryCache() {
  Object.keys(stateMemoryCache).forEach(k => delete stateMemoryCache[k]);
  recordedResultsCache = null;
  Object.keys(lastSyncedRecordedResultsForCup).forEach(k => delete lastSyncedRecordedResultsForCup[k]);
  findClubCache.clear();
}

export function getSavedRecordedResults(): Record<string, RecordedMatchResult> {
  try {
    const raw = getItemForCurrentSave('recorded_results') || '';
    if (recordedResultsCache && recordedResultsCache.raw === raw) {
      return recordedResultsCache.parsed;
    }
    if (!raw) {
      recordedResultsCache = { raw: '', parsed: {} };
      return {};
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      recordedResultsCache = { raw, parsed: {} };
      return {};
    }
    const res: Record<string, RecordedMatchResult> = {};
    Object.keys(parsed).forEach(key => {
      const val = parsed[key];
      if (typeof val === 'string') {
        const parts = val.split('-');
        res[key] = {
          homeScore: parseInt(parts[0], 10) || 0,
          awayScore: parseInt(parts[1], 10) || 0
        };
      } else if (val && typeof val === 'object' && 'homeScore' in val && 'awayScore' in val) {
        res[key] = {
          homeScore: Number((val as any).homeScore) || 0,
          awayScore: Number((val as any).awayScore) || 0,
          goalEvents: Array.isArray((val as any).goalEvents) ? (val as any).goalEvents : undefined
        };
      }
    });
    recordedResultsCache = { raw, parsed: res };
    return res;
  } catch {
    recordedResultsCache = { raw: '', parsed: {} };
    return {};
  }
}

export function saveSavedRecordedResults(results: Record<string, RecordedMatchResult>): void {
  try {
    const compact: Record<string, any> = {};
    Object.keys(results).forEach(key => {
      const item = results[key];
      if (item && typeof item === 'object') {
        if (item.goalEvents && item.goalEvents.length > 0) {
          compact[key] = {
            homeScore: item.homeScore,
            awayScore: item.awayScore,
            goalEvents: item.goalEvents
          };
        } else {
          compact[key] = `${item.homeScore}-${item.awayScore}`;
        }
      }
    });
    const serialized = JSON.stringify(compact);
    setItemForCurrentSave('recorded_results', serialized);
    recordedResultsCache = { raw: serialized, parsed: results };
  } catch {}
}

// -----------------------------------------------------------------------------
// TYPES & SCHEMAS FOR DYNAMIC PLAYABLE CUPS
// -----------------------------------------------------------------------------

export interface DynamicCupTournamentState {
  id: string;
  name: string;
  isNational: boolean;
  leagueId?: string;
  confederationId?: string;
  currentPhaseIndex: number;
  currentPhaseName: string;
  isCompleted: boolean;
  championTeamName?: string;
  runnerUpTeamName?: string;
  qualifiedToNextCup?: string[]; // Teams that earned qualification to Concacaf Champions Cup / FIFA CWC
  groups: CompetitionGroup[];
  bracket: CupBracketRound[];
  playInBracket?: CupBracketRound[]; // For Copa Centroamericana 2-berth play-in repechaje
  fixtureMatches: CompetitionFixtureMatch[];
  topScorers: CompetitionTopScorer[];
  historicalChampions: CompetitionHistoricalChampion[];
  awardedUserPrizes: string[]; // Track prize IDs awarded to prevent duplicates
}

export interface CupPrizeEvent {
  tournamentId: string;
  tournamentName: string;
  stageName: string;
  prizeUSD: number;
  description: string;
  isChampion?: boolean;
}

// -----------------------------------------------------------------------------
// DETERMINISTIC PSEUDO RANDOM NUMBER GENERATOR
// -----------------------------------------------------------------------------

function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

function createPRNG(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// -----------------------------------------------------------------------------
// PRIZE POOLS MATRIX (USD)
// -----------------------------------------------------------------------------

export const TOURNAMENT_PRIZE_MATRIX: Record<
  string,
  {
    groupStageQualifyUSD: number;
    quarterFinalsWinUSD: number;
    semiFinalsWinUSD: number;
    runnerUpUSD: number;
    championUSD: number;
  }
> = {
  // CONCACAF
  copa_centroamericana: {
    groupStageQualifyUSD: COPA_CENTROAMERICANA_CONFIG.prizes.groupStageQualifyUSD,
    quarterFinalsWinUSD: COPA_CENTROAMERICANA_CONFIG.prizes.quarterFinalsWinUSD,
    semiFinalsWinUSD: COPA_CENTROAMERICANA_CONFIG.prizes.semiFinalsWinUSD,
    runnerUpUSD: COPA_CENTROAMERICANA_CONFIG.prizes.runnerUpUSD,
    championUSD: COPA_CENTROAMERICANA_CONFIG.prizes.championUSD
  },
  concacaf_champions_cup: {
    groupStageQualifyUSD: 50000,
    quarterFinalsWinUSD: 100000,
    semiFinalsWinUSD: 180000,
    runnerUpUSD: 300000,
    championUSD: 750000
  },
  leagues_cup: {
    groupStageQualifyUSD: 30000,
    quarterFinalsWinUSD: 60000,
    semiFinalsWinUSD: 100000,
    runnerUpUSD: 150000,
    championUSD: 400000
  },
  // CONMEBOL
  copa_libertadores: {
    groupStageQualifyUSD: 200000,
    quarterFinalsWinUSD: 400000,
    semiFinalsWinUSD: 700000,
    runnerUpUSD: 1500000,
    championUSD: 3500000
  },
  copa_sudamericana: {
    groupStageQualifyUSD: 80000,
    quarterFinalsWinUSD: 150000,
    semiFinalsWinUSD: 280000,
    runnerUpUSD: 550000,
    championUSD: 1200000
  },
  // UEFA
  uefa_champions_league: {
    groupStageQualifyUSD: 1500000,
    quarterFinalsWinUSD: 3000000,
    semiFinalsWinUSD: 5000000,
    runnerUpUSD: 8000000,
    championUSD: 18000000
  },
  uefa_europa_league: {
    groupStageQualifyUSD: 400000,
    quarterFinalsWinUSD: 800000,
    semiFinalsWinUSD: 1500000,
    runnerUpUSD: 2500000,
    championUSD: 6000000
  },
  fifa_club_world_cup: {
    groupStageQualifyUSD: 1000000,
    quarterFinalsWinUSD: 2000000,
    semiFinalsWinUSD: 4000000,
    runnerUpUSD: 6000000,
    championUSD: 12000000
  },
  // National Cups Default Matrix
  national_cup_top: {
    groupStageQualifyUSD: 10000,
    quarterFinalsWinUSD: 15000,
    semiFinalsWinUSD: 25000,
    runnerUpUSD: 35000,
    championUSD: 60000
  },
  national_cup_mid: {
    groupStageQualifyUSD: 4000,
    quarterFinalsWinUSD: 7000,
    semiFinalsWinUSD: 12000,
    runnerUpUSD: 18000,
    championUSD: 30000
  },
  national_cup_semipro: {
    groupStageQualifyUSD: 1000,
    quarterFinalsWinUSD: 2000,
    semiFinalsWinUSD: 3500,
    runnerUpUSD: 5000,
    championUSD: 10000
  }
};

export function getCupPrizeMatrix(cupId: string, leagueId?: string) {
  if (TOURNAMENT_PRIZE_MATRIX[cupId]) {
    return TOURNAMENT_PRIZE_MATRIX[cupId];
  }
  if (['costarica', 'mexico', 'usa', 'argentina', 'spain'].includes(leagueId || '')) {
    return TOURNAMENT_PRIZE_MATRIX.national_cup_top;
  }
  if (['guatemala', 'honduras', 'elsalvador', 'panama', 'nicaragua', 'canada'].includes(leagueId || '')) {
    return TOURNAMENT_PRIZE_MATRIX.national_cup_mid;
  }
  return TOURNAMENT_PRIZE_MATRIX.national_cup_semipro;
}

// -----------------------------------------------------------------------------
// INITIAL TEAMS RESOLVER
// -----------------------------------------------------------------------------

export function findClubByNameOrHint(name: string): ClubProfile | undefined {
  if (!name) return undefined;
  if (findClubCache.has(name)) {
    return findClubCache.get(name);
  }

  const raw = name.trim();
  const norm = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Guard against generic placeholders, round headers, or ultra-short labels
  if (/^(grupo|ganador|perdedor|equipo|tbd|por definir|clasificado|subcampeon|campeon|llave|m\d+|jornada|fecha|matchday|partido)\b/i.test(norm)) {
    findClubCache.set(name, undefined);
    return undefined;
  }

  const normClubs = getNormalizedClubs();

  // 1. Exact ID or Name match
  const exact = normClubs.find(c => {
    return c.idLower === norm || c.nameNorm === norm || c.shortNorm === norm || c.aliasNorm === norm;
  });
  if (exact) {
    findClubCache.set(name, exact.club);
    return exact.club;
  }

  // 2. Comprehensive Alias & Keyword Mapping Dictionary
  const KEYWORD_MAP: Record<string, string> = {
    // Guatemala
    cremas: 'cremas',
    comunicaciones: 'cremas',
    albos: 'cremas',
    rojos: 'rojos',
    municipal: 'rojos',
    escarlatas: 'rojos',
    antigua: 'antigua',
    coloniales: 'antigua',
    xelaju: 'xelaju',
    chivos: 'xelaju',
    coban: 'coban',
    guastatoya: 'guastatoya',
    malacateco: 'malacateco',
    marquense: 'marquense',
    achuapa: 'achuapa',
    mixco: 'mixco',
    xinabajul: 'xinabajul',
    zacapa: 'zacapa',

    // Costa Rica
    saprissa: 'saprissa',
    morados: 'saprissa',
    alajuela: 'alajuelense',
    alajuelense: 'alajuelense',
    manudos: 'alajuelense',
    heredia: 'herediano',
    herediano: 'herediano',
    florenses: 'herediano',
    cartagines: 'cartagines',
    guanacasteca: 'guanacasteca',
    sancarlos: 'san_carlos',
    liberia: 'liberia',
    puntarenas: 'puntarenas',
    perezzeledon: 'perez_zeledon',
    sportingsj: 'sporting_cr',
    santosguapiles: 'santos_guapiles',
    santaana: 'santa_ana_cr',

    // Honduras
    olimpia: 'olimpia',
    albosdelolimpo: 'olimpia',
    motagua: 'motagua',
    aguilasazules: 'motagua',
    ciclon: 'motagua',
    marathon: 'marathon',
    verdolagas: 'marathon',
    realespana: 'real_espana',
    espana: 'real_espana',
    aurinegros: 'real_espana',
    vida: 'vida',
    victoria: 'victoria',
    olancho: 'olancho',
    upnfm: 'upnfm',
    juticalpa: 'juticalpa',
    genesis: 'genesis',
    platensehn: 'platense_hn',

    // El Salvador
    alianza: 'alianza_elsalvador',
    cuscatlecos: 'alianza_elsalvador',
    fas: 'fas_santa_ana',
    santanecos: 'fas_santa_ana',
    aguila: 'aguila_san_miguel',
    sanmiguel: 'aguila_san_miguel',
    emplumados: 'aguila_san_miguel',
    firpo: 'firpo_usulutan',
    pamperos: 'firpo_usulutan',
    metapan: 'metapan',
    caleros: 'metapan',
    limeno: 'limeno',
    platensesv: 'platense_sv',
    oncedep: 'once_deportivo',
    dragon: 'dragon',
    fuertesf: 'fuerte_san_francisco',
    cacahuatique: 'cacahuatique',
    santatecla: 'santa_tecla',

    // Panamá
    tauro: 'tauro_panama',
    cai: 'cai_panama',
    independiente: 'cai_panama',
    vikingos: 'cai_panama',
    plazamador: 'plaza_amador',
    sanfrancisco: 'san_francisco_panama',
    monjes: 'san_francisco_panama',
    arabeunido: 'arabe_unido',
    sportingsm: 'sporting_sm',
    alianzapa: 'alianza_panama',
    herrera: 'herrera',
    universitario: 'universitario_pa',
    potros: 'potros_del_este',
    umecit: 'umecit',
    veraguas: 'veraguas',

    // Nicaragua
    realesteli: 'real_esteli',
    esteli: 'real_esteli',
    trendelnorte: 'real_esteli',
    diriangen: 'diriangen',
    caciques: 'diriangen',
    managua: 'managua_fc',
    leonesazules: 'managua_fc',
    sebaco: 'sebaco',
    ferretti: 'ferretti',
    ocotal: 'ocotal',
    unan: 'unan_managua',
    jalapa: 'jalapa',
    matagalpa: 'matagalpa',

    // México
    america: 'club_america',
    aguilascapitalinas: 'club_america',
    monterrey: 'monterrey_rayados',
    rayados: 'monterrey_rayados',
    tigres: 'tigres_uanl',
    chivas: 'guadalajara_chivas',
    cruzazul: 'cruz_azul',
    pumas: 'pumas_unam',
    toluca: 'toluca_diablos',
    pachuca: 'pachuca_tuzos',
    santoslaguna: 'santos_laguna',
    leon: 'leon_esmeraldas',
    atlas: 'atlas_rojinegros',
    tijuana: 'tijuana_xolos',
    puebla: 'puebla_camoteros',
    necaxa: 'necaxa_rayos',
    mazatlan: 'mazatlan_canoneros',
    juarez: 'juarez_bravos',
    queretaro: 'queretaro_gallos',
    sanluis: 'atletico_san_luis',

    // USA
    intermiami: 'inter_miami_cf',
    miami: 'inter_miami_cf',
    flamingos: 'inter_miami_cf',
    lafc: 'lafc_black_gold',
    galaxy: 'la_galaxy_galaxicos',
    columbus: 'columbus_crew',
    seattle: 'seattle_sounders',
    cincinnati: 'fc_cincinnati_naranjas',
    atlanta: 'atlanta_united_cinco',
    philadelphia: 'philadelphia_union',
    nycfc: 'new_york_city_fc',
    redbulls: 'new_york_red_bulls',

    // Argentina
    river: 'river_plate',
    riverplate: 'river_plate',
    boca: 'boca_juniors',
    bocajuniors: 'boca_juniors',
    racing: 'racing_club',
    independiente_arg: 'independiente_avellaneda',
    sanlorenzo: 'san_lorenzo',

    // España
    realmadrid: 'madrid_blancos',
    madrid: 'madrid_blancos',
    barcelona: 'barcelona_blaugrana',
    barca: 'barcelona_blaugrana',
    atletico: 'atletico_madrid',
    sevilla: 'sevilla_fc'
  };

  const stripped = norm.replace(/[^a-z0-9]/g, '');
  if (stripped.length >= 3) {
    for (const [kw, targetId] of Object.entries(KEYWORD_MAP)) {
      if (stripped === kw || (stripped.length >= 4 && kw === stripped) || (kw.length >= 4 && stripped.includes(kw))) {
        const found = normClubs.find(c => c.idLower === targetId);
        if (found) {
          findClubCache.set(name, found.club);
          return found.club;
        }
      }
    }
  }

  // 3. Substring & Token Overlap Search (only for names >= 4 chars)
  if (norm.length >= 4) {
    const tokenMatch = normClubs.find(c => {
      const cNorm = c.nameNorm;
      const cRef = c.refNorm;
      return (cNorm.length >= 4 && norm === cNorm) || (cNorm.length >= 5 && (cNorm.includes(norm) || norm.includes(cNorm))) || (cRef.length >= 4 && (cRef.includes(norm) || norm.includes(cRef)));
    });
    if (tokenMatch) {
      findClubCache.set(name, tokenMatch.club);
      return tokenMatch.club;
    }
  }

  // 4. Return synthetic ClubProfile preserving authentic identity
  const initials = raw.split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase() || 'CLB';
  const syntheticClub = {
    id: `synthetic_${stripped.slice(0, 16)}`,
    leagueId: 'international',
    leagueName: 'Competición Internacional',
    confederationId: 'concacaf' as const,
    name: raw,
    realReferenceHint: raw,
    alias: raw,
    shortName: initials,
    country: 'Internacional',
    countryFlag: '🌎',
    department: '',
    city: '',
    stadium: `Estadio ${raw}`,
    stadiumCapacity: '25,000 espectadores',
    budgetFormatted: '$ 450,000',
    wageBudgetFormatted: '$ 25,000 / mes',
    primaryColor: '#2563eb',
    secondaryColor: '#1e293b',
    rating: 64,
    titles: 5,
    leaguePoints: 0,
    leaguePlayed: 0,
    goalDiff: 0,
    players: []
  };

  findClubCache.set(name, syntheticClub);
  return syntheticClub;
}

// -----------------------------------------------------------------------------
// INITIAL TOURNAMENT FACTORY (FROM 0 WITH OFFICIAL FULL LOGISTICS)
// -----------------------------------------------------------------------------

export function buildInitialCupTournamentState(
  cupId: string,
  gameSeed: number = 0
): DynamicCupTournamentState {
  const isNational = cupId.startsWith('copa_') && !['copa_centroamericana', 'copa_libertadores', 'copa_sudamericana'].includes(cupId);
  const natCup = ALL_NATIONAL_CUPS.find(c => c.id === cupId);
  const intCup = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === cupId);

  const name = natCup ? natCup.name : (intCup ? intCup.name : 'Torneo de Copa');
  const leagueId = natCup?.leagueId;
  const confederationId = natCup?.confederationId || intCup?.confederationId || 'concacaf';

  let initialGroups: CompetitionGroup[] = [];
  let initialBracket: CupBracketRound[] = [];
  let initialPlayInBracket: CupBracketRound[] | undefined = undefined;
  let initialFixtures: CompetitionFixtureMatch[] = [];

  // =========================================================================
  // 1. COPA CENTROAMERICANA (Módulo Oficial en src/competitions/Internacionales/Concacaf/CopaCentroamericana)
  // =========================================================================
  if (cupId === 'copa_centroamericana') {
    return buildCopaCentroamericanaInitialState(gameSeed);
  }

  // =========================================================================
  // 2. CONCACAF CHAMPIONS CUP (16 Clubes en Octavos, Cuartos, Semis, Final)
  // =========================================================================
  else if (cupId === 'concacaf_champions_cup') {
    // Try to load qualified teams from Copa Centroamericana dynamically
    const ccaState = getSingleCupStateFromStorage('copa_centroamericana', gameSeed);
    let ccaQualified: string[] = [];
    if (ccaState && ccaState.qualifiedToNextCup && ccaState.qualifiedToNextCup.length > 0) {
      ccaQualified = ccaState.qualifiedToNextCup;
    }

    const c1 = ccaQualified[0] || 'Liga Deportiva Manudos';
    const c2 = ccaQualified[1] || 'C.S. Florenses de Heredia';
    const c3 = ccaQualified[2] || 'C.D. Cremas Capital';
    const c4 = ccaQualified[3] || 'C.D. Albos del Olimpo';
    const c5 = ccaQualified[4] || 'Real Estelí F.C. Tren del Norte';
    const c6 = ccaQualified[5] || 'S.D. Morados del Valle';

    // 5 BYES
    const byes = [
      { name: c1, flag: '🌎' }, // Champion of CCA
      { name: 'Columbus Crew', flag: '🇺🇸' },
      { name: 'Inter Miami C.F.', flag: '🇺🇸' },
      { name: 'Águilas Capitalinas F.C.', flag: '🇲🇽' },
      { name: 'Cavalier F.C.', flag: '🇯🇲' }
    ];
    // Find proper flags for byes if in db
    byes.forEach(b => {
      const club = ALL_DATABASE_CLUBS.find(c => c.name.toLowerCase() === b.name.toLowerCase() || c.shortName.toLowerCase() === b.name.toLowerCase());
      if (club) b.flag = club.countryFlag;
    });

    // 22 Primera Ronda Teams
    const r1Teams = [
      { name: 'Tigres Universitarios F.C.', flag: '🇲🇽' },
      { name: 'Rayados Regios F.C.', flag: '🇲🇽' },
      { name: 'Pachuca Tuzos', flag: '🇲🇽' },
      { name: 'Chivas de Jalisco', flag: '🇲🇽' },
      { name: 'Diablos de Toluca', flag: '🇲🇽' },
      { name: 'LAFC', flag: '🇺🇸' },
      { name: 'F.C. Cincinnati', flag: '🇺🇸' },
      { name: 'Houston Dynamo', flag: '🇺🇸' },
      { name: 'Orlando City', flag: '🇺🇸' },
      { name: 'New England Revs', flag: '🇺🇸' },
      { name: 'St. Louis City', flag: '🇺🇸' },
      { name: 'Vancouver Whitecaps', flag: '🇨🇦' },
      { name: 'Cavalry F.C.', flag: '🇨🇦' },
      { name: 'Robinhood', flag: '🇸🇷' },
      { name: 'Moca F.C.', flag: '🇩🇴' },
      { name: c2, flag: '🌎' },
      { name: c3, flag: '🌎' },
      { name: c4, flag: '🌎' },
      { name: c5, flag: '🌎' },
      { name: c6, flag: '🌎' },
      { name: 'Cruz Celeste Capital F.C.', flag: '🇲🇽' },
      { name: 'Nashville S.C.', flag: '🇺🇸' }
    ];
    r1Teams.forEach(t => {
      const club = ALL_DATABASE_CLUBS.find(c => c.name.toLowerCase() === t.name.toLowerCase() || c.shortName.toLowerCase() === t.name.toLowerCase());
      if (club) t.flag = club.countryFlag;
    });

    initialBracket = [
      {
        name: 'Primera Ronda',
        matches: [
          { id: 'ccc_pr1', homeTeamName: r1Teams[0].name, homeTeamFlag: r1Teams[0].flag, awayTeamName: r1Teams[11].name, awayTeamFlag: r1Teams[11].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr2', homeTeamName: r1Teams[1].name, homeTeamFlag: r1Teams[1].flag, awayTeamName: r1Teams[12].name, awayTeamFlag: r1Teams[12].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr3', homeTeamName: r1Teams[2].name, homeTeamFlag: r1Teams[2].flag, awayTeamName: r1Teams[13].name, awayTeamFlag: r1Teams[13].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr4', homeTeamName: r1Teams[3].name, homeTeamFlag: r1Teams[3].flag, awayTeamName: r1Teams[14].name, awayTeamFlag: r1Teams[14].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr5', homeTeamName: r1Teams[4].name, homeTeamFlag: r1Teams[4].flag, awayTeamName: r1Teams[15].name, awayTeamFlag: r1Teams[15].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr6', homeTeamName: r1Teams[5].name, homeTeamFlag: r1Teams[5].flag, awayTeamName: r1Teams[16].name, awayTeamFlag: r1Teams[16].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr7', homeTeamName: r1Teams[6].name, homeTeamFlag: r1Teams[6].flag, awayTeamName: r1Teams[17].name, awayTeamFlag: r1Teams[17].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr8', homeTeamName: r1Teams[7].name, homeTeamFlag: r1Teams[7].flag, awayTeamName: r1Teams[18].name, awayTeamFlag: r1Teams[18].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr9', homeTeamName: r1Teams[8].name, homeTeamFlag: r1Teams[8].flag, awayTeamName: r1Teams[19].name, awayTeamFlag: r1Teams[19].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr10', homeTeamName: r1Teams[9].name, homeTeamFlag: r1Teams[9].flag, awayTeamName: r1Teams[20].name, awayTeamFlag: r1Teams[20].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr11', homeTeamName: r1Teams[10].name, homeTeamFlag: r1Teams[10].flag, awayTeamName: r1Teams[21].name, awayTeamFlag: r1Teams[21].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Octavos de Final',
        matches: [
          { id: 'ccc_of1', homeTeamName: byes[0].name, homeTeamFlag: byes[0].flag, awayTeamName: 'Ganador Llave 1', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of2', homeTeamName: byes[1].name, homeTeamFlag: byes[1].flag, awayTeamName: 'Ganador Llave 2', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of3', homeTeamName: byes[2].name, homeTeamFlag: byes[2].flag, awayTeamName: 'Ganador Llave 3', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of4', homeTeamName: byes[3].name, homeTeamFlag: byes[3].flag, awayTeamName: 'Ganador Llave 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of5', homeTeamName: byes[4].name, homeTeamFlag: byes[4].flag, awayTeamName: 'Ganador Llave 5', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of6', homeTeamName: 'Ganador Llave 6', awayTeamName: 'Ganador Llave 7', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of7', homeTeamName: 'Ganador Llave 8', awayTeamName: 'Ganador Llave 9', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of8', homeTeamName: 'Ganador Llave 10', awayTeamName: 'Ganador Llave 11', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'ccc_qf1', homeTeamName: 'Ganador Octavos 1', awayTeamName: 'Ganador Octavos 2', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf2', homeTeamName: 'Ganador Octavos 3', awayTeamName: 'Ganador Octavos 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf3', homeTeamName: 'Ganador Octavos 5', awayTeamName: 'Ganador Octavos 6', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf4', homeTeamName: 'Ganador Octavos 7', awayTeamName: 'Ganador Octavos 8', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Semifinales',
        matches: [
          { id: 'ccc_sf1', homeTeamName: 'Ganador Cuartos 1', awayTeamName: 'Ganador Cuartos 2', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_sf2', homeTeamName: 'Ganador Cuartos 3', awayTeamName: 'Ganador Cuartos 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Concacaf (Sede Única)',
        matches: [
          { id: 'ccc_fn1', homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Partido Único • Boleto al Mundial de Clubes FIFA' }
        ]
      }
    ];

    // Initialize all as fixtures
    initialBracket.forEach((bRound, idx) => {
      let phaseIda = bRound.name + ' (Ida)';
      let phaseVta = bRound.name + ' (Vuelta)';
      let isSingle = bRound.matches[0].legInfo.includes('Único');
      if (isSingle) {
        phaseIda = bRound.name;
      }
      
      bRound.matches.forEach(m => {
        initialFixtures.push({
          id: `fx_${m.id}_ida`,
          phase: phaseIda,
          date: 'TBD',
          homeTeamName: m.awayTeamName,
          homeTeamFlag: m.awayTeamFlag || '🌎',
          awayTeamName: m.homeTeamName,
          awayTeamFlag: m.homeTeamFlag || '🌎',
          status: 'SCHEDULED'
        });
        if (!isSingle) {
          initialFixtures.push({
            id: `fx_${m.id}_vta`,
            phase: phaseVta,
            date: 'TBD',
            homeTeamName: m.homeTeamName,
            homeTeamFlag: m.homeTeamFlag || '🌎',
            awayTeamName: m.awayTeamName,
            awayTeamFlag: m.awayTeamFlag || '🌎',
            status: 'SCHEDULED'
          });
        }
      });
    });
  }
  else if (cupId === 'leagues_cup') {
    const northGroups = [
      { name: 'Grupo Este 1', teams: [{ teamName: 'Inter Miami Garzas', teamFlag: '🇺🇸' }, { teamName: 'Puebla Camoteros', teamFlag: '🇲🇽' }, { teamName: 'Tigres Universitarios', teamFlag: '🇲🇽' }] },
      { name: 'Grupo Este 2', teams: [{ teamName: 'Columbus Crew', teamFlag: '🇺🇸' }, { teamName: 'América Águilas', teamFlag: '🇲🇽' }, { teamName: 'Atlas Rojinegros', teamFlag: '🇲🇽' }] },
      { name: 'Grupo Oeste 1', teams: [{ teamName: 'LAFC Angelinos', teamFlag: '🇺🇸' }, { teamName: 'Monterrey Rayados', teamFlag: '🇲🇽' }, { teamName: 'Tijuana Xolos', teamFlag: '🇲🇽' }] },
      { name: 'Grupo Oeste 2', teams: [{ teamName: 'Seattle Sounders', teamFlag: '🇺🇸' }, { teamName: 'Cruz Azul Cementeros', teamFlag: '🇲🇽' }, { teamName: 'Necaxa Rayos', teamFlag: '🇲🇽' }] }
    ];

    initialGroups = northGroups.map(g => ({
      name: g.name,
      teams: g.teams.map((t, idx) => ({
        pos: idx + 1,
        teamName: t.teamName,
        teamFlag: t.teamFlag,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
        status: 'PLAYIN',
        form: []
      }))
    }));

    initialGroups.forEach((g, gIdx) => {
      const teams = g.teams;
      initialFixtures.push({
        id: `lc_fx_g${gIdx}_1`,
        phase: `${g.name} • Jornada 1`,
        date: 'Jue 13 Ago 2026',
        homeTeamName: teams[0].teamName,
        homeTeamFlag: teams[0].teamFlag,
        awayTeamName: teams[1].teamName,
        awayTeamFlag: teams[1].teamFlag,
        stadium: 'Estadio MLS',
        status: 'SCHEDULED'
      });
      initialFixtures.push({
        id: `lc_fx_g${gIdx}_2`,
        phase: `${g.name} • Jornada 2`,
        date: 'Jue 20 Ago 2026',
        homeTeamName: teams[2].teamName,
        homeTeamFlag: teams[2].teamFlag,
        awayTeamName: teams[0].teamName,
        awayTeamFlag: teams[0].teamFlag,
        stadium: 'Estadio MLS',
        status: 'SCHEDULED'
      });
      initialFixtures.push({
        id: `lc_fx_g${gIdx}_3`,
        phase: `${g.name} • Jornada 3`,
        date: 'Jue 27 Ago 2026',
        homeTeamName: teams[1].teamName,
        homeTeamFlag: teams[1].teamFlag,
        awayTeamName: teams[2].teamName,
        awayTeamFlag: teams[2].teamFlag,
        stadium: 'Estadio MLS',
        status: 'SCHEDULED'
      });
    });

    initialBracket = [
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'lc_qf1', homeTeamName: '1º Grupo Este 1', awayTeamName: '2º Grupo Este 2', status: 'SCHEDULED', legInfo: 'Partido Único' },
          { id: 'lc_qf2', homeTeamName: '1º Grupo Este 2', awayTeamName: '2º Grupo Este 1', status: 'SCHEDULED', legInfo: 'Partido Único' },
          { id: 'lc_qf3', homeTeamName: '1º Grupo Oeste 1', awayTeamName: '2º Grupo Oeste 2', status: 'SCHEDULED', legInfo: 'Partido Único' },
          { id: 'lc_qf4', homeTeamName: '1º Grupo Oeste 2', awayTeamName: '2º Grupo Oeste 1', status: 'SCHEDULED', legInfo: 'Partido Único' }
        ]
      },
      {
        name: 'Semifinales',
        matches: [
          { id: 'lc_sf1', homeTeamName: 'Ganador Cuartos 1', awayTeamName: 'Ganador Cuartos 3', status: 'SCHEDULED', legInfo: 'Partido Único' },
          { id: 'lc_sf2', homeTeamName: 'Ganador Cuartos 2', awayTeamName: 'Ganador Cuartos 4', status: 'SCHEDULED', legInfo: 'Partido Único' }
        ]
      },
      {
        name: 'Gran Final Leagues Cup',
        matches: [
          { id: 'lc_fn1', homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Gran Final' }
        ]
      }
    ];
  }

  // =========================================================================
  // 4. COPA LIBERTADORES (CONMEBOL: 8 Grupos de 4, Octavos, Cuartos, Semis, Final)
  // =========================================================================
  else if (cupId === 'copa_libertadores') {
    const libGroups = [
      { name: 'Grupo A', teams: [{ teamName: 'River Plate Millonarios', teamFlag: '🇦🇷' }, { teamName: 'Flamengo Mengão', teamFlag: '🇧🇷' }, { teamName: 'Nacional Decano', teamFlag: '🇺🇾' }, { teamName: 'Colo Colo Albo', teamFlag: '🇨🇱' }] },
      { name: 'Grupo B', teams: [{ teamName: 'Boca Juniors Xeneizes', teamFlag: '🇦🇷' }, { teamName: 'Palmeiras Verdão', teamFlag: '🇧🇷' }, { teamName: 'Peñarol Carbonero', teamFlag: '🇺🇾' }, { teamName: 'Bolívar Celeste', teamFlag: '🇧🇴' }] },
      { name: 'Grupo C', teams: [{ teamName: 'Racing Club Academia', teamFlag: '🇦🇷' }, { teamName: 'Fluminense Tricolor', teamFlag: '🇧🇷' }, { teamName: 'LDU Quito Universitarios', teamFlag: '🇪🇨' }, { teamName: 'Alianza Lima Íntimos', teamFlag: '🇵🇪' }] },
      { name: 'Grupo D', teams: [{ teamName: 'Independiente Diablos', teamFlag: '🇦🇷' }, { teamName: 'São Paulo Tricolor', teamFlag: '🇧🇷' }, { teamName: 'Millonarios Embajadores', teamFlag: '🇨🇴' }, { teamName: 'Olimpia Franjeado', teamFlag: '🇵🇾' }] }
    ];

    initialGroups = libGroups.map(g => ({
      name: g.name,
      teams: g.teams.map((t, idx) => ({
        pos: idx + 1,
        teamName: t.teamName,
        teamFlag: t.teamFlag,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
        status: 'PLAYIN',
        form: []
      }))
    }));

    initialGroups.forEach((g, gIdx) => {
      const teams = g.teams;
      initialFixtures.push({ id: `lib_fx_g${gIdx}_1`, phase: `${g.name} • Fecha 1`, date: 'Jue 20 Ago 2026', homeTeamName: teams[0].teamName, homeTeamFlag: teams[0].teamFlag, awayTeamName: teams[1].teamName, awayTeamFlag: teams[1].teamFlag, stadium: 'Estadio Local', status: 'SCHEDULED' });
      initialFixtures.push({ id: `lib_fx_g${gIdx}_2`, phase: `${g.name} • Fecha 1`, date: 'Jue 20 Ago 2026', homeTeamName: teams[2].teamName, homeTeamFlag: teams[2].teamFlag, awayTeamName: teams[3].teamName, awayTeamFlag: teams[3].teamFlag, stadium: 'Estadio Local', status: 'SCHEDULED' });
      initialFixtures.push({ id: `lib_fx_g${gIdx}_3`, phase: `${g.name} • Fecha 2`, date: 'Jue 10 Sep 2026', homeTeamName: teams[0].teamName, homeTeamFlag: teams[0].teamFlag, awayTeamName: teams[2].teamName, awayTeamFlag: teams[2].teamFlag, stadium: 'Estadio Local', status: 'SCHEDULED' });
      initialFixtures.push({ id: `lib_fx_g${gIdx}_4`, phase: `${g.name} • Fecha 2`, date: 'Jue 10 Sep 2026', homeTeamName: teams[1].teamName, homeTeamFlag: teams[1].teamFlag, awayTeamName: teams[3].teamName, awayTeamFlag: teams[3].teamFlag, stadium: 'Estadio Local', status: 'SCHEDULED' });
    });

    initialBracket = [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'lib_qf1', homeTeamName: '1º Grupo A', awayTeamName: '2º Grupo B', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_qf2', homeTeamName: '1º Grupo B', awayTeamName: '2º Grupo A', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_qf3', homeTeamName: '1º Grupo C', awayTeamName: '2º Grupo D', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_qf4', homeTeamName: '1º Grupo D', awayTeamName: '2º Grupo C', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Semifinales (Ida y Vuelta)',
        matches: [
          { id: 'lib_sf1', homeTeamName: 'Ganador Cuartos 1', awayTeamName: 'Ganador Cuartos 3', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_sf2', homeTeamName: 'Ganador Cuartos 2', awayTeamName: 'Ganador Cuartos 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final de la Gloria Eterna',
        matches: [
          { id: 'lib_fn1', homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Sede Única Continental' }
        ]
      }
    ];
  }

  // =========================================================================
  // 5. UEFA CHAMPIONS LEAGUE (UEFA: 4 Grupos de 4, Cuartos, Semis, Final)
  // =========================================================================
  else if (cupId === 'uefa_champions_league') {
    const uefaGroups = [
      { name: 'Grupo A', teams: [{ teamName: 'Real Madrid Merengues', teamFlag: '🇪🇸' }, { teamName: 'Manchester City Citizens', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' }, { teamName: 'Juventus Turín', teamFlag: '🇮🇹' }, { teamName: 'Borussia Dortmund', teamFlag: '🇩🇪' }] },
      { name: 'Grupo B', teams: [{ teamName: 'Barcelona Blaugranas', teamFlag: '🇪🇸' }, { teamName: 'Bayern Múnich Bávaros', teamFlag: '🇩🇪' }, { teamName: 'Arsenal Gunners', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' }, { teamName: 'Paris Saint-Germain', teamFlag: '🇫🇷' }] },
      { name: 'Grupo C', teams: [{ teamName: 'Atlético Madrid Colchoneros', teamFlag: '🇪🇸' }, { teamName: 'Liverpool Reds', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' }, { teamName: 'Inter Milán Nerazzurri', teamFlag: '🇮🇹' }, { teamName: 'Benfica Águilas', teamFlag: '🇵🇹' }] },
      { name: 'Grupo D', teams: [{ teamName: 'Sevilla Palanganas', teamFlag: '🇪🇸' }, { teamName: 'Chelsea Blues', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' }, { teamName: 'AC Milan Rossoneri', teamFlag: '🇮🇹' }, { teamName: 'Ajax Ámsterdam', teamFlag: '🇳🇱' }] }
    ];

    initialGroups = uefaGroups.map(g => ({
      name: g.name,
      teams: g.teams.map((t, idx) => ({
        pos: idx + 1,
        teamName: t.teamName,
        teamFlag: t.teamFlag,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
        status: 'PLAYIN',
        form: []
      }))
    }));

    initialGroups.forEach((g, gIdx) => {
      const teams = g.teams;
      initialFixtures.push({ id: `ucl_fx_g${gIdx}_1`, phase: `${g.name} • Matchday 1`, date: 'Mié 16 Sep 2026', homeTeamName: teams[0].teamName, homeTeamFlag: teams[0].teamFlag, awayTeamName: teams[1].teamName, awayTeamFlag: teams[1].teamFlag, stadium: 'Estadio UEFA', status: 'SCHEDULED' });
      initialFixtures.push({ id: `ucl_fx_g${gIdx}_2`, phase: `${g.name} • Matchday 1`, date: 'Mié 16 Sep 2026', homeTeamName: teams[2].teamName, homeTeamFlag: teams[2].teamFlag, awayTeamName: teams[3].teamName, awayTeamFlag: teams[3].teamFlag, stadium: 'Estadio UEFA', status: 'SCHEDULED' });
      initialFixtures.push({ id: `ucl_fx_g${gIdx}_3`, phase: `${g.name} • Matchday 2`, date: 'Mié 30 Sep 2026', homeTeamName: teams[0].teamName, homeTeamFlag: teams[0].teamFlag, awayTeamName: teams[2].teamName, awayTeamFlag: teams[2].teamFlag, stadium: 'Estadio UEFA', status: 'SCHEDULED' });
      initialFixtures.push({ id: `ucl_fx_g${gIdx}_4`, phase: `${g.name} • Matchday 2`, date: 'Mié 30 Sep 2026', homeTeamName: teams[1].teamName, homeTeamFlag: teams[1].teamFlag, awayTeamName: teams[3].teamName, awayTeamFlag: teams[3].teamFlag, stadium: 'Estadio UEFA', status: 'SCHEDULED' });
    });

    initialBracket = [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'ucl_qf1', homeTeamName: '1º Grupo A', awayTeamName: '2º Grupo B', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_qf2', homeTeamName: '1º Grupo B', awayTeamName: '2º Grupo A', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_qf3', homeTeamName: '1º Grupo C', awayTeamName: '2º Grupo D', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_qf4', homeTeamName: '1º Grupo D', awayTeamName: '2º Grupo C', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Semifinales (Ida y Vuelta)',
        matches: [
          { id: 'ucl_sf1', homeTeamName: 'Ganador Cuartos 1', awayTeamName: 'Ganador Cuartos 3', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_sf2', homeTeamName: 'Ganador Cuartos 2', awayTeamName: 'Ganador Cuartos 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final de la UEFA Champions League',
        matches: [
          { id: 'ucl_fn1', homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Sede Neutral Europea' }
        ]
      }
    ];
  }

  // =========================================================================
  // 6. COPAS DOMÉSTICAS / NACIONALES
  // =========================================================================
  else {
    const clubsInLeague = ALL_DATABASE_CLUBS.filter(c => c.leagueId === leagueId);
    const clubsToUse = clubsInLeague.length >= 4 ? clubsInLeague : ALL_DATABASE_CLUBS.slice(0, 8);
    
    // Seeded shuffle for national cup bracket
    const cupRng = createPRNG(hashString(`${cupId}_${gameSeed}`));
    const shuffledCupClubs = [...clubsToUse];
    for (let i = shuffledCupClubs.length - 1; i > 0; i--) {
      const j = Math.floor(cupRng() * (i + 1));
      [shuffledCupClubs[i], shuffledCupClubs[j]] = [shuffledCupClubs[j], shuffledCupClubs[i]];
    }

    // Determine target power-of-2 size: 16, 8, or 4
    let targetSize = 16;
    if (shuffledCupClubs.length < 8) {
      targetSize = 4;
    } else if (shuffledCupClubs.length < 16) {
      targetSize = 8;
    } else {
      targetSize = 16;
    }

    const finalClubs = shuffledCupClubs.slice(0, targetSize);
    const numFirstRoundMatches = targetSize / 2;

    if (targetSize === 16) {
      const octavosMatches: CupBracketMatch[] = [];
      for (let i = 0; i < numFirstRoundMatches; i++) {
        const home = finalClubs[i];
        const away = finalClubs[finalClubs.length - 1 - i];
        if (home && away) {
          octavosMatches.push({
            id: `nat_cup_${cupId}_of_${i + 1}`,
            homeTeamName: home.name,
            homeTeamFlag: home.countryFlag,
            awayTeamName: away.name,
            awayTeamFlag: away.countryFlag,
            status: 'SCHEDULED',
            legInfo: 'Eliminatoria Directa'
          });

          initialFixtures.push({
            id: `fx_nat_${cupId}_of_${i + 1}`,
            phase: 'Octavos de Final',
            date: 'Mié 09 Sep 2026',
            homeTeamName: home.name,
            homeTeamFlag: home.countryFlag,
            awayTeamName: away.name,
            awayTeamFlag: away.countryFlag,
            stadium: home.stadium,
            status: 'SCHEDULED',
            legInfo: 'Eliminación Directa'
          });
        }
      }

      initialBracket = [
        {
          name: 'Octavos de Final',
          matches: octavosMatches
        },
        {
          name: 'Cuartos de Final',
          matches: [
            { id: `nat_cup_${cupId}_qf_1`, homeTeamName: 'Ganador Llave 1', awayTeamName: 'Ganador Llave 2', status: 'SCHEDULED', legInfo: 'Partido Único' },
            { id: `nat_cup_${cupId}_qf_2`, homeTeamName: 'Ganador Llave 3', awayTeamName: 'Ganador Llave 4', status: 'SCHEDULED', legInfo: 'Partido Único' },
            { id: `nat_cup_${cupId}_qf_3`, homeTeamName: 'Ganador Llave 5', awayTeamName: 'Ganador Llave 6', status: 'SCHEDULED', legInfo: 'Partido Único' },
            { id: `nat_cup_${cupId}_qf_4`, homeTeamName: 'Ganador Llave 7', awayTeamName: 'Ganador Llave 8', status: 'SCHEDULED', legInfo: 'Partido Único' }
          ]
        },
        {
          name: 'Semifinales',
          matches: [
            { id: `nat_cup_${cupId}_sf_1`, homeTeamName: 'Ganador Cuartos 1', awayTeamName: 'Ganador Cuartos 2', status: 'SCHEDULED', legInfo: 'Partido Único' },
            { id: `nat_cup_${cupId}_sf_2`, homeTeamName: 'Ganador Cuartos 3', awayTeamName: 'Ganador Cuartos 4', status: 'SCHEDULED', legInfo: 'Partido Único' }
          ]
        },
        {
          name: 'Gran Final de Copa Nacional',
          matches: [
            { id: `nat_cup_${cupId}_fn_1`, homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Gran Final' }
          ]
        }
      ];
    } else if (targetSize === 8) {
      const qfMatches: CupBracketMatch[] = [];
      for (let i = 0; i < numFirstRoundMatches; i++) {
        const home = finalClubs[i];
        const away = finalClubs[finalClubs.length - 1 - i];
        if (home && away) {
          qfMatches.push({
            id: `nat_cup_${cupId}_qf_${i + 1}`,
            homeTeamName: home.name,
            homeTeamFlag: home.countryFlag,
            awayTeamName: away.name,
            awayTeamFlag: away.countryFlag,
            status: 'SCHEDULED',
            legInfo: 'Partido Único'
          });

          initialFixtures.push({
            id: `fx_nat_${cupId}_qf_${i + 1}`,
            phase: 'Cuartos de Final',
            date: 'Mié 23 Sep 2026',
            homeTeamName: home.name,
            homeTeamFlag: home.countryFlag,
            awayTeamName: away.name,
            awayTeamFlag: away.countryFlag,
            stadium: home.stadium,
            status: 'SCHEDULED',
            legInfo: 'Partido Único'
          });
        }
      }

      initialBracket = [
        {
          name: 'Cuartos de Final',
          matches: qfMatches
        },
        {
          name: 'Semifinales',
          matches: [
            { id: `nat_cup_${cupId}_sf_1`, homeTeamName: 'Ganador Llave 1', awayTeamName: 'Ganador Llave 2', status: 'SCHEDULED', legInfo: 'Partido Único' },
            { id: `nat_cup_${cupId}_sf_2`, homeTeamName: 'Ganador Llave 3', awayTeamName: 'Ganador Llave 4', status: 'SCHEDULED', legInfo: 'Partido Único' }
          ]
        },
        {
          name: 'Gran Final de Copa Nacional',
          matches: [
            { id: `nat_cup_${cupId}_fn_1`, homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Gran Final' }
          ]
        }
      ];
    } else {
      const sfMatches: CupBracketMatch[] = [];
      for (let i = 0; i < numFirstRoundMatches; i++) {
        const home = finalClubs[i];
        const away = finalClubs[finalClubs.length - 1 - i];
        if (home && away) {
          sfMatches.push({
            id: `nat_cup_${cupId}_sf_${i + 1}`,
            homeTeamName: home.name,
            homeTeamFlag: home.countryFlag,
            awayTeamName: away.name,
            awayTeamFlag: away.countryFlag,
            status: 'SCHEDULED',
            legInfo: 'Partido Único'
          });

          initialFixtures.push({
            id: `fx_nat_${cupId}_sf_${i + 1}`,
            phase: 'Semifinales',
            date: 'Mié 07 Oct 2026',
            homeTeamName: home.name,
            homeTeamFlag: home.countryFlag,
            awayTeamName: away.name,
            awayTeamFlag: away.countryFlag,
            stadium: home.stadium,
            status: 'SCHEDULED',
            legInfo: 'Partido Único'
          });
        }
      }

      initialBracket = [
        {
          name: 'Semifinales',
          matches: sfMatches
        },
        {
          name: 'Gran Final de Copa Nacional',
          matches: [
            { id: `nat_cup_${cupId}_fn_1`, homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Gran Final' }
          ]
        }
      ];
    }
  }

  const historical = natCup?.historicalChampions || intCup?.historicalChampions || [
    { year: 2025, champion: 'Campeón 2025', championFlag: '🏆', runnerUp: 'Subcampeón 2025', runnerUpFlag: '🥈', score: '2-1', notes: 'Edición oficial' },
    { year: 2024, champion: 'Campeón 2024', championFlag: '🏆', runnerUp: 'Subcampeón 2024', runnerUpFlag: '🥈', score: '3-0', notes: 'Edición oficial' }
  ];

  return {
    id: cupId,
    name,
    isNational,
    leagueId,
    confederationId,
    currentPhaseIndex: 0,
    currentPhaseName: initialGroups.length > 0 ? 'Fase de Grupos • Jornada 1' : initialBracket[0]?.name || 'Primera Ronda',
    isCompleted: false,
    groups: initialGroups,
    bracket: initialBracket,
    playInBracket: initialPlayInBracket,
    fixtureMatches: initialFixtures,
    topScorers: [],
    historicalChampions: historical,
    awardedUserPrizes: []
  };
}

// -----------------------------------------------------------------------------
// SAVE & RETRIEVAL ENGINE FOR CUP TOURNAMENTS
// -----------------------------------------------------------------------------

const STORAGE_KEY_PREFIX = 'cm_cup_tournaments_state_';
const inProgressBuildingCup: Record<string, boolean> = {};

export function getSingleCupStateFromStorage(cupId: string, gameSeed: number = 0): DynamicCupTournamentState {
  if (stateMemoryCache[cupId]) {
    return stateMemoryCache[cupId];
  }

  if (inProgressBuildingCup[cupId]) {
    return {
      id: cupId,
      name: 'Torneo de Copa',
      isNational: false,
      confederationId: 'concacaf',
      currentPhaseIndex: 0,
      currentPhaseName: 'Fase de Grupos',
      isCompleted: false,
      groups: [],
      bracket: [],
      fixtureMatches: [],
      topScorers: [],
      historicalChampions: [],
      awardedUserPrizes: []
    };
  }

  try {
    let raw = getItemForCurrentSave(`cup_state_${cupId}`);
    if (!raw) {
      raw = getItemForCurrentSave(`${STORAGE_KEY_PREFIX}${gameSeed}_${cupId}`) ||
            getItemForCurrentSave(`${STORAGE_KEY_PREFIX}${cupId}`);
    }

    if (raw) {
      const state = JSON.parse(raw);
      
      // Auto-Repair Corrupted CCC state in Clausura early rounds
      if (cupId === 'concacaf_champions_cup') {
        const isClausura = localStorage.getItem('cm_tournament_type') === 'Clausura';
        const gameRound = parseInt(getItemForCurrentSave('game_round') || '1', 10);
        const isCorrupted = state.fixtureMatches && state.fixtureMatches.some(m => m.status === 'FINISHED');
        if (isClausura && gameRound <= 5 && isCorrupted) {
          throw new Error("CCC state corrupted from Apertura. Forcing rebuild.");
        }
      }
      
      if (state) {
        if (!state.historicalChampions) {
          const natCup = ALL_NATIONAL_CUPS.find(c => c.id === cupId);
          const intCup = ALL_INTERNATIONAL_COMPETITIONS.find(c => c.id === cupId);
          state.historicalChampions = natCup?.historicalChampions || intCup?.historicalChampions || [
            { year: 2025, champion: 'Campeón 2025', championFlag: '🏆', runnerUp: 'Subcampeón 2025', runnerUpFlag: '🥈', score: '2-1', notes: 'Edición oficial' },
            { year: 2024, champion: 'Campeón 2024', championFlag: '🏆', runnerUp: 'Subcampeón 2024', runnerUpFlag: '🥈', score: '3-0', notes: 'Edición oficial' }
          ];
        }
        if (!Array.isArray(state.awardedUserPrizes)) {
          state.awardedUserPrizes = [];
        }
        populateCupTopScorersFromCentralStats(state);
      }
      stateMemoryCache[cupId] = state;
      return state;
    }
  } catch {}

  inProgressBuildingCup[cupId] = true;
  try {
    const state = buildInitialCupTournamentState(cupId, gameSeed);
    populateCupTopScorersFromCentralStats(state);
    stateMemoryCache[cupId] = state;
    return state;
  } finally {
    inProgressBuildingCup[cupId] = false;
  }
}

export function getAllCupTournamentStates(gameSeed: number = 0): Record<string, DynamicCupTournamentState> {
  const activeCupIds = [
    'copa_centroamericana',
    'concacaf_champions_cup',
    'leagues_cup',
    'copa_libertadores',
    'uefa_champions_league',
    'copa_guatemala',
    'copa_costarica',
    'copa_honduras',
    'copa_elsalvador',
    'copa_panama',
    'copa_nicaragua',
    'copa_belize',
    'copa_mexico',
    'copa_usa',
    'copa_canada',
    'copa_argentina',
    'copa_spain'
  ];
  
  const allStates: Record<string, DynamicCupTournamentState> = {};

  activeCupIds.forEach(cupId => {
    allStates[cupId] = getCupTournamentData(cupId, gameSeed);
  });

  return allStates;
}

export function saveSingleCupTournamentState(
  cupId: string,
  state: DynamicCupTournamentState
): void {
  try {
    stateMemoryCache[cupId] = state;
    const stateCopy = { ...state };
    // Omit historicalChampions to save space
    delete (stateCopy as any).historicalChampions;
    const serialized = JSON.stringify(stateCopy);
    setItemForCurrentSave(`cup_state_${cupId}`, serialized);
  } catch {}
}

export function saveAllCupTournamentStates(
  states: Record<string, DynamicCupTournamentState>,
  _gameSeed: number = 0
) {
  try {
    Object.keys(states).forEach(cupId => {
      saveSingleCupTournamentState(cupId, states[cupId]);
    });
  } catch {}
}

export function getCupTournamentData(
  cupId: string,
  gameSeed: number = 0
): DynamicCupTournamentState {
  const state = getSingleCupStateFromStorage(cupId, gameSeed);
  const recorded = getSavedRecordedResults();
  const rawRecorded = getItemForCurrentSave('recorded_results') || '';

  if (lastSyncedRecordedResultsForCup[cupId] !== rawRecorded) {
    syncAndAdvanceCupTournamentState(state, recorded, gameSeed);
    lastSyncedRecordedResultsForCup[cupId] = rawRecorded;
    saveSingleCupTournamentState(cupId, state);
  }

  return state;
}

export function resetAllCupTournaments(gameSeed: number = 0) {
  clearCupEngineMemoryCache();
  try {
    const activeCupIds = [
      'copa_centroamericana',
      'concacaf_champions_cup',
      'leagues_cup',
      'copa_libertadores',
      'uefa_champions_league',
      'copa_guatemala',
      'copa_costarica',
      'copa_honduras',
      'copa_elsalvador',
      'copa_panama',
      'copa_nicaragua',
      'copa_belize',
      'copa_mexico',
      'copa_usa',
      'copa_canada',
      'copa_argentina',
      'copa_spain'
    ];
    
    // Preserve qualifiers before wiping
    const ccaState = getSingleCupStateFromStorage('copa_centroamericana', gameSeed);
    if (ccaState && ccaState.qualifiedToNextCup && ccaState.qualifiedToNextCup.length > 0) {
      setItemForCurrentSave('cca_qualifiers', JSON.stringify(ccaState.qualifiedToNextCup));
    }
    const lcState = getSingleCupStateFromStorage('leagues_cup', gameSeed);
    if (lcState && lcState.qualifiedToNextCup && lcState.qualifiedToNextCup.length > 0) {
      setItemForCurrentSave('lc_qualifiers', JSON.stringify(lcState.qualifiedToNextCup));
    }

    activeCupIds.forEach(cupId => {
      try {
        removeItemForCurrentSave(`cup_state_${cupId}`);
        // Also remove legacy key just in case
        const legacyKey = `cm_${gameSeed}_save_${gameSeed}_${cupId}`;
        localStorage.removeItem(legacyKey);
      } catch {}
    });
  } catch {}
}

// -----------------------------------------------------------------------------
// FUZZY TEAM AND RECORDED RESULT RESOLUTION HELPERS
// -----------------------------------------------------------------------------

export function normalizeTeamName(name: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,\-_/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSameTeam(nameA: string, nameB: string): boolean {
  if (!nameA || !nameB) return false;
  const nA = normalizeTeamName(nameA);
  const nB = normalizeTeamName(nameB);
  if (nA === nB) return true;

  const isPlaceholder = (s: string) => /^(grupo|ganador|perdedor|equipo|tbd|por definir|clasificado|subcampeon|campeon|llave|m\d+|jornada|fecha|matchday|partido)\b/i.test(s);
  if (isPlaceholder(nA) || isPlaceholder(nB)) return false;

  // Clean common prefixes
  const cleanPrefixes = (s: string) => {
    return s
      .replace(/^(c\.?d\.?|s\.?d\.?|c\.?s\.?|a\.?d\.?|f\.?c\.?|d\.?|deportivo|club deportivo|asociacion deportiva|social y deportivo)\s+/i, '')
      .replace(/\s+(f\.?c\.?|c\.?d\.?)$/i, '')
      .trim();
  };

  const cA = cleanPrefixes(nA);
  const cB = cleanPrefixes(nB);
  if (cA === cB) return true;
  if (cA.length >= 4 && cB.length >= 4 && (cA.includes(cB) || cB.includes(cA))) return true;

  // Check resolved database club ID match
  const clubA = findClubByNameOrHint(nameA);
  const clubB = findClubByNameOrHint(nameB);
  if (clubA && clubB && clubA.id === clubB.id) return true;

  return false;
}

export function findRecordedMatchResult(
  matchId: string,
  homeTeamName: string,
  awayTeamName: string,
  recordedResults: Record<string, { homeScore: number; awayScore: number }> = {}
): { homeScore: number; awayScore: number } | undefined {
  // 1. Direct match by ID
  if (recordedResults[matchId]) return recordedResults[matchId];

  // 2. Transformed key matching
  const altKey1 = matchId.replace('fx_nat_', 'nat_cup_');
  if (recordedResults[altKey1]) return recordedResults[altKey1];

  const altKey2 = matchId.replace('nat_cup_', 'fx_nat_');
  if (recordedResults[altKey2]) return recordedResults[altKey2];

  const altKey3 = matchId.replace('cca_fx_', 'inter_match_');
  if (recordedResults[altKey3]) return recordedResults[altKey3];

  const altKey4 = matchId.replace('inter_match_', 'cca_fx_');
  if (recordedResults[altKey4]) return recordedResults[altKey4];

  // 3. Check two-legged variants
  const isTargetLeg = matchId.endsWith('_ida') || matchId.endsWith('_vta');
  if (!isTargetLeg) {
    const idaKey = `${matchId}_ida`;
    const vtaKey = `${matchId}_vta`;
    const fxIdaKey = `fx_${matchId}_ida`;
    const fxVtaKey = `fx_${matchId}_vta`;

    const idaRes = recordedResults[idaKey] || recordedResults[fxIdaKey];
    const vtaRes = recordedResults[vtaKey] || recordedResults[fxVtaKey];

    if (idaRes && vtaRes) {
      return {
        homeScore: vtaRes.homeScore + idaRes.awayScore,
        awayScore: vtaRes.awayScore + idaRes.homeScore
      };
    }
  }

  // 4. Team-based matching in recordedResults keys ONLY within same cup prefix
  const matchPrefix = matchId.split('_')[0]; // e.g. 'cca', 'ccc', 'lc', 'lib', 'ucl', 'nat'
  const clubHome = findClubByNameOrHint(homeTeamName);
  const clubAway = findClubByNameOrHint(awayTeamName);
  if (clubHome && clubAway && matchPrefix) {
    const cleanName = (s: string) => s.replace(/^(c\.?d\.?|s\.?d\.?|f\.?c\.?|club|deportivo|real|atlético)\s+/i, '').trim();
    const hNorm = cleanName(normalizeTeamName(homeTeamName));
    const aNorm = cleanName(normalizeTeamName(awayTeamName));

    for (const key of Object.keys(recordedResults)) {
      if (!isTargetLeg && (key.endsWith('_ida') || key.endsWith('_vta'))) {
        continue;
      }
      if (key.startsWith(matchPrefix) || key.startsWith(`fx_${matchPrefix}`)) {
        if (
          (key.includes(clubHome.id) && key.includes(clubAway.id)) ||
          (hNorm.length >= 4 && aNorm.length >= 4 && key.includes(hNorm.slice(0, 5)) && key.includes(aNorm.slice(0, 5)))
        ) {
          return recordedResults[key];
        }
      }
    }
  }

  return undefined;
}

// -----------------------------------------------------------------------------
// DETERMINISTIC RECALCULATION OF CUP GROUP STANDINGS
// -----------------------------------------------------------------------------

export function recalculateCupGroupStandings(state: DynamicCupTournamentState) {
  if (!state.groups || state.groups.length === 0) return;

  if (state.id === 'copa_centroamericana') {
    recalculateCopaCentroamericanaStandings(state);
    return;
  }

  // 1. Reset all team statistics to zero
  state.groups.forEach(group => {
    group.teams.forEach(team => {
      team.played = 0;
      team.won = 0;
      team.drawn = 0;
      team.lost = 0;
      team.gf = 0;
      team.ga = 0;
      team.gd = 0;
      team.points = 0;
      team.form = [];
      team.status = 'PLAYIN';
    });
  });

  // 2. Iterate over all FINISHED fixtures in the tournament
  state.fixtureMatches.forEach(fix => {
    if (fix.status === 'FINISHED' && fix.homeScore !== undefined && fix.awayScore !== undefined) {
      state.groups.forEach(group => {
        const homeStanding = group.teams.find(t => isSameTeam(t.teamName, fix.homeTeamName));
        const awayStanding = group.teams.find(t => isSameTeam(t.teamName, fix.awayTeamName));

        if (homeStanding && awayStanding && homeStanding !== awayStanding) {
          homeStanding.played += 1;
          awayStanding.played += 1;
          homeStanding.gf += fix.homeScore!;
          homeStanding.ga += fix.awayScore!;
          homeStanding.gd += (fix.homeScore! - fix.awayScore!);
          awayStanding.gf += fix.awayScore!;
          awayStanding.ga += fix.homeScore!;
          awayStanding.gd += (fix.awayScore! - fix.homeScore!);

          if (fix.homeScore! > fix.awayScore!) {
            homeStanding.won += 1;
            homeStanding.points += 3;
            awayStanding.lost += 1;
            homeStanding.form.push('W');
            awayStanding.form.push('L');
          } else if (fix.awayScore! > fix.homeScore!) {
            awayStanding.won += 1;
            awayStanding.points += 3;
            homeStanding.lost += 1;
            homeStanding.form.push('L');
            awayStanding.form.push('W');
          } else {
            homeStanding.drawn += 1;
            homeStanding.points += 1;
            awayStanding.drawn += 1;
            awayStanding.points += 1;
            homeStanding.form.push('D');
            awayStanding.form.push('D');
          }
        }
      });
    }
  });

  // 3. Sort each group table and assign positions / qualification status
  state.groups.forEach(group => {
    group.teams.sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
    const maxPossibleGames = group.teams.length - 1; // 4 in 5-team group, 2 in 3-team group
    group.teams.forEach((t, idx) => {
      t.pos = idx + 1;
      if (t.played >= maxPossibleGames) {
        t.status = t.pos <= 2 ? 'QUALIFIED' : 'ELIMINATED';
      }
    });
  });
}

// -----------------------------------------------------------------------------
// TOP SCORER DERIVATION FROM CENTRAL PLAYER STATS
// -----------------------------------------------------------------------------

export function populateCupTopScorersFromCentralStats(state: DynamicCupTournamentState): void {
  if (!state) return;
  const compType = determineCompetitionType(state.id);
  const participantNames: string[] = [];

  if (state.groups) {
    state.groups.forEach(g => {
      if (g.teams) {
        g.teams.forEach(s => {
          if (s.teamName) participantNames.push(s.teamName);
        });
      }
    });
  }
  if (state.fixtureMatches) {
    state.fixtureMatches.forEach(m => {
      if (m.homeTeamName) participantNames.push(m.homeTeamName);
      if (m.awayTeamName) participantNames.push(m.awayTeamName);
    });
  }
  if (state.bracket) {
    state.bracket.forEach(r => {
      r.matches.forEach(m => {
        if (m.homeTeamName) participantNames.push(m.homeTeamName);
        if (m.awayTeamName) participantNames.push(m.awayTeamName);
      });
    });
  }

  const clubIds = ALL_DATABASE_CLUBS
    .filter(c => participantNames.some(pName => isSameTeam(c.name, pName)))
    .map(c => c.id);

  const uniqueIds = Array.from(new Set(clubIds));
  const topRecords = getTopScorers(compType, uniqueIds.length > 0 ? uniqueIds : undefined, 15);

  state.topScorers = topRecords.map((rec, idx) => ({
    pos: idx + 1,
    name: rec.playerName,
    teamName: rec.clubName,
    teamFlag: rec.clubFlag,
    position: rec.position,
    goals: rec.goals,
    matches: rec.matchesPlayed,
    assists: rec.assists,
    penalties: 0,
  }));
}

// Helper to sort Copa Centroamericana qualified teams into official Rank 1 - 6 seeding positions
export function updateCcaQualifiedTeamsList(state: DynamicCupTournamentState) {
  if (state.id !== 'copa_centroamericana') return;
  updateCopaCentroamericanaQualifiersRank(state);
}

// -----------------------------------------------------------------------------
// KNOCKOUT BRACKET ADVANCER
// -----------------------------------------------------------------------------

export function advanceKnockoutBracket(state: DynamicCupTournamentState) {
  if (state.id === 'copa_centroamericana') {
    advanceCopaCentroamericanaKnockout(state);
    return;
  }

  // 1. If groups finished (all teams played >= max or all fixtures finished), populate Cuartos de Final
  if (state.groups.length > 0) {
    const totalGroupFixtures = state.fixtureMatches.length;
    const finishedGroupFixtures = state.fixtureMatches.filter(m => m.status === 'FINISHED').length;

    const allGroupsFinished =
      (totalGroupFixtures > 0 && finishedGroupFixtures === totalGroupFixtures) ||
      (totalGroupFixtures === 0 && state.groups.every(g => g.teams.length > 0 && g.teams.every(t => t.played >= Math.max(1, g.teams.length - 1))));

    if (allGroupsFinished && state.bracket.length > 0) {
      const gA = state.groups.find(g => g.name.includes('A'))?.teams;
      const gB = state.groups.find(g => g.name.includes('B'))?.teams;
      const gC = state.groups.find(g => g.name.includes('C'))?.teams;
      const gD = state.groups.find(g => g.name.includes('D'))?.teams;

      if (gA && gB && gC && gD && state.bracket[0].matches.length >= 4) {
        const qf0 = state.bracket[0].matches[0];
        const qf1 = state.bracket[0].matches[1];
        const qf2 = state.bracket[0].matches[2];
        const qf3 = state.bracket[0].matches[3];

        if (qf0.homeTeamName.includes('Grupo') || qf0.homeTeamName.includes('1º') || qf0.homeTeamName.includes('Llave')) {
          qf0.homeTeamName = gA[0].teamName;
          qf0.homeTeamFlag = gA[0].teamFlag;
          qf0.awayTeamName = gB[1].teamName;
          qf0.awayTeamFlag = gB[1].teamFlag;

          qf1.homeTeamName = gB[0].teamName;
          qf1.homeTeamFlag = gB[0].teamFlag;
          qf1.awayTeamName = gA[1].teamName;
          qf1.awayTeamFlag = gA[1].teamFlag;

          qf2.homeTeamName = gC[0].teamName;
          qf2.homeTeamFlag = gC[0].teamFlag;
          qf2.awayTeamName = gD[1].teamName;
          qf2.awayTeamFlag = gD[1].teamFlag;

          qf3.homeTeamName = gD[0].teamName;
          qf3.homeTeamFlag = gD[0].teamFlag;
          qf3.awayTeamName = gC[1].teamName;
          qf3.awayTeamFlag = gC[1].teamFlag;

          state.currentPhaseName = state.bracket[0].name;
        }
      } else if (gA && gB && state.bracket[0].matches.length >= 2) {
        const qf0 = state.bracket[0].matches[0];
        const qf1 = state.bracket[0].matches[1];

        if (qf0.homeTeamName.includes('Grupo') || qf0.homeTeamName.includes('1º') || qf0.homeTeamName.includes('Llave')) {
          qf0.homeTeamName = gA[0].teamName;
          qf0.homeTeamFlag = gA[0].teamFlag;
          qf0.awayTeamName = gB[1].teamName;
          qf0.awayTeamFlag = gB[1].teamFlag;

          qf1.homeTeamName = gB[0].teamName;
          qf1.homeTeamFlag = gB[0].teamFlag;
          qf1.awayTeamName = gA[1].teamName;
          qf1.awayTeamFlag = gA[1].teamFlag;

          state.currentPhaseName = state.bracket[0].name;
        }
      }
    }
  }

  // 2. Advance subsequent bracket rounds (Octavos -> Cuartos -> Semis & Play-in -> Final)
  for (let r = 0; r < state.bracket.length - 1; r++) {
    const currentRound = state.bracket[r];
    const nextRound = state.bracket[r + 1];

    const currentFinished = currentRound.matches.every(m => m.status === 'FINISHED' && m.winnerTeamName);
    if (currentFinished) {
      // Determine winners and losers
      const winners = currentRound.matches.map(m => ({
        name: m.winnerTeamName!,
        flag: isSameTeam(m.winnerTeamName!, m.homeTeamName) ? m.homeTeamFlag : m.awayTeamFlag
      }));

      const losers = currentRound.matches.map(m => {
        const isHomeWinner = isSameTeam(m.winnerTeamName!, m.homeTeamName);
        const loserName = isHomeWinner ? m.awayTeamName : m.homeTeamName;
        const loserFlag = isHomeWinner ? m.awayTeamFlag : m.homeTeamFlag;
        return { name: loserName, flag: loserFlag };
      });

      // SPECIAL CASE: Concacaf Champions Cup Primera Ronda -> Octavos (27-team format)
      if (state.id === 'concacaf_champions_cup' && r === 0 && nextRound.matches.length === 8 && winners.length === 11) {
        const nm = nextRound.matches;
        // Match 1: Bye 1 vs W0
        if (nm[0].awayTeamName.includes('Ganador')) { nm[0].awayTeamName = winners[0].name; nm[0].awayTeamFlag = winners[0].flag; }
        // Match 2: Bye 2 vs W1
        if (nm[1].awayTeamName.includes('Ganador')) { nm[1].awayTeamName = winners[1].name; nm[1].awayTeamFlag = winners[1].flag; }
        // Match 3: Bye 3 vs W2
        if (nm[2].awayTeamName.includes('Ganador')) { nm[2].awayTeamName = winners[2].name; nm[2].awayTeamFlag = winners[2].flag; }
        // Match 4: Bye 4 vs W3
        if (nm[3].awayTeamName.includes('Ganador')) { nm[3].awayTeamName = winners[3].name; nm[3].awayTeamFlag = winners[3].flag; }
        // Match 5: Bye 5 vs W4
        if (nm[4].awayTeamName.includes('Ganador')) { nm[4].awayTeamName = winners[4].name; nm[4].awayTeamFlag = winners[4].flag; }
        // Match 6: W5 vs W6
        if (nm[5].homeTeamName.includes('Ganador')) { nm[5].homeTeamName = winners[5].name; nm[5].homeTeamFlag = winners[5].flag; }
        if (nm[5].awayTeamName.includes('Ganador')) { nm[5].awayTeamName = winners[6].name; nm[5].awayTeamFlag = winners[6].flag; }
        // Match 7: W7 vs W8
        if (nm[6].homeTeamName.includes('Ganador')) { nm[6].homeTeamName = winners[7].name; nm[6].homeTeamFlag = winners[7].flag; }
        if (nm[6].awayTeamName.includes('Ganador')) { nm[6].awayTeamName = winners[8].name; nm[6].awayTeamFlag = winners[8].flag; }
        // Match 8: W9 vs W10
        if (nm[7].homeTeamName.includes('Ganador')) { nm[7].homeTeamName = winners[9].name; nm[7].homeTeamFlag = winners[9].flag; }
        if (nm[7].awayTeamName.includes('Ganador')) { nm[7].awayTeamName = winners[10].name; nm[7].awayTeamFlag = winners[10].flag; }
      } else {
        // Advance winners to next bracket round (e.g. Cuartos, Semifinals or Final)
        for (let i = 0; i < nextRound.matches.length; i++) {
          const w1 = winners[i * 2];
          const w2 = winners[i * 2 + 1];
          if (w1 && (nextRound.matches[i].homeTeamName.includes('Ganador') || nextRound.matches[i].homeTeamName.includes('Finalista') || nextRound.matches[i].homeTeamName.includes('Llave'))) {
            nextRound.matches[i].homeTeamName = w1.name;
            nextRound.matches[i].homeTeamFlag = w1.flag;
          }
          if (w2 && (nextRound.matches[i].awayTeamName.includes('Ganador') || nextRound.matches[i].awayTeamName.includes('Finalista') || nextRound.matches[i].awayTeamName.includes('Llave'))) {
            nextRound.matches[i].awayTeamName = w2.name;
            nextRound.matches[i].awayTeamFlag = w2.flag;
          }
        }
      }

      // If Cuartos de Final just finished in Copa Centroamericana:
      // A) The 4 winners qualify directly to Concacaf Champions Cup
      // B) The 4 losers are placed in the Play-In Repechaje bracket for the remaining 2 tickets!
      if (r === 0 && state.id === 'copa_centroamericana') {
        const directQualifiers = winners.map(w => w.name);
        state.qualifiedToNextCup = Array.from(new Set([...(state.qualifiedToNextCup || []), ...directQualifiers]));

        if (state.playInBracket && state.playInBracket.length > 0 && state.playInBracket[0].matches.length >= 2) {
          const piMatches = state.playInBracket[0].matches;
          if (piMatches[0].homeTeamName.includes('Perdedor') || piMatches[0].homeTeamName.includes('Llave')) {
            piMatches[0].homeTeamName = losers[0]?.name || 'Perdedor Cuartos 1';
            piMatches[0].homeTeamFlag = losers[0]?.flag || '⚽';
            piMatches[0].awayTeamName = losers[2]?.name || 'Perdedor Cuartos 3';
            piMatches[0].awayTeamFlag = losers[2]?.flag || '⚽';

            piMatches[1].homeTeamName = losers[1]?.name || 'Perdedor Cuartos 2';
            piMatches[1].homeTeamFlag = losers[1]?.flag || '⚽';
            piMatches[1].awayTeamName = losers[3]?.name || 'Perdedor Cuartos 4';
            piMatches[1].awayTeamFlag = losers[3]?.flag || '⚽';
          }
        }
      }

      state.currentPhaseName = nextRound.name;
    }
  }

  // Handle Play-In bracket advancement independently
  if (state.playInBracket && state.playInBracket.length > 0) {
    const playInFinished = state.playInBracket[0].matches.every(m => m.status === 'FINISHED' && m.winnerTeamName);
    if (playInFinished) {
      const playInWinners = state.playInBracket[0].matches.map(m => m.winnerTeamName!);
      const currentQualified = state.qualifiedToNextCup || [];
      state.qualifiedToNextCup = Array.from(new Set([...currentQualified, ...playInWinners]));
    }
  }

  // Check Final Winner
  const finalRound = state.bracket[state.bracket.length - 1];
  if (finalRound && finalRound.matches.length === 1 && finalRound.matches[0].status === 'FINISHED') {
    const finalMatch = finalRound.matches[0];
    if (finalMatch.winnerTeamName) {
      state.isCompleted = true;
      state.championTeamName = finalMatch.winnerTeamName;
      state.runnerUpTeamName = isSameTeam(finalMatch.winnerTeamName, finalMatch.homeTeamName) ? finalMatch.awayTeamName : finalMatch.homeTeamName;
      state.currentPhaseName = `¡Campeón Oficial: ${state.championTeamName}!`;
    }
  }

  // Update sorted qualifiers list
  if (state.id === 'copa_centroamericana') {
    updateCcaQualifiedTeamsList(state);
  }
}

// -----------------------------------------------------------------------------
// MASTER SYNCHRONIZATION AND ADVANCEMENT FUNCTION
// -----------------------------------------------------------------------------

export function syncAndAdvanceCupTournamentState(
  state: DynamicCupTournamentState,
  recordedResults: Record<string, { homeScore: number; awayScore: number }> = {},
  gameSeed: number = 0,
  userClubId: string = ''
): {
  awardedPrizes: CupPrizeEvent[];
} {
  // 1. Sync all group fixture matches using robust multi-key matching
  state.fixtureMatches.forEach(fix => {
    const recorded = findRecordedMatchResult(fix.id, fix.homeTeamName, fix.awayTeamName, recordedResults);
    if (recorded) {
      fix.status = 'FINISHED';
      fix.homeScore = recorded.homeScore;
      fix.awayScore = recorded.awayScore;
    }
  });

  // 2. Sync all bracket matches
  state.bracket.forEach(round => {
    round.matches.forEach(m => {
      const isTwoLegged = m.legInfo && (m.legInfo.includes('Ida y Vuelta') || m.legInfo.includes('Eliminatoria'));
      
      if (isTwoLegged) {
        const idaKey1 = `${m.id}_ida`;
        const idaKey2 = `fx_${m.id}_ida`;
        const vtaKey1 = `${m.id}_vta`;
        const vtaKey2 = `fx_${m.id}_vta`;

        const idaRes = recordedResults[idaKey1] || recordedResults[idaKey2] ||
                       findRecordedMatchResult(idaKey1, m.awayTeamName, m.homeTeamName, recordedResults);
        const vtaRes = recordedResults[vtaKey1] || recordedResults[vtaKey2] ||
                       findRecordedMatchResult(vtaKey1, m.homeTeamName, m.awayTeamName, recordedResults);

        if (idaRes && vtaRes) {
          const totA = idaRes.awayScore + vtaRes.homeScore;
          const totB = idaRes.homeScore + vtaRes.awayScore;
          m.status = 'FINISHED';
          m.homeScore = totA;
          m.awayScore = totB;
          if (totA > totB) {
            m.winnerTeamName = m.homeTeamName;
            m.aggregateScore = `${totA}-${totB}`;
            m.penaltyScore = undefined;
          } else if (totB > totA) {
            m.winnerTeamName = m.awayTeamName;
            m.aggregateScore = `${totA}-${totB}`;
            m.penaltyScore = undefined;
          } else {
            const penSeed = hashString(`${m.id}_pen_${gameSeed}`);
            const penRng = createPRNG(penSeed);
            const penA = 4 + (penRng() > 0.5 ? 1 : 0);
            const penB = penA === 5 ? (penRng() > 0.4 ? 4 : 3) : 5;
            m.winnerTeamName = penA > penB ? m.homeTeamName : m.awayTeamName;
            m.penaltyScore = `Pen: ${penA}-${penB}`;
            m.aggregateScore = `${totA}-${totB} (${penA}-${penB} p)`;
          }
        } else if (idaRes) {
          m.status = 'SCHEDULED';
          m.winnerTeamName = undefined;
          m.aggregateScore = `Ida: ${idaRes.awayScore}-${idaRes.homeScore}`;
        }
      } else {
        const recorded = findRecordedMatchResult(m.id, m.homeTeamName, m.awayTeamName, recordedResults);
        if (recorded) {
          m.status = 'FINISHED';
          m.homeScore = recorded.homeScore;
          m.awayScore = recorded.awayScore;
          if (m.homeScore > m.awayScore) {
            m.winnerTeamName = m.homeTeamName;
          } else if (m.awayScore > m.homeScore) {
            m.winnerTeamName = m.awayTeamName;
          } else {
            m.penaltyScore = 'Pen: 5-4';
            m.winnerTeamName = m.homeTeamName;
          }
        }
      }
    });
  });

  // 3. Sync play-in matches
  if (state.playInBracket) {
    state.playInBracket.forEach(round => {
      round.matches.forEach(m => {
        const isTwoLegged = m.legInfo && (m.legInfo.includes('Ida y Vuelta') || m.legInfo.includes('Eliminatoria'));
        if (isTwoLegged) {
          const idaKey1 = `${m.id}_ida`;
          const idaKey2 = `fx_${m.id}_ida`;
          const vtaKey1 = `${m.id}_vta`;
          const vtaKey2 = `fx_${m.id}_vta`;

          const idaRes = recordedResults[idaKey1] || recordedResults[idaKey2] ||
                         findRecordedMatchResult(idaKey1, m.awayTeamName, m.homeTeamName, recordedResults);
          const vtaRes = recordedResults[vtaKey1] || recordedResults[vtaKey2] ||
                         findRecordedMatchResult(vtaKey1, m.homeTeamName, m.awayTeamName, recordedResults);

          if (idaRes && vtaRes) {
            const totA = idaRes.awayScore + vtaRes.homeScore;
            const totB = idaRes.homeScore + vtaRes.awayScore;
            m.status = 'FINISHED';
            m.homeScore = totA;
            m.awayScore = totB;
            if (totA > totB) {
              m.winnerTeamName = m.homeTeamName;
              m.aggregateScore = `${totA}-${totB}`;
              m.penaltyScore = undefined;
            } else if (totB > totA) {
              m.winnerTeamName = m.awayTeamName;
              m.aggregateScore = `${totA}-${totB}`;
              m.penaltyScore = undefined;
            } else {
              const penSeed = hashString(`${m.id}_pen_${gameSeed}`);
              const penRng = createPRNG(penSeed);
              const penA = 4 + (penRng() > 0.5 ? 1 : 0);
              const penB = penA === 5 ? (penRng() > 0.4 ? 4 : 3) : 5;
              m.winnerTeamName = penA > penB ? m.homeTeamName : m.awayTeamName;
              m.penaltyScore = `Pen: ${penA}-${penB}`;
              m.aggregateScore = `${totA}-${totB} (${penA}-${penB} p)`;
            }
          } else if (idaRes) {
            m.status = 'SCHEDULED';
            m.winnerTeamName = undefined;
            m.aggregateScore = `Ida: ${idaRes.awayScore}-${idaRes.homeScore}`;
          }
        } else {
          const recorded = findRecordedMatchResult(m.id, m.homeTeamName, m.awayTeamName, recordedResults);
          if (recorded) {
            m.status = 'FINISHED';
            m.homeScore = recorded.homeScore;
            m.awayScore = recorded.awayScore;
            m.winnerTeamName = m.homeScore >= m.awayScore ? m.homeTeamName : m.awayTeamName;
          }
        }
      });
    });
  }

  // 4. Recalculate group tables deterministically
  recalculateCupGroupStandings(state);

  // 5. Advance bracket hierarchy
  advanceKnockoutBracket(state);

  // 5.5 Ensure phase name accurately reflects group stage if unplayed group fixtures remain
  if (state.groups.length > 0 && state.fixtureMatches.length > 0) {
    const unplayedGroupFix = state.fixtureMatches.find(m => m.status === 'SCHEDULED');
    if (unplayedGroupFix) {
      const matchJornada = unplayedGroupFix.phase.match(/(?:Jornada|Matchday|Fecha)\s*\d+/i);
      state.currentPhaseName = matchJornada ? `Fase de Grupos • ${matchJornada[0]}` : unplayedGroupFix.phase;
    }
  }

  // Update sorted qualifiers list
  if (state.id === 'copa_centroamericana') {
    updateCcaQualifiedTeamsList(state);
  }

  // 6. Check and award financial prizes
  const prizes = checkAndAwardCupPrizes(state, state.id, userClubId);

  return { awardedPrizes: prizes };
}

export function syncAndAwardCupPrizesForUser(
  cupId: string,
  gameSeed: number = 0,
  userClubId: string = ''
): CupPrizeEvent[] {
  if (!userClubId) return [];
  const state = getSingleCupStateFromStorage(cupId, gameSeed);
  const recorded = getSavedRecordedResults();
  const res = syncAndAdvanceCupTournamentState(state, recorded, gameSeed, userClubId);
  saveSingleCupTournamentState(cupId, state);
  return res.awardedPrizes || [];
}

// -----------------------------------------------------------------------------
// PRIZE ENGINE CHECKER
// -----------------------------------------------------------------------------

function checkAndAwardCupPrizes(
  state: DynamicCupTournamentState,
  cupId: string,
  userClubId: string
): CupPrizeEvent[] {
  if (cupId === 'copa_centroamericana') {
    return checkAndAwardCopaCentroamericanaPrizes(state, userClubId);
  }

  if (!userClubId) return [];
  const userClub = ALL_DATABASE_CLUBS.find(c => c.id === userClubId);
  if (!userClub) return [];

  const matrix = getCupPrizeMatrix(cupId, userClub.leagueId);
  const prizesToAward: CupPrizeEvent[] = [];
  const userClubName = userClub.name;

  const isUserClub = (name: string) => {
    return isSameTeam(name, userClubName) || isSameTeam(name, userClub.shortName) || isSameTeam(name, userClub.alias);
  };

  // 1. Group Stage Qualification Prize
  const prizeKeyGroup = `${cupId}_group_stage_qualify`;
  if (!state.awardedUserPrizes.includes(prizeKeyGroup)) {
    const userStanding = state.groups.flatMap(g => g.teams).find(t => isUserClub(t.teamName));
    if (userStanding && userStanding.status === 'QUALIFIED') {
      state.awardedUserPrizes.push(prizeKeyGroup);
      prizesToAward.push({
        tournamentId: cupId,
        tournamentName: state.name,
        stageName: 'Clasificación a Cuartos de Final (Fase de Grupos)',
        prizeUSD: matrix.groupStageQualifyUSD,
        description: `🏆 Premio por Clasificar a Cuartos en ${state.name}`
      });
    }
  }

  // 2. Quarterfinals Winner Prize
  const prizeKeyQF = `${cupId}_quarter_finals_win`;
  if (!state.awardedUserPrizes.includes(prizeKeyQF)) {
    const qfRound = state.bracket.find(r => r.name.toLowerCase().includes('cuartos'));
    if (qfRound) {
      const wonQF = qfRound.matches.some(m => m.winnerTeamName && isUserClub(m.winnerTeamName));
      if (wonQF) {
        state.awardedUserPrizes.push(prizeKeyQF);
        prizesToAward.push({
          tournamentId: cupId,
          tournamentName: state.name,
          stageName: 'Victoria en Cuartos de Final',
          prizeUSD: matrix.quarterFinalsWinUSD,
          description: `🏆 Premio por Victoria en Cuartos de ${state.name}`
        });
      }
    }
  }

  // 3. Semifinals Winner Prize
  const prizeKeySF = `${cupId}_semi_finals_win`;
  if (!state.awardedUserPrizes.includes(prizeKeySF)) {
    const sfRound = state.bracket.find(r => r.name.toLowerCase().includes('semifinal'));
    if (sfRound) {
      const wonSF = sfRound.matches.some(m => m.winnerTeamName && isUserClub(m.winnerTeamName));
      if (wonSF) {
        state.awardedUserPrizes.push(prizeKeySF);
        prizesToAward.push({
          tournamentId: cupId,
          tournamentName: state.name,
          stageName: 'Clasificación a la Gran Final',
          prizeUSD: matrix.semiFinalsWinUSD,
          description: `🏆 Premio por Clasificar a la Gran Final de ${state.name}`
        });
      }
    }
  }

  // 4. Champion or Runner-up Prize
  const prizeKeyChamp = `${cupId}_champion`;
  const prizeKeyRunner = `${cupId}_runner_up`;
  if (state.isCompleted && state.championTeamName) {
    if (isUserClub(state.championTeamName) && !state.awardedUserPrizes.includes(prizeKeyChamp)) {
      state.awardedUserPrizes.push(prizeKeyChamp);
      prizesToAward.push({
        tournamentId: cupId,
        tournamentName: state.name,
        stageName: '¡CAMPEÓN OFICIAL!',
        prizeUSD: matrix.championUSD,
        description: `👑 Premio Máximo por Campeón Oficial de ${state.name}`,
        isChampion: true
      });
    } else if (state.runnerUpTeamName && isUserClub(state.runnerUpTeamName) && !state.awardedUserPrizes.includes(prizeKeyRunner)) {
      state.awardedUserPrizes.push(prizeKeyRunner);
      prizesToAward.push({
        tournamentId: cupId,
        tournamentName: state.name,
        stageName: 'Subcampeón del Torneo',
        prizeUSD: matrix.runnerUpUSD,
        description: `🥈 Premio por Subcampeón de ${state.name}`
      });
    }
  }

  // 5. Qualification to Concacaf Champions Cup Prize (Extra $100,000 USD)
  const prizeKeyQualifyCCC = `${cupId}_qualified_ccc`;
  if (state.qualifiedToNextCup && state.qualifiedToNextCup.some(name => isUserClub(name)) && !state.awardedUserPrizes.includes(prizeKeyQualifyCCC)) {
    state.awardedUserPrizes.push(prizeKeyQualifyCCC);
    prizesToAward.push({
      tournamentId: cupId,
      tournamentName: state.name,
      stageName: 'Clasificación a Concacaf Champions Cup',
      prizeUSD: 100000,
      description: `⭐ Premio por Clasificar a la Concacaf Champions Cup desde ${state.name}`
    });
  }

  return prizesToAward;
}

// -----------------------------------------------------------------------------
// MATCH SIMULATOR AND PROGRESSION ENGINE
// -----------------------------------------------------------------------------

export function simulateCupMatch(
  cupId: string,
  matchId: string,
  gameSeed: number = 0,
  userClubId: string = '',
  customHomeScore?: number,
  customAwayScore?: number,
  matchState?: MatchState,
  allStatesParam?: Record<string, DynamicCupTournamentState>
): {
  updatedState: DynamicCupTournamentState;
  homeScore: number;
  awayScore: number;
  events: { scorerName: string; teamName: string; isPenalty?: boolean }[];
  awardedPrizes: CupPrizeEvent[];
} {
  const allStates = allStatesParam || getAllCupTournamentStates(gameSeed);
  const state: DynamicCupTournamentState = allStates[cupId] || buildInitialCupTournamentState(cupId, gameSeed);

  const isIda = matchId.endsWith('_ida');
  const isVuelta = matchId.endsWith('_vta');
  const baseMatchId = isIda ? matchId.slice(0, -4) : (isVuelta ? matchId.slice(0, -4) : matchId);

  // Find match in fixtures, bracket, or play-in
  const fixture = state.fixtureMatches.find(m => m.id === matchId || m.id.includes(matchId));
  let bracketMatch: CupBracketMatch | undefined;

  state.bracket.forEach(r => {
    const found = r.matches.find(m => 
      m.id === matchId || 
      matchId.startsWith(m.id) || 
      (fixture && isSameTeam(m.homeTeamName, fixture.homeTeamName) && isSameTeam(m.awayTeamName, fixture.awayTeamName))
    );
    if (found) bracketMatch = found;
  });

  if (!bracketMatch && state.playInBracket) {
    state.playInBracket.forEach(r => {
      const found = r.matches.find(m => m.id === matchId || matchId.startsWith(m.id));
      if (found) bracketMatch = found;
    });
  }

  const isTwoLegged = bracketMatch && bracketMatch.legInfo && (bracketMatch.legInfo.includes('Ida y Vuelta') || bracketMatch.legInfo.includes('Eliminatoria'));

  const homeTeamName = fixture ? fixture.homeTeamName : (bracketMatch ? bracketMatch.homeTeamName : 'Equipo Local');
  const awayTeamName = fixture ? fixture.awayTeamName : (bracketMatch ? bracketMatch.awayTeamName : 'Equipo Visitante');
  const homeTeamFlag = fixture ? fixture.homeTeamFlag : (bracketMatch ? bracketMatch.homeTeamFlag || '⚽' : '⚽');
  const awayTeamFlag = fixture ? fixture.awayTeamFlag : (bracketMatch ? bracketMatch.awayTeamFlag || '⚽' : '⚽');

  const homeClub = findClubByNameOrHint(homeTeamName);
  const awayClub = findClubByNameOrHint(awayTeamName);

  const homeRoster = homeClub ? getCompleteClubRoster(homeClub) : [];
  const awayRoster = awayClub ? getCompleteClubRoster(awayClub) : [];

  const getXIOvr = (roster: typeof homeRoster, defaultRating: number) => {
    if (roster && roster.length >= 11) {
      return calculateStartingXIOvr(resolveStartingXI(roster));
    }
    return defaultRating;
  };

  const homeRating = getXIOvr(homeRoster, homeClub ? homeClub.rating : 62);
  const awayRating = getXIOvr(awayRoster, awayClub ? awayClub.rating : 60);

  const matchSeed = hashString(`${cupId}_${matchId}_${homeTeamName}_${awayTeamName}_${gameSeed}`);
  const rng = createPRNG(matchSeed);

  const savedResults = getSavedRecordedResults();

  let homeScore = customHomeScore !== undefined ? customHomeScore : 0;
  let awayScore = customAwayScore !== undefined ? customAwayScore : 0;

  if (customHomeScore === undefined || customAwayScore === undefined) {
    const rec = findRecordedMatchResult(matchId, homeTeamName, awayTeamName, savedResults);
    if (rec) {
      homeScore = rec.homeScore;
      awayScore = rec.awayScore;
    } else {
      // Unified simulation strictly executed through CANONICAL Match Engine
      const cupMatchObj: ScheduledMatch = {
        id: matchId,
        leagueId: homeClub?.leagueId || 'cup',
        round: 1,
        roundName: fixture?.phase || bracketMatch?.legInfo || 'Copa',
        date: fixture?.date || new Date().toISOString(),
        homeTeam: homeClub || { id: 'home', name: homeTeamName, rating: homeRating, leagueId: 'cup', leagueName: 'Copa', alias: 'LOC', shortName: 'LOC', country: 'Local', countryFlag: homeTeamFlag, department: '', city: '', stadium: 'Estadio Local', stadiumCapacity: '15000', budgetFormatted: '$1M', wageBudgetFormatted: '$50k', primaryColor: '#1e3a8a', secondaryColor: '#ffffff', titles: 0, realReferenceHint: '' },
        awayTeam: awayClub || { id: 'away', name: awayTeamName, rating: awayRating, leagueId: 'cup', leagueName: 'Copa', alias: 'VIS', shortName: 'VIS', country: 'Visitante', countryFlag: awayTeamFlag, department: '', city: '', stadium: 'Estadio Visitante', stadiumCapacity: '15000', budgetFormatted: '$1M', wageBudgetFormatted: '$50k', primaryColor: '#b91c1c', secondaryColor: '#ffffff', titles: 0, realReferenceHint: '' },
        stadium: fixture?.stadium || homeClub?.stadium || 'Estadio',
        competitionType: determineCompetitionType(cupId),
        competitionName: state.name || 'Copa',
        status: 'SCHEDULED'
      };

      const fullSim = simulateFullMatch(cupMatchObj, homeRoster, awayRoster, userClubId);
      homeScore = fullSim.homeGoals;
      awayScore = fullSim.awayGoals;
      matchState = fullSim.matchState;
      recordMatchStats(fullSim.matchState, ALL_DATABASE_CLUBS);
    }
  }

  // Generate Goal Events & Scorers
  const goalEvents: { scorerName: string; teamName: string; isPenalty?: boolean }[] = [];

  const getScorerFromRoster = (roster: typeof homeRoster, defaultTeamName: string): string => {
    if (roster.length > 0) {
      const attackers = roster.filter(p => p.position === 'DEL' || p.position === 'MED');
      const pool = attackers.length > 0 ? attackers : roster;
      const picked = pool[Math.floor(rng() * pool.length)];
      return picked.name;
    }
    const defaultScorers = ['G. Moreno', 'C. Martínez', 'D. Ramírez', 'E. Hernández', 'A. López', 'M. Rodríguez'];
    return defaultScorers[Math.floor(rng() * defaultScorers.length)];
  };

  if (matchState && matchState.events) {
    const matchGoals = matchState.events.filter(e => e.type === 'goal');
    matchGoals.forEach(e => {
      const isHomeGoal = e.team === 'home';
      const sName = e.scorer ? e.scorer.name : (isHomeGoal ? getScorerFromRoster(homeRoster, homeTeamName) : getScorerFromRoster(awayRoster, awayTeamName));
      const isPen = e.description?.toLowerCase().includes('penal') || false;
      const tName = isHomeGoal ? homeTeamName : awayTeamName;
      goalEvents.push({ scorerName: sName, teamName: tName, isPenalty: isPen });
    });
  } else {
    // Home Goals fallback
    for (let g = 0; g < homeScore; g++) {
      const scorerName = getScorerFromRoster(homeRoster, homeTeamName);
      const isPen = rng() < 0.15;
      goalEvents.push({ scorerName, teamName: homeTeamName, isPenalty: isPen });
    }

    // Away Goals fallback
    for (let g = 0; g < awayScore; g++) {
      const scorerName = getScorerFromRoster(awayRoster, awayTeamName);
      const isPen = rng() < 0.15;
      goalEvents.push({ scorerName, teamName: awayTeamName, isPenalty: isPen });
    }
  }

  // Get saved recorded results
  const currentRecorded = getSavedRecordedResults();
  const extractedGoalEvents: GoalEventRecord[] | undefined = matchState
    ? matchState.events
        .filter(e => e.type === 'goal')
        .map(e => ({
          minute: e.minute,
          team: e.team,
          scorerId: e.scorer?.id,
          scorerName: e.scorer?.name || 'Jugador',
          assistId: e.assist?.id,
          assistName: e.assist?.name
        }))
    : undefined;

  const matchRecordEntry: RecordedMatchResult = {
    homeScore,
    awayScore,
    ...(extractedGoalEvents && extractedGoalEvents.length > 0 ? { goalEvents: extractedGoalEvents } : {})
  };

  currentRecorded[matchId] = matchRecordEntry;
  if (matchId.startsWith('fx_')) {
    currentRecorded[matchId.replace('fx_', '')] = matchRecordEntry;
  } else {
    currentRecorded[`fx_${matchId}`] = matchRecordEntry;
  }

  // Update Fixture Match
  if (fixture) {
    fixture.status = 'FINISHED';
    fixture.homeScore = homeScore;
    fixture.awayScore = awayScore;
  }

  // Update Bracket Match
  if (bracketMatch) {
    if (isTwoLegged) {
      if (isIda) {
        bracketMatch.status = 'SCHEDULED';
        bracketMatch.winnerTeamName = undefined;
        const teamAScoreIda = (homeTeamName === bracketMatch.homeTeamName) ? homeScore : awayScore;
        const teamBScoreIda = (awayTeamName === bracketMatch.awayTeamName) ? awayScore : homeScore;
        bracketMatch.aggregateScore = `Ida: ${teamAScoreIda}-${teamBScoreIda}`;
      } else {
        const idaKey1 = `${baseMatchId}_ida`;
        const idaKey2 = `fx_${baseMatchId}_ida`;
        const idaKey3 = matchId.replace('_vta', '_ida');
        const idaKey4 = `fx_${matchId.replace('_vta', '_ida')}`;
        const recIda = currentRecorded[idaKey1] || currentRecorded[idaKey2] || currentRecorded[idaKey3] || currentRecorded[idaKey4] || findRecordedMatchResult(idaKey1, bracketMatch.awayTeamName, bracketMatch.homeTeamName, currentRecorded);
        
        let idaGoalsA = 0;
        let idaGoalsB = 0;
        if (recIda) {
          idaGoalsB = recIda.homeScore;
          idaGoalsA = recIda.awayScore;
        }

        const vueltaGoalsA = (homeTeamName === bracketMatch.homeTeamName) ? homeScore : awayScore;
        const vueltaGoalsB = (awayTeamName === bracketMatch.awayTeamName) ? awayScore : homeScore;

        const totalA = idaGoalsA + vueltaGoalsA;
        const totalB = idaGoalsB + vueltaGoalsB;

        bracketMatch.status = 'FINISHED';
        bracketMatch.homeScore = totalA;
        bracketMatch.awayScore = totalB;

        if (totalA > totalB) {
          bracketMatch.winnerTeamName = bracketMatch.homeTeamName;
          bracketMatch.aggregateScore = `${totalA}-${totalB}`;
          bracketMatch.penaltyScore = undefined;
        } else if (totalB > totalA) {
          bracketMatch.winnerTeamName = bracketMatch.awayTeamName;
          bracketMatch.aggregateScore = `${totalA}-${totalB}`;
          bracketMatch.penaltyScore = undefined;
        } else {
          const penA = 4 + (rng() > 0.5 ? 1 : 0);
          const penB = penA === 5 ? (rng() > 0.4 ? 4 : 3) : 5;
          bracketMatch.penaltyScore = `Pen: ${penA}-${penB}`;
          bracketMatch.winnerTeamName = penA > penB ? bracketMatch.homeTeamName : bracketMatch.awayTeamName;
          bracketMatch.aggregateScore = `${totalA}-${totalB} (${penA}-${penB} p)`;
        }
      }
    } else {
      bracketMatch.status = 'FINISHED';
      bracketMatch.homeScore = homeScore;
      bracketMatch.awayScore = awayScore;
      
      if (homeScore > awayScore) {
        bracketMatch.winnerTeamName = homeTeamName;
      } else if (awayScore > homeScore) {
        bracketMatch.winnerTeamName = awayTeamName;
      } else {
        const penHome = 4 + (rng() > 0.5 ? 1 : 0);
        const penAway = penHome === 5 ? (rng() > 0.4 ? 4 : 3) : 5;
        bracketMatch.penaltyScore = `Pen: ${penHome}-${penAway}`;
        bracketMatch.winnerTeamName = penHome > penAway ? homeTeamName : awayTeamName;
      }
    }
    console.log(`Match ${matchId} finished. Winner: ${bracketMatch.winnerTeamName || 'TBD (Ida)'}`);
  }

  // AUTO-SIMULATION OF SIBLING AI MATCHES IN THE SAME PHASE
  // When a match is played in a Jornada or Phase, automatically simulate all other AI-vs-AI matches
  // so the whole tournament stays synchronized and user sees live group standings!
  const userClub = ALL_DATABASE_CLUBS.find(c => c.id === userClubId);
  const userClubName = userClub ? userClub.name : '';

  if (fixture && fixture.phase) {
    const phaseMatch = fixture.phase.match(/Jornada\s*(\d+)|Matchday\s*(\d+)/i);
    const matchdayKey = phaseMatch ? (phaseMatch[1] || phaseMatch[2]) : null;

    state.fixtureMatches.forEach(siblingFix => {
      if (siblingFix.id !== matchId && siblingFix.status === 'SCHEDULED') {
        const siblingPhaseMatch = siblingFix.phase.match(/Jornada\s*(\d+)|Matchday\s*(\d+)/i);
        const siblingMatchdayKey = siblingPhaseMatch ? (siblingPhaseMatch[1] || siblingPhaseMatch[2]) : null;
        const isSameMatchday = matchdayKey && siblingMatchdayKey ? matchdayKey === siblingMatchdayKey : siblingFix.phase === fixture.phase;

        if (isSameMatchday) {
          const involvesUser = userClubName && (isSameTeam(siblingFix.homeTeamName, userClubName) || isSameTeam(siblingFix.awayTeamName, userClubName));
          if (!involvesUser) {
            const sHClub = findClubByNameOrHint(siblingFix.homeTeamName);
            const sAClub = findClubByNameOrHint(siblingFix.awayTeamName);
            const sHRoster = sHClub ? getCompleteClubRoster(sHClub) : [];
            const sARoster = sAClub ? getCompleteClubRoster(sAClub) : [];
            
            const sibMatchObj: ScheduledMatch = {
              id: siblingFix.id,
              leagueId: sHClub?.leagueId || 'cup',
              round: 1,
              roundName: siblingFix.phase,
              date: siblingFix.date || new Date().toISOString(),
              homeTeam: sHClub || { id: 'home', name: siblingFix.homeTeamName, rating: 60, leagueId: 'cup', leagueName: 'Copa', alias: 'LOC', shortName: 'LOC', country: 'Local', countryFlag: siblingFix.homeTeamFlag, department: '', city: '', stadium: 'Estadio', stadiumCapacity: '15000', budgetFormatted: '$1M', wageBudgetFormatted: '$50k', primaryColor: '#1e3a8a', secondaryColor: '#ffffff', titles: 0, realReferenceHint: '' },
              awayTeam: sAClub || { id: 'away', name: siblingFix.awayTeamName, rating: 60, leagueId: 'cup', leagueName: 'Copa', alias: 'VIS', shortName: 'VIS', country: 'Visitante', countryFlag: siblingFix.awayTeamFlag, department: '', city: '', stadium: 'Estadio', stadiumCapacity: '15000', budgetFormatted: '$1M', wageBudgetFormatted: '$50k', primaryColor: '#b91c1c', secondaryColor: '#ffffff', titles: 0, realReferenceHint: '' },
              stadium: siblingFix.stadium || sHClub?.stadium || 'Estadio',
              competitionType: determineCompetitionType(cupId),
              competitionName: state.name || 'Copa',
              status: 'SCHEDULED'
            };

            const sibSim = simulateFullMatch(sibMatchObj, sHRoster, sARoster, userClubId);
            const sHScore = sibSim.homeGoals;
            const sAScore = sibSim.awayGoals;
            recordMatchStats(sibSim.matchState, ALL_DATABASE_CLUBS);

            siblingFix.status = 'FINISHED';
            siblingFix.homeScore = sHScore;
            siblingFix.awayScore = sAScore;

            const sibGoalEvents: GoalEventRecord[] = sibSim.matchState.events
              .filter(e => e.type === 'goal')
              .map(e => ({
                minute: e.minute,
                team: e.team,
                scorerId: e.scorer?.id,
                scorerName: e.scorer?.name || 'Jugador',
                assistId: e.assist?.id,
                assistName: e.assist?.name
              }));

            const sibRecEntry: RecordedMatchResult = {
              homeScore: sHScore,
              awayScore: sAScore,
              ...(sibGoalEvents.length > 0 ? { goalEvents: sibGoalEvents } : {})
            };

            currentRecorded[siblingFix.id] = sibRecEntry;
            if (siblingFix.id.startsWith('fx_')) {
              currentRecorded[siblingFix.id.replace('fx_', '')] = sibRecEntry;
            } else {
              currentRecorded[`fx_${siblingFix.id}`] = sibRecEntry;
            }

            // Sync corresponding bracket match if two-legged or single-legged
            const sibBM = state.bracket.flatMap(r => r.matches).find(m => 
              m.id === siblingFix.id || 
              siblingFix.id.startsWith(m.id) ||
              (isSameTeam(m.homeTeamName, siblingFix.homeTeamName) && isSameTeam(m.awayTeamName, siblingFix.awayTeamName)) ||
              (isSameTeam(m.homeTeamName, siblingFix.awayTeamName) && isSameTeam(m.awayTeamName, siblingFix.homeTeamName))
            ) || (state.playInBracket ? state.playInBracket.flatMap(r => r.matches).find(m => m.id === siblingFix.id || siblingFix.id.startsWith(m.id)) : undefined);

            if (sibBM) {
              const isSibTwoLegged = sibBM.legInfo && (sibBM.legInfo.includes('Ida y Vuelta') || sibBM.legInfo.includes('Eliminatoria'));
              if (isSibTwoLegged) {
                if (siblingFix.id.endsWith('_ida')) {
                  sibBM.status = 'SCHEDULED';
                  sibBM.winnerTeamName = undefined;
                  const sAIda = (siblingFix.homeTeamName === sibBM.homeTeamName) ? sHScore : sAScore;
                  const sBIda = (siblingFix.awayTeamName === sibBM.awayTeamName) ? sAScore : sHScore;
                  sibBM.aggregateScore = `Ida: ${sAIda}-${sBIda}`;
                } else if (siblingFix.id.endsWith('_vta')) {
                  const sBaseId = siblingFix.id.replace('fx_', '').replace('_vta', '');
                  const sRecIda = currentRecorded[`${sBaseId}_ida`] || currentRecorded[`fx_${sBaseId}_ida`] || currentRecorded[siblingFix.id.replace('_vta', '_ida')];
                  let sIdaA = 0; let sIdaB = 0;
                  if (sRecIda) { sIdaB = sRecIda.homeScore; sIdaA = sRecIda.awayScore; }
                  const sVtaA = (siblingFix.homeTeamName === sibBM.homeTeamName) ? sHScore : sAScore;
                  const sVtaB = (siblingFix.awayTeamName === sibBM.awayTeamName) ? sAScore : sHScore;
                  const sTotA = sIdaA + sVtaA;
                  const sTotB = sIdaB + sVtaB;
                  sibBM.status = 'FINISHED';
                  sibBM.homeScore = sTotA;
                  sibBM.awayScore = sTotB;
                  if (sTotA > sTotB) {
                    sibBM.winnerTeamName = sibBM.homeTeamName;
                    sibBM.aggregateScore = `${sTotA}-${sTotB}`;
                    sibBM.penaltyScore = undefined;
                  } else if (sTotB > sTotA) {
                    sibBM.winnerTeamName = sibBM.awayTeamName;
                    sibBM.aggregateScore = `${sTotA}-${sTotB}`;
                    sibBM.penaltyScore = undefined;
                  } else {
                    sibBM.penaltyScore = 'Pen: 5-4';
                    sibBM.winnerTeamName = sibBM.homeTeamName;
                    sibBM.aggregateScore = `${sTotA}-${sTotB} (5-4 p)`;
                  }
                }
              }
            }

            // Add scorers from simulated matchState events - recorded canonically via recordMatchStats
            const sibGoals = sibSim.matchState.events.filter(e => e.type === 'goal');
          }
        }
      }
    });
  }

  if (bracketMatch) {
    state.bracket.forEach(bRound => {
      if (bRound.matches.some(m => m.id === bracketMatch!.id)) {
        bRound.matches.forEach(siblingB => {
          if (siblingB.id !== bracketMatch!.id && siblingB.status === 'SCHEDULED') {
            const isPlaceholder = siblingB.homeTeamName.includes('Ganador') || siblingB.awayTeamName.includes('Ganador') || siblingB.homeTeamName.includes('Grupo') || siblingB.awayTeamName.includes('Grupo');
            const involvesUser = userClubName && (isSameTeam(siblingB.homeTeamName, userClubName) || isSameTeam(siblingB.awayTeamName, userClubName));
            const hasFixtures = state.fixtureMatches.some(f => f.id.includes(siblingB.id));
            if (!isPlaceholder && !involvesUser && !hasFixtures) {
              const sHClub = findClubByNameOrHint(siblingB.homeTeamName);
              const sAClub = findClubByNameOrHint(siblingB.awayTeamName);
              const sHRoster = sHClub ? getCompleteClubRoster(sHClub) : [];
              const sARoster = sAClub ? getCompleteClubRoster(sAClub) : [];
              
              const sibBMObj: ScheduledMatch = {
                id: siblingB.id,
                leagueId: sHClub?.leagueId || 'cup',
                round: 1,
                roundName: siblingB.legInfo || bRound.name || 'Eliminatoria',
                date: new Date().toISOString(),
                homeTeam: sHClub || { id: 'home', name: siblingB.homeTeamName, rating: 60, leagueId: 'cup', leagueName: 'Copa', alias: 'LOC', shortName: 'LOC', country: 'Local', countryFlag: siblingB.homeTeamFlag || '', department: '', city: '', stadium: 'Estadio', stadiumCapacity: '15000', budgetFormatted: '$1M', wageBudgetFormatted: '$50k', primaryColor: '#1e3a8a', secondaryColor: '#ffffff', titles: 0, realReferenceHint: '' },
                awayTeam: sAClub || { id: 'away', name: siblingB.awayTeamName, rating: 60, leagueId: 'cup', leagueName: 'Copa', alias: 'VIS', shortName: 'VIS', country: 'Visitante', countryFlag: siblingB.awayTeamFlag || '', department: '', city: '', stadium: 'Estadio', stadiumCapacity: '15000', budgetFormatted: '$1M', wageBudgetFormatted: '$50k', primaryColor: '#b91c1c', secondaryColor: '#ffffff', titles: 0, realReferenceHint: '' },
                stadium: sHClub?.stadium || 'Estadio',
                competitionType: determineCompetitionType(cupId),
                competitionName: state.name || 'Copa',
                status: 'SCHEDULED'
              };

              const sibSim = simulateFullMatch(sibBMObj, sHRoster, sARoster, userClubId);
              const sHScore = sibSim.homeGoals;
              const sAScore = sibSim.awayGoals;
              recordMatchStats(sibSim.matchState, ALL_DATABASE_CLUBS);

              siblingB.status = 'FINISHED';
              siblingB.homeScore = sHScore;
              siblingB.awayScore = sAScore;
              if (sHScore > sAScore) siblingB.winnerTeamName = siblingB.homeTeamName;
              else if (sAScore > sHScore) siblingB.winnerTeamName = siblingB.awayTeamName;
              else {
                const penH = 5;
                const penA = 4;
                siblingB.penaltyScore = `Pen: ${penH}-${penA}`;
                siblingB.winnerTeamName = siblingB.homeTeamName;
              }
              currentRecorded[siblingB.id] = { homeScore: sHScore, awayScore: sAScore };
            }
          }
        });
      }
    });
  }

  saveSavedRecordedResults(currentRecorded);

  // Deterministically recalculate all group standings and advance brackets
  recalculateCupGroupStandings(state);
  advanceKnockoutBracket(state);

  // Check Financial Prizes for User Club
  const prizesAwarded = checkAndAwardCupPrizes(state, cupId, userClubId);

  // Save back
  allStates[cupId] = state;
  saveAllCupTournamentStates(allStates, gameSeed);

  return {
    updatedState: state,
    homeScore,
    awayScore,
    events: goalEvents,
    awardedPrizes: prizesAwarded
  };
}

// -----------------------------------------------------------------------------
// BATCH SIMULATE ALL ACTIVE CUP MATCHES FOR A CALENDAR ROUND
// -----------------------------------------------------------------------------

export function simulateCupMatchesForRound(
  roundNumber: number,
  gameSeed: number = 0,
  userClubId: string = '',
  tournamentType: string = 'Apertura',
  seasonYear: number = 2026,
  recordedResults: Record<string, { homeScore: number; awayScore: number }> = {}
): {
  simulatedCount: number;
  prizesAwarded: CupPrizeEvent[];
} {
  const allStates = getAllCupTournamentStates(gameSeed);
  const liveRecorded = { ...getSavedRecordedResults(), ...recordedResults };
  let totalSimulated = 0;
  let allPrizes: CupPrizeEvent[] = [];

  let activeCupIds = [
    'copa_centroamericana',
    'concacaf_champions_cup',
    'leagues_cup',
    'copa_libertadores',
    'uefa_champions_league',
    'copa_guatemala',
    'copa_costarica',
    'copa_honduras',
    'copa_elsalvador',
    'copa_panama',
    'copa_nicaragua',
    'copa_belize',
    'copa_mexico',
    'copa_usa',
    'copa_canada',
    'copa_argentina',
    'copa_spain'
  ];

  if (tournamentType === 'Apertura') {
    activeCupIds = activeCupIds.filter(id => id !== 'concacaf_champions_cup');
  } else if (tournamentType === 'Clausura') {
    activeCupIds = activeCupIds.filter(id => id !== 'copa_centroamericana' && id !== 'leagues_cup');
  }

  const modifiedCups = new Set<string>();

  activeCupIds.forEach(cupId => {
    try {
      let state: DynamicCupTournamentState = allStates[cupId] || buildInitialCupTournamentState(cupId, gameSeed);
      let cupModified = false;

      // 1. Check scheduled fixtures corresponding to this round or unplayed prior fixtures
      state.fixtureMatches.forEach(fix => {
        const fixRoundMatch = fix.id.match(/_r(\d+)_/);
        const fixRound = fixRoundMatch ? parseInt(fixRoundMatch[1], 10) : null;

        const phaseMatch = fix.phase.match(/(?:Jornada|Matchday|Fecha)\s*(\d+)/i);
        const phaseNum = phaseMatch ? parseInt(phaseMatch[1], 10) : null;

        let isScheduledForThisOrPrior = false;
        if (fixRound !== null) {
          isScheduledForThisOrPrior = roundNumber >= fixRound;
        } else if (phaseNum !== null) {
          if (phaseNum === 1) isScheduledForThisOrPrior = roundNumber >= 3;
          else if (phaseNum === 2) isScheduledForThisOrPrior = roundNumber >= 6;
          else if (phaseNum === 3) isScheduledForThisOrPrior = roundNumber >= 9;
          else if (phaseNum === 4) isScheduledForThisOrPrior = roundNumber >= 12;
          else if (phaseNum === 5) isScheduledForThisOrPrior = roundNumber >= 13;
          else if (phaseNum === 6) isScheduledForThisOrPrior = roundNumber >= 15;
        } else if (fix.id.includes(`_r${roundNumber}_`)) {
          isScheduledForThisOrPrior = true;
        }

        if (isScheduledForThisOrPrior && fix.status === 'SCHEDULED') {
          const recorded = findRecordedMatchResult(fix.id, fix.homeTeamName, fix.awayTeamName, liveRecorded);
          
          // Never auto-simulate unplayed matches involving the user's club!
          const homeClub = findClubByNameOrHint(fix.homeTeamName);
          const awayClub = findClubByNameOrHint(fix.awayTeamName);
          const isUserMatch = !!userClubId && ((homeClub && homeClub.id === userClubId) || (awayClub && awayClub.id === userClubId) || fix.id.includes(userClubId));
          if (isUserMatch && !recorded) {
            return;
          }

          const res = simulateCupMatch(
            cupId,
            fix.id,
            gameSeed,
            userClubId,
            recorded?.homeScore,
            recorded?.awayScore,
            undefined,
            allStates
          );
          state = res.updatedState;
          liveRecorded[fix.id] = { homeScore: res.homeScore, awayScore: res.awayScore };
          totalSimulated++;
          allPrizes = [...allPrizes, ...res.awardedPrizes];
          cupModified = true;
        }
      });

      // 2. Check active bracket matches for this round aligned with calendar
      let bracketRoundIdx = -1;
      let isCorrectRoundToSimulate = false;

      if (state.id === 'concacaf_champions_cup') {
        if (roundNumber === 3 || roundNumber === 5) { bracketRoundIdx = 0; isCorrectRoundToSimulate = true; } // Primera Ronda
        else if (roundNumber === 7 || roundNumber === 9) { bracketRoundIdx = 1; isCorrectRoundToSimulate = true; } // Octavos
        else if (roundNumber === 12 || roundNumber === 13) { bracketRoundIdx = 2; isCorrectRoundToSimulate = true; } // Cuartos
        else if (roundNumber === 15 || roundNumber === 16) { bracketRoundIdx = 3; isCorrectRoundToSimulate = true; } // Semis
        else if (roundNumber === 17) { bracketRoundIdx = 4; isCorrectRoundToSimulate = true; } // Final
      } else if (state.isNational) {
        if (roundNumber === 2 || roundNumber === 5 || roundNumber === 8) {
          bracketRoundIdx = 0; // Octavos
          isCorrectRoundToSimulate = true;
        } else if (roundNumber === 11 || roundNumber === 14) {
          bracketRoundIdx = 1; // Cuartos
          isCorrectRoundToSimulate = true;
        } else if (roundNumber === 17 || roundNumber === 19) {
          bracketRoundIdx = 2; // Semis
          isCorrectRoundToSimulate = true;
        } else if (roundNumber === 22) {
          bracketRoundIdx = 3; // Final
          isCorrectRoundToSimulate = true;
        }
      } else {
        if (roundNumber === 15 || roundNumber === 16) {
          bracketRoundIdx = 0; // Cuartos
          isCorrectRoundToSimulate = true;
        } else if (roundNumber === 18 || roundNumber === 20) {
          bracketRoundIdx = 1; // Semis
          isCorrectRoundToSimulate = true;
        } else if (roundNumber === 21) {
          bracketRoundIdx = 2; // Final
          isCorrectRoundToSimulate = true;
        }
      }

      if (bracketRoundIdx >= 0 && isCorrectRoundToSimulate && state.bracket[bracketRoundIdx]) {
        const bRound = state.bracket[bracketRoundIdx];
        bRound.matches.forEach(m => {
          if (m.status === 'SCHEDULED' && !m.homeTeamName.includes('Ganador') && !m.awayTeamName.includes('Ganador') && !m.homeTeamName.includes('Grupo') && !m.awayTeamName.includes('Grupo')) {
            const recorded = findRecordedMatchResult(m.id, m.homeTeamName, m.awayTeamName, liveRecorded);
            
            // Never auto-simulate unplayed matches involving the user's club!
            const homeClub = findClubByNameOrHint(m.homeTeamName);
            const awayClub = findClubByNameOrHint(m.awayTeamName);
            const isUserMatch = !!userClubId && ((homeClub && homeClub.id === userClubId) || (awayClub && awayClub.id === userClubId) || m.id.includes(userClubId));
            if (isUserMatch && !recorded) {
              return;
            }

            const res = simulateCupMatch(
              cupId,
              m.id,
              gameSeed,
              userClubId,
              recorded?.homeScore,
              recorded?.awayScore,
              undefined,
              allStates
            );
            state = res.updatedState;
            liveRecorded[m.id] = { homeScore: res.homeScore, awayScore: res.awayScore };
            totalSimulated++;
            allPrizes = [...allPrizes, ...res.awardedPrizes];
            cupModified = true;
          }
        });
      }

      // Play-in matches for Copa Centroamericana (Round 16 - Vuelta)
      if (roundNumber === 16 && state.playInBracket && state.playInBracket[0]) {
        state.playInBracket[0].matches.forEach(m => {
          if (m.status === 'SCHEDULED' && !m.homeTeamName.includes('Perdedor') && !m.awayTeamName.includes('Perdedor')) {
            const recorded = findRecordedMatchResult(m.id, m.homeTeamName, m.awayTeamName, liveRecorded);
            
            // Never auto-simulate unplayed matches involving the user's club!
            const homeClub = findClubByNameOrHint(m.homeTeamName);
            const awayClub = findClubByNameOrHint(m.awayTeamName);
            const isUserMatch = !!userClubId && ((homeClub && homeClub.id === userClubId) || (awayClub && awayClub.id === userClubId) || m.id.includes(userClubId));
            if (isUserMatch && !recorded) {
              return;
            }

            const res = simulateCupMatch(
              cupId,
              m.id,
              gameSeed,
              userClubId,
              recorded?.homeScore,
              recorded?.awayScore,
              undefined,
              allStates
            );
            state = res.updatedState;
            liveRecorded[m.id] = { homeScore: res.homeScore, awayScore: res.awayScore };
            totalSimulated++;
            allPrizes = [...allPrizes, ...res.awardedPrizes];
            cupModified = true;
          }
        });
      }

      if (cupModified) {
        // Sync and advance bracket state only if matches were simulated
        const advRes = syncAndAdvanceCupTournamentState(state, liveRecorded, gameSeed, userClubId);
        if (advRes.awardedPrizes && advRes.awardedPrizes.length > 0) {
          allPrizes = [...allPrizes, ...advRes.awardedPrizes];
        }
        allStates[cupId] = state;
        modifiedCups.add(cupId);
      }
    } catch (e) {
      console.error(`Error simulating cup matches for ${cupId}:`, e);
    }
  });

  saveSavedRecordedResults(liveRecorded);
  modifiedCups.forEach(cupId => {
    saveSingleCupTournamentState(cupId, allStates[cupId]);
  });

  return {
    simulatedCount: totalSimulated,
    prizesAwarded: allPrizes
  };
}

// -----------------------------------------------------------------------------
// BATCH SIMULATE CURRENT CUP PHASE
// -----------------------------------------------------------------------------

export function simulateCurrentCupPhase(
  cupId: string,
  gameSeed: number = 0,
  userClubId: string = ''
): {
  updatedState: DynamicCupTournamentState;
  simulatedMatchesCount: number;
  prizesAwarded: CupPrizeEvent[];
} {
  const allStates = getAllCupTournamentStates(gameSeed);
  let state: DynamicCupTournamentState = allStates[cupId] || buildInitialCupTournamentState(cupId, gameSeed);

  let simulatedCount = 0;
  let allPrizes: CupPrizeEvent[] = [];

  let unplayedGroupMatch = state.fixtureMatches.find(m => m.status === 'SCHEDULED');
  if (unplayedGroupMatch) {
    const targetPhase = unplayedGroupMatch.phase;
    const matchesInPhase = state.fixtureMatches.filter(m => m.phase === targetPhase && m.status === 'SCHEDULED');

    matchesInPhase.forEach(m => {
      const res = simulateCupMatch(cupId, m.id, gameSeed, userClubId, undefined, undefined, undefined, allStates);
      state = res.updatedState;
      simulatedCount++;
      allPrizes = [...allPrizes, ...res.awardedPrizes];
    });

    const nextUnplayed = state.fixtureMatches.find(m => m.status === 'SCHEDULED');
    if (nextUnplayed) {
      state.currentPhaseName = nextUnplayed.phase;
    } else if (state.bracket.length > 0) {
      state.currentPhaseName = state.bracket[0].name;
    }
  } else {
    for (const round of state.bracket) {
      const unplayed = round.matches.filter(m => m.status === 'SCHEDULED' && !m.homeTeamName.includes('Ganador') && !m.awayTeamName.includes('Ganador') && !m.homeTeamName.includes('Grupo') && !m.awayTeamName.includes('Grupo'));
      if (unplayed.length > 0) {
        unplayed.forEach(m => {
          const res = simulateCupMatch(cupId, m.id, gameSeed, userClubId, undefined, undefined, undefined, allStates);
          state = res.updatedState;
          simulatedCount++;
          allPrizes = [...allPrizes, ...res.awardedPrizes];
        });
        state.currentPhaseName = round.name;
        break;
      }
    }
  }

  // Run full sync & advance to ensure standings & playoffs connect immediately
  const advRes = syncAndAdvanceCupTournamentState(state, getSavedRecordedResults(), gameSeed, userClubId);
  if (advRes.awardedPrizes && advRes.awardedPrizes.length > 0) {
    allPrizes = [...allPrizes, ...advRes.awardedPrizes];
  }

  allStates[cupId] = state;
  saveAllCupTournamentStates(allStates, gameSeed);

  return {
    updatedState: state,
    simulatedMatchesCount: simulatedCount,
    prizesAwarded: allPrizes
  };
}
