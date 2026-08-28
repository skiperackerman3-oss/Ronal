import { ClubProfile } from '../types';
import { parseCapacity, LEAGUE_ECONOMIES } from './finance';
import { formatMoneyAmount } from './clubService';
import { getItemForCurrentSave, setItemForCurrentSave } from './saveManager';

export interface StadiumLevelConfig {
  level: number;
  name: string;
  subtitle: string;
  description: string;
  capacity: number;
  image: string;
  upgradeCostUSD: number;
  upkeepCostUSD: number;
  homeEffectPct: number;
  standsDistribution: {
    popularCap: number;
    plateaCap: number;
    preferencialCap: number;
    vipCap: number;
  };
}

export const STADIUM_LEVELS_CONFIG: StadiumLevelConfig[] = [
  {
    level: 1,
    name: 'Nivel 1: Campo Rústico & Grada de Ladrillo',
    subtitle: 'Instalación comunal inicial',
    description: 'Cancha comunal rodeada de colinas con una pequeña tribuna de ladrillo, techo de lámina y graderías bajas.',
    capacity: 3000,
    image: '/stadium/lvl1.jpg',
    upgradeCostUSD: 2800000, // $2.8M USD
    upkeepCostUSD: 1500,
    homeEffectPct: 3,
    standsDistribution: { popularCap: 1500, plateaCap: 1000, preferencialCap: 450, vipCap: 50 }
  },
  {
    level: 2,
    name: 'Nivel 2: Estadio Municipal de Concreto',
    subtitle: 'Gradas de concreto en 4 costados',
    description: 'Instalación municipal con 4 gradas de concreto cerrando el perímetro completo en las colinas verdes.',
    capacity: 10000,
    image: '/stadium/lvl2.jpg',
    upgradeCostUSD: 6500000, // $6.5M USD
    upkeepCostUSD: 5000,
    homeEffectPct: 6,
    standsDistribution: { popularCap: 5000, plateaCap: 3200, preferencialCap: 1500, vipCap: 300 }
  },
  {
    level: 3,
    name: 'Nivel 3: Estadio Regional con Iluminación',
    subtitle: 'Torres de luz & Tribuna principal techada',
    description: 'Estadio profesional con torres de iluminación nocturna, sector principal techado y mejores vestuarios.',
    capacity: 18000,
    image: '/stadium/lvl3.jpg',
    upgradeCostUSD: 14000000, // $14M USD
    upkeepCostUSD: 11000,
    homeEffectPct: 9,
    standsDistribution: { popularCap: 8500, plateaCap: 5500, preferencialCap: 3200, vipCap: 800 }
  },
  {
    level: 4,
    name: 'Nivel 4: Estadio Tradicional Techado',
    subtitle: 'Pantalla electrónica & Mejor acústica',
    description: 'Estadio con cubierta de acero en dos laterales, tablero electrónico de alta definición y accesos ampliados.',
    capacity: 28000,
    image: '/stadium/lvl4.jpg',
    upgradeCostUSD: 26000000, // $26M USD
    upkeepCostUSD: 22000,
    homeEffectPct: 13,
    standsDistribution: { popularCap: 13000, plateaCap: 8500, preferencialCap: 5000, vipCap: 1500 }
  },
  {
    level: 5,
    name: 'Nivel 5: Arena Nacional de Doble Bandeja',
    subtitle: 'Infraestructura de 2 niveles & Palcos VIP',
    description: 'Estadio moderno de 2 niveles con cubierta envolvente, palcos corporativos vidriados y servicios de primera.',
    capacity: 40000,
    image: '/stadium/lvl5.jpg',
    upgradeCostUSD: 45000000, // $45M USD
    upkeepCostUSD: 38000,
    homeEffectPct: 17,
    standsDistribution: { popularCap: 18000, plateaCap: 12500, preferencialCap: 7200, vipCap: 2300 }
  },
  {
    level: 6,
    name: 'Nivel 6: Gran Estadio Metropolitano',
    subtitle: 'Anillo perimetral techado & Área VIP ampliada',
    description: 'Recinto metropolitano con anillo perimetral, iluminación LED integrada en la cubierta y centro de prensa.',
    capacity: 54000,
    image: '/stadium/lvl6.jpg',
    upgradeCostUSD: 72000000, // $72M USD
    upkeepCostUSD: 58000,
    homeEffectPct: 21,
    standsDistribution: { popularCap: 24000, plateaCap: 17000, preferencialCap: 9800, vipCap: 3200 }
  },
  {
    level: 7,
    name: 'Nivel 7: Recinto Continental / Olímpico',
    subtitle: 'Graderías de 3 niveles & Membrana protectora',
    description: 'Estadio de nivel continental preparado para finales de torneos continentales, acústica retumbante y 3 bandejas.',
    capacity: 68000,
    image: '/stadium/lvl7.jpg',
    upgradeCostUSD: 105000000, // $105M USD
    upkeepCostUSD: 85000,
    homeEffectPct: 25,
    standsDistribution: { popularCap: 30000, plateaCap: 21500, preferencialCap: 12500, vipCap: 4000 }
  },
  {
    level: 8,
    name: 'Nivel 8: Super Arena Internacional',
    subtitle: 'Anillo de luces & Techo translúcido',
    description: 'Super arena internacional con cubierta de ingeniería avanzada, zona hospitality premium y sonido envolvente.',
    capacity: 80000,
    image: '/stadium/lvl8.jpg',
    upgradeCostUSD: 145000000, // $145M USD
    upkeepCostUSD: 120000,
    homeEffectPct: 29,
    standsDistribution: { popularCap: 35000, plateaCap: 25500, preferencialCap: 14500, vipCap: 4500 }
  },
  {
    level: 9,
    name: 'Nivel 9: Coliseo Futurológico de Élite',
    subtitle: 'Fachada LED activa & Halo metálico',
    description: 'Obra de arte arquitectónica con fachada exterior dinámica, conectividad total y palcos ejecutivos ultra-lujo.',
    capacity: 90000,
    image: '/stadium/lvl9.jpg',
    upgradeCostUSD: 190000000, // $190M USD
    upkeepCostUSD: 165000,
    homeEffectPct: 32,
    standsDistribution: { popularCap: 39000, plateaCap: 28500, preferencialCap: 16500, vipCap: 6000 }
  },
  {
    level: 10,
    name: 'Nivel 10: Coloso Legendario Élite Mundial',
    subtitle: 'Catedral del Fútbol Mundial (100,000 Espectadores)',
    description: 'El estadio definitivo de 100,000 espectadores con triple bandeja monumental, tecnología bioclimática y palcos presidenciales.',
    capacity: 100000,
    image: '/stadium/lvl10.jpg',
    upgradeCostUSD: 0, // Nivel Máximo
    upkeepCostUSD: 220000,
    homeEffectPct: 35,
    standsDistribution: { popularCap: 43000, plateaCap: 32000, preferencialCap: 18000, vipCap: 7000 }
  }
];

