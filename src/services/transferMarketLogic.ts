import { Player, ClubProfile } from '../types';
import { calculateTransfermarktPlayer, getLeagueTransfermarktCoefficient, getTransfermarktAgeMultiplier, getTransfermarktPositionMultiplier, getTransfermarktBaseValueEUR, TransfermarktValuation } from '../utils/transfermarkt';
import { ALL_CLUBS } from '../data/clubs';
import { getCompleteClubRoster, FIRST_NAMES, LAST_NAMES, NATIONALITY_FLAG_MAP } from '../utils/players';
import { LEAGUE_ECONOMIES, parseFormattedCurrency } from '../utils/finance';
import { getItemForCurrentSave, setItemForCurrentSave } from '../utils/saveManager';
import { getPlayerAgent } from '../utils/agents';

export interface MarketValuationResult extends TransfermarktValuation {
  baseValueEUR: number;
  leagueMultiplier: number;
  ageMultiplier: number;
  positionMultiplier: number;
  fairPriceRangeEUR: { min: number; max: number };
  fairPriceRangeUSD: { min: number; max: number };
  statusNote: string;
}

export interface MarketPlayer extends Player {
  clubId?: string;
  clubName?: string;
  clubBadge?: string;
  leagueId: string;
  leagueName?: string;
  country?: string;
  marketValueEUR: number;
  marketValueUSD: number;
  valueEURFormatted: string;
  monthlyWageUSD: number;
  tier: string;
  ageCategory: string;
  transferStatus: 'transfer_listed' | 'key_player' | 'free_agent' | 'loan_listed';
  askingPriceUSD: number;
  askingPriceFormatted: string;
  interestLevel: 'high' | 'medium' | 'low';
}

/**
 * Core Transfermarkt Valuation Algorithm
 * Based strictly on:
 * 1. OVR Rating (Logistic Base Value Curve)
 * 2. Age Curve (Wonderkids / Prime / Depreciation)
 * 3. Tactical Position (Forwards/Midfielders/Defenders/Goalkeepers)
 * 4. Origin League Coefficient (Tier 1 to Tier 6)
 */
export function calculatePlayerMarketValue(
  rating: number,
  age: number,
  position: 'POR' | 'DEF' | 'MED' | 'DEL',
  leagueId: string = 'guatemala'
): MarketValuationResult {
  const tm = calculateTransfermarktPlayer(rating, leagueId, age, position);
  const baseValueEUR = getTransfermarktBaseValueEUR(rating);
  const { multiplier: leagueMultiplier } = getLeagueTransfermarktCoefficient(leagueId);
  const { multiplier: ageMultiplier, category: ageCategory } = getTransfermarktAgeMultiplier(age, rating);
  const positionMultiplier = getTransfermarktPositionMultiplier(position);

  // Transfer negotiation fair margin (±15%)
  const fairPriceRangeEUR = {
    min: Math.round(tm.marketValueEUR * 0.85),
    max: Math.round(tm.marketValueEUR * 1.15)
  };
  const fairPriceRangeUSD = {
    min: Math.round(tm.marketValueUSD * 0.85),
    max: Math.round(tm.marketValueUSD * 1.15)
  };

  let statusNote = '';
  if (ageCategory === 'wonderkid') {
    statusNote = '🌟 Joya / Wonderkid (+60% plusvalía de reventa)';
  } else if (ageCategory === 'young_talent') {
    statusNote = '📈 Promesa en ascenso (Alta proyección)';
  } else if (ageCategory === 'prime') {
    statusNote = '💎 Plenitud deportiva (Valor óptimo de mercado)';
  } else if (ageCategory === 'mature_prime') {
    statusNote = '⚡ Madurez competitiva (Rendimiento inmediato)';
  } else if (ageCategory === 'veteran') {
    statusNote = '🛡️ Veterano consolidado (Depreciación de traspaso)';
  } else {
    statusNote = '⏳ Etapa final de carrera';
  }

  return {
    ...tm,
    baseValueEUR,
    leagueMultiplier,
    ageMultiplier,
    positionMultiplier,
    fairPriceRangeEUR,
    fairPriceRangeUSD,
    statusNote
  };
}

/**
 * Automatically calculates and synchronizes market values for any list of players on data load
 */
