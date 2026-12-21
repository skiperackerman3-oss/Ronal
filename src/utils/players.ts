import { ClubProfile, Player, ScheduledMatch, MatchState } from '../types';
import { calculateTransfermarktPlayer, getLeagueTierLevel } from './transfermarkt';
import { parseFormattedCurrency, LEAGUE_ECONOMIES, isCentralAmericanLeague, calculateCentralAmericanTargetBudget, registry } from './finance';
import { getActiveGameSeed, getItemForCurrentSave, setItemForCurrentSave, hasActiveGame } from './saveManager';
import { getPlayerAgent } from './agents';
import { isPlayerSuspendedForCompetition, CompetitionType, LeagueStatsMap } from './playerStats';

export const NATIONALITY_FLAG_MAP: Record<string, { name: string; flag: string; key: string }> = new Proxy({} as any, {
  get(target, prop: string) {
    return getNationalityFlagMap()[prop];
  },
  getOwnPropertyDescriptor(target, prop) {
    return { enumerable: true, configurable: true };
  },
  ownKeys(target) {
    return Object.keys(getNationalityFlagMap());
  }
});

var _nationalityFlagMap: Record<string, { name: string; flag: string; key: string }> | null = null;
export function getNationalityFlagMap(): Record<string, { name: string; flag: string; key: string }> {
  if (!_nationalityFlagMap) {
    _nationalityFlagMap = {
      guatemala: { name: 'Guatemala', flag: '🇬🇹', key: 'gt' },
      costarica: { name: 'Costa Rica', flag: '🇨🇷', key: 'cr' },
      honduras: { name: 'Honduras', flag: '🇭🇳', key: 'hn' },
      elsalvador: { name: 'El Salvador', flag: '🇸🇻', key: 'sv' },
      panama: { name: 'Panamá', flag: '🇵🇦', key: 'pa' },
      nicaragua: { name: 'Nicaragua', flag: '🇳🇮', key: 'ni' },
      belize: { name: 'Belice', flag: '🇧🇿', key: 'bz' },
      mexico: { name: 'México', flag: '🇲🇽', key: 'mx' },
      usa: { name: 'Estados Unidos', flag: '🇺🇸', key: 'us' },
      canada: { name: 'Canadá', flag: '🇨🇦', key: 'ca' },
      spain: { name: 'España', flag: '🇪🇸', key: 'es' },
      argentina: { name: 'Argentina', flag: '🇦🇷', key: 'ar' },
      brazil: { name: 'Brasil', flag: '🇧🇷', key: 'br' },
      colombia: { name: 'Colombia', flag: '🇨🇴', key: 'co' },
      chile: { name: 'Chile', flag: '🇨🇱', key: 'cl' },
      uruguay: { name: 'Uruguay', flag: '🇺🇾', key: 'uy' }
    };
  }
  return _nationalityFlagMap;
}

export const FIRST_NAMES: Record<string, string[]> = new Proxy({} as any, {
  get(target, prop: string) {
    return getFirstNamesPool()[prop];
  },
  getOwnPropertyDescriptor(target, prop) {
    return { enumerable: true, configurable: true };
  },
  ownKeys(target) {
    return Object.keys(getFirstNamesPool());
  }
});

export const LAST_NAMES: Record<string, string[]> = new Proxy({} as any, {
  get(target, prop: string) {
    return getLastNamesPool()[prop];
  },
  getOwnPropertyDescriptor(target, prop) {
    return { enumerable: true, configurable: true };
  },
  ownKeys(target) {
    return Object.keys(getLastNamesPool());
  }
});

// Deterministic Potential Generator
export function calculatePlayerPotential(rating: number, age: number, seed: number = 100): {
  potential: number;
  potentialStatus: 'LIMITADO' | 'REGULAR' | 'PROMETEDOR' | 'ESTRELLA_MUNDIAL';
  scoutingReportSummary: string;
} {
  const rand = Math.abs(pseudoRandom(seed));
  let delta = 0;

  if (age <= 19) {
    // 16 - 19 years: Wonderkids & Young Gems (+6 to +15)
    if (rand > 0.85) {
      delta = 10 + Math.floor(rand * 6); // +10 to +15
    } else if (rand > 0.45) {
      delta = 6 + Math.floor(rand * 5); // +6 to +10
    } else {
      delta = 3 + Math.floor(rand * 4); // +3 to +6
    }
  } else if (age <= 22) {
    // 20 - 22 years (+4 to +11)
    if (rand > 0.80) {
      delta = 7 + Math.floor(rand * 5);
    } else if (rand > 0.40) {
      delta = 4 + Math.floor(rand * 4);
    } else {
      delta = 2 + Math.floor(rand * 3);
    }
  } else if (age <= 25) {
    // 23 - 25 years (+2 to +6)
    delta = 1 + Math.floor(rand * 5);
  } else if (age <= 28) {
    // 26 - 28 years (Prime: +0 to +3)
    delta = Math.floor(rand * 3);
  } else {
    // 29+ years (Veteran: Peak reached)
    delta = 0;
  }

  const potential = Math.min(95, rating + delta);

  let potentialStatus: 'LIMITADO' | 'REGULAR' | 'PROMETEDOR' | 'ESTRELLA_MUNDIAL' = 'REGULAR';
  let scoutingReportSummary = '';

  if (potential >= 88) {
    potentialStatus = 'ESTRELLA_MUNDIAL';
    scoutingReportSummary = `Potencial Élite Mundial (${potential} OVR). Talento generacional. Alcanzará la cima si mantiene regularidad y destaca en torneos internacionales.`;
  } else if (potential >= 78) {
    potentialStatus = 'PROMETEDOR';
    scoutingReportSummary = `Gran proyección continental (${potential} OVR). Perfil con margen de crecimiento si suma minutos titulares y actuaciones destacadas.`;
  } else if (potential > rating) {
    potentialStatus = 'REGULAR';
    scoutingReportSummary = `Margen de crecimiento moderado (${potential} OVR). Cumplirá su techo únicamente si marca diferencias constantes en partidos oficiales.`;
  } else {
    potentialStatus = 'LIMITADO';
    scoutingReportSummary = `Ha alcanzado su madurez técnica y física (${rating} OVR). Su rendimiento actual representa el límite de su carrera profesional.`;
  }

  return {
    potential,
    potentialStatus,
    scoutingReportSummary
  };
}

export function scoutPlayerPotential(player: Player): Player {
  const seed = player.id.split('').reduce((acc, char, idx) => acc + char.charCodeAt(0) * (idx + 1), player.rating * 19);
  const potData = calculatePlayerPotential(player.rating, player.age, seed);

  return {
    ...player,
    potential: player.potential || potData.potential,
    potentialRevealed: true,
    potentialStatus: potData.potentialStatus,
    scoutingReportSummary: potData.scoutingReportSummary
  };
}

// Deterministic Contract Years assignment based on age and seed
export function getDefaultContractYears(age: number, seed: number = 100): number {
  const rand = pseudoRandom(seed);
  if (age >= 33) return 1;
  if (age >= 30) return rand > 0.5 ? 1 : 2;
  if (age >= 25) return Math.floor(rand * 2) + 2; // 2 or 3 years
  if (age >= 21) return Math.floor(rand * 2) + 3; // 3 or 4 years
  return Math.floor(rand * 2) + 3; // 3 or 4 years
}

export interface RosterCacheEntry {
  seed: string;
  clubId: string;
  roster: Player[];
}

export var rosterMemoryCache: Record<string, RosterCacheEntry> = {};

let lastActiveGameSeed: string | null = null;

function getRosterCacheKey(seed: string, clubId: string): string {
  return `${seed}::${clubId}`;
}

function syncCacheWithActiveGame(): string | null {
  const active = hasActiveGame();
  const currentSeed = getActiveGameSeed();

  if (!active || !currentSeed || currentSeed === 'default_save') {
    if (lastActiveGameSeed !== null) {
      clearRosterMemoryCache();
    }
    lastActiveGameSeed = null;
    return null;
  }

  if (lastActiveGameSeed !== null && lastActiveGameSeed !== currentSeed) {
    clearRosterMemoryCache();
  }
  lastActiveGameSeed = currentSeed;
  return currentSeed;
}

export function clearRosterMemoryCache(): void {
  if (!rosterMemoryCache) {
    rosterMemoryCache = {};
    return;
  }
  for (const key of Object.keys(rosterMemoryCache)) {
    delete rosterMemoryCache[key];
  }
}

export function saveClubRoster(clubId: string, roster: Player[]): void {
  if (!clubId || !Array.isArray(roster)) return;
  try {
    const verifiedSeed = syncCacheWithActiveGame();
    if (!verifiedSeed) {
      return;
    }

    if (!rosterMemoryCache) {
      rosterMemoryCache = {};
    }

    const clonedRoster: Player[] = JSON.parse(JSON.stringify(roster));
    const cacheKey = getRosterCacheKey(verifiedSeed, clubId);

    rosterMemoryCache[cacheKey] = {
      seed: verifiedSeed,
      clubId,
      roster: clonedRoster
    };

    setItemForCurrentSave(`roster_${clubId}`, JSON.stringify(roster));
  } catch {}
}

export const saveCompleteClubRoster = saveClubRoster;

