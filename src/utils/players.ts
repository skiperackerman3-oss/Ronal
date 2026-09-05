import { ClubProfile, Player, ScheduledMatch, MatchState } from '../types';
import { ALL_DATABASE_CLUBS } from '../data/clubs';
import { calculateTransfermarktPlayer, getLeagueTierLevel } from './transfermarkt';
import { parseFormattedCurrency, LEAGUE_ECONOMIES, isCentralAmericanLeague, calculateCentralAmericanTargetBudget, registry } from './finance';
import { getActiveGameSeed, getItemForCurrentSave, setItemForCurrentSave } from './saveManager';
import { getPlayerAgent } from './agents';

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

const rosterMemoryCache: Record<string, Player[]> = {};

export function clearRosterMemoryCache(): void {
  for (const key of Object.keys(rosterMemoryCache)) {
    delete rosterMemoryCache[key];
  }
}

export function saveClubRoster(clubId: string, roster: Player[]) {
  try {
    rosterMemoryCache[clubId] = roster;
    setItemForCurrentSave(`roster_${clubId}`, JSON.stringify(roster));
  } catch {}
}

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
export const FIRST_NAMES: Record<string, string[]> = {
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

export const LAST_NAMES: Record<string, string[]> = {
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

export const NATIONALITY_FLAG_MAP: Record<string, { name: string; flag: string; key: string }> = {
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

export function getCompleteClubRoster(club: ClubProfile): Player[] {
  if (rosterMemoryCache[club.id]) {
    return rosterMemoryCache[club.id];
  }

  // Check if saved roster exists in storage for this club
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
        
        // If loaded roster has no starters configured, auto-assign tactical starters
        const startersCount = loadedRoster.filter(p => p.isStarter).length;
        const finalLoaded = startersCount === 0 ? autoAssignTacticalStarters(loadedRoster) : loadedRoster;
        
        rosterMemoryCache[club.id] = finalLoaded;
        return finalLoaded;
      }
    }
  } catch {}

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
  if (standardizedExisting.length >= TARGET_COUNT) {
    return standardizedExisting;
  }

  const result: Player[] = [...standardizedExisting];
  const existingIds = new Set(standardizedExisting.map(p => p.id));

  // Determine nation & key
  const homeNation = NATIONALITY_FLAG_MAP[club.leagueId] || { name: club.country || 'Guatemala', flag: club.countryFlag || '🇬🇹', key: 'gt' };

  // Foreign options for variety (approx 20% of squad)
  const foreignNations = [
    NATIONALITY_FLAG_MAP['argentina'],
    NATIONALITY_FLAG_MAP['colombia'],
    NATIONALITY_FLAG_MAP['brazil'],
    NATIONALITY_FLAG_MAP['uruguay'],
    NATIONALITY_FLAG_MAP['mexico'],
    NATIONALITY_FLAG_MAP['costarica'],
    NATIONALITY_FLAG_MAP['spain']
  ].filter(Boolean);

  // Position and Role Slots needed to complete 23 players:
  // POR: 3 (1 Starter, 1 Sub, 1 Youth)
  // DEF: 7 (4 Starters, 2 Subs, 1 Youth)
  // MED: 8 (4 Starters, 3 Subs, 1 Youth)
  // DEL: 5 (2 Starters, 2 Subs, 1 Youth)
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

  // Count existing positions
  const posCounts = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  existing.forEach(p => {
    if (posCounts[p.position] !== undefined) {
      posCounts[p.position]++;
    }
  });

  // Calculate missing slots from template
  const neededSlots: PositionSlot[] = [];
  const requiredCounts = { POR: 3, DEF: 7, MED: 8, DEL: 5 };
  
  (['POR', 'DEF', 'MED', 'DEL'] as const).forEach(pos => {
    const missing = Math.max(0, requiredCounts[pos] - posCounts[pos]);
    const templateForPos = SQUAD_TEMPLATE.filter(s => s.pos === pos);
    // Take from the end backwards to ensure we fill appropriately
    for (let i = 0; i < missing; i++) {
      const slotIndex = templateForPos.length - 1 - (i % templateForPos.length);
      neededSlots.push(templateForPos[slotIndex]);
    }
  });

  // Seed base from club ID and global game seed for uniqueness across sessions
  const gSeed = parseInt(getActiveGameSeed(), 10) || 777;
  let seed = club.id.split('').reduce((acc, char, idx) => acc + char.charCodeAt(0) * (idx + 1), gSeed);
  const clubBaseRating = club.rating || 60;

  for (let i = 0; i < neededSlots.length; i++) {
    seed += 13;
    const slot = neededSlots[i];

    // Determine nation (80% home nation, 20% foreign)
    const isForeign = pseudoRandom(seed) > 0.80;
    const nat = (isForeign ? foreignNations[Math.floor(pseudoRandom(seed + 1) * foreignNations.length)] : homeNation) || homeNation;

    const fnList = FIRST_NAMES[nat.key] || FIRST_NAMES.es;
    const lnList = LAST_NAMES[nat.key] || LAST_NAMES.es;

    const firstName = fnList[Math.floor(pseudoRandom(seed + 2) * fnList.length)];
    const lastName = lnList[Math.floor(pseudoRandom(seed + 3) * lnList.length)];
    const name = `${firstName} ${lastName}`;

    // Realistic Age & Rating strictly based on Official Tier Matrix & Role
    let age = 24;
    let rating = clubBaseRating;
    const tierLevel = getLeagueTierLevel(club.leagueId);

    if (slot.role === 'star') {
      age = 23 + Math.floor(pseudoRandom(seed + 4) * 8); // 23 - 30
      if (tierLevel === 'tier1') {
        rating = 90 + Math.floor(pseudoRandom(seed + 5) * 6); // 90 - 95
      } else if (tierLevel === 'tier2') {
        rating = 82 + Math.floor(pseudoRandom(seed + 5) * 6); // 82 - 87
      } else if (tierLevel === 'tier3') {
        rating = 74 + Math.floor(pseudoRandom(seed + 5) * 5); // 74 - 78
      } else if (tierLevel === 'tier4') {
        rating = 65 + Math.floor(pseudoRandom(seed + 5) * 4); // 65 - 68
      } else if (tierLevel === 'tier5') {
        rating = 60 + Math.floor(pseudoRandom(seed + 5) * 5); // 60 - 64
      } else {
        rating = 48 + Math.floor(pseudoRandom(seed + 5) * 7); // 48 - 54
      }
    } else if (slot.role === 'starter') {
      age = 22 + Math.floor(pseudoRandom(seed + 4) * 11); // 22 - 32
      if (tierLevel === 'tier1') {
        rating = 84 + Math.floor(pseudoRandom(seed + 5) * 6); // 84 - 89
      } else if (tierLevel === 'tier2') {
        rating = 77 + Math.floor(pseudoRandom(seed + 5) * 5); // 77 - 81
      } else if (tierLevel === 'tier3') {
        rating = 68 + Math.floor(pseudoRandom(seed + 5) * 6); // 68 - 73
      } else if (tierLevel === 'tier4') {
        rating = 61 + Math.floor(pseudoRandom(seed + 5) * 4); // 61 - 64
      } else if (tierLevel === 'tier5') {
        rating = 54 + Math.floor(pseudoRandom(seed + 5) * 6); // 54 - 59
      } else {
        rating = 42 + Math.floor(pseudoRandom(seed + 5) * 6); // 42 - 47
      }
    } else if (slot.role === 'sub') {
      age = 20 + Math.floor(pseudoRandom(seed + 4) * 14); // 20 - 33
      if (tierLevel === 'tier1') {
        rating = 78 + Math.floor(pseudoRandom(seed + 5) * 6); // 78 - 83
      } else if (tierLevel === 'tier2') {
        rating = 72 + Math.floor(pseudoRandom(seed + 5) * 5); // 72 - 76
      } else if (tierLevel === 'tier3') {
        rating = 60 + Math.floor(pseudoRandom(seed + 5) * 8); // 60 - 67
      } else if (tierLevel === 'tier4') {
        rating = 54 + Math.floor(pseudoRandom(seed + 5) * 7); // 54 - 60
      } else if (tierLevel === 'tier5') {
        rating = 48 + Math.floor(pseudoRandom(seed + 5) * 6); // 48 - 53
      } else {
        rating = 38 + Math.floor(pseudoRandom(seed + 5) * 4); // 38 - 41
      }
    } else { // youth
      age = 17 + Math.floor(pseudoRandom(seed + 4) * 4); // 17 - 20
      if (tierLevel === 'tier1') {
        rating = 70 + Math.floor(pseudoRandom(seed + 5) * 8); // 70 - 77
      } else if (tierLevel === 'tier2') {
        rating = 64 + Math.floor(pseudoRandom(seed + 5) * 8); // 64 - 71
      } else if (tierLevel === 'tier3') {
        rating = 52 + Math.floor(pseudoRandom(seed + 5) * 8); // 52 - 59
      } else if (tierLevel === 'tier4') {
        rating = 48 + Math.floor(pseudoRandom(seed + 5) * 6); // 48 - 53
      } else if (tierLevel === 'tier5') {
        rating = 42 + Math.floor(pseudoRandom(seed + 5) * 6); // 42 - 47
      } else {
        rating = 35 + Math.floor(pseudoRandom(seed + 5) * 5); // 35 - 39
      }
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

  // If still under TARGET_COUNT, add remaining generic slot
  while (result.length < TARGET_COUNT) {
    seed += 19;
    const defaultPos = SQUAD_TEMPLATE[result.length % SQUAD_TEMPLATE.length];
    const fnList = FIRST_NAMES[homeNation.key] || FIRST_NAMES.es;
    const lnList = LAST_NAMES[homeNation.key] || LAST_NAMES.es;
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

  // Ensure all players have an agent attached
  const finalResult = result.map(p => ({
    ...p,
    agent: p.agent || getPlayerAgent(p)
  }));

  // Sort squad: POR first, then DEF, MED, DEL, sorted by Rating desc inside position
  const posOrder: Record<string, number> = { POR: 1, DEF: 2, MED: 3, DEL: 4 };
  const finalSorted = finalResult.sort((a, b) => {
    if (posOrder[a.position] !== posOrder[b.position]) {
      return posOrder[a.position] - posOrder[b.position];
    }
    return b.rating - a.rating;
  });

  const startersCount = finalSorted.filter(p => p.isStarter).length;
  const withStarters = startersCount === 0 ? autoAssignTacticalStarters(finalSorted) : finalSorted;

  rosterMemoryCache[club.id] = withStarters;
  return withStarters;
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
 * Matriz oficial de compatibilidad de demarcación para sustituciones tácticas:
 * 1. Misma posición exacta
 * 2. Posición táctica adyacente o compatible
 * 3. Demarcación de campo alternativa
 * 4. Portero solo en caso extremo si no queda ningún jugador de campo disponible
 */
const POSITIONAL_COMPATIBILITY: Record<string, Array<'POR' | 'DEF' | 'MED' | 'DEL'>> = {
  POR: ['POR', 'DEF', 'MED', 'DEL'],
  DEF: ['DEF', 'MED', 'DEL', 'POR'],
  MED: ['MED', 'DEL', 'DEF', 'POR'],
  DEL: ['DEL', 'MED', 'DEF', 'POR']
};

/**
 * Calculates the average OVR of the starting XI (once inicial).
 * Sums the OVR of the 11 starting players and divides by 11.
 * Strictly respects:
 * - User/tactical lineup (isStarter)
 * - Available players (excluding injured and suspended footballers)
 * - Positional tactical replacements when vacancies occur
 * - Precise floating-point average without premature integer truncation (e.g. 79.64)
 */
export function calculateStartingXIOvr(roster: Player[]): number {
  if (!roster || roster.length === 0) return 60;
  
  let statsMap: Record<string, { isSuspended?: boolean; isInjured?: boolean }> = {};
  try {
    const raw = getItemForCurrentSave('player_league_stats');
    if (raw) statsMap = JSON.parse(raw);
  } catch {}

  // Filter out suspended and injured players to get real available roster
  const availableRoster = roster.filter(p => !statsMap[p.id]?.isSuspended && !statsMap[p.id]?.isInjured);
  const pool = availableRoster.length >= 11 ? availableRoster : roster;

  const explicitStarters = roster.filter(p => p.isStarter);
  let starters: Player[] = [];
  const selectedIds = new Set<string>();

  if (explicitStarters.length === 11) {
    // Keep available original starters as the foundation
    const availableExplicit = explicitStarters.filter(p => pool.some(avail => avail.id === p.id));
    const missingStarters = explicitStarters.filter(p => !pool.some(avail => avail.id === p.id));

    availableExplicit.forEach(p => {
      starters.push(p);
      selectedIds.add(p.id);
    });

    // Replace each missing starter with a compatible player from the available pool
    for (const missing of missingStarters) {
      const preferredPositions = POSITIONAL_COMPATIBILITY[missing.position] || ['MED', 'DEL', 'DEF', 'POR'];
      let replacement: Player | undefined = undefined;

      for (const pos of preferredPositions) {
        const candidates = pool.filter(p => !selectedIds.has(p.id) && p.position === pos)
                               .sort((a, b) => b.rating - a.rating);
        if (candidates.length > 0) {
          replacement = candidates[0];
          break;
        }
      }

      if (!replacement) {
        const fallbackCandidates = pool.filter(p => !selectedIds.has(p.id))
                                       .sort((a, b) => b.rating - a.rating);
        if (fallbackCandidates.length > 0) {
          replacement = fallbackCandidates[0];
        }
      }

      if (replacement) {
        starters.push(replacement);
        selectedIds.add(replacement.id);
      }
    }
  } else if (explicitStarters.length > 0 && explicitStarters.length < 11) {
    // Partially configured starters: keep available explicit starters
    const availableExplicit = explicitStarters.filter(p => pool.some(avail => avail.id === p.id));
    availableExplicit.forEach(p => {
      starters.push(p);
      selectedIds.add(p.id);
    });

    // Fill remaining positions based on balanced 4-4-2 target
    const target = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    for (const pos of ['POR', 'DEF', 'MED', 'DEL'] as const) {
      const currentCount = starters.filter(p => p.position === pos).length;
      const needed = Math.max(0, target[pos] - currentCount);
      if (needed > 0) {
        const candidates = pool.filter(p => !selectedIds.has(p.id) && p.position === pos)
                               .sort((a, b) => b.rating - a.rating);
        const toAdd = candidates.slice(0, needed);
        toAdd.forEach(p => {
          starters.push(p);
          selectedIds.add(p.id);
        });
      }
    }

    while (starters.length < 11 && pool.length > starters.length) {
      const remaining = pool.filter(p => !selectedIds.has(p.id)).sort((a, b) => b.rating - a.rating);
      if (remaining.length === 0) break;
      starters.push(remaining[0]);
      selectedIds.add(remaining[0].id);
    }
  } else {
    // Unconfigured starters: pick tactical 4-4-2 from available pool
    const target = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    for (const pos of ['POR', 'DEF', 'MED', 'DEL'] as const) {
      const needed = target[pos];
      const candidates = pool.filter(p => !selectedIds.has(p.id) && p.position === pos)
                             .sort((a, b) => b.rating - a.rating);
      const chosen = candidates.slice(0, needed);
      chosen.forEach(p => {
        starters.push(p);
        selectedIds.add(p.id);
      });
    }

    while (starters.length < 11 && pool.length > starters.length) {
      const remaining = pool.filter(p => !selectedIds.has(p.id)).sort((a, b) => b.rating - a.rating);
      if (remaining.length === 0) break;
      starters.push(remaining[0]);
      selectedIds.add(remaining[0].id);
    }
  }

  // Final safety check: ensure exactly 11 players if pool has >= 11
  while (starters.length < 11 && pool.length > starters.length) {
    const remaining = pool.filter(p => !selectedIds.has(p.id)).sort((a, b) => b.rating - a.rating);
    if (remaining.length === 0) break;
    starters.push(remaining[0]);
    selectedIds.add(remaining[0].id);
  }

  const sum = starters.reduce((acc, p) => acc + p.rating, 0);
  // Conservar precisión decimal exacta con 2 decimales sin truncamiento entero prematuro
  return Math.round((sum / Math.max(1, starters.length)) * 100) / 100;
}

/**
 * Resolves the actual effective starting XI rating for a club.
 * Reads the actual roster (including saved transfers and line-up modifications),
 * returning the starting XI OVR (e.g. 69 for user's upgraded squad).
 */
export function getClubEffectiveRating(club: ClubProfile | string | undefined): number {
  if (!club) return 60;
  const clubObj = typeof club === 'string'
    ? ALL_DATABASE_CLUBS.find(c => c.id === club || c.name.toLowerCase() === club.toLowerCase() || c.shortName.toLowerCase() === club.toLowerCase())
    : club;
  if (!clubObj) return 60;

  try {
    const roster = getCompleteClubRoster(clubObj);
    if (roster && roster.length > 0) {
      return calculateStartingXIOvr(roster);
    }
  } catch {}

  return clubObj.rating || 60;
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
  const roster = getCompleteClubRoster(club);
  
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
    rating: dynamicRating,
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
  const clubObj = ALL_DATABASE_CLUBS.find(c => c.id === clubId);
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