export function autoCalculatePlayerPrices<T extends Player>(players: T[], leagueId: string = 'guatemala'): (T & { marketValuation: MarketValuationResult })[] {
  return players.map(player => {
    const valuation = calculatePlayerMarketValue(
      player.rating,
      player.age,
      player.position as 'POR' | 'DEF' | 'MED' | 'DEL',
      leagueId
    );

    return {
      ...player,
      valueFormatted: valuation.valueFormattedUSD,
      wageFormatted: valuation.wageFormatted,
      marketValuation: valuation
    };
  });
}

/**
 * Calculates full squad cumulative Transfermarkt valuation and financial overview
 */
export function calculateSquadMarketValuation(club: ClubProfile): {
  totalValueEUR: number;
  totalValueUSD: number;
  totalValueUSDFormatted: string;
  avgPlayerValueUSD: number;
  monthlyPayrollUSD: number;
  monthlyPayrollFormatted: string;
  playersCount: number;
  topValuedPlayer: Player | null;
} {
  const fullSquad = getCompleteClubRoster(club);
  let totalUSD = 0;
  let totalEUR = 0;
  let totalPayroll = 0;
  let topValuedPlayer: Player | null = null;
  let highestValue = -1;

  fullSquad.forEach(player => {
    const parsedValue = player.valueFormatted ? parseFormattedCurrency(player.valueFormatted) : 0;
    const parsedWage = player.wageFormatted ? parseFormattedCurrency(player.wageFormatted) : 0;

    let valUSD = parsedValue;
    let valEUR = Math.round(parsedValue / 1.08);
    let monthlyWage = parsedWage;

    if (valUSD <= 0 || monthlyWage <= 0) {
      const val = calculatePlayerMarketValue(
        player.rating,
        player.age,
        player.position as 'POR' | 'DEF' | 'MED' | 'DEL',
        club.leagueId
      );
      if (valUSD <= 0) {
        valUSD = val.marketValueUSD;
        valEUR = val.marketValueEUR;
      }
      if (monthlyWage <= 0) {
        monthlyWage = val.monthlyWageUSD;
      }
    }

    totalUSD += valUSD;
    totalEUR += valEUR;
    totalPayroll += monthlyWage;

    if (valUSD > highestValue) {
      highestValue = valUSD;
      topValuedPlayer = player;
    }
  });

  const avgPlayerValueUSD = fullSquad.length > 0 ? Math.round(totalUSD / fullSquad.length) : 0;

  const formatCurrency = (amount: number, symbol: string = '$') => {
    if (amount >= 1000000) {
      return `${symbol}${(amount / 1000000).toFixed(2)}M`;
    }
    if (amount >= 1000) {
      return `${symbol}${Math.round(amount / 1000)}k`;
    }
    return `${symbol}${amount}`;
  };

  return {
    totalValueEUR: totalEUR,
    totalValueUSD: totalUSD,
    totalValueUSDFormatted: formatCurrency(totalUSD),
    avgPlayerValueUSD,
    monthlyPayrollUSD: totalPayroll,
    monthlyPayrollFormatted: formatCurrency(totalPayroll),
    playersCount: fullSquad.length,
    topValuedPlayer
  };
}

export function getNaturalLeagueForRating(rating: number): string {
  if (rating >= 84) return 'spain';
  if (rating >= 77) return 'mexico';
  if (rating >= 68) return 'canada';
  if (rating >= 61) return 'costarica';
  return 'guatemala';
}

export function saveFreeAgentsPool(pool: MarketPlayer[]) {
  try {
    setItemForCurrentSave('free_agents_pool', JSON.stringify(pool));
  } catch (e) {}
}