export function advancePlayerContractsForNewSeason(club: ClubProfile): { expiredNames: string[] } {
  const currentRoster = getCompleteClubRoster(club);
  const expiredNames: string[] = [];

  const updatedRoster: Player[] = [];

  currentRoster.forEach(p => {
    const years = typeof p.contractYears === 'number' ? p.contractYears : 2;
    const remaining = years - 1;

    if (remaining <= 0) {
      // Contract expired
      expiredNames.push(p.name);
    } else {
      updatedRoster.push({
        ...p,
        contractYears: remaining
      });
    }
  });

  // Save updated roster for the club
  saveClubRoster(club.id, updatedRoster);

  return { expiredNames };
}

// First names & Last names pool by region/nationality
// First names & Last names pool by region/nationality getters
var _firstNamesPool: Record<string, string[]> | null = null;
export function getFirstNamesPool(): Record<string, string[]> {
  if (!_firstNamesPool) {
    _firstNamesPool = {
      es: ['Mateo', 'Carlos', 'David', 'Adrián', 'Pablo', 'Sergio', 'Alejandro', 'Javier', 'Hugo', 'Lucas', 'Daniel', 'Marcos', 'Álvaro', 'Rubén', 'Iker', 'Gonzalo', 'Saúl', 'Raúl', 'Fernando', 'Guillermo', 'Borja', 'Unai', 'Gorka', 'Mikel', 'Pau'],
      mx: ['Gael', 'Santiago', 'Mateo', 'Diego', 'Emiliano', 'Sebastián', 'Leonardo', 'Rodrigo', 'Jesús', 'José', 'Ángel', 'Uriel', 'Alexis', 'Erick', 'Edson', 'Héctor', 'Guillermo', 'Hiram', 'César', 'Alan', 'Orbelín', 'Johan', 'Luis'],
      us: ['Christian', 'Weston', 'Tyler', 'Brendan', 'Miles', 'Walker', 'Antonee', 'Timothy', 'Gio', 'Sergiño', 'Jack', 'Caden', 'Paxten', 'Jesus', 'DeAndre', 'Aaron', 'Kellyn', 'Sean', 'Zack', 'Matt', 'Cole', 'John', 'Jordan'],
      ca: ['Alistair', 'Jonathan', 'Stephen', 'Tajon', 'Cyle', 'Ismaël', 'Junior', 'Derek', 'Samuel', 'Dayne', 'Liam', 'Lucas', 'Moïse', 'Jacob', 'Richie', 'Kamal', 'Zorhan', 'Joel', 'Maxime', 'Jacen', 'Mathieu', 'Theo'],
      gt: ['Héctor', 'Mario', 'Edgar', 'Carlos', 'Oscar', 'Jorge', 'Fredy', 'Luis', 'Rudy', 'Kevyn', 'José', 'Byron', 'Stheven', 'Dewinder', 'Allen', 'Robin', 'José Carlos', 'Wilson', 'Milton', 'Rodrigo', 'Kenderson', 'Lynner', 'Pedro', 'Darwin'],
      cr: ['Esteban', 'Kendall', 'Bryan', 'Celso', 'Joel', 'Keylor', 'Francisco', 'Yeltsin', 'Ronald', 'Derrick', 'Anthony', 'Aarón', 'Manfred', 'Jewison', 'Suhander', 'Orlando', 'Carlos', 'Ian', 'Jeyland', 'Brandon', 'Alonso', 'Warren', 'Gerald'],
      hn: ['Edrick', 'Maynor', 'Emilio', 'Romell', 'Albert', 'Deybi', 'Bryan', 'Edwin', 'Rigoberto', 'Kervin', 'Denil', 'Joseph', 'Getsemaní', 'Carlos', 'Jerry', 'Jorge', 'Michaell', 'Luis', 'Devron', 'Wesly', 'Douglas', 'Alexy', 'Marlon'],
      pa: ['Aníbal', 'Adalberto', 'Édgar', 'Fidel', 'Michael', 'Yoel', 'César', 'Ismael', 'José', 'Andrés', 'Eric', 'Jorge', 'Jovani', 'Alberto', 'Gabriel', 'Cecilio', 'Freddy', 'Jan Carlos', 'Roderick', 'Azarias', 'Cristian', 'Eduardo'],
      sv: ['Mario', 'Darwin', 'Bryan', 'Jairo', 'Narciso', 'Nelson', 'Kevin', 'Roberto', 'Amando', 'Alexander', 'Enrico', 'Joaquín', 'Tomas', 'Mayer', 'Leonardo', 'Rudy', 'Christian', 'Rafael', 'Wilberth', 'Eriq', 'Styven', 'Harold'],
      ni: ['Byron', 'Ariagner', 'Juan', 'Jaime', 'Marvin', 'Josué', 'Erick', 'Bancy', 'Harold', 'Luis Fernando', 'Justing', 'Richard', 'Francisco', 'Alyer', 'Oscar', 'Widman', 'Matias', 'Henry', 'Marlon', 'Cristhian', 'Anderson', 'Agenor'],
      bz: ['Woodrow', 'Evral', 'Gilroy', 'Jordy', 'Glenford', 'Latrell', 'Krisean', 'Ian', 'Dalton', 'Oscar', 'Angelo', 'Carlos', 'Deshawon', 'Nana', 'Jaren', 'Raymond', 'Andres', 'Ezequiel', 'Justin', 'Darren', 'Eugene', 'Kevaughn'],
      ar: ['Lucas', 'Agustín', 'Lautaro', 'Franco', 'Matías', 'Enzo', 'Gonzalo', 'Nicolás', 'Joaquín', 'Facundo', 'Mariano', 'Esteban', 'Federico', 'Ramiro', 'Nahuel', 'Ignacio', 'Valentín', 'Tomás', 'Exequiel', 'Germán', 'Bautista', 'Thiago'],
      br: ['Gabriel', 'Lucas', 'Matheus', 'Vinicius', 'Rodrigo', 'Thiago', 'Arthur', 'Guilherme', 'Felipe', 'Gustavo', 'Eder', 'Casemiro', 'Marquinhos', 'Fabinho', 'Richarlison', 'Raphinha', 'Antony', 'Renan', 'Brenner', 'Igor', 'Caio', 'Luan'],
      co: ['Luis', 'Wilmar', 'Mateus', 'Rafael', 'Yerry', 'Davinson', 'Frank', 'Daniel', 'Camilo', 'Jhon', 'Jefferson', 'Duvan', 'Harold', 'Kevin', 'Steven', 'Jaminton', 'Yaser', 'Eder', 'Sebastián', 'Andrés', 'Brayan', 'Santiago'],
      cl: ['Claudio', 'Gary', 'Alexis', 'Arturo', 'Charles', 'Erick', 'Eduardo', 'Ben', 'Marcelino', 'Gabriel', 'Paulo', 'Brayan', 'Guillermo', 'Diego', 'Vicente', 'Darío', 'Valber', 'Victor', 'Alexander', 'Lucas', 'Luciano', 'Felipe'],
      uy: ['Luis', 'Edinson', 'Federico', 'Darwin', 'Ronald', 'José', 'Giorgian', 'Manuel', 'Nahitan', 'Mathías', 'Sergio', 'Facundo', 'Lucas', 'Nicolás', 'Mauro', 'Brian', 'Sebastián', 'Camilo', 'Joaquín', 'Maximiliano', 'Santiago', 'Agustín']
    };
  }
  return _firstNamesPool;
}