export function getStadiumLevelConfig(level: number): StadiumLevelConfig {
  const boundedLevel = Math.max(1, Math.min(10, level));
  return STADIUM_LEVELS_CONFIG.find(l => l.level === boundedLevel) || STADIUM_LEVELS_CONFIG[0];
}

export function getCurrentStadiumLevelFromCapacity(capacity: number): number {
  if (capacity <= 5000) return 1;
  if (capacity <= 13500) return 2;
  if (capacity <= 22000) return 3;
  if (capacity <= 33000) return 4;
  if (capacity <= 46000) return 5;
  if (capacity <= 60000) return 6;
  if (capacity <= 74000) return 7;
  if (capacity <= 84000) return 8;
  if (capacity <= 94000) return 9;
  return 10;
}

export interface StadiumStandData {
  id: 'popular' | 'platea' | 'preferencial' | 'vip';
  name: string;
  description: string;
  icon: string;
  colorBg: string;
  colorBorder: string;
  capacity: number;
  ticketPriceUSD: number;
  defaultPriceUSD: number;
  costPerSeatUSD: number;
  percentageShare: number; // e.g. 40, 35, 20, 5
}

export interface StadiumDetails {
  stadiumName: string;
  level: number;
  totalCapacity: number;
  stands: {
    popular: StadiumStandData;
    platea: StadiumStandData;
    preferencial: StadiumStandData;
    vip: StadiumStandData;
  };
  underConstruction: {
    isInProgress: boolean;
    weeksRemaining: number;
    addedPopular: number;
    addedPlatea: number;
    addedPreferencial: number;
    addedVip: number;
    totalCostUSD: number;
  } | null;
}