export function getOrCreateFreeAgentsPool(): MarketPlayer[] {
  try {
    const stored = getItemForCurrentSave('free_agents_pool');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {}

  const pool: MarketPlayer[] = [];
  const keys = Object.keys(NATIONALITY_FLAG_MAP);

  // Generate 120 free agents
  for (let i = 1; i <= 120; i++) {
    const seed = i * 47 + 101;
    const rand = (s: number) => {
      const x = Math.sin(s) * 10000;
      return x - Math.floor(x);
    };

    // Ratings spread to have a few elites, several mids, several lower ratings
    let rating = 50;
    if (i <= 6) {
      rating = Math.floor(84 + rand(seed) * 5); // 84-88 (Elites)
    } else if (i <= 20) {
      rating = Math.floor(77 + rand(seed) * 7); // 77-83 (High Tier)
    } else if (i <= 60) {
      rating = Math.floor(66 + rand(seed) * 11); // 66-76 (Mid Tier)
    } else {
      rating = Math.floor(50 + rand(seed) * 16); // 50-65 (Lower Tier)
    }

    // Age spread: Some young talents, some primes, some veterans
    let age = 25;
    if (i % 3 === 0) {
      age = Math.floor(18 + rand(seed + 1) * 5); // 18-22
    } else if (i % 3 === 1) {
      age = Math.floor(23 + rand(seed + 1) * 7); // 23-29
    } else {
      age = Math.floor(30 + rand(seed + 1) * 6); // 30-35
    }

    const posOptions: ('POR' | 'DEF' | 'MED' | 'DEL')[] = ['POR', 'DEF', 'MED', 'DEL'];
    const position = posOptions[Math.floor(rand(seed + 2) * posOptions.length)];

    const natKey = keys[Math.floor(rand(seed + 3) * keys.length)] || 'guatemala';
    const nationInfo = NATIONALITY_FLAG_MAP[natKey] || { name: 'Guatemala', flag: '🇬🇹', key: 'gt' };

    const firstNames = FIRST_NAMES[nationInfo.key] || FIRST_NAMES.es;
    const lastNames = LAST_NAMES[nationInfo.key] || LAST_NAMES.es;
    const firstName = firstNames[Math.floor(rand(seed + 4) * firstNames.length)];
    const lastName = lastNames[Math.floor(rand(seed + 5) * lastNames.length)];
    const name = `${firstName} ${lastName}`;

    const naturalLeague = getNaturalLeagueForRating(rating);
    const val = calculatePlayerMarketValue(rating, age, position, naturalLeague);

    const player: MarketPlayer = {
      id: `free_agent_${i}`,
      name,
      age,
      position,
      rating,
      valueFormatted: val.valueFormattedUSD,
      wageFormatted: val.wageFormatted,
      nationality: nationInfo.name,
      flag: nationInfo.flag,
      contractYears: 0,
      clubId: undefined,
      clubName: 'Agente Libre',
      clubBadge: '',
      leagueId: 'free_agents',
      leagueName: 'Agentes Libres',
      country: undefined,
      marketValueEUR: val.marketValueEUR,
      marketValueUSD: val.marketValueUSD,
      valueEURFormatted: val.valueFormattedEUR,
      monthlyWageUSD: val.monthlyWageUSD,
      tier: val.tier,
      ageCategory: val.ageCategory,
      transferStatus: 'free_agent',
      askingPriceUSD: 0,
      askingPriceFormatted: '$0 (Libre)',
      interestLevel: val.ageCategory === 'wonderkid' || val.ageCategory === 'young_talent' ? 'high' : rating >= 65 ? 'medium' : 'low'
    };

    player.agent = getPlayerAgent(player);
    pool.push(player);
  }

  saveFreeAgentsPool(pool);
  return pool;
}

/**
 * Generate and load global Transfer Market database with realistic Transfermarkt valuations
 */
export function loadGlobalTransferMarketPool(selectedClubId?: string): MarketPlayer[] {
  const marketPool: MarketPlayer[] = [];

  ALL_CLUBS.forEach(club => {
    const isUserClub = club.id === selectedClubId;
    const roster = getCompleteClubRoster(club);

    roster.forEach((p, idx) => {
      // Create interesting transfer market dynamics:
      // ~25% of players in database are on transfer list or scout target
      const isTransferListed = (idx === 3 || idx === 8 || idx === 15) && !isUserClub;
      const isLoanListed = (idx === 19 || idx === 21) && p.age <= 21 && !isUserClub;
      const isKeyPlayer = idx < 3;

      const val = calculatePlayerMarketValue(
        p.rating,
        p.age,
        p.position as 'POR' | 'DEF' | 'MED' | 'DEL',
        club.leagueId
      );

      let transferStatus: MarketPlayer['transferStatus'] = 'key_player';
      let askingPriceUSD = val.marketValueUSD;

      if (isTransferListed) {
        transferStatus = 'transfer_listed';
        // Transfer listed players might sell for 90% - 105% of value
        askingPriceUSD = Math.round(val.marketValueUSD * 0.95);
      } else if (isLoanListed) {
        transferStatus = 'loan_listed';
        askingPriceUSD = Math.round(val.marketValueUSD * 0.15); // Loan fee
      } else if (isKeyPlayer) {
        transferStatus = 'key_player';
        askingPriceUSD = Math.round(val.marketValueUSD * 1.30); // Premium for stars
      }

      const formatAsking = (amt: number) => {
        if (amt >= 1000000) return `$${(amt / 1000000).toFixed(2)}M`;
        if (amt >= 1000) return `$${Math.round(amt / 1000)}k`;
        return `$${amt}`;
      };

      marketPool.push({
        ...p,
        clubId: club.id,
        clubName: club.name,
        clubBadge: club.countryFlag,
        leagueId: club.leagueId,
        leagueName: club.leagueName,
        country: club.country,
        marketValueEUR: val.marketValueEUR,
        marketValueUSD: val.marketValueUSD,
        valueEURFormatted: val.valueFormattedEUR,
        valueFormatted: val.valueFormattedUSD,
        monthlyWageUSD: val.monthlyWageUSD,
        wageFormatted: val.wageFormatted,
        tier: val.tier,
        ageCategory: val.ageCategory,
        transferStatus,
        askingPriceUSD,
        askingPriceFormatted: formatAsking(askingPriceUSD),
        interestLevel: val.ageCategory === 'wonderkid' || val.ageCategory === 'young_talent' ? 'high' : p.rating >= 65 ? 'medium' : 'low'
      });
    });
  });

  // Append persistent Free Agents pool
  const freeAgents = getOrCreateFreeAgentsPool();
  marketPool.push(...freeAgents);

  return marketPool;
}

function getNumericTierFromLeague(leagueId: string): number {
  const config = LEAGUE_ECONOMIES[leagueId?.toLowerCase()];
  if (!config) return 5;
  switch (config.tierLevel) {
    case 'elite': return 1;
    case 'high': return 2;
    case 'mid_international': return 3;
    case 'central_america_top': return 4;
    case 'central_america_mid': return 5;
    case 'semipro': return 6;
    default: return 5;
  }
}

function getNumericTierForPlayer(player: MarketPlayer): number {
  if (player.leagueId && player.leagueId !== 'free_agents') {
    return getNumericTierFromLeague(player.leagueId);
  }
  // Free agent - estimate natural tier from rating
  if (player.rating >= 84) return 1;
  if (player.rating >= 77) return 2;
  if (player.rating >= 68) return 3;
  if (player.rating >= 61) return 4;
  if (player.rating >= 54) return 5;
  return 6;
}

export interface WageExpectationResult {
  baseWageUSD: number;
  premiumMultiplier: number;
  adjustedExpectedWageUSD: number;
  tierGap: number;
  unreachable: boolean;
  unreachableReason?: string;
  sourceTier: number;
  destTier: number;
}

export function getPlayerWageExpectation(player: MarketPlayer, destinationLeagueId?: string): WageExpectationResult {
  const expectedWage = player.monthlyWageUSD;
  const sourceTier = getNumericTierForPlayer(player);
  const destTier = destinationLeagueId ? getNumericTierFromLeague(destinationLeagueId) : sourceTier;
  const tierGap = destTier - sourceTier;

  let unreachable = false;
  let unreachableReason = '';

  // 1. Unreachable Constraint (OVR >= 84 and Age < 31 going to Tiers 4, 5, 6)
  if (player.rating >= 84 && player.age < 31 && destTier >= 4) {
    const destName = LEAGUE_ECONOMIES[destinationLeagueId || '']?.countryName || 'Centroamérica';
    unreachable = true;
    unreachableReason = `El jugador de clase mundial rechaza rotundamente. Siente que un traspaso a una liga de menor jerarquía (${destName}) dañaría su estatus en la Selección Nacional y detendría su desarrollo profesional en seco.`;
  }

  // 2. Wonderkids Constraint (Age < 23 and OVR >= 75 going to Tiers 4, 5, 6 with a tierGap > 0)
  if (player.age < 23 && player.rating >= 75 && destTier >= 4 && tierGap > 0) {
    unreachable = true;
    unreachableReason = `Como joven promesa de gran proyección internacional (${player.rating} OVR), prefiere continuar compitiendo en ligas de alta vitrina y proyección para no estancar su desarrollo.`;
  }

  // 3. Salary Premium Calculation
  let premiumMultiplier = 1.0;
  if (tierGap > 0) {
    if (player.age >= 31) {
      // Veteran
      premiumMultiplier = 1 + (tierGap * 0.3);
    } else if (player.age >= 24 && player.age <= 30) {
      // Prime
      premiumMultiplier = 1 + (tierGap * 1.0);
    } else {
      // Young talent (not blocked above)
      premiumMultiplier = 1 + (tierGap * 0.6);
    }
  }

  const adjustedExpectedWageUSD = Math.round(expectedWage * premiumMultiplier);

  return {
    baseWageUSD: expectedWage,
    premiumMultiplier,
    adjustedExpectedWageUSD,
    tierGap,
    unreachable,
    unreachableReason,
    sourceTier,
    destTier
  };
}

/**
 * Simulates transfer negotiation offer analysis
 */
export function evaluateTransferOffer(
  player: MarketPlayer,
  offeredAmountUSD: number,
  offeredWageUSD: number,
  destinationLeagueId?: string
): {
  accepted: boolean;
  clubFeedback: string;
  playerFeedback: string;
  counterOfferUSD?: number;
} {
  const fairMin = player.marketValueUSD * 0.88;
  const fairMax = player.marketValueUSD * 1.15;
  const asking = player.askingPriceUSD;

  // Club evaluation
  let clubAccepted = false;
  let clubFeedback = '';
  let counterOfferUSD: number | undefined;

  if (player.transferStatus === 'free_agent') {
    clubAccepted = true;
    clubFeedback = '✅ Jugador Libre (Sin equipo) - No requiere negociar ningún monto de traspaso.';
  } else {
    if (offeredAmountUSD >= asking) {
      clubAccepted = true;
      clubFeedback = '✅ Oferta aceptada por el club propietario.';
    } else if (offeredAmountUSD >= fairMin) {
      if (player.transferStatus === 'transfer_listed') {
        clubAccepted = true;
        clubFeedback = '✅ Propuesta aceptada. El club prioriza dar salida al jugador.';
      } else {
        counterOfferUSD = Math.round((offeredAmountUSD + asking) / 2);
        clubFeedback = `🤝 El club considera la oferta negociable y solicita una contrapropuesta de $${Math.round(counterOfferUSD / 1000)}k.`;
      }
    } else {
      clubFeedback = `❌ Oferta insuficiente. El valor Transfermarkt del jugador es ${player.valueFormatted}.`;
    }
  }

  // Player contract evaluation
  let playerAccepted = false;
  let playerFeedback = '';

  const exp = getPlayerWageExpectation(player, destinationLeagueId);
  const agent = player.agent; // Assuming it's already there

  if (exp.unreachable) {
    playerFeedback = `❌ [${agent?.name || 'Representante'}]: "${exp.unreachableReason}"`;
    return {
      accepted: false,
      clubFeedback,
      playerFeedback
    };
  }

  if (offeredWageUSD >= exp.adjustedExpectedWageUSD * 0.95) {
    playerAccepted = true;
    if (exp.tierGap > 0) {
      if (agent?.personality === 'CODICIOSO') {
        playerFeedback = `✅ [${agent?.name}]: "¡Negocio cerrado! El dinero manda, y con $${Math.round(offeredWageUSD / 1000)}k/mes mi cliente acepta el desafío de jugar en esta liga de menor perfil."`;
      } else {
        playerFeedback = `✅ [${agent?.name}]: "Es un reto inusual bajar de nivel competitivo, pero la compensación salarial de $${Math.round(offeredWageUSD / 1000)}k/mes refleja el respeto que le tienen. Aceptamos."`;
      }
    } else {
      playerFeedback = `✅ [${agent?.name}]: "Las condiciones son justas y están alineadas con nuestras pretensiones de mercado. Mi cliente estampará su firma."`;
    }
  } else {
    if (exp.tierGap > 0) {
       playerFeedback = `❌ [${agent?.name}]: "¡Esta oferta es inaceptable! Para convencer a mi cliente de bajar de categoría y jugar en su liga, exigimos al menos $${Math.round(exp.adjustedExpectedWageUSD / 1000)}k/mes."`;
    } else {
       playerFeedback = `❌ [${agent?.name}]: "La propuesta queda por debajo de su estatus actual. Solicitamos como mínimo $${Math.round(exp.adjustedExpectedWageUSD / 1000)}k/mes para cerrar el trato."`;
    }
  }

  return {
    accepted: clubAccepted && playerAccepted,
    clubFeedback,
    playerFeedback,
    counterOfferUSD
  };
}