var _lastNamesPool: Record<string, string[]> | null = null;
export function getLastNamesPool(): Record<string, string[]> {
  if (!_lastNamesPool) {
    _lastNamesPool = {
      es: ['García', 'Martínez', 'López', 'Sánchez', 'González', 'Gómez', 'Fernández', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Ibañez', 'Gil', 'Serrano', 'Blanco', 'Molina', 'Morales', 'Ortega', 'Delgado', 'Castro', 'Suárez'],
      mx: ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Rodríguez', 'Sánchez', 'Ramírez', 'Cruz', 'Flores', 'Gómez', 'Morales', 'Vázquez', 'Reyes', 'Jiménez', 'Torres', 'Díaz', 'Gutiérrez', 'Mendoza', 'Aguilar', 'Castillo'],
      us: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Martin', 'Lee', 'Pulisic', 'Aaronson', 'McKennie', 'Adams', 'Robinson', 'Reyna', 'Turner', 'Zimmerman'],
      ca: ['David', 'Davies', 'Larin', 'Buchanan', 'Eustáquio', 'Johnston', 'Miller', 'Crepeau', 'Kaye', 'Osorio', 'Cavallini', 'Cornelius', 'Adeugbe', 'Waterman', 'Choinière', 'Laryea', 'Koné', 'Vitoria', 'Henry', 'Fraser', 'Hiebert', 'Bombito'],
      gt: ['Chinchilla', 'Estrada', 'Solórzano', 'Archila', 'Monterroso', 'Cifuentes', 'Contreras', 'Samayoa', 'Villagrán', 'Girón', 'Gramajo', 'Ardón', 'Castellanos', 'Bradley', 'Linares', 'Rosas', 'García', 'Ruiz', 'Sánchez', 'Méndez', 'Pintos', 'Santiz'],
      cr: ['Navas', 'Valverde', 'Chinchilla', 'Barquero', 'Corrales', 'Madrigal', 'Retana', 'Alpízar', 'Villalobos', 'Cascante', 'Espinoza', 'Barrantes', 'Matarrita', 'Mora', 'Borges', 'Campbell', 'Duarte', 'Calvo', 'Tejeda', 'Bennette', 'Zamora', 'Waston'],
      hn: ['Figueroa', 'Elis', 'Quioto', 'Bengtson', 'Izaguirre', 'Palacios', 'Menjívar', 'López', 'Castillo', 'Acosta', 'Chirinos', 'Álvarez', 'Pajarito', 'Rougier', 'Santamaría', 'Clarosa', 'Solano', 'Nuñez', 'Meléndez', 'Pineda', 'Vega', 'Arboleda'],
      pa: ['Escobar', 'Murillo', 'Cummings', 'Andrade', 'Godoy', 'Carrasquilla', 'Bárcenas', 'Waterman', 'Fajardo', 'Gondola', 'Stephens', 'Mejía', 'Quintero', 'Miller', 'Yanis', 'Blackman', 'Harvey', 'Perdomo', 'Samudio', 'Welch', 'Davis', 'Mosquera'],
      sv: ['Cerén', 'Roldán', 'Henríquez', 'Bonilla', 'Zavaleta', 'Tamacas', 'Larin', 'Monterroza', 'Flores', 'Mayén', 'Domínguez', 'Rivas', 'Clavel', 'Carabantes', 'Orellana', 'Portillo', 'Vásquez', 'Kilmarr', 'Pineda', 'Saca', 'Gil', 'Menjívar'],
      ni: ['Barrera', 'Smith', 'Forbes', 'García', 'Medina', 'Pérez', 'Fletes', 'Huete', 'Acuña', 'Téllez', 'Tercero', 'Coronel', 'Moncada', 'Arteaga', 'Moreno', 'Cano', 'Hernández', 'Belli', 'Gutiérrez', 'Zapata', 'Talavera', 'López'],
      bz: ['Flowers', 'Lightburn', 'Thurton', 'Middleton', 'West', 'Trapp', 'Polanco', 'Leslie', 'Eiley', 'Gaynair', 'Bernárdez', 'Casey', 'Pandy', 'López', 'August', 'Mena', 'Myvett', 'Nembhard', 'Roches', 'Salazar', 'Moss', 'Smith'],
      ar: ['Fernández', 'Álvarez', 'Martínez', 'Romero', 'Molina', 'Otamendi', 'Mac Allister', 'De Paul', 'Di María', 'Messi', 'Acuña', 'Montiel', 'Paredes', 'Tagliafico', 'Armani', 'Pezzella', 'Rodríguez', 'Palacios', 'Correa', 'Dybala', 'Garnacho', 'Enzo'],
      br: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes', 'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Paquetá', 'Rodrygo'],
      co: ['Díaz', 'James', 'Falcao', 'Cuadrado', 'Ospina', 'Barrios', 'Mina', 'Sánchez', 'Zapata', 'Muriel', 'Borré', 'Sinisterra', 'Uribe', 'Mojica', 'Muñoz', 'Cuesta', 'Lerma', 'Castaño', 'Durán', 'Arias', 'Lucumí', 'Ríos'],
      cl: ['Sánchez', 'Vargas', 'Medel', 'Bravo', 'Isla', 'Aránguiz', 'Pulgar', 'Brereton', 'Maripán', 'Suazo', 'Valdés', 'Núñez', 'Mena', 'Cortés', 'Díaz', 'Roco', 'Galdames', 'Baeza', 'Pavez', 'Osorio', 'Echeverría', 'Loyola'],
      uy: ['Suárez', 'Cavani', 'Valverde', 'Núñez', 'Araújo', 'Giménez', 'De Arrascaeta', 'Ugarte', 'Nández', 'Olivera', 'Rochet', 'Pellistri', 'Torreira', 'De la Cruz', 'Arambarri', 'Rodríguez', 'Coates', 'Cáceres', 'Godín', 'Bentancur', 'Vila', 'Canobbio']
    };
  }
  return _lastNamesPool;
}

// Deterministic Pseudo-Random Generator based on seed
function pseudoRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export interface PlayerFinanceResult {
  valueUSD: number;
  valueEUR: number;
  wageUSD: number;
  valFormatted: string;
  valFormattedEUR: string;
  wageFormatted: string;
}

// Generate realistic market values and wages based on Transfermarkt algorithm
export function calculatePlayerFinance(
  rating: number,
  leagueId: string,
  age: number = 25,
  position: string = 'MED',
  hypeFactor: number = 1.0
): PlayerFinanceResult {
  const pos = (position === 'POR' || position === 'DEF' || position === 'MED' || position === 'DEL') ? position : 'MED';
  const tm = calculateTransfermarktPlayer(rating, leagueId, age, pos, hypeFactor);

  return {
    valueUSD: tm.marketValueUSD,
    valueEUR: tm.marketValueEUR,
    wageUSD: tm.monthlyWageUSD,
    valFormatted: tm.valueFormattedUSD,
    valFormattedEUR: tm.valueFormattedEUR,
    wageFormatted: tm.wageFormatted
  };
}

export function autoAssignTacticalStarters(roster: Player[], formation: string = '4-4-2'): Player[] {
  let target = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
  if (formation === '4-3-3') target = { POR: 1, DEF: 4, MED: 3, DEL: 3 };
  else if (formation === '3-5-2') target = { POR: 1, DEF: 3, MED: 5, DEL: 2 };
  else if (formation === '5-3-2') target = { POR: 1, DEF: 5, MED: 3, DEL: 2 };
  else if (formation === '4-2-3-1') target = { POR: 1, DEF: 4, MED: 5, DEL: 1 };
  else if (formation === '5-4-1') target = { POR: 1, DEF: 5, MED: 4, DEL: 1 };

  const sorted = [...roster].sort((a, b) => b.rating - a.rating);
  const byPos: Record<string, Player[]> = { POR: [], DEF: [], MED: [], DEL: [] };
  sorted.forEach(p => {
    if (byPos[p.position]) byPos[p.position].push(p);
  });

  const selectedStarterIds = new Set<string>();

  (['POR', 'DEF', 'MED', 'DEL'] as const).forEach(pos => {
    const needed = target[pos];
    const available = byPos[pos] || [];
    available.slice(0, needed).forEach(p => selectedStarterIds.add(p.id));
  });

  if (selectedStarterIds.size < 11) {
    for (const p of sorted) {
      if (!selectedStarterIds.has(p.id)) {
        selectedStarterIds.add(p.id);
        if (selectedStarterIds.size === 11) break;
      }
    }
  }

  return roster.map(p => ({
    ...p,
    isStarter: selectedStarterIds.has(p.id)
  }));
}

export type SquadArchetype = 'ESTRELLA' | 'EQUILIBRADO' | 'PROFUNDO' | 'DEPENDIENTE' | 'VETERANO' | 'JOVEN';

export interface ArchetypeProfile {
  name: SquadArchetype;
  starters: number[];
  bench: number[];
}

export const SQUAD_ARCHETYPES: ArchetypeProfile[] = new Proxy([] as any, {
  get(target, prop) {
    if (prop === 'length') return getSquadArchetypes().length;
    const index = Number(prop);
    if (!isNaN(index)) return getSquadArchetypes()[index];
    return (getSquadArchetypes() as any)[prop];
  }
});

var _squadArchetypes: ArchetypeProfile[] | null = null;

export function getSquadArchetypes(): ArchetypeProfile[] {
  if (!_squadArchetypes) {
    _squadArchetypes = [
      { name: 'ESTRELLA',     starters: [+6, +4, +2, +1, 0, 0, -1, -1, -2, -2, -3], bench: [-4, -5, -6, -7, -8, -9, -10, -11, -12, -13, -14, -15] },
      { name: 'EQUILIBRADO', starters: [+3, +2, +1, +1, 0, 0, 0, 0, -1, -1, -2], bench: [-3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -13, -14] },
      { name: 'PROFUNDO',    starters: [+2, +2, +1, +1, 0, 0, 0, 0, 0, -1, -1], bench: [-2, -3, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12] },
      { name: 'DEPENDIENTE', starters: [+7, +2, +1, 0, -1, -1, -1, -2, -2, -3, -3], bench: [-4, -5, -6, -7, -8, -9, -11, -12, -13, -14, -15, -16] },
      { name: 'VETERANO',    starters: [+4, +3, +3, +2, +1, 0, 0, -1, -1, -2, -3], bench: [-3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -14, -15] },
      { name: 'JOVEN',       starters: [+3, +2, +2, +1, 0, 0, -1, -1, -2, -2, -3], bench: [-4, -5, -6, -7, -8, -9, -10, -11, -13, -14, -15, -16] }
    ];
  }
  return _squadArchetypes;
}

/**
 * Deterministic helper to get club archetype from club.id
 */
export function getClubArchetype(clubId: string): ArchetypeProfile {
  const clubHash = (clubId || '').split('').reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1), 0);
  const archetypes = getSquadArchetypes();
  const archIndex = Math.abs(clubHash) % archetypes.length;
  return archetypes[archIndex];
}

