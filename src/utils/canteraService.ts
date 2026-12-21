import { ClubProfile, Player } from '../types';
import { getItemForCurrentSave, setItemForCurrentSave } from './saveManager';
import { FIRST_NAMES, LAST_NAMES, NATIONALITY_FLAG_MAP, getCompleteClubRoster, saveClubRoster, calculatePlayerFinance } from './players';
import { recordPlayerClubTransfer } from './playerCareerEngine';
import { getClubFacilityData } from './clubService';
import { invalidateTransferMarketCache } from './transferMarketCache';

export type YouthFocus = 'balanced' | 'physical' | 'technique' | 'tactical' | 'shooting';

export interface YouthProspect {
  id: string;
  name: string;
  age: number;
  position: 'POR' | 'DEF' | 'MED' | 'DEL';
  currentRating: number;
  potentialRating: number;
  potentialStars: number;
  potentialRange: [number, number];
  nationality: string;
  flag: string;
  scoutReport: string;
  trainingFocus: YouthFocus;
  progressPct: number;
  pace: number;
  technique: number;
  tactical: number;
  physical: number;
  shooting: number;
  personality: string;
  joinedSeason: string;
  marketValueUSD: number;
  wageUSD: number;
}

export interface YouthMatchResult {
  round: number;
  opponent: string;
  opponentFlag: string;
  score: [number, number];
  isHome: boolean;
  scorers: string[];
}

const PERSONALITIES = [
  'Trabajador Incansable',
  'Líder Natural',
  'Disciplinado y Enfocado',
  'Joya Técnica',
  'Competitivo Feroz',
  'Sereno y Táctico'
];

const SCOUT_REPORTS: Record<string, string[]> = {
  POR: [
    'Reflejos felinos bajo los tres palos y gran seguridad en balones cruzados.',
    'Excelente estirada y buena comunicación ordenando la zaga defensiva.',
    'Gran juego con los pies para salir jugando desde el fondo con serenidad.'
  ],
  DEF: [
    'Central implacable en el uno contra uno con gran contundencia aérea.',
    'Lateral veloz con excelente repliegue y proyección ofensiva por la banda.',
    'Marcador sobrio con gran lectura para anticipar pases rivales.'
  ],
  MED: [
    'Volante creativo con visión panorámica y pase milimétrico entre líneas.',
    'Centrocampista box-to-box con despliegue incansable y recuperación limpia.',
    'Mediocentro organizador que maneja los tiempos del partido con madurez.'
  ],
  DEL: [
    'Delantero explosivo con zancada imponente y definición clínica en el área.',
    'Extremo desequilibrante con cambio de ritmo letal en el regate individual.',
    'Goleador oportunista con gran instinto para ubicarse donde cae el rebote.'
  ]
};

function getPseudoRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function generateSingleProspect(
  club: ClubProfile,
  indexSeed: number,
  trainingFacilityLevel: number = 1
): YouthProspect {
  const now = Date.now();
  const seed = now + indexSeed * 37 + (club.rating || 60);

  const positions: Array<'POR' | 'DEF' | 'MED' | 'DEL'> = ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL'];
  const pos = positions[Math.floor(getPseudoRandom(seed + 1) * positions.length)];

  // Nationality
  const homeNat = NATIONALITY_FLAG_MAP[club.leagueId] || { name: club.country || 'Guatemala', flag: club.countryFlag || '🇬🇹', key: 'gt' };
  const fnList = FIRST_NAMES[homeNat.key] || FIRST_NAMES.es;
  const lnList = LAST_NAMES[homeNat.key] || LAST_NAMES.es;

  const fName = fnList[Math.floor(getPseudoRandom(seed + 2) * fnList.length)];
  const lName1 = lnList[Math.floor(getPseudoRandom(seed + 3) * lnList.length)];
  const lName2 = lnList[Math.floor(getPseudoRandom(seed + 4) * lnList.length)];
  const fullName = `${fName} ${lName1} ${lName2}`;

  const age = 15 + Math.floor(getPseudoRandom(seed + 5) * 4); // 15 to 18

  // Ratings calculation based on club rating and training facility level
  const facBonus = (trainingFacilityLevel - 1) * 3; // +0 to +12
  const clubBaseRating = Math.max(45, Math.min(85, club.rating));
  
  const currentOvr = Math.max(38, Math.min(74, Math.round(clubBaseRating - 20 + facBonus + (getPseudoRandom(seed + 6) * 8 - 4))));
  
  // Potential calculation
  const potentialOvr = Math.min(94, Math.max(currentOvr + 10, Math.round(currentOvr + 14 + (facBonus * 1.5) + (getPseudoRandom(seed + 7) * 10))));
  
  // Potential stars (1 to 5)
  let stars = 3;
  if (potentialOvr >= 88) stars = 5;
  else if (potentialOvr >= 80) stars = 4;
  else if (potentialOvr >= 70) stars = 3;
  else stars = 2;

  const minRange = Math.max(currentOvr + 4, potentialOvr - 4);
  const maxRange = potentialOvr;

  // Attributes
  const pace = Math.min(95, Math.max(40, Math.round(currentOvr + (getPseudoRandom(seed + 8) * 16 - 8))));
  const technique = Math.min(95, Math.max(40, Math.round(currentOvr + (getPseudoRandom(seed + 9) * 16 - 8))));
  const tactical = Math.min(95, Math.max(40, Math.round(currentOvr + (getPseudoRandom(seed + 10) * 16 - 8))));
  const physical = Math.min(95, Math.max(40, Math.round(currentOvr + (getPseudoRandom(seed + 11) * 16 - 8))));
  const shooting = Math.min(95, Math.max(40, Math.round(currentOvr + (getPseudoRandom(seed + 12) * 16 - 8))));

  const reportList = SCOUT_REPORTS[pos] || SCOUT_REPORTS.MED;
  const report = reportList[Math.floor(getPseudoRandom(seed + 13) * reportList.length)];
  const personality = PERSONALITIES[Math.floor(getPseudoRandom(seed + 14) * PERSONALITIES.length)];

  // Finance estimate
  const fin = calculatePlayerFinance(currentOvr, club.leagueId, age, pos);

  return {
    id: `youth_${club.id}_${Date.now()}_${indexSeed}_${Math.floor(Math.random() * 1000)}`,
    name: fullName,
    age,
    position: pos,
    currentRating: currentOvr,
    potentialRating: potentialOvr,
    potentialStars: stars,
    potentialRange: [minRange, maxRange],
    nationality: homeNat.name,
    flag: homeNat.flag,
    scoutReport: report,
    trainingFocus: 'balanced',
    progressPct: Math.floor(getPseudoRandom(seed + 15) * 40) + 10,
    pace,
    technique,
    tactical,
    physical,
    shooting,
    personality,
    joinedSeason: '2026/27',
    marketValueUSD: fin.valueUSD,
    wageUSD: fin.wageUSD
  };
}

export function getClubYouthAcademy(club: ClubProfile): YouthProspect[] {
  const cacheKey = `youth_academy_${club.id}`;
  const saved = getItemForCurrentSave(cacheKey);

  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {}
  }

  // Generate initial generation of 4-5 prospects
  const facData = getClubFacilityData(club);
  const facLvl = facData.facilities.level || 1;
  const initialProspects: YouthProspect[] = [];

  for (let i = 0; i < 5; i++) {
    initialProspects.push(generateSingleProspect(club, i + 1, facLvl));
  }

  saveClubYouthAcademy(club.id, initialProspects);
  return initialProspects;
}

export function saveClubYouthAcademy(clubId: string, prospects: YouthProspect[]): void {
  const cacheKey = `youth_academy_${clubId}`;
  setItemForCurrentSave(cacheKey, JSON.stringify(prospects));
}

