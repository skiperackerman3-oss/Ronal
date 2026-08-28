import { ClubProfile, Player } from '../types';
import { LEAGUE_ECONOMIES, calculateClubFinancials, parseFormattedCurrency, parseCapacity } from './finance';
import { getCompleteClubRoster } from './players';
import { getItemForCurrentSave, setItemForCurrentSave } from './saveManager';
import { ALL_DATABASE_CLUBS } from '../data/clubs';
import { isSameTeam } from './cupTournamentEngine';
import { getTrainingLevelConfig } from './trainingService';
import { getMedicalLevelConfig } from './medicalService';

export interface ClubFacility {
  level: number;
  maxLevel: number;
  conditionPct: number; // e.g. 98% (2% envejecimiento)
  upkeepCostUSD: number;
  upgradeCostUSD: number;
  primaryStatLabel: string;
  primaryStatValue: string;
  secondaryStatLabel?: string;
  secondaryStatValue?: string;
  nextPrimaryStatValue: string;
  nextSecondaryStatValue?: string;
}

export interface ClubFacilityData {
  stadium: ClubFacility & { capacity: number; nextCapacity: number; effectOnMatchPct: number; nextEffectPct: number; name: string };
  facilities: ClubFacility & { youthScoutQualityPct: number; nextYouthQualityPct: number; maxStaff: number; nextMaxStaff: number; isYouthActive: boolean };
  marketing: ClubFacility & { fanIncomePct: number; nextFanIncomePct: number; maxSponsors: number; nextMaxSponsors: number };
  medical: ClubFacility & { injuryRecoveryPct: number; nextInjuryRecoveryPct: number; physicalPreventionPct: number; nextPhysicalPreventionPct: number };
}

export interface FinancialTransaction {
  id: string;
  seasonYear: number;
  subject: string;
  type: 'sale' | 'purchase' | 'income' | 'expense' | 'sponsor' | 'affiliate';
  amountUSD: number;
  amountFormatted: string;
  playerAvatarSeed?: string;
  playerRating?: number;
  destinationClub?: string;
}

export interface TrophyRecord {
  id: string;
  name: string;
  count: number;
  colorBg: string;
  colorBorder: string;
  icon: string;
}

export interface SeasonHonor {
  id: string;
  seasonYear: number;
  title: string;
  colorType: 'champion' | 'supercup' | 'continental' | 'runner_up' | 'cup';
  icon: string;
}

export interface HistoricalPosition {
  seasonYear: number;
  position: number; // 1, 2, 3...
  points: number;
  title?: string;
}

export interface ClubLegend {
  id: string;
  name: string;
  period: string;
  position: string;
  goalsOrCleanSheets: string;
  matchesPlayed: number;
  honors: string;
  rating: number;
}

export interface YouthProspect {
  id: string;
  name: string;
  age: number;
  position: 'POR' | 'DEF' | 'MED' | 'DEL';
  currentRating: number;
  potentialRating: number;
  nationality: string;
  flag: string;
  scoutReport: string;
}

export interface SponsorDeal {
  id: string;
  brandName: string;
  category: string;
  weeklyPayoutUSD: number;
  annualPayoutUSD: number;
  durationSeasons: number;
  bonusForTitleUSD: number;
  isSigned: boolean;
}