/**
 * Dynamic recalibration engine for club rosters.
 * Guarantees that starting XI OVR matches club.rating ± 1 while producing unique, realistic squad distributions per club.
 */
export function recalibrateRosterForClub(club: ClubProfile, roster: Player[]): Player[] {
  if (!roster || roster.length === 0) return roster;
  const cr = club.rating || 60;

  const clubHash = (club.id || '').split('').reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1), 0);
  const archetypes = getSquadArchetypes();
  const archIndex = Math.abs(clubHash) % archetypes.length;
  const arch = archetypes[archIndex];

  const baseOffsets = [...arch.starters, ...arch.bench];

  // Micro-variations per slot based on seed to ensure unique distributions per club
  const offsets: number[] = [];
  for (let i = 0; i < baseOffsets.length; i++) {
    const pRand = pseudoRandom(clubHash + i * 41 + 17);
    let delta = 0;
    if (pRand > 0.70) delta = 1;
    else if (pRand < 0.30) delta = -1;

    let val = baseOffsets[i] + delta;
    if (i > 0) {
      val = Math.min(offsets[i - 1], val); // Maintain non-increasing hierarchy
    }
    offsets.push(val);
  }

  // Preserve relative quality: sort roster by current rating, starter flag, and age
  const sorted = [...roster].sort((a, b) => {
    if (b.rating !== a.rating) return b.rating - a.rating;
    if (Boolean(b.isStarter) !== Boolean(a.isStarter)) return (b.isStarter ? 1 : 0) - (a.isStarter ? 1 : 0);
    return (a.age || 25) - (b.age || 25);
  });

  let mapped = sorted.map((p, idx) => {
    const off = offsets[Math.min(idx, offsets.length - 1)];
    const newRating = Math.min(95, Math.max(35, cr + off));
    return { ...p, rating: newRating };
  });

  // Assign tactical starters and check starting XI OVR
  let candidate = autoAssignTacticalStarters(mapped);
  let xiOvr = calculateStartingXIOvr(candidate.filter(p => p.isStarter));
  let diff = cr - xiOvr;

  // Exact tuning loop to guarantee starting XI OVR equals club.rating
  let loopSafety = 0;
  while (diff !== 0 && loopSafety < 15) {
    loopSafety++;
    const starters = candidate.filter(p => p.isStarter);
    if (starters.length === 0) break;

    if (diff > 0) {
      for (let i = 0; i < starters.length && diff > 0; i++) {
        if (starters[i].rating < 95) {
          starters[i].rating += 1;
          diff--;
        }
      }
    } else if (diff < 0) {
      for (let i = starters.length - 1; i >= 0 && diff < 0; i--) {
        if (starters[i].rating > 35) {
          starters[i].rating -= 1;
          diff++;
        }
      }
    }

    const updatedMap = new Map(starters.map(s => [s.id, s]));
    candidate = candidate.map(p => updatedMap.get(p.id) || p);
    xiOvr = calculateStartingXIOvr(candidate.filter(p => p.isStarter));
    diff = cr - xiOvr;
  }

  // Update finance and potential fields
  return candidate.map((p, idx) => {
    const fin = calculatePlayerFinance(p.rating, club.leagueId, p.age, p.position);
    const existingPot = typeof p.potential === 'number' ? p.potential : p.rating;
    const seed = idx * 13 + (p.age || 25) + 7;
    const potData = calculatePlayerPotential(p.rating, p.age || 25, seed);
    const newPotential = Math.max(existingPot, p.rating, potData.potential);

    return {
      ...p,
      valueFormatted: fin.valFormatted,
      wageFormatted: fin.wageFormatted,
      potential: newPotential
    };
  });
}

/**
 * Pure static roster builder.
 * Guarantees zero access to localStorage, saveManager, activeGameSeed, or prior game saves.
 * 100% deterministic and isolated.
 */
export function getStaticClubRoster(club: ClubProfile): Player[] {
  if (!club) return [];
  const existing = club.players || [];
  
  // Standardize existing players to Transfermarkt standards and ensure contractYears and potential
  const standardizedExisting: Player[] = existing.map((p, idx) => {
    const fin = calculatePlayerFinance(p.rating, club.leagueId, p.age, p.position);
    let initialProg = p.progressionPercent;
    if (typeof initialProg !== 'number') {
      let sum = 0;
      const strId = p.id || '';
      for (let i = 0; i < strId.length; i++) {
        sum += strId.charCodeAt(i);
      }
      initialProg = 5 + (sum % 26);
    }
    const seed = idx * 13 + (p.age || 25) + 7;
    const potData = calculatePlayerPotential(p.rating, p.age, seed);
    return {
      ...p,
      valueFormatted: fin.valFormatted,
      wageFormatted: fin.wageFormatted,
      contractYears: typeof p.contractYears === 'number' ? p.contractYears : getDefaultContractYears(p.age || 25, idx * 13 + 5),
      progressionPercent: initialProg,
      potential: typeof p.potential === 'number' ? p.potential : potData.potential,
      potentialRevealed: Boolean(p.potentialRevealed),
      potentialStatus: p.potentialStatus || potData.potentialStatus,
      standoutMatchesCount: typeof p.standoutMatchesCount === 'number' ? p.standoutMatchesCount : 0,
      scoutingReportSummary: p.scoutingReportSummary || potData.scoutingReportSummary
    };
  });

  // Target 23 players total per squad
  const TARGET_COUNT = 23;
  let fullSquad: Player[] = [];

  if (standardizedExisting.length >= TARGET_COUNT) {
    fullSquad = standardizedExisting;
  } else {
    const result: Player[] = [...standardizedExisting];
    const existingIds = new Set(standardizedExisting.map(p => p.id));

    const nationalityMap = getNationalityFlagMap();
    const homeNation = nationalityMap[club.leagueId] || { name: club.country || 'Guatemala', flag: club.countryFlag || '🇬🇹', key: 'gt' };

    const foreignNations = [
      nationalityMap['argentina'],
      nationalityMap['colombia'],
      nationalityMap['brazil'],
      nationalityMap['uruguay'],
      nationalityMap['mexico'],
      nationalityMap['costarica'],
      nationalityMap['spain']
    ].filter(Boolean);

    interface PositionSlot {
      pos: 'POR' | 'DEF' | 'MED' | 'DEL';
      role: 'star' | 'starter' | 'sub' | 'youth';
    }

    const SQUAD_TEMPLATE: PositionSlot[] = [
      { pos: 'POR', role: 'starter' },
      { pos: 'POR', role: 'sub' },
      { pos: 'POR', role: 'youth' },
      { pos: 'DEF', role: 'star' },
      { pos: 'DEF', role: 'starter' },
      { pos: 'DEF', role: 'starter' },
      { pos: 'DEF', role: 'starter' },
      { pos: 'DEF', role: 'sub' },
      { pos: 'DEF', role: 'sub' },
      { pos: 'DEF', role: 'youth' },
      { pos: 'MED', role: 'star' },
      { pos: 'MED', role: 'starter' },
      { pos: 'MED', role: 'starter' },
      { pos: 'MED', role: 'starter' },
      { pos: 'MED', role: 'sub' },
      { pos: 'MED', role: 'sub' },
      { pos: 'MED', role: 'sub' },
      { pos: 'MED', role: 'youth' },
      { pos: 'DEL', role: 'star' },
      { pos: 'DEL', role: 'starter' },
      { pos: 'DEL', role: 'starter' },
      { pos: 'DEL', role: 'sub' },
      { pos: 'DEL', role: 'youth' }
    ];

    const posCounts = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    existing.forEach(p => {
      if (posCounts[p.position] !== undefined) {
        posCounts[p.position]++;
      }
    });

    const neededSlots: PositionSlot[] = [];
    const requiredCounts = { POR: 3, DEF: 7, MED: 8, DEL: 5 };
    
    (['POR', 'DEF', 'MED', 'DEL'] as const).forEach(pos => {
      const missing = Math.max(0, requiredCounts[pos] - posCounts[pos]);
      const templateForPos = SQUAD_TEMPLATE.filter(s => s.pos === pos);
      for (let i = 0; i < missing; i++) {
        const slotIndex = templateForPos.length - 1 - (i % templateForPos.length);
        neededSlots.push(templateForPos[slotIndex]);
      }
    });

    // PURE STATIC DETERMINISTIC SEED based strictly on club.id
    let seed = club.id.split('').reduce((acc, char, idx) => acc + char.charCodeAt(0) * (idx + 1), 777);
    const clubBaseRating = club.rating || 60;

    for (let i = 0; i < neededSlots.length; i++) {
      seed += 13;
      const slot = neededSlots[i];

      const isForeign = pseudoRandom(seed) > 0.80;
      const nat = (isForeign ? foreignNations[Math.floor(pseudoRandom(seed + 1) * foreignNations.length)] : homeNation) || homeNation;

      const firstNamesPool = getFirstNamesPool();
      const lastNamesPool = getLastNamesPool();
      const fnList = firstNamesPool[nat.key] || firstNamesPool.es;
      const lnList = lastNamesPool[nat.key] || lastNamesPool.es;

      const firstName = fnList[Math.floor(pseudoRandom(seed + 2) * fnList.length)];
      const lastName = lnList[Math.floor(pseudoRandom(seed + 3) * lnList.length)];
      const name = `${firstName} ${lastName}`;

      let age = 24;
      let rating = clubBaseRating;

      if (slot.role === 'star') {
        age = 23 + Math.floor(pseudoRandom(seed + 4) * 8);
        rating = Math.min(95, clubBaseRating + 3);
      } else if (slot.role === 'starter') {
        age = 22 + Math.floor(pseudoRandom(seed + 4) * 11);
        rating = Math.min(95, clubBaseRating + Math.floor(pseudoRandom(seed + 5) * 2));
      } else if (slot.role === 'sub') {
        age = 20 + Math.floor(pseudoRandom(seed + 4) * 14);
        rating = Math.max(35, clubBaseRating - (4 + Math.floor(pseudoRandom(seed + 5) * 4)));
      } else {
        age = 17 + Math.floor(pseudoRandom(seed + 4) * 4);
        rating = Math.max(35, clubBaseRating - (10 + Math.floor(pseudoRandom(seed + 5) * 5)));
      }

      const { valFormatted, wageFormatted } = calculatePlayerFinance(rating, club.leagueId, age, slot.pos);

      const playerId = `${club.id}_gen_${result.length + 1}`;
      if (!existingIds.has(playerId)) {
        const initialProg = Math.floor(5 + (pseudoRandom(seed + 10) * 26));
        const potData = calculatePlayerPotential(rating, age, seed + 77);
        result.push({
          id: playerId,
          name,
          age,
          position: slot.pos,
          rating,
          valueFormatted: valFormatted,
          wageFormatted,
          nationality: nat.name,
          flag: nat.flag,
          contractYears: getDefaultContractYears(age, seed + 99),
          progressionPercent: initialProg,
          potential: potData.potential,
          potentialRevealed: false,
          potentialStatus: potData.potentialStatus,
          standoutMatchesCount: 0,
          scoutingReportSummary: potData.scoutingReportSummary
        });
        existingIds.add(playerId);
      }
    }

    while (result.length < TARGET_COUNT) {
      seed += 19;
      const defaultPos = SQUAD_TEMPLATE[result.length % SQUAD_TEMPLATE.length];
      const firstNamesPool = getFirstNamesPool();
      const lastNamesPool = getLastNamesPool();
      const fnList = firstNamesPool[homeNation.key] || firstNamesPool.es;
      const lnList = lastNamesPool[homeNation.key] || lastNamesPool.es;
      const firstName = fnList[Math.floor(pseudoRandom(seed + 1) * fnList.length)];
      const lastName = lnList[Math.floor(pseudoRandom(seed + 2) * lnList.length)];
      const name = `${firstName} ${lastName}`;
      const age = 19 + Math.floor(pseudoRandom(seed + 3) * 6);
      const rating = Math.max(38, clubBaseRating - (4 + Math.floor(pseudoRandom(seed + 4) * 5)));
      const { valFormatted, wageFormatted } = calculatePlayerFinance(rating, club.leagueId, age, defaultPos.pos);

      const playerId = `${club.id}_gen_${result.length + 1}`;
      if (!existingIds.has(playerId)) {
        const initialProg = Math.floor(5 + (pseudoRandom(seed + 12) * 26));
        const potData = calculatePlayerPotential(rating, age, seed + 88);
        result.push({
          id: playerId,
          name,
          age,
          position: defaultPos.pos,
          rating,
          valueFormatted: valFormatted,
          wageFormatted,
          nationality: homeNation.name,
          flag: homeNation.flag,
          contractYears: getDefaultContractYears(age, seed + 101),
          progressionPercent: initialProg,
          potential: potData.potential,
          potentialRevealed: false,
          potentialStatus: potData.potentialStatus,
          standoutMatchesCount: 0,
          scoutingReportSummary: potData.scoutingReportSummary
        });
        existingIds.add(playerId);
      }
    }

    fullSquad = result;
  }

  // Ensure all players have an agent attached
  const squadWithAgents = fullSquad.map(p => ({
    ...p,
    agent: p.agent || getPlayerAgent(p)
  }));

  // Recalibrate ratings to guarantee exact starting XI alignment with club.rating
  const recalibratedSquad = recalibrateRosterForClub(club, squadWithAgents);

  const startersCount = recalibratedSquad.filter(p => p.isStarter).length;
  const withStarters = startersCount === 0 ? autoAssignTacticalStarters(recalibratedSquad) : recalibratedSquad;

  return withStarters;
}