export function promoteYouthProspect(club: ClubProfile, prospectId: string): { success: boolean; player?: Player; message: string } {
  const academy = getClubYouthAcademy(club);
  const prospect = academy.find(p => p.id === prospectId);

  if (!prospect) {
    return { success: false, message: 'Jugador no encontrado en la cantera.' };
  }

  const currentRoster = getCompleteClubRoster(club);
  if (currentRoster.length >= 35) {
    return { success: false, message: 'La plantilla del primer equipo ha alcanzado el límite máximo (35 jugadores).' };
  }

  const fin = calculatePlayerFinance(prospect.currentRating, club.leagueId, prospect.age, prospect.position);

  const newPlayer: Player = {
    id: `promoted_${prospect.id}`,
    name: prospect.name,
    position: prospect.position,
    rating: prospect.currentRating,
    age: prospect.age,
    nationality: prospect.nationality,
    flag: prospect.flag,
    valueFormatted: fin.valFormatted,
    wageFormatted: fin.wageFormatted,
    contractYears: 3,
    progressionPercent: 10,
    potential: prospect.potentialRating,
    potentialRevealed: true,
    potentialStatus: prospect.potentialRating >= 85 ? 'ESTRELLA_MUNDIAL' : prospect.potentialRating >= 75 ? 'PROMETEDOR' : 'REGULAR',
    isStarter: false
  };

  // Add to roster
  const updatedRoster = [...currentRoster, newPlayer];
  saveClubRoster(club.id, updatedRoster);
  invalidateTransferMarketCache();

  // Register career period
  recordPlayerClubTransfer({
    player: newPlayer,
    fromClub: undefined,
    toClub: club,
    seasonYear: 2026,
    tournamentType: 'Apertura',
  });

  // Remove from youth academy
  const updatedAcademy = academy.filter(p => p.id !== prospectId);
  saveClubYouthAcademy(club.id, updatedAcademy);

  return {
    success: true,
    player: newPlayer,
    message: `¡${prospect.name} (${prospect.position}, ${prospect.currentRating} OVR) ha firmado contrato profesional por 3 años y se une al primer equipo!`
  };
}

export function dismissYouthProspect(clubId: string, prospectId: string): YouthProspect[] {
  const academy = getClubYouthAcademy({ id: clubId } as ClubProfile);
  const updated = academy.filter(p => p.id !== prospectId);
  saveClubYouthAcademy(clubId, updated);
  return updated;
}

export function updateProspectTrainingFocus(clubId: string, prospectId: string, focus: YouthFocus): YouthProspect[] {
  const academy = getClubYouthAcademy({ id: clubId } as ClubProfile);
  const updated = academy.map(p => {
    if (p.id === prospectId) {
      return { ...p, trainingFocus: focus };
    }
    return p;
  });
  saveClubYouthAcademy(clubId, updated);
  return updated;
}

export function scoutNewGenerationTrial(club: ClubProfile): { updatedAcademy: YouthProspect[]; newCount: number } {
  const academy = getClubYouthAcademy(club);
  const facData = getClubFacilityData(club);
  const facLvl = facData.facilities.level || 1;

  // Add up to fill 6 slots
  const slotsAvailable = Math.max(1, 6 - academy.length);
  const newProspects: YouthProspect[] = [];

  for (let i = 0; i < slotsAvailable; i++) {
    newProspects.push(generateSingleProspect(club, Date.now() + i, facLvl));
  }

  const updated = [...academy, ...newProspects].slice(0, 6);
  saveClubYouthAcademy(club.id, updated);

  return {
    updatedAcademy: updated,
    newCount: newProspects.length
  };
}

export function trainYouthAcademyRound(club: ClubProfile): YouthProspect[] {
  const academy = getClubYouthAcademy(club);
  const facData = getClubFacilityData(club);
  const facLvl = facData.facilities.level || 1;

  const updated = academy.map(p => {
    const growthRate = 8 + facLvl * 4; // 12% to 28% growth per session
    let newProgress = p.progressPct + growthRate;
    let newRating = p.currentRating;

    if (newProgress >= 100 && newRating < p.potentialRating) {
      newProgress = newProgress - 100;
      newRating += 1;
    } else if (newProgress >= 100) {
      newProgress = 99;
    }

    return {
      ...p,
      currentRating: newRating,
      progressPct: newProgress
    };
  });

  saveClubYouthAcademy(club.id, updated);
  return updated;
}