// Pseudo random generator helper based on seed string
function hashSeed(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// Currency format helper adapting to global Euro standard
export function formatMoneyAmount(amountUSD: number, _leagueId?: string): string {
  const currencySymbol = '€';

  if (Math.abs(amountUSD) >= 1_000_000_000) {
    return `${currencySymbol}${(amountUSD / 1_000_000_000).toFixed(1)}B`;
  }
  if (Math.abs(amountUSD) >= 1_000_000) {
    return `${currencySymbol}${(amountUSD / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(amountUSD) >= 1_000) {
    return `${currencySymbol}${(amountUSD / 1_000).toFixed(0)}K`;
  }
  return `${currencySymbol}${amountUSD}`;
}

export function getClubFacilityData(club: ClubProfile): ClubFacilityData {
  const saved = getItemForCurrentSave(`facilities_${club.id}`);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {}
  }

  const seed = hashSeed(club.id);
  const capacity = parseCapacity(club.stadiumCapacity);
  const clubBaseLevel = Math.max(1, Math.min(10, Math.floor(club.rating / 10)));
  const leagueConfig = LEAGUE_ECONOMIES[club.leagueId] || LEAGUE_ECONOMIES.guatemala;
  
  // Cost multiplier based on economic tier
  const tierCostMult = leagueConfig.tierLevel === 'elite' ? 40 :
                       leagueConfig.tierLevel === 'high' ? 8 :
                       leagueConfig.tierLevel === 'mid_international' ? 2.5 :
                       leagueConfig.tierLevel === 'central_america_top' ? 0.35 :
                       leagueConfig.tierLevel === 'central_america_mid' ? 0.15 : 0.05;

  const stadiumLvl = Math.max(2, Math.min(9, clubBaseLevel));
  const stadiumUpgradeCost = Math.round(5000000 * Math.pow(1.6, stadiumLvl) * tierCostMult);
  const stadiumUpkeep = Math.round(35000 * stadiumLvl * tierCostMult);

  const facLvl = Math.max(1, Math.min(5, Math.floor((club.rating - 5) / 10)));
  const currentTrainingCfg = getTrainingLevelConfig(facLvl);
  const nextTrainingCfg = getTrainingLevelConfig(facLvl + 1);

  const mktLvl = Math.max(1, Math.min(8, Math.floor((club.titles + 10) / 10)));
  const mktUpgradeCost = Math.round(2000000 * Math.pow(1.4, mktLvl) * tierCostMult);

  const medLvl = Math.max(1, Math.min(5, Math.floor((club.rating - 8) / 10)));
  const currentMedicalCfg = getMedicalLevelConfig(medLvl);
  const nextMedicalCfg = getMedicalLevelConfig(medLvl + 1);

  const data: ClubFacilityData = {
    stadium: {
      name: club.stadium,
      level: stadiumLvl,
      maxLevel: 10,
      conditionPct: 98 - (seed % 6),
      capacity: capacity,
      nextCapacity: Math.round(capacity * 1.16),
      effectOnMatchPct: 10 + stadiumLvl * 2,
      nextEffectPct: 10 + (stadiumLvl + 1) * 2,
      upkeepCostUSD: stadiumUpkeep,
      upgradeCostUSD: stadiumUpgradeCost,
      primaryStatLabel: 'Capacidad',
      primaryStatValue: `${capacity.toLocaleString()}`,
      nextPrimaryStatValue: `${Math.round(capacity * 1.16).toLocaleString()}`,
      secondaryStatLabel: 'Efecto en el partido',
      secondaryStatValue: `${10 + stadiumLvl * 2}%`,
      nextSecondaryStatValue: `${10 + (stadiumLvl + 1) * 2}%`
    },
    facilities: {
      level: facLvl,
      maxLevel: 5,
      conditionPct: 98 - ((seed >> 2) % 6),
      youthScoutQualityPct: currentTrainingCfg.youthQuality,
      nextYouthQualityPct: nextTrainingCfg.youthQuality,
      maxStaff: currentTrainingCfg.maxStaff,
      nextMaxStaff: nextTrainingCfg.maxStaff,
      isYouthActive: true,
      upkeepCostUSD: currentTrainingCfg.upkeepCostUSD,
      upgradeCostUSD: nextTrainingCfg.upgradeCostUSD,
      primaryStatLabel: 'Calidad de jugador joven, Scouting',
      primaryStatValue: `${currentTrainingCfg.youthQuality}%`,
      nextPrimaryStatValue: `${nextTrainingCfg.youthQuality}%`,
      secondaryStatLabel: 'Máximo Personal',
      secondaryStatValue: `${currentTrainingCfg.maxStaff}`,
      nextSecondaryStatValue: `${nextTrainingCfg.maxStaff}`
    },
    marketing: {
      level: mktLvl,
      maxLevel: 10,
      conditionPct: 100,
      fanIncomePct: 10 + mktLvl * 4,
      nextFanIncomePct: 10 + (mktLvl + 1) * 4,
      maxSponsors: Math.min(5, 1 + Math.floor(mktLvl / 2)),
      nextMaxSponsors: Math.min(5, 1 + Math.floor((mktLvl + 1) / 2)),
      upkeepCostUSD: 0,
      upgradeCostUSD: mktUpgradeCost,
      primaryStatLabel: 'Ingresos por afición',
      primaryStatValue: `${10 + mktLvl * 4}%`,
      nextPrimaryStatValue: `${10 + (mktLvl + 1) * 4}%`,
      secondaryStatLabel: 'Máximo Patrocinio',
      secondaryStatValue: `${Math.min(5, 1 + Math.floor(mktLvl / 2))}`,
      nextSecondaryStatValue: `${Math.min(5, 1 + Math.floor((mktLvl + 1) / 2))}`
    },
    medical: {
      level: medLvl,
      maxLevel: 5,
      conditionPct: 100,
      injuryRecoveryPct: currentMedicalCfg.injuryRecoveryPct,
      nextInjuryRecoveryPct: nextMedicalCfg.injuryRecoveryPct,
      physicalPreventionPct: currentMedicalCfg.physicalPreventionPct,
      nextPhysicalPreventionPct: nextMedicalCfg.physicalPreventionPct,
      upkeepCostUSD: currentMedicalCfg.upkeepCostUSD,
      upgradeCostUSD: nextMedicalCfg.upgradeCostUSD,
      primaryStatLabel: 'Velocidad recuperación de lesiones',
      primaryStatValue: `${currentMedicalCfg.injuryRecoveryPct}%`,
      nextPrimaryStatValue: `${nextMedicalCfg.injuryRecoveryPct}%`,
      secondaryStatLabel: 'Prevención física',
      secondaryStatValue: `${currentMedicalCfg.physicalPreventionPct}%`,
      nextSecondaryStatValue: `${nextMedicalCfg.physicalPreventionPct}%`
    }
  };

  return data;
}

export function saveClubFacilityData(clubId: string, data: ClubFacilityData) {
  try {
    setItemForCurrentSave(`facilities_${clubId}`, JSON.stringify(data));
  } catch {}
}

export function getClubTransactions(club: ClubProfile): FinancialTransaction[] {
  const leagueId = club.leagueId;
  const currentYear = 2026;

  // Attempt to load real game logs first
  const savedLogs = getItemForCurrentSave(`financial_logs_${club.id}`);
  if (savedLogs) {
    try {
      const parsedLogs = JSON.parse(savedLogs);
      if (Array.isArray(parsedLogs) && parsedLogs.length > 0) {
        const roster = getCompleteClubRoster(club);
        return parsedLogs.map((log: any) => {
          const descLower = (log.description || '').toLowerCase();
          let mappedType: 'sale' | 'purchase' | 'income' | 'expense' | 'sponsor' | 'affiliate' = log.type === 'income' ? 'income' : 'expense';
          
          if (descLower.includes('venta') || descLower.includes('vendido')) {
            mappedType = 'sale';
          } else if (descLower.includes('fichaje') || descLower.includes('comprado') || descLower.includes('compra')) {
            mappedType = 'purchase';
          } else if (descLower.includes('patrocinio') || descLower.includes('sponsor')) {
            mappedType = 'sponsor';
          } else if (descLower.includes('convenio') || descLower.includes('afiliado')) {
            mappedType = 'affiliate';
          }

          // Try to match player to find rating and avatar
          let playerRating: number | undefined = undefined;
          let playerAvatarSeed: string | undefined = undefined;
          const matchedPlayer = roster.find(p => log.description.includes(p.name));
          if (matchedPlayer) {
            playerRating = matchedPlayer.rating;
            playerAvatarSeed = matchedPlayer.id;
          }

          // Extract year from date, e.g. "12 Octubre 2026"
          const dateParts = (log.date || '').split(' ');
          const yearVal = parseInt(dateParts[dateParts.length - 1], 10) || currentYear;

          return {
            id: log.id,
            seasonYear: yearVal,
            subject: log.description,
            type: mappedType,
            amountUSD: log.type === 'income' ? log.amountUSD : -log.amountUSD,
            amountFormatted: formatMoneyAmount(log.amountUSD, leagueId),
            playerAvatarSeed,
            playerRating
          };
        });
      }
    } catch {}
  }

  // If no logs exist, return empty array to start strictly from zero and contain only in-game used transactions
  return [];
}

export function getClubTrophies(club: ClubProfile): TrophyRecord[] {
  const seed = hashSeed(club.id);
  const titles = club.titles;
  const isTopClub = titles >= 20;

  const continentalCount = isTopClub ? Math.max(1, Math.floor(titles / 6)) : (seed % 3 === 0 ? 1 : 0);
  const leagueCount = Math.max(0, titles - continentalCount);
  const cupCount = Math.max(1, Math.floor(titles / 3));
  const youthLeagueCount = Math.max(0, Math.floor(titles / 8));

  return [
    {
      id: 'continental',
      name: club.confederationId === 'uefa' ? 'UEFA Champions' : club.confederationId === 'conmebol' ? 'Copa Libertadores' : 'Concacaf Champions Cup',
      count: continentalCount,
      colorBg: 'bg-amber-600/90 text-white',
      colorBorder: 'border-amber-500',
      icon: '🏆'
    },
    {
      id: 'national_league',
      name: club.leagueName || 'Liga Nacional',
      count: leagueCount,
      colorBg: 'bg-red-700/90 text-white',
      colorBorder: 'border-red-600',
      icon: '🏆'
    },
    {
      id: 'national_cup',
      name: 'Copa Nacional / Supercopa',
      count: cupCount,
      colorBg: 'bg-blue-600/90 text-white',
      colorBorder: 'border-blue-500',
      icon: '🥈'
    },
    {
      id: 'youth_cup',
      name: 'Liga de Fuerzas Básicas / Juvenil',
      count: youthLeagueCount,
      colorBg: 'bg-purple-700/90 text-white',
      colorBorder: 'border-purple-600',
      icon: '🎖️'
    }
  ];
}

export function getClubSeasonHonors(club: ClubProfile): SeasonHonor[] {
  const seed = hashSeed(club.id);
  const currentYear = 2026;

  return [
    {
      id: 'h-1',
      seasonYear: currentYear,
      title: `${club.country} Super Cup Campeón.`,
      colorType: 'supercup',
      icon: club.countryFlag
    },
    {
      id: 'h-2',
      seasonYear: currentYear,
      title: `${club.leagueName} (1. Liga) Campeón.`,
      colorType: 'champion',
      icon: club.countryFlag
    },
    {
      id: 'h-3',
      seasonYear: currentYear,
      title: `Torneo Continental Juvenil Campeón.`,
      colorType: 'supercup',
      icon: '🏆'
    },
    {
      id: 'h-4',
      seasonYear: currentYear,
      title: `Champions League (Cuartos de final) finalizado.`,
      colorType: 'continental',
      icon: '⭐'
    },
    {
      id: 'h-5',
      seasonYear: currentYear,
      title: `Copa Nacional Campeón.`,
      colorType: 'cup',
      icon: club.countryFlag
    },
    {
      id: 'h-6',
      seasonYear: currentYear - 1,
      title: `Supercopa Internacional Campeón.`,
      colorType: 'continental',
      icon: '🏆'
    },
    {
      id: 'h-7',
      seasonYear: currentYear - 1,
      title: `${club.country} Super Cup Campeón.`,
      colorType: 'supercup',
      icon: club.countryFlag
    },
    {
      id: 'h-8',
      seasonYear: currentYear - 1,
      title: `${club.leagueName} (1. Liga) Campeón.`,
      colorType: 'champion',
      icon: club.countryFlag
    },
    {
      id: 'h-9',
      seasonYear: currentYear - 1,
      title: `Torneo Juvenil Campeón.`,
      colorType: 'supercup',
      icon: '🏆'
    }
  ];
}

export function getClubHistoricalPositions(club: ClubProfile): HistoricalPosition[] {
  const seed = hashSeed(club.id);
  const currentYear = 2026;
  const isPowerhouse = club.rating >= 75 || club.titles > 15;
  const positions: HistoricalPosition[] = [];

  for (let i = 0; i < 20; i++) {
    const yr = currentYear - (19 - i);
    let pos = 1;
    if (isPowerhouse) {
      pos = ((seed + i * 3) % 10 < 7) ? 1 : ((seed + i) % 2 === 0 ? 2 : 3);
    } else if (club.rating >= 60) {
      pos = 1 + ((seed + i * 5) % 6);
    } else {
      pos = 3 + ((seed + i * 7) % 8);
    }
    positions.push({
      seasonYear: yr,
      position: pos,
      points: Math.max(30, 75 - pos * 4 + ((seed + i) % 7))
    });
  }

  return positions;
}

export function getClubLegends(club: ClubProfile): ClubLegend[] {
  const seed = hashSeed(club.id);
  const names = ['Carlos El Cañón Toledo', 'Juan Carlos El Pin Plata', 'Guillermo Ramírez', 'Mario Estrada', 'Edgar Cifuentes'];
  
  return [
    {
      id: 'leg-1',
      name: names[seed % names.length] || 'Eterno Capitán Histórico',
      period: '1995 - 2011',
      position: 'DEL',
      goalsOrCleanSheets: '411 Goles Oficiales',
      matchesPlayed: 562,
      honors: '15 Títulos de Liga, 5 Botas de Oro',
      rating: Math.min(95, club.rating + 12)
    },
    {
      id: 'leg-2',
      name: 'Héctor Mario Chinchilla',
      period: '2002 - 2018',
      position: 'DEF',
      goalsOrCleanSheets: '180 Vallas Invictas',
      matchesPlayed: 489,
      honors: '11 Títulos de Liga, Baluarte Defensivo',
      rating: Math.min(93, club.rating + 10)
    },
    {
      id: 'leg-3',
      name: 'Rudy Gonzalo Contreras',
      period: '2008 - 2022',
      position: 'MED',
      goalsOrCleanSheets: '142 Asistencias y 89 Goles',
      matchesPlayed: 420,
      honors: '8 Títulos de Liga, Mago del Mediocampo',
      rating: Math.min(91, club.rating + 8)
    }
  ];
}

export function getClubYouthProspects(club: ClubProfile): YouthProspect[] {
  const seed = hashSeed(club.id);
  const roster = getCompleteClubRoster(club);
  const flag = club.countryFlag;
  const nat = club.country;

  return [
    {
      id: 'y-1',
      name: 'Brayan Estuardo López',
      age: 17,
      position: 'DEL',
      currentRating: Math.max(45, club.rating - 14),
      potentialRating: Math.min(92, club.rating + 12),
      nationality: nat,
      flag: flag,
      scoutReport: 'Delantero explosivo con gran zancada y definición letal de pierna zurda.'
    },
    {
      id: 'y-2',
      name: 'Kevin Josué Monterroso',
      age: 18,
      position: 'MED',
      currentRating: Math.max(48, club.rating - 12),
      potentialRating: Math.min(90, club.rating + 10),
      nationality: nat,
      flag: flag,
      scoutReport: 'Excelente visión panorámica y pase entre líneas. Organizador de juego nato.'
    },
    {
      id: 'y-3',
      name: 'Emilio David Girón',
      age: 16,
      position: 'DEF',
      currentRating: Math.max(44, club.rating - 16),
      potentialRating: Math.min(88, club.rating + 9),
      nationality: nat,
      flag: flag,
      scoutReport: 'Central corpulento con gran timing aéreo y liderazgo en pelota parada.'
    }
  ];
}

export function getClubSponsorDeals(club: ClubProfile): SponsorDeal[] {
  const fin = calculateClubFinancials(club);
  const baseAnnual = Math.round(fin.sponsorshipsUSD / 2);
  const weekly = Math.round(baseAnnual / 52);

  return [
    {
      id: 'sp-1',
      brandName: 'Banco Continental & Inversiones',
      category: 'Patrocinador Principal (Camiseta)',
      annualPayoutUSD: baseAnnual,
      weeklyPayoutUSD: weekly,
      durationSeasons: 3,
      bonusForTitleUSD: Math.round(baseAnnual * 0.25),
      isSigned: true
    },
    {
      id: 'sp-2',
      brandName: 'Telecomunicación & Fibra Óptica 5G',
      category: 'Patrocinador Manga y Dorsal',
      annualPayoutUSD: Math.round(baseAnnual * 0.5),
      weeklyPayoutUSD: Math.round(weekly * 0.5),
      durationSeasons: 2,
      bonusForTitleUSD: Math.round(baseAnnual * 0.1),
      isSigned: true
    },
    {
      id: 'sp-3',
      brandName: 'Bebidas Energéticas & Agua Mineral',
      category: 'Patrocinador Estadio & Hidratación',
      annualPayoutUSD: Math.round(baseAnnual * 0.35),
      weeklyPayoutUSD: Math.round(weekly * 0.35),
      durationSeasons: 1,
      bonusForTitleUSD: Math.round(baseAnnual * 0.05),
      isSigned: false
    }
  ];
}

/**
 * Encuentra un objeto ClubProfile a partir de un ID, nombre, shortName, alias o referencia.
 */
export function findClubByQuery(query: string | ClubProfile | null | undefined): ClubProfile | null {
  if (!query) return null;
  if (typeof query === 'object' && 'id' in query && query.id) return query as ClubProfile;

  const qStr = query.toString().trim();
  if (!qStr) return null;
  const qLower = qStr.toLowerCase();

  // 1. Coincidencia exacta por ID
  let found = ALL_DATABASE_CLUBS.find(c => c.id.toLowerCase() === qLower);
  if (found) return found;

  // 2. Coincidencia exacta por nombre, shortName, alias o realReferenceHint
  found = ALL_DATABASE_CLUBS.find(c =>
    c.name.toLowerCase() === qLower ||
    (c.shortName && c.shortName.toLowerCase() === qLower) ||
    (c.alias && c.alias.toLowerCase() === qLower) ||
    (c.realReferenceHint && c.realReferenceHint.toLowerCase() === qLower)
  );
  if (found) return found;

  // 3. Coincidencia difusa usando isSameTeam
  found = ALL_DATABASE_CLUBS.find(c =>
    isSameTeam(c.name, qStr) ||
    (c.shortName && isSameTeam(c.shortName, qStr)) ||
    (c.alias && isSameTeam(c.alias, qStr)) ||
    (c.realReferenceHint && isSameTeam(c.realReferenceHint, qStr))
  );
  if (found) return found;

  // 4. Subcadena inclusiva
  found = ALL_DATABASE_CLUBS.find(c =>
    c.name.toLowerCase().includes(qLower) ||
    qLower.includes(c.name.toLowerCase()) ||
    (c.shortName && c.shortName.toLowerCase().includes(qLower))
  );
  if (found) return found;

  return null;
}