function cloneRosterFast(roster: Player[]): Player[] {
  return roster.map(p => (p.agent ? { ...p, agent: { ...p.agent } } : { ...p }));
}

export function getCompleteClubRoster(club: ClubProfile): Player[] {
  if (!club || !club.id) return [];

  const verifiedSeed = syncCacheWithActiveGame();

  // 1. If an active game exists, check memory cache bound to the verified active seed
  if (verifiedSeed) {
    if (!rosterMemoryCache) {
      rosterMemoryCache = {};
    }
    const cacheKey = getRosterCacheKey(verifiedSeed, club.id);
    const cachedEntry = rosterMemoryCache[cacheKey];
    if (
      cachedEntry &&
      cachedEntry.seed === verifiedSeed &&
      cachedEntry.clubId === club.id &&
      Array.isArray(cachedEntry.roster) &&
      cachedEntry.roster.length > 0
    ) {
      return cloneRosterFast(cachedEntry.roster);
    }

    // 2. Cache miss: check persistent storage for the current save
    try {
      const savedStr = getItemForCurrentSave(`roster_${club.id}`);
      if (savedStr) {
        const parsed = JSON.parse(savedStr);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const loadedRoster = parsed.map((p: any, idx: number) => {
            let initialProg = p.progressionPercent;
            if (typeof initialProg !== 'number') {
              let sum = 0;
              const strId = p.id || '';
              for (let i = 0; i < strId.length; i++) {
                sum += strId.charCodeAt(i);
              }
              initialProg = 5 + (sum % 26);
            }
            const seed = idx * 17 + (p.age || 25);
            const potData = calculatePlayerPotential(p.rating || 50, p.age || 25, seed);
            const playerObj: Player = {
              ...p,
              contractYears: typeof p.contractYears === 'number' ? p.contractYears : getDefaultContractYears(p.age || 25, idx * 17),
              progressionPercent: initialProg,
              potential: typeof p.potential === 'number' ? p.potential : potData.potential,
              potentialRevealed: Boolean(p.potentialRevealed),
              potentialStatus: p.potentialStatus || potData.potentialStatus,
              standoutMatchesCount: typeof p.standoutMatchesCount === 'number' ? p.standoutMatchesCount : 0,
              scoutingReportSummary: p.scoutingReportSummary || potData.scoutingReportSummary
            };
            return {
              ...playerObj,
              agent: p.agent || getPlayerAgent(playerObj)
            };
          });
          
          let finalLoaded = loadedRoster.filter(p => p.isStarter).length === 0 
            ? autoAssignTacticalStarters(loadedRoster) 
            : loadedRoster;
          
          const clonedLoaded = cloneRosterFast(finalLoaded);
          rosterMemoryCache[cacheKey] = {
            seed: verifiedSeed,
            clubId: club.id,
            roster: clonedLoaded
          };
          return finalLoaded;
        }
      }
    } catch {}
  }

  // 3. Fallback: static club roster (if club already has standardized players with length >= 23, clone them, otherwise build)
  let cleanRoster: Player[];
  if (club.players && club.players.length >= 23) {
    cleanRoster = JSON.parse(JSON.stringify(club.players));
  } else {
    cleanRoster = getStaticClubRoster(club);
  }

  // If there is a verified active game, cache the clean static roster for this active session
  if (verifiedSeed) {
    const cacheKey = getRosterCacheKey(verifiedSeed, club.id);
    rosterMemoryCache[cacheKey] = {
      seed: verifiedSeed,
      clubId: club.id,
      roster: JSON.parse(JSON.stringify(cleanRoster))
    };
  }

  return cleanRoster;
}

// Register dynamic roster loader for circular dependency prevention
registry.getCompleteRoster = getCompleteClubRoster;

/**
 * Calculates the dynamic Overall Rating (OVR) of a club based on its current roster.
 * Uses a weighted average that prioritizes the best players (starting XI: 70%),
 * rotation bench (20%), and squad depth (10%), reflecting Transfermarkt-style quality distribution.
 */
export function calculateDynamicClubRating(roster: Player[]): number {
  if (!roster || roster.length === 0) return 60;

  // Check if explicit 11 starters are configured
  const explicitStarters = roster.filter(p => p.isStarter);
  let starters: Player[] = [];
  let remaining: Player[] = [];

  if (explicitStarters.length === 11) {
    starters = explicitStarters;
    const starterIds = new Set(starters.map(p => p.id));
    remaining = roster.filter(p => !starterIds.has(p.id)).sort((a, b) => b.rating - a.rating);
  } else {
    const sorted = [...roster].sort((a, b) => b.rating - a.rating);
    starters = sorted.slice(0, 11);
    remaining = sorted.slice(11);
  }

  // 1. Starting XI (70% weight)
  const avgStarters = starters.reduce((sum, p) => sum + p.rating, 0) / Math.max(1, starters.length);

  // 2. Next 7 Bench players (20% weight)
  const bench = remaining.slice(0, 7);
  const avgBench = bench.length > 0 
    ? bench.reduce((sum, p) => sum + p.rating, 0) / bench.length 
    : avgStarters - 5;

  // 3. Squad depth & Reserves (10% weight)
  const reserves = remaining.slice(7);
  const avgReserves = reserves.length > 0 
    ? reserves.reduce((sum, p) => sum + p.rating, 0) / reserves.length 
    : avgBench - 4;

  const dynamicRating = (avgStarters * 0.70) + (avgBench * 0.20) + (avgReserves * 0.10);
  
  return Math.round(dynamicRating);
}