export function getStadiumDefaultBasePrices(leagueId: string): { popular: number; platea: number; preferencial: number; vip: number; seatCostMult: number } {
  const econ = LEAGUE_ECONOMIES[leagueId] || LEAGUE_ECONOMIES.guatemala;
  const tier = econ.tierLevel;

  if (tier === 'elite') {
    return { popular: 30, platea: 60, preferencial: 110, vip: 280, seatCostMult: 1.0 };
  } else if (tier === 'high') {
    return { popular: 18, platea: 38, preferencial: 75, vip: 180, seatCostMult: 0.65 };
  } else if (tier === 'mid_international') {
    return { popular: 10, platea: 22, preferencial: 45, vip: 110, seatCostMult: 0.4 };
  } else if (tier === 'central_america_top') {
    return { popular: 4, platea: 8, preferencial: 16, vip: 40, seatCostMult: 0.12 };
  } else if (tier === 'central_america_mid') {
    return { popular: 3, platea: 6, preferencial: 12, vip: 30, seatCostMult: 0.08 };
  } else {
    // semipro
    return { popular: 2, platea: 4, preferencial: 8, vip: 20, seatCostMult: 0.05 };
  }
}

export function getStadiumDetails(club: ClubProfile): StadiumDetails {
  const storageKey = `stadium_details_${club.id}`;
  const saved = getItemForCurrentSave(storageKey);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.stands && parsed.stands.popular && parsed.stands.platea && parsed.stands.preferencial && parsed.stands.vip) {
        if (!parsed.level) {
          parsed.level = getCurrentStadiumLevelFromCapacity(parsed.totalCapacity || 3000);
        }
        return parsed;
      }
    } catch {}
  }

  const baseCapacity = parseCapacity(club.stadiumCapacity);
  const currentLvl = getCurrentStadiumLevelFromCapacity(baseCapacity);
  const lvlConfig = getStadiumLevelConfig(currentLvl);
  const basePrices = getStadiumDefaultBasePrices(club.leagueId);

  const popCap = lvlConfig.standsDistribution.popularCap;
  const plaCap = lvlConfig.standsDistribution.plateaCap;
  const preCap = lvlConfig.standsDistribution.preferencialCap;
  const vipCap = lvlConfig.standsDistribution.vipCap;
  const totalCap = popCap + plaCap + preCap + vipCap;

  const data: StadiumDetails = {
    stadiumName: club.stadium || 'Estadio del Club',
    level: currentLvl,
    totalCapacity: totalCap,
    stands: {
      popular: {
        id: 'popular',
        name: 'Grada Popular (Sol)',
        description: 'Graderías de ambiente masivo sin numerar. La voz del estadio.',
        icon: '📣',
        colorBg: 'bg-emerald-950/70',
        colorBorder: 'border-emerald-600',
        capacity: popCap,
        ticketPriceUSD: basePrices.popular,
        defaultPriceUSD: basePrices.popular,
        costPerSeatUSD: Math.round(300 * basePrices.seatCostMult),
        percentageShare: 40
      },
      platea: {
        id: 'platea',
        name: 'Platea General',
        description: 'Visión panorámica lateral con asientos estándar confortables.',
        icon: '🏟️',
        colorBg: 'bg-blue-950/70',
        colorBorder: 'border-blue-600',
        capacity: plaCap,
        ticketPriceUSD: basePrices.platea,
        defaultPriceUSD: basePrices.platea,
        costPerSeatUSD: Math.round(750 * basePrices.seatCostMult),
        percentageShare: 35
      },
      preferencial: {
        id: 'preferencial',
        name: 'Preferencial (Sombra)',
        description: 'Asientos numerados con techo protector contra lluvia y sol.',
        icon: '☂️',
        colorBg: 'bg-amber-950/70',
        colorBorder: 'border-amber-600',
        capacity: preCap,
        ticketPriceUSD: basePrices.preferencial,
        defaultPriceUSD: basePrices.preferencial,
        costPerSeatUSD: Math.round(1500 * basePrices.seatCostMult),
        percentageShare: 20
      },
      vip: {
        id: 'vip',
        name: 'Palcos & Zonas VIP',
        description: 'Experiencia prémium con servicio de catering y hospitalidad empresarial.',
        icon: '⭐',
        colorBg: 'bg-purple-950/70',
        colorBorder: 'border-purple-600',
        capacity: vipCap,
        ticketPriceUSD: basePrices.vip,
        defaultPriceUSD: basePrices.vip,
        costPerSeatUSD: Math.round(4000 * basePrices.seatCostMult),
        percentageShare: 5
      }
    },
    underConstruction: null
  };

  return data;
}

