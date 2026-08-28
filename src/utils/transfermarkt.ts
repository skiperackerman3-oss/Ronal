import { LEAGUE_ECONOMIES } from './finance';
import { Player } from '../types';

export interface TransfermarktValuation {
  marketValueEUR: number;
  marketValueUSD: number;
  valueFormattedEUR: string;
  valueFormattedUSD: string;
  monthlyWageUSD: number;
  weeklyWageUSD: number;
  wageFormatted: string;
  tier: string;
  ageCategory: 'wonderkid' | 'young_talent' | 'prime' | 'mature_prime' | 'veteran' | 'late_career';
}

/**
 * Transfermarkt Age Multiplier Curve
 * Reflects real-world resale market value dynamics:
 * - High youth premium due to contract length & resale upside
 * - Peak prime between 23-28
 * - Severe depreciation after age 32, regardless of quality
 */
export function getTransfermarktAgeMultiplier(age: number, rating: number): { multiplier: number; category: TransfermarktValuation['ageCategory'] } {
  if (age <= 19) {
    // High-rated teenagers get a massive Transfermarkt wonderkid multiplier
    const wonderkidBonus = rating >= 75 ? 0.35 : rating >= 60 ? 0.20 : 0.05;
    return { multiplier: 1.50 + wonderkidBonus, category: 'wonderkid' };
  }
  if (age <= 23) {
    const youngBonus = rating >= 78 ? 0.20 : rating >= 65 ? 0.10 : 0.0;
    return { multiplier: 1.30 + youngBonus, category: 'young_talent' };
  }
  if (age <= 28) {
    return { multiplier: 1.15, category: 'prime' };
  }
  if (age <= 31) {
    return { multiplier: 0.88, category: 'mature_prime' };
  }
  if (age <= 34) {
    return { multiplier: 0.48, category: 'veteran' };
  }
  if (age <= 36) {
    return { multiplier: 0.24, category: 'veteran' };
  }
  return { multiplier: 0.12, category: 'late_career' };
}

/**
 * Transfermarkt Position Multiplier
 * Forwards and creative playmakers command the highest transfer fees in world football.
 */
export function getTransfermarktPositionMultiplier(position: 'POR' | 'DEF' | 'MED' | 'DEL'): number {
  switch (position) {
    case 'DEL':
      return 1.10;
    case 'MED':
      return 1.02;
    case 'DEF':
      return 0.92;
    case 'POR':
      return 0.85;
    default:
      return 1.0;
  }
}

/**
 * Transfermarkt Base Value Curve
 * Logistic/Exponential valuation based on player Overall (OVR 35 - 95).
 * Represents raw baseline value before league, age and position coefficients.
 */
export function getTransfermarktBaseValueEUR(rating: number): number {
  if (rating >= 93) {
    // World Superstars (Mbappé, Haaland, Bellingham, Vinícius: €150M - €200M)
    return 150000000 + (rating - 93) * 25000000;
  }
  if (rating >= 89) {
    // Global Elite (Rodri, Saka, Foden, Musiala, Valverde: €85M - €140M)
    return 85000000 + (rating - 89) * 14000000;
  }
  if (rating >= 85) {
    // Champions League Stars (Saliba, Pedri, Camavinga, Bastoni: €45M - €80M)
    return 45000000 + (rating - 85) * 9500000;
  }
  if (rating >= 80) {
    // Top 5 UEFA Starters / Continental Superstars: €18M - €42M
    return 18000000 + (rating - 80) * 5200000;
  }
  if (rating >= 75) {
    // Mid-table UEFA / Top Tier 2 (Liga MX, MLS, Brasileirão stars): €6M - €17M
    return 6000000 + (rating - 75) * 2300000;
  }
  if (rating >= 70) {
    // Tier 2 regulars / Tier 3 stars (Argentina resto, Colombia top): €2M - €5.5M
    return 2000000 + (rating - 70) * 750000;
  }
  if (rating >= 64) {
    // Tier 3 regulars / Central America Top stars (Saprissa, Olimpia): €500k - €1.8M
    return 500000 + (rating - 64) * 240000;
  }
  if (rating >= 58) {
    // Central America Mid stars (Comunicaciones, Municipal, Alianza): €180k - €480k
    return 180000 + (rating - 58) * 50000;
  }
  if (rating >= 50) {
    // Central America Regular / Semipro Stars: €40k - €160k
    return 40000 + (rating - 50) * 16000;
  }
  if (rating >= 42) {
    // Semipro regulars (Belize, Caribbean): €8k - €36k
    return 8000 + (rating - 42) * 3800;
  }
  // Amateur / Youth reserves (OVR 35 - 41): €1.5k - €7.5k
  return 1500 + Math.max(0, rating - 35) * 900;
}