/**
 * Options for resolving the Starting XI from a roster.
 */
export interface StartingXIOptions {
  compType?: CompetitionType;
  statsMap?: LeagueStatsMap;
}

/**
 * Centralized owner for resolving the Starting XI from a club roster.
 * Respects available players, injuries, suspensions, explicit starters (11),
 * formation target picking, and fallback substitute selection.
 */
export function resolveStartingXI(
  roster: Player[] | undefined | null,
  options?: StartingXIOptions
): Player[] {
  if (!roster || roster.length === 0) return [];

  const compType = options?.compType || 'LIGA';
  const statsMap = options?.statsMap;

  const available = roster.filter(p => {
    if (statsMap?.[p.id]?.isInjured) return false;
    if (isPlayerSuspendedForCompetition(p.id, compType, statsMap)) return false;
    return true;
  });

  const pool = available.length >= 11 ? available : roster;
  const explicitStarters = pool.filter(p => p.isStarter);

  const orderStarters = (starters: Player[]) => {
    const posOrder: Record<string, number> = { POR: 1, DEF: 2, MED: 3, DEL: 4 };
    return [...starters].sort((a, b) => {
      const orderA = posOrder[a.position] || 99;
      const orderB = posOrder[b.position] || 99;
      if (orderA !== orderB) return orderA - orderB;
      return b.rating - a.rating;
    });
  };

  if (explicitStarters.length === 11) {
    return orderStarters(explicitStarters);
  }

  const sorted = [...pool].sort((a, b) => b.rating - a.rating);
  const target: Record<string, number> = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
  const starters: Player[] = [];
  const bench: Player[] = [];

  const byPos: Record<string, Player[]> = { POR: [], DEF: [], MED: [], DEL: [] };
  sorted.forEach(p => {
    if (byPos[p.position]) byPos[p.position].push(p);
    else bench.push(p);
  });

  for (const pos of ['POR', 'DEF', 'MED', 'DEL'] as const) {
    const needed = target[pos];
    const avail = byPos[pos] || [];
    starters.push(...avail.slice(0, needed));
    bench.push(...avail.slice(needed));
  }

  while (starters.length < 11 && bench.length > 0) {
    starters.push(bench.shift()!);
  }

  return orderStarters(starters);
}

/**
 * Calculates the exact mathematical average OVR of a list of starting players.
 * Pure mathematical function: sum(rating) / players.length (no Math.round).
 */
export function calculateStartingXIOvr(players: Player[] | undefined | null): number {
  if (!players || players.length === 0) return 60;
  const sum = players.reduce((acc, p) => acc + p.rating, 0);
  return sum / players.length;
}

export interface TacticalAttributeItem {
  key: string;
  label: string;
  value: number;
}

export interface TacticalAttributesResult {
  isGoalkeeper: boolean;
  attributes: [
    TacticalAttributeItem,
    TacticalAttributeItem,
    TacticalAttributeItem,
    TacticalAttributeItem,
    TacticalAttributeItem,
    TacticalAttributeItem
  ];
}

/**
 * Calculates realistic, position-specific 6 FIFA/FM-style tactical attributes
 * based mathematically on the player's OVR and role.
 */
export function calculatePlayerTacticalAttributes(
  rating: number,
  position: string,
  seed: number = 77
): TacticalAttributesResult {
  const clamp = (min: number, max: number, v: number) => Math.max(min, Math.min(max, Math.round(v)));
  const pr = (offset: number) => {
    const x = Math.sin((seed + 1) * 997 + offset * 13.37) * 10000;
    return Math.abs(x - Math.floor(x));
  };

  const pos = position.toUpperCase();

  if (pos === 'POR') {
    const est = clamp(35, 99, rating + (pr(1) * 4 - 2));
    const ref = clamp(35, 99, rating + (pr(2) * 5 - 1));
    const par = clamp(35, 99, rating + (pr(3) * 4 - 2));
    const posVal = clamp(35, 99, rating + (pr(4) * 4 - 2));
    const saq = clamp(35, 99, rating + (pr(5) * 6 - 3));
    const vel = clamp(30, 85, rating * 0.65 + (pr(6) * 8 - 4));

    return {
      isGoalkeeper: true,
      attributes: [
        { key: 'EST', label: 'Estirada', value: est },
        { key: 'REF', label: 'Reflejos', value: ref },
        { key: 'PAR', label: 'Paradas', value: par },
        { key: 'POS', label: 'Colocación', value: posVal },
        { key: 'SAQ', label: 'Saque', value: saq },
        { key: 'VEL', label: 'Velocidad', value: vel },
      ]
    };
  }

  if (pos === 'DEF') {
    const def = clamp(35, 99, rating + 2 + pr(1) * 3);
    const fis = clamp(35, 99, rating + 1 + pr(2) * 3);
    const rit = clamp(35, 99, rating - 2 + pr(3) * 4);
    const pas = clamp(35, 99, rating - 4 + pr(4) * 4);
    const reg = clamp(35, 99, rating - 6 + pr(5) * 4);
    const tir = clamp(30, 85, rating - 16 + pr(6) * 6);

    return {
      isGoalkeeper: false,
      attributes: [
        { key: 'DEF', label: 'Defensa', value: def },
        { key: 'FIS', label: 'Físico', value: fis },
        { key: 'RIT', label: 'Ritmo', value: rit },
        { key: 'PAS', label: 'Pase', value: pas },
        { key: 'REG', label: 'Regate', value: reg },
        { key: 'TIR', label: 'Tiro', value: tir },
      ]
    };
  }

  if (pos === 'DEL') {
    const tir = clamp(35, 99, rating + 2 + pr(1) * 4);
    const reg = clamp(35, 99, rating + 1 + pr(2) * 3);
    const rit = clamp(35, 99, rating + 2 + pr(3) * 4);
    const pas = clamp(35, 99, rating - 4 + pr(4) * 4);
    const fis = clamp(35, 99, rating - 2 + pr(5) * 4);
    const def = clamp(30, 75, rating - 20 + pr(6) * 6);

    return {
      isGoalkeeper: false,
      attributes: [
        { key: 'TIR', label: 'Tiro', value: tir },
        { key: 'RIT', label: 'Ritmo', value: rit },
        { key: 'REG', label: 'Regate', value: reg },
        { key: 'FIS', label: 'Físico', value: fis },
        { key: 'PAS', label: 'Pase', value: pas },
        { key: 'DEF', label: 'Defensa', value: def },
      ]
    };
  }

  // MED (default)
  const pas = clamp(35, 99, rating + 2 + pr(1) * 3);
  const reg = clamp(35, 99, rating + 1 + pr(2) * 3);
  const rit = clamp(35, 99, rating - 1 + pr(3) * 4);
  const fis = clamp(35, 99, rating - 1 + pr(4) * 4);
  const tir = clamp(35, 99, rating - 2 + pr(5) * 4);
  const def = clamp(35, 99, rating - 4 + pr(6) * 6);

  return {
    isGoalkeeper: false,
    attributes: [
      { key: 'PAS', label: 'Pase', value: pas },
      { key: 'REG', label: 'Regate', value: reg },
      { key: 'RIT', label: 'Ritmo', value: rit },
      { key: 'FIS', label: 'Físico', value: fis },
      { key: 'TIR', label: 'Tiro', value: tir },
      { key: 'DEF', label: 'Defensa', value: def },
    ]
  };
}

/**
 * Standardize any club profile:
 * Calibrates 23 Transfermarkt roster players, wage budget, and operating treasury.
 */