export function upgradeStadiumToLevel(club: ClubProfile, targetLevel: number): StadiumDetails {
  const currentDetails = getStadiumDetails(club);
  const lvlConfig = getStadiumLevelConfig(targetLevel);
  const basePrices = getStadiumDefaultBasePrices(club.leagueId);

  const popCap = lvlConfig.standsDistribution.popularCap;
  const plaCap = lvlConfig.standsDistribution.plateaCap;
  const preCap = lvlConfig.standsDistribution.preferencialCap;
  const vipCap = lvlConfig.standsDistribution.vipCap;
  const totalCap = popCap + plaCap + preCap + vipCap;

  const updated: StadiumDetails = {
    ...currentDetails,
    level: lvlConfig.level,
    totalCapacity: totalCap,
    stands: {
      popular: {
        ...currentDetails.stands.popular,
        capacity: popCap
      },
      platea: {
        ...currentDetails.stands.platea,
        capacity: plaCap
      },
      preferencial: {
        ...currentDetails.stands.preferencial,
        capacity: preCap
      },
      vip: {
        ...currentDetails.stands.vip,
        capacity: vipCap
      }
    }
  };

  saveStadiumDetails(club.id, updated);
  return updated;
}

export function saveStadiumDetails(clubId: string, details: StadiumDetails): void {
  try {
    setItemForCurrentSave(`stadium_details_${clubId}`, JSON.stringify(details));
  } catch {}
}

export interface StandOccupancyResult {
  standId: string;
  name: string;
  capacity: number;
  ticketPriceUSD: number;
  defaultPriceUSD: number;
  priceRatio: number; // ticketPrice / defaultPrice
  occupancyPct: number; // 0% - 100%
  attendedFans: number;
  revenueUSD: number;
  status: 'empty' | 'low' | 'optimal' | 'sold_out';
  statusLabel: string;
}

export interface StadiumTicketingSimulation {
  totalAttendance: number;
  totalCapacity: number;
  globalOccupancyPct: number;
  totalMatchdayRevenueUSD: number;
  fanSatisfactionScore: number; // 0 to 100
  satisfactionLabel: string;
  standResults: StandOccupancyResult[];
}

export function calculateStadiumTicketingSimulation(
  club: ClubProfile,
  customPrices?: Record<'popular' | 'platea' | 'preferencial' | 'vip', number>,
  customStands?: StadiumDetails['stands']
): StadiumTicketingSimulation {
  const details = customStands ? { stands: customStands } : getStadiumDetails(club);
  const stands = details.stands;

  const prices = {
    popular: customPrices?.popular ?? stands.popular.ticketPriceUSD,
    platea: customPrices?.platea ?? stands.platea.ticketPriceUSD,
    preferencial: customPrices?.preferencial ?? stands.preferencial.ticketPriceUSD,
    vip: customPrices?.vip ?? stands.vip.ticketPriceUSD
  };

  // Club reputation multiplier (based on rating and titles)
  const clubReputationMult = Math.max(0.7, Math.min(1.4, (club.rating / 70)));

  const standKeys: Array<'popular' | 'platea' | 'preferencial' | 'vip'> = ['popular', 'platea', 'preferencial', 'vip'];
  let totalAttendance = 0;
  let totalCapacity = 0;
  let totalMatchdayRevenueUSD = 0;
  let satisfactionSum = 0;

  const standResults: StandOccupancyResult[] = standKeys.map((key) => {
    const stand = stands[key];
    const price = Math.max(1, prices[key]);
    const defaultP = Math.max(1, stand.defaultPriceUSD);
    const ratio = price / defaultP;

    // Demand curve:
    // Ratio = 1.0 => base occupancy ~80% * clubReputation
    // Ratio < 1.0 => higher occupancy up to 100%
    // Ratio > 1.0 => demand drops exponentially
    let baseOcc = 82 * clubReputationMult;
    if (ratio <= 1.0) {
      // Lower prices boost attendance
      baseOcc += (1.0 - ratio) * 25;
    } else {
      // Higher prices reduce attendance
      const penalty = Math.pow(ratio - 1.0, 1.3) * 45;
      baseOcc -= penalty;
    }

    const occupancyPct = Math.max(5, Math.min(100, Math.round(baseOcc)));
    const attendedFans = Math.round(stand.capacity * (occupancyPct / 100));
    const revenueUSD = Math.round(attendedFans * price);

    totalAttendance += attendedFans;
    totalCapacity += stand.capacity;
    totalMatchdayRevenueUSD += revenueUSD;

    let status: 'empty' | 'low' | 'optimal' | 'sold_out' = 'optimal';
    let statusLabel = 'Asistencia Óptima';
    if (occupancyPct >= 98) {
      status = 'sold_out';
      statusLabel = '¡Lleno Total! (Entrada muy barata)';
    } else if (occupancyPct >= 75) {
      status = 'optimal';
      statusLabel = 'Gran Entrada y Balance Fin.';
    } else if (occupancyPct >= 40) {
      status = 'low';
      statusLabel = 'Asistencia Moderada (Precio Alto)';
    } else {
      status = 'empty';
      statusLabel = 'Tribunas Desiertas (Precio Excesivo)';
    }

    // Satisfaction score calculation for this stand
    let standSat = 100 - (ratio - 0.9) * 40;
    standSat = Math.max(10, Math.min(100, Math.round(standSat)));
    satisfactionSum += standSat * stand.percentageShare;

    return {
      standId: key,
      name: stand.name,
      capacity: stand.capacity,
      ticketPriceUSD: price,
      defaultPriceUSD: defaultP,
      priceRatio: ratio,
      occupancyPct,
      attendedFans,
      revenueUSD,
      status,
      statusLabel
    };
  });

  const globalOccupancyPct = totalCapacity > 0 ? Math.round((totalAttendance / totalCapacity) * 100) : 0;
  const fanSatisfactionScore = Math.max(10, Math.min(100, Math.round(satisfactionSum / 100)));

  let satisfactionLabel = 'Afición Encantada ⭐';
  if (fanSatisfactionScore >= 80) satisfactionLabel = 'Afición Muy Satisfecha 😊';
  else if (fanSatisfactionScore >= 60) satisfactionLabel = 'Afición Aceptable 😐';
  else if (fanSatisfactionScore >= 40) satisfactionLabel = 'Afición Molesta por Precios 😠';
  else satisfactionLabel = 'Protestas y Descontento Masivo 😡';

  return {
    totalAttendance,
    totalCapacity,
    globalOccupancyPct,
    totalMatchdayRevenueUSD,
    fanSatisfactionScore,
    satisfactionLabel,
    standResults
  };
}