/**
 * Transfermarkt League Weighting & Contextual Coefficient
 */
export function getLeagueTierLevel(leagueId: string): 'tier1' | 'tier2' | 'tier3' | 'tier4' | 'tier5' | 'tier6' {
  const economy = LEAGUE_ECONOMIES[leagueId];
  if (!economy) {
    if (['spain', 'england', 'germany', 'italy', 'france'].includes(leagueId)) return 'tier1';
    if (['mexico', 'usa'].includes(leagueId)) return 'tier2';
    if (['canada', 'argentina'].includes(leagueId)) return 'tier3';
    if (['costarica', 'honduras'].includes(leagueId)) return 'tier4';
    if (['guatemala', 'elsalvador', 'panama', 'nicaragua'].includes(leagueId)) return 'tier5';
    if (['belize'].includes(leagueId)) return 'tier6';
    return 'tier5';
  }

  switch (economy.tierLevel) {
    case 'elite':
      return 'tier1';
    case 'high':
      return 'tier2';
    case 'mid_international':
      return 'tier3';
    case 'central_america_top':
      return 'tier4';
    case 'central_america_mid':
      return 'tier5';
    case 'semipro':
      return 'tier6';
    default:
      return 'tier5';
  }
}

/**
 * Transfermarkt League Weighting & Contextual Coefficient
 */
export function getLeagueTransfermarktCoefficient(leagueId: string): { multiplier: number; wageFactor: number; tier: string } {
  const tierLevel = getLeagueTierLevel(leagueId);

  switch (tierLevel) {
    case 'tier1':
      return { multiplier: 1.00, wageFactor: 1.00, tier: 'Tier 1 - Élite Mundial (Top 5 UEFA)' };
    case 'tier2':
      return { multiplier: 0.36, wageFactor: 0.28, tier: 'Tier 2 - Alta Competición Continental' };
    case 'tier3':
      return { multiplier: 0.16, wageFactor: 0.09, tier: 'Tier 3 - Ligas Medianas & Desarrollo' };
    case 'tier4':
      return { multiplier: 0.055, wageFactor: 0.022, tier: 'Tier 4 - Élite Centroamérica' };
    case 'tier5':
      return { multiplier: 0.028, wageFactor: 0.012, tier: 'Tier 5 - Centroamérica Media' };
    case 'tier6':
    default:
      return { multiplier: 0.007, wageFactor: 0.0035, tier: 'Tier 6 - Semiprofesional' };
  }
}

/**
 * Calculate Realistic Transfermarkt Market Value & Wage for any player in any league
 */