export function standardizeClubProfile(club: ClubProfile): ClubProfile {
  const roster = getStaticClubRoster(club);
  
  // Update club rating dynamically based on the current roster
  const dynamicRating = calculateDynamicClubRating(roster);

  const totalMonthlyWagesUSD = roster.reduce((sum, p) => {
    const fin = calculatePlayerFinance(p.rating, club.leagueId, p.age, p.position);
    return sum + fin.wageUSD;
  }, 0);

  const symbol = '€';

  let wageFormatted = '';
  if (totalMonthlyWagesUSD >= 1000000) {
    wageFormatted = `${symbol}${(totalMonthlyWagesUSD / 1000000).toFixed(1)}M / mes`;
  } else if (totalMonthlyWagesUSD >= 1000) {
    wageFormatted = `${symbol}${Math.round(totalMonthlyWagesUSD / 1000)}k / mes`;
  } else {
    wageFormatted = `${symbol}${totalMonthlyWagesUSD} / mes`;
  }

  let currentBudgetUSD = 0;
  if (club.budgetFormatted) {
    currentBudgetUSD = parseFormattedCurrency(club.budgetFormatted);
  }

  // ALGORITMO DE EQUILIBRIO ECONÓMICO CENTROAMERICANO (Tope 400k estricto)
  if (isCentralAmericanLeague(club.leagueId)) {
    if (currentBudgetUSD <= 0 || currentBudgetUSD > 400000) {
      currentBudgetUSD = calculateCentralAmericanTargetBudget(club);
    }
    // Límite duro infranqueable: Máximo €400,000
    currentBudgetUSD = Math.min(400000, currentBudgetUSD);
  } else if (currentBudgetUSD <= 0) {
    // Si club de otras confederaciones no tiene presupuesto, asignar según su Tier
    const leagueConfig = LEAGUE_ECONOMIES[club.leagueId];
    const tier = leagueConfig?.tierLevel || 'central_america_mid';
    
    if (tier === 'elite') {
      currentBudgetUSD = Math.round(30000000 + (club.rating - 80) * 8000000);
    } else if (tier === 'high') {
      currentBudgetUSD = Math.round(15000000 + (club.rating - 75) * 2500000);
    } else if (tier === 'mid_international') {
      currentBudgetUSD = Math.round(1200000 + (club.rating - 68) * 400000);
    } else {
      currentBudgetUSD = Math.round(500000 + (club.rating - 60) * 50000);
    }
  }

  let budgetFormatted = '';
  if (isCentralAmericanLeague(club.leagueId)) {
    budgetFormatted = `€ ${new Intl.NumberFormat('es-ES').format(currentBudgetUSD)}`;
  } else if (currentBudgetUSD >= 1000000000) {
    budgetFormatted = `${symbol}${(currentBudgetUSD / 1000000000).toFixed(1)}B`;
  } else if (currentBudgetUSD >= 1000000) {
    budgetFormatted = `${symbol}${(currentBudgetUSD / 1000000).toFixed(1)}M`;
  } else if (currentBudgetUSD >= 1000) {
    budgetFormatted = `${symbol}${Math.round(currentBudgetUSD / 1000)}k`;
  } else {
    budgetFormatted = `${symbol}${currentBudgetUSD}`;
  }

  return {
    ...club,
    dynamicRating,
    players: roster,
    wageBudgetFormatted: wageFormatted,
    budgetFormatted
  };
}

export interface ProgressionReport {
  upgrades: { name: string; oldOvr: number; newOvr: number; pos: string }[];
  downgrades: { name: string; oldOvr: number; newOvr: number; pos: string }[];
}