export interface RemodelingCalculation {
  addedSeats: Record<'popular' | 'platea' | 'preferencial' | 'vip', number>;
  totalNewSeats: number;
  newTotalCapacity: number;
  totalCostUSD: number;
  constructionWeeks: number;
  projectedMatchdayRevenueIncreaseUSD: number;
  costBreakdown: {
    popularCost: number;
    plateaCost: number;
    preferencialCost: number;
    vipCost: number;
  };
}

export function calculateRemodelingProject(
  club: ClubProfile,
  details: StadiumDetails,
  addedSeatsMap: Record<'popular' | 'platea' | 'preferencial' | 'vip', number>
): RemodelingCalculation {
  const stands = details.stands;
  const popAdded = Math.max(0, addedSeatsMap.popular || 0);
  const plaAdded = Math.max(0, addedSeatsMap.platea || 0);
  const preAdded = Math.max(0, addedSeatsMap.preferencial || 0);
  const vipAdded = Math.max(0, addedSeatsMap.vip || 0);

  const popularCost = popAdded * stands.popular.costPerSeatUSD;
  const plateaCost = plaAdded * stands.platea.costPerSeatUSD;
  const preferencialCost = preAdded * stands.preferencial.costPerSeatUSD;
  const vipCost = vipAdded * stands.vip.costPerSeatUSD;

  const totalCostUSD = popularCost + plateaCost + preferencialCost + vipCost;
  const totalNewSeats = popAdded + plaAdded + preAdded + vipAdded;
  const newTotalCapacity = details.totalCapacity + totalNewSeats;

  // Weeks calculation: 1 week per 1,500 seats added (minimum 1 week if > 0)
  const constructionWeeks = totalNewSeats > 0 ? Math.max(2, Math.ceil(totalNewSeats / 1200)) : 0;

  // Calculate projected revenue with original seats vs new seats
  const currentSim = calculateStadiumTicketingSimulation(club, undefined, stands);

  const futureStands: StadiumDetails['stands'] = {
    popular: { ...stands.popular, capacity: stands.popular.capacity + popAdded },
    platea: { ...stands.platea, capacity: stands.platea.capacity + plaAdded },
    preferencial: { ...stands.preferencial, capacity: stands.preferencial.capacity + preAdded },
    vip: { ...stands.vip, capacity: stands.vip.capacity + vipAdded }
  };
  const futureSim = calculateStadiumTicketingSimulation(club, undefined, futureStands);

  const projectedMatchdayRevenueIncreaseUSD = Math.max(0, futureSim.totalMatchdayRevenueUSD - currentSim.totalMatchdayRevenueUSD);

  return {
    addedSeats: {
      popular: popAdded,
      platea: plaAdded,
      preferencial: preAdded,
      vip: vipAdded
    },
    totalNewSeats,
    newTotalCapacity,
    totalCostUSD,
    constructionWeeks,
    projectedMatchdayRevenueIncreaseUSD,
    costBreakdown: {
      popularCost,
      plateaCost,
      preferencialCost,
      vipCost
    }
  };
}