export function calculateTransfermarktPlayer(
  rating: number,
  leagueId: string,
  age: number = 25,
  position: 'POR' | 'DEF' | 'MED' | 'DEL' = 'MED',
  hypeFactor: number = 1.0
): TransfermarktValuation {
  const tierLevel = getLeagueTierLevel(leagueId);
  const { tier } = getLeagueTransfermarktCoefficient(leagueId);
  const { multiplier: ageMult, category: ageCategory } = getTransfermarktAgeMultiplier(age, rating);
  const posMult = getTransfermarktPositionMultiplier(position);

  let baseEUR = 0;
  let baseMonthlyWageUSD = 0;

  if (tierLevel === 'tier1') {
    // Tier 1: Élite Mundial (Top 5 UEFA: Real Madrid, Man City, Bayern, PSG, Barcelona)
    if (rating >= 90) {
      baseEUR = 75000000 + (rating - 90) * 25000000;
      baseMonthlyWageUSD = 800000 + (rating - 90) * 280000; // $800k - $2.2M USD / mes
    } else if (rating >= 84) {
      baseEUR = 30000000 + (rating - 84) * 7500000;
      baseMonthlyWageUSD = 340000 + (rating - 84) * 82000; // $340k - $750k USD / mes
    } else if (rating >= 78) {
      baseEUR = 10000000 + (rating - 78) * 3333333;
      baseMonthlyWageUSD = 140000 + (rating - 78) * 36000; // $140k - $320k USD / mes
    } else if (rating >= 70) {
      baseEUR = 2500000 + (rating - 70) * 937500;
      baseMonthlyWageUSD = 30000 + (rating - 70) * 13750; // $30k - $110k USD / mes
    } else {
      baseEUR = 600000 + Math.max(0, rating - 58) * 150000;
      baseMonthlyWageUSD = 12000 + Math.max(0, rating - 58) * 1500; // $12k - $28k USD / mes
    }
  } else if (tierLevel === 'tier2') {
    // Tier 2: Alta Competición Continental (Liga MX, MLS, Brasileirão Serie A, River & Boca)
    if (rating >= 80) {
      baseEUR = 6000000 + (rating - 80) * 1800000;
      baseMonthlyWageUSD = 110000 + (rating - 80) * 34000; // $110k - $280k USD / mes
    } else if (rating >= 76) {
      baseEUR = 2500000 + (rating - 76) * 875000;
      baseMonthlyWageUSD = 50000 + (rating - 76) * 15000; // $50k - $110k USD / mes
    } else if (rating >= 71) {
      baseEUR = 800000 + (rating - 71) * 340000;
      baseMonthlyWageUSD = 22000 + (rating - 71) * 6500; // $22k - $48k USD / mes
    } else if (rating >= 64) {
      baseEUR = 250000 + (rating - 64) * 91666;
      baseMonthlyWageUSD = 7500 + (rating - 64) * 2080; // $7.5k - $20k USD / mes
    } else {
      baseEUR = 100000 + Math.max(0, rating - 50) * 10000;
      baseMonthlyWageUSD = 3500 + Math.max(0, rating - 50) * 280; // $3.5k - $7.0k USD / mes
    }
  } else if (tierLevel === 'tier3') {
    // Tier 3: Ligas Medianas & Desarrollo (Argentina resto, Colombia, Chile, Perú, CPL Canadá)
    if (rating >= 73) {
      baseEUR = 1200000 + (rating - 73) * 460000;
      baseMonthlyWageUSD = 18000 + (rating - 73) * 2800; // $18k - $32k USD / mes
    } else if (rating >= 67) {
      baseEUR = 400000 + (rating - 67) * 140000;
      baseMonthlyWageUSD = 7500 + (rating - 67) * 1700; // $7.5k - $16k USD / mes
    } else if (rating >= 60) {
      baseEUR = 120000 + (rating - 60) * 43333;
      baseMonthlyWageUSD = 3200 + (rating - 60) * 630; // $3.2k - $7.0k USD / mes
    } else if (rating >= 52) {
      baseEUR = 30000 + (rating - 52) * 11428;
      baseMonthlyWageUSD = 1200 + (rating - 52) * 257; // $1.2k - $3.0k USD / mes
    } else {
      baseEUR = 15000 + Math.max(0, rating - 40) * 1250;
      baseMonthlyWageUSD = 600 + Math.max(0, rating - 40) * 50; // $600 - $1.1k USD / mes
    }
  } else if (tierLevel === 'tier4') {
    // Tier 4: Élite Centroamérica (Saprissa, LD Alajuelense, CS Herediano, CD Olimpia, Motagua)
    if (rating >= 64) {
      baseEUR = 300000 + (rating - 64) * 87500;
      baseMonthlyWageUSD = 2500 + (rating - 64) * 425; // $2.5k - $4.2k USD / mes (₡1.3M - ₡2.2M CRC / L62k - L105k HNL)
    } else if (rating >= 60) {
      baseEUR = 150000 + (rating - 60) * 37500;
      baseMonthlyWageUSD = 1500 + (rating - 60) * 225; // $1.5k - $2.4k USD / mes
    } else if (rating >= 54) {
      baseEUR = 60000 + (rating - 54) * 16000;
      baseMonthlyWageUSD = 900 + (rating - 54) * 100; // $900 - $1.45k USD / mes
    } else if (rating >= 48) {
      baseEUR = 20000 + (rating - 48) * 7000;
      baseMonthlyWageUSD = 550 + (rating - 48) * 60; // $550 - $850 USD / mes
    } else {
      baseEUR = 10000 + Math.max(0, rating - 38) * 1000;
      baseMonthlyWageUSD = 400 + Math.max(0, rating - 38) * 15; // $400 - $550 USD / mes
    }
  } else if (tierLevel === 'tier5') {
    // Tier 5: Centroamérica Media (Guatemala Liga Mayor, El Salvador Primera, Panamá LPF, Nicaragua Liga Primera)
    if (rating >= 60) {
      baseEUR = 175000 + (rating - 60) * 34375;
      baseMonthlyWageUSD = 1800 + (rating - 60) * 425; // $1.8k - $3.5k USD / mes (Q14k - Q27k GTQ)
    } else if (rating >= 54) {
      baseEUR = 70000 + (rating - 54) * 18000;
      baseMonthlyWageUSD = 850 + (rating - 54) * 140; // $850 - $1.65k USD / mes (Q6.6k - Q12.8k GTQ)
    } else if (rating >= 48) {
      baseEUR = 30000 + (rating - 48) * 7000;
      baseMonthlyWageUSD = 480 + (rating - 48) * 60; // $480 - $800 USD / mes (Q3.7k - Q6.2k GTQ)
    } else if (rating >= 40) {
      baseEUR = 8000 + (rating - 40) * 2857;
      baseMonthlyWageUSD = 250 + (rating - 40) * 25; // $250 - $450 USD / mes (Q1.95k - Q3.5k GTQ)
    } else {
      baseEUR = 3000 + Math.max(0, rating - 30) * 500;
      baseMonthlyWageUSD = 180 + Math.max(0, rating - 30) * 8; // $180 - $250 USD / mes
    }
  } else {
    // Tier 6: Semiprofesional & Desarrollo (Belice Premier League, Caribe, Ligas Menores)
    if (rating >= 48) {
      baseEUR = 15000 + (rating - 48) * 3333;
      baseMonthlyWageUSD = 500 + (rating - 48) * 66; // $500 - $900 USD / mes (BZ$1,000 - BZ$1,800 BZD)
    } else if (rating >= 42) {
      baseEUR = 6000 + (rating - 42) * 1600;
      baseMonthlyWageUSD = 300 + (rating - 42) * 30; // $300 - $480 USD / mes (BZ$600 - BZ$960 BZD)
    } else if (rating >= 35) {
      baseEUR = 1500 + (rating - 35) * 666;
      baseMonthlyWageUSD = 150 + (rating - 35) * 20; // $150 - $280 USD / mes (BZ$300 - BZ$560 BZD)
    } else {
      baseEUR = 800 + Math.max(0, rating - 25) * 70;
      baseMonthlyWageUSD = 100 + Math.max(0, rating - 25) * 5; // $100 - $150 USD / mes
    }
  }

  // Apply Transfermarkt Age & Position multipliers and dynamic Hype Factor
  const marketValueEUR = Math.round(baseEUR * ageMult * posMult * hypeFactor);

  // USD Conversion (1.08 USD per EUR)
  const EUR_TO_USD = 1.08;
  const marketValueUSD = Math.round(marketValueEUR * EUR_TO_USD);

  // Adjust wage by veteran experience & prime status
  let wageAgeMult = 1.0;
  if (age <= 20) wageAgeMult = 0.80;
  else if (age <= 23) wageAgeMult = 0.90;
  else if (age <= 28) wageAgeMult = 1.00;
  else if (age <= 32) wageAgeMult = 1.12;
  else wageAgeMult = 0.96;

  const monthlyWageUSD = Math.round(baseMonthlyWageUSD * wageAgeMult);
  const weeklyWageUSD = Math.round(monthlyWageUSD / 4.33);

  // Formatting strings
  const formatVal = (val: number, symbol: string) => {
    if (val >= 1000000) {
      return `${symbol}${(val / 1000000).toFixed(1)}M`;
    }
    if (val >= 1000) {
      return `${symbol}${Math.round(val / 1000)}k`;
    }
    return `${symbol}${val}`;
  };

  const valueFormattedEUR = formatVal(marketValueEUR, '€');
  const valueFormattedUSD = valueFormattedEUR;

  // Standardized, clear monthly wage format across all leagues (in Euros)
  let wageFormatted = '';
  if (monthlyWageUSD >= 1000000) {
    wageFormatted = `€${(monthlyWageUSD / 1000000).toFixed(2)}M / mes`;
  } else if (monthlyWageUSD >= 10000) {
    wageFormatted = `€${Math.round(monthlyWageUSD / 1000)}k / mes`;
  } else if (monthlyWageUSD >= 1000) {
    const kVal = monthlyWageUSD / 1000;
    wageFormatted = `€${kVal.toFixed(1).replace(/\.0$/, '')}k / mes`;
  } else {
    wageFormatted = `€${monthlyWageUSD} / mes`;
  }

  return {
    marketValueEUR,
    marketValueUSD,
    valueFormattedEUR,
    valueFormattedUSD,
    monthlyWageUSD,
    weeklyWageUSD,
    wageFormatted,
    tier,
    ageCategory
  };
}

/**
 * Standardize or update any player's valuation to Transfermarkt standards
 */
export function formatPlayerWithTransfermarkt(player: Partial<Player>, leagueId: string): Player {
  const rating = player.rating || 60;
  const age = player.age || 25;
  const pos = player.position || 'MED';
  const hypeFactor = player.hypeFactor || 1.0;
  const tm = calculateTransfermarktPlayer(rating, leagueId, age, pos, hypeFactor);

  return {
    id: player.id || `gen_${Math.random().toString(36).substring(2, 8)}`,
    name: player.name || 'Futbolista Genérico',
    age,
    position: pos,
    rating,
    valueFormatted: tm.valueFormattedEUR,
    wageFormatted: tm.wageFormatted,
    nationality: player.nationality || 'Local',
    flag: player.flag || '⚽',
    progressionPercent: player.progressionPercent || 0,
    marketInterest: player.marketInterest,
    hypeFactor
  };
}