export function simulateMatchdayProgression(
  clubId: string,
  leagueId: string,
  matchResult: { homeScore: number; awayScore: number } | undefined,
  isHome: boolean,
  matchInfo?: ScheduledMatch,
  matchState?: MatchState
): ProgressionReport {
  const allClubs = registry.allClubs || [];
  const clubObj = allClubs.find(c => c.id === clubId);
  if (!clubObj) return { upgrades: [], downgrades: [] };
  
  const roster = getCompleteClubRoster(clubObj);
  const upgrades: { name: string; oldOvr: number; newOvr: number; pos: string }[] = [];
  const downgrades: { name: string; oldOvr: number; newOvr: number; pos: string }[] = [];
  
  // Resolve match events
  let myScore = 1;
  let oppScore = 1;
  let isWin = false;
  let isDraw = true;
  let cleanSheet = false;
  
  if (matchResult) {
    myScore = isHome ? matchResult.homeScore : matchResult.awayScore;
    oppScore = isHome ? matchResult.awayScore : matchResult.homeScore;
    isWin = myScore > oppScore;
    isDraw = myScore === oppScore;
    cleanSheet = oppScore === 0;
  } else {
    // Simulated random matchday context for other background clubs
    const r = Math.random();
    if (r > 0.5) {
      isWin = true;
      isDraw = false;
      myScore = Math.floor(Math.random() * 3) + 1;
      oppScore = Math.floor(Math.random() * myScore);
      cleanSheet = oppScore === 0;
    } else if (r > 0.25) {
      isDraw = true;
      myScore = Math.floor(Math.random() * 2);
      oppScore = myScore;
      cleanSheet = myScore === 0;
    } else {
      isWin = false;
      isDraw = false;
      oppScore = Math.floor(Math.random() * 3) + 1;
      myScore = Math.floor(Math.random() * oppScore);
    }
  }

  // Determine competition spotlight multiplier
  let compMultiplier = 1.0;
  let isInternational = false;
  let isDomesticCup = false;

  if (matchInfo) {
    if (matchInfo.competitionType === 'INTERNACIONAL') {
      compMultiplier = 4.0; // Torneos Internacionales multiplican fuertemente el escaparate y crecimiento
      isInternational = true;
    } else if (matchInfo.competitionType === 'COPA_NACIONAL') {
      compMultiplier = 1.5;
      isDomesticCup = true;
    }
  }

  const updatedRoster = roster.map((player, idx) => {
    // If the player is loaned out, they progress elsewhere steadily
    if (player.isLoanedOut) {
      let xpGained = 0.2 + Math.random() * 0.3; // ~0.2 - 0.5% per round
      if (player.age <= 20) xpGained *= 1.2;
      else if (player.age >= 34) xpGained = -0.4;
      
      let currentProg = Math.round(((player.progressionPercent || 0) + xpGained) * 10) / 10;
      let newRating = player.rating;
      
      if (currentProg >= 100) {
        newRating = Math.min(95, player.rating + 1);
        currentProg = 0;
        upgrades.push({ name: player.name, oldOvr: player.rating, newOvr: newRating, pos: player.position });
      } else if (currentProg < 0) {
        if (player.age >= 34 && currentProg <= -10) {
          newRating = Math.max(40, player.rating - 1);
          currentProg = 20;
          downgrades.push({ name: player.name, oldOvr: player.rating, newOvr: newRating, pos: player.position });
        } else {
          currentProg = Math.max(0, currentProg);
        }
      }
      
      const fin = calculatePlayerFinance(newRating, leagueId, player.age, player.position, player.hypeFactor || 1.0);
      return {
        ...player,
        rating: newRating,
        progressionPercent: currentProg,
        valueFormatted: fin.valFormatted,
        wageFormatted: fin.wageFormatted
      };
    }

    // 1. Determine Playtime Continuity and Individual Performance
    let playedThisMatch = false;
    let baseParticipationXp = 0;
    let performanceXp = 0;
    let matchGoals = 0;
    let matchAssists = 0;
    let matchRatingVal = 6.0;
    let isMVP = false;

    // A) If we have a live MatchState, find the player's exact match details
    if (matchState) {
      const allPlayersState = [
        ...matchState.homeLineup,
        ...matchState.awayLineup,
        ...matchState.homeBench,
        ...matchState.awayBench
      ];
      const matchPlayer = allPlayersState.find(ps => ps.player.id === player.id);

      if (matchPlayer) {
        const isStarterInState = matchState.homeLineup.some(ps => ps.player.id === player.id) ||
                                  matchState.awayLineup.some(ps => ps.player.id === player.id);
        const gotPlaytime = isStarterInState || matchPlayer.isSubbedIn;

        if (gotPlaytime) {
          playedThisMatch = true;
          matchGoals = matchPlayer.goals;
          matchAssists = matchPlayer.assists;
          matchRatingVal = matchPlayer.ratingMatch;
          isMVP = matchState.mvpPlayer?.id === player.id;
          
          // REGLA: En Liga Local el crecimiento por jugar es muy poco (+0.1% a +0.25%)
          baseParticipationXp = isStarterInState ? (0.15 + Math.random() * 0.10) : (0.05 + Math.random() * 0.08);
        }
      }
    } else {
      // B) If no live MatchState (background matches), resolve probabilistically
      const rosterSorted = [...roster].sort((a, b) => b.rating - a.rating);
      const squadRank = rosterSorted.findIndex(p => p.id === player.id);

      if (squadRank < 11) {
        if (Math.random() < 0.90) {
          playedThisMatch = true;
          baseParticipationXp = 0.15 + Math.random() * 0.10;
          matchRatingVal = 5.8 + Math.random() * 2.2;
          
          if (player.position === 'DEL' && Math.random() < 0.35) {
            matchGoals = Math.random() < 0.85 ? 1 : 2;
          } else if (player.position === 'MED' && Math.random() < 0.20) {
            matchGoals = 1;
            if (Math.random() < 0.40) matchAssists = 1;
          } else if (player.position === 'DEF' && Math.random() < 0.05) {
            matchGoals = 1;
          }
          if (player.position === 'MED' && Math.random() < 0.30 && matchAssists === 0) {
            matchAssists = 1;
          } else if (player.position === 'DEL' && Math.random() < 0.15) {
            matchAssists = 1;
          }
          if (matchGoals >= 2 || (matchGoals >= 1 && matchAssists >= 1)) {
            isMVP = Math.random() < 0.40;
          }
        }
      } else if (squadRank < 16) {
        if (Math.random() < 0.35) {
          playedThisMatch = true;
          baseParticipationXp = 0.08 + Math.random() * 0.08;
          matchRatingVal = 5.4 + Math.random() * 1.8;
          if (player.position === 'DEL' && Math.random() < 0.15) matchGoals = 1;
          if (player.position === 'MED' && Math.random() < 0.10) matchAssists = 1;
        }
      }
    }

    let poorCount = typeof player.poorMatchesCount === 'number' ? player.poorMatchesCount : 0;
    let standoutCount = typeof player.standoutMatchesCount === 'number' ? player.standoutMatchesCount : 0;

    // C) Lack of Continuity (stagnation if sitting on the bench)
    if (!playedThisMatch) {
      baseParticipationXp = 0.01;
    } else {
      // D) Performance impact: Merito deportivo directo
      if (matchRatingVal >= 8.5) {
        performanceXp += 3.5; // Masterclass
        poorCount = Math.max(0, poorCount - 1);
      } else if (matchRatingVal >= 7.6) {
        performanceXp += 1.8; // Muy buen partido
        poorCount = Math.max(0, poorCount - 1);
      } else if (matchRatingVal >= 6.8) {
        performanceXp += 0.4; // Partido sólido
      } else if (matchRatingVal < 5.8) {
        // REGLA: Castigo por mal rendimiento
        performanceXp -= 1.8; // Penalización por mal partido
        poorCount += 1;
      } else if (matchRatingVal < 6.2) {
        performanceXp -= 0.5;
      }

      // Defensive unit performance
      if (player.position === 'POR' || player.position === 'DEF') {
        if (cleanSheet && isWin) performanceXp += 1.0;
        if (oppScore >= 3) {
          performanceXp -= 1.0; // Goleada encajada castiga a defensas
          if (matchRatingVal < 6.0) poorCount += 1;
        }
      }

      // Goals impact
      if (matchGoals === 1) {
        performanceXp += player.position === 'DEL' ? 1.5 : (player.position === 'MED' ? 2.2 : 3.0);
      } else if (matchGoals >= 2) {
        performanceXp += player.position === 'DEL' ? 4.0 * (matchGoals / 2) : 6.0 * (matchGoals / 2);
      }

      // Assists impact
      if (matchAssists === 1) {
        performanceXp += player.position === 'MED' ? 1.4 : 1.8;
      } else if (matchAssists >= 2) {
        performanceXp += 3.2 * (matchAssists / 2);
      }

      // MVP (Figura del partido)
      if (isMVP) {
        performanceXp += 2.5;
        poorCount = Math.max(0, poorCount - 1);
      }
    }

    // 2. Age Factor Multipliers (Wonderkids crecen más rápido al rendir bien)
    let ageMultiplier = 1.0;
    if (player.age <= 20) {
      ageMultiplier = 1.35;
    } else if (player.age >= 21 && player.age <= 23) {
      ageMultiplier = 1.15;
    } else if (player.age >= 24 && player.age <= 28) {
      ageMultiplier = 0.95;
    } else if (player.age >= 29 && player.age <= 32) {
      ageMultiplier = 0.50;
    } else {
      // Veteranos 33+: Si juegan bien (performanceXp > 0) crecen poco o mantienen, si juegan mal se deprecian
      ageMultiplier = performanceXp > 0 ? 0.25 : 1.4;
    }

    // 3. Compute Net XP gained
    let xpGained = (baseParticipationXp + performanceXp);
    if (xpGained > 0) {
      xpGained = xpGained * ageMultiplier;
    } else {
      // Negative XP (Mal rendimiento): Se penaliza directamente
      xpGained = xpGained * (player.age >= 33 ? 1.3 : 1.0);
    }

    // 4. Apply competition spotlight modifier (Torneos Internacionales impulsan el crecimiento x4.0)
    if (playedThisMatch && xpGained > 0) {
      xpGained = xpGained * compMultiplier;
    }

    // 5. Special Hype, Standout Tracking & International Stage Booster
    let playerHypeFactor = player.hypeFactor || 1.0;
    let playerInterest = player.marketInterest;
    const playerPotential = typeof player.potential === 'number' ? player.potential : player.rating;

    if (playedThisMatch) {
      const isStandoutPerformance = matchRatingVal >= 7.6 || matchGoals >= 1 || matchAssists >= 1 || isMVP;
      
      if (isStandoutPerformance) {
        standoutCount += 1;

        if (isInternational) {
          // REGLA: En lo internacional si destaca, sube mucho más (+5.0 a +10.0 XP de golpe)
          const intlBonusXp = (player.age <= 23 ? 6.5 : 4.0) + (matchGoals >= 2 || isMVP ? 4.5 : 2.0);
          xpGained += intlBonusXp;

          const hypeGain = 0.08 + Math.random() * 0.10; // Gran salto de valor Transfermarkt
          playerHypeFactor = Math.min(1.85, playerHypeFactor + hypeGain);
          
          const scouts = [
            'AC Milan (Italia)', 'Ajax (Países Bajos)', 'Benfica (Portugal)', 
            'Sporting CP (Portugal)', 'Porto (Portugal)', 'PSV Eindhoven (Países Bajos)',
            'Real Sociedad (España)', 'Chelsea FC (Inglaterra)', 'Borussia Dortmund (Alemania)',
            'Atlético de Madrid (España)', 'Lille OSC (Francia)', 'Atalanta (Italia)',
            'Feyenoord (Países Bajos)', 'Sevilla FC (España)', 'Bayer Leverkusen (Alemania)'
          ];
          playerInterest = `Bajo la lupa de: ${scouts[Math.floor(Math.random() * scouts.length)]}`;
        } else if (isDomesticCup && (matchGoals >= 1 || isMVP || matchRatingVal >= 8.0)) {
          const cupBonusXp = 1.8 + Math.random() * 1.5;
          xpGained += cupBonusXp;

          const hypeGain = 0.03 + Math.random() * 0.04;
          playerHypeFactor = Math.min(1.50, playerHypeFactor + hypeGain);
          const localScouts = [
            'Club América (México)', 'CF Monterrey (México)', 'Tigres UANL (México)',
            'LAFC (Estados Unidos)', 'Inter Miami (Estados Unidos)', 'River Plate (Argentina)',
            'Boca Juniors (Argentina)', 'SE Palmeiras (Brasil)', 'CR Flamengo (Brasil)'
          ];
          playerInterest = `Seguido por: ${localScouts[Math.floor(Math.random() * localScouts.length)]}`;
        }
      }
    }

    // 6. REGLA DE POTENCIAL OCULTO: Solo podrá llegar a su máximo si tiene buen rendimiento continuo (si no, es del montón)
    if (xpGained > 0) {
      if (player.rating >= playerPotential) {
        // Alcanzó el tope de potencial
        xpGained = 0;
      } else {
        // Margen desbloqueado por rendimiento real (cada 2 actuaciones sobresalientes desbloquean +1 OVR de techo)
        const unlockedCeiling = Math.min(
          playerPotential,
          player.rating + Math.floor(standoutCount / 2) + (isInternational ? 2 : 0)
        );
        
        if (player.rating >= unlockedCeiling) {
          // El jugador se estanca como "uno más del montón" hasta que vuelva a brillar en la cancha
          xpGained = xpGained * 0.10; // Casi nulo hasta que demuestre buen rendimiento
        }
      }
    }

    // 7. Aplicar progreso, subida (+1 OVR) o bajada (-1 OVR por mal rendimiento)
    let currentProg = Math.round(((player.progressionPercent || 0) + xpGained) * 10) / 10;
    let newRating = player.rating;

    // Subida de media (+1 OVR) por acumulación de buen rendimiento
    if (currentProg >= 100) {
      if (player.rating < playerPotential && player.rating < 95) {
        newRating = player.rating + 1;
        upgrades.push({ name: player.name, oldOvr: player.rating, newOvr: newRating, pos: player.position });
        if (newRating >= 78) {
          playerInterest = `Sondeado por gigantes de Europa`;
        }
      }
      currentProg = 0;
    } else if (currentProg < 0) {
      // REGLA: Bajada de media por mal rendimiento reiterado o caída en progreso
      const isBadPerformanceDrop = poorCount >= 3 || currentProg <= -15 || (player.age >= 34 && currentProg <= -5);
      
      if (isBadPerformanceDrop && player.rating > 40) {
        newRating = Math.max(40, player.rating - 1);
        downgrades.push({ name: player.name, oldOvr: player.rating, newOvr: newRating, pos: player.position });
        currentProg = 15; // Reinicia con un colchón pequeño tras el descenso
        poorCount = 0; // Reinicia contador de partidos malos tras la penalización
      } else {
        // Permite registrar progreso negativo como señal de alarma de bajo rendimiento
        currentProg = Math.max(-20, currentProg);
      }
    }

    const fin = calculatePlayerFinance(newRating, leagueId, player.age, player.position, playerHypeFactor);

    return {
      ...player,
      rating: newRating,
      progressionPercent: currentProg,
      valueFormatted: fin.valFormatted,
      wageFormatted: fin.wageFormatted,
      hypeFactor: playerHypeFactor,
      marketInterest: playerInterest,
      standoutMatchesCount: standoutCount,
      poorMatchesCount: poorCount,
      potential: playerPotential
    };
  });

  saveClubRoster(clubId, updatedRoster);
  return { upgrades, downgrades };
}


