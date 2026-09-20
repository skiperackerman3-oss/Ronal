import { PlayerAgent, AgentPersonality, Player } from '../types';
import { formatMoneyAmount } from './clubService';

// Deterministic pseudo random helper
function pseudoRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function getAgencyNames(): string[] {
  return [
    'Mino Sports Management',
    'Gol & Futuro Talent',
    'Ortego Football Agency',
    'Cantera & Elite Management',
    'Prime Sports Group',
    'Latam Football Stars',
    'ProPlayer Advisory',
    'Champions Global Agency',
    'Interfútbol Representatives',
    'Vanguardia Sports Execs',
    'Apex Football Consulting',
    'Continental Talent Group'
  ];
}

export function getAgentFirstNames(): string[] {
  return [
    'Carlos', 'Federico', 'Hernán', 'Mateo', 'Rodrigo', 'Gaston', 
    'Ignacio', 'Mauricio', 'Esteban', 'Sebastián', 'Guillermo', 'Enrique',
    'Alfonso', 'Mariano', 'Jorge', 'Luciano', 'Ramiro', 'Gonzalo'
  ];
}

export function getAgentLastNames(): string[] {
  return [
    'Raiola', 'Mendes', 'Zahavi', 'Cano', 'Barrientos', 'Soto',
    'Lombardi', 'Villalba', 'Strass', 'Montenegro', 'Paredes', 'Galindo',
    'Valenzuela', 'Ortega', 'Farias', 'Castellani', 'Bustamante', 'Pérez'
  ];
}

// Personality configurations
export const PERSONALITY_CONFIGS: Record<AgentPersonality, {
  label: string;
  badgeColor: string;
  description: string;
  quotes: string[];
  greedMultiplier: number;
  minCommissionPct: number;
  maxCommissionPct: number;
  patienceRating: number;
  demandsMinutes: boolean;
}> = new Proxy({} as any, {
  get(target, prop: AgentPersonality) {
    return getPersonalityConfigs()[prop];
  },
  getOwnPropertyDescriptor(target, prop) {
    return { enumerable: true, configurable: true };
  },
  ownKeys(target) {
    return Object.keys(getPersonalityConfigs());
  }
});

/**
 * Generates or retrieves a deterministic Agent for a player
 */
export function getPlayerAgent(player: Player): PlayerAgent {
  if (player.agent) {
    return player.agent;
  }

  // Generate seed based on player ID and name
  let seed = 1234;
  const str = `${player.id}_${player.name}_${player.age}_${player.rating}`;
  for (let i = 0; i < str.length; i++) {
    seed += str.charCodeAt(i) * (i + 1);
  }

  const rand = pseudoRandom(seed);
  
  // Select personality archetype
  let personality: AgentPersonality;
  if (player.rating >= 80) {
    personality = rand > 0.4 ? 'SUPER_AGENTE' : (rand > 0.2 ? 'EXIGENTE' : 'CODICIOSO');
  } else if (player.age <= 21) {
    personality = rand > 0.5 ? 'DESARROLLO' : (rand > 0.25 ? 'COMPRENSIVO' : 'EXIGENTE');
  } else if (player.age >= 32) {
    personality = rand > 0.5 ? 'COMPRENSIVO' : 'CODICIOSO';
  } else {
    if (rand > 0.75) personality = 'CODICIOSO';
    else if (rand > 0.50) personality = 'EXIGENTE';
    else if (rand > 0.25) personality = 'DESARROLLO';
    else personality = 'COMPRENSIVO';
  }

  const cfg = getPersonalityConfigs()[personality];

  const firstNamesPool = getAgentFirstNames();
  const lastNamesPool = getAgentLastNames();
  const agencyNamesPool = getAgencyNames();

  const fnIndex = Math.floor(pseudoRandom(seed + 1) * firstNamesPool.length);
  const lnIndex = Math.floor(pseudoRandom(seed + 2) * lastNamesPool.length);
  const agencyIndex = Math.floor(pseudoRandom(seed + 3) * agencyNamesPool.length);
  const quoteIndex = Math.floor(pseudoRandom(seed + 4) * cfg.quotes.length);

  const firstName = firstNamesPool[fnIndex];
  const lastName = lastNamesPool[lnIndex];
  const agencyName = agencyNamesPool[agencyIndex];

  const commissionPct = Math.round(
    cfg.minCommissionPct + pseudoRandom(seed + 5) * (cfg.maxCommissionPct - cfg.minCommissionPct)
  );

  return {
    id: `agent_${player.id}_${seed}`,
    name: `${firstName} ${lastName}`,
    agencyName,
    personality,
    personalityLabel: cfg.label,
    badgeColor: cfg.badgeColor,
    description: cfg.description,
    quote: cfg.quotes[quoteIndex],
    commissionPct,
    greedMultiplier: cfg.greedMultiplier,
    patienceRating: cfg.patienceRating,
    demandsMinutes: cfg.demandsMinutes,
    avatarSeed: `${firstName[0]}${lastName[0]}`
  };
}

export interface AgentEvaluationResult {
  isAccepted: boolean;
  agentQuote: string;
  requiredMinimumWageUSD: number;
  requiredCommissionUSD: number;
  agentFeePct: number;
  reasonText: string;
  satisfactionScore: number; // 0 to 100
}

/**
 * Evaluates a contract renewal offer from the agent's perspective
 */
export function evaluateAgentRenewalOffer(
  player: Player,
  agent: PlayerAgent,
  offeredWageUSD: number,
  yearsToOffer: number,
  signingBonusUSD: number,
  fairMarketWageUSD: number,
  leagueId: string,
  releaseClauseUSD?: number
): AgentEvaluationResult {
  const cfg = PERSONALITY_CONFIGS[agent.personality];

  // Base expected salary adjusted by agent greed multiplier
  let expectedWage = fairMarketWageUSD * agent.greedMultiplier;

  // Age discounts/premiums
  if (player.age >= 32) expectedWage *= 0.90;
  if (player.age <= 21 && agent.personality === 'DESARROLLO') expectedWage *= 0.92;

  // Long contract bonus: Agrees to slightly lower salary if contract is 4-5 years
  if (yearsToOffer >= 4 && agent.personality === 'COMPRENSIVO') {
    expectedWage *= 0.92;
  } else if (yearsToOffer >= 4 && agent.personality === 'CODICIOSO') {
    expectedWage *= 1.05; // Greedy agent wants MORE for locking down client long term
  }

  // Release Clause influence
  if (releaseClauseUSD && releaseClauseUSD > 0) {
    // If agent wants mobility (CODICIOSO / SUPER_AGENTE / DESARROLLO) and release clause is accessible (< 2x wage scale or reasonable), discount expected wage
    if ((agent.personality === 'CODICIOSO' || agent.personality === 'SUPER_AGENTE') && releaseClauseUSD <= fairMarketWageUSD * 36) {
      expectedWage *= 0.94; // Agent likes accessible clause for future big transfers
    }
  }

  // Signing bonus amortized over contract length helps bridge wage gaps
  const monthlyBonusValue = signingBonusUSD / (yearsToOffer || 1) / 12;
  const effectiveOfferedWage = offeredWageUSD + (monthlyBonusValue * 0.85);

  // Minimum acceptable wage threshold
  const minAcceptableWage = Math.round(expectedWage * (agent.patienceRating >= 8 ? 0.90 : 0.95));

  // Required Agent Commission Fee (calculated from total contract wage or annual payout)
  const annualOfferedWage = offeredWageUSD * 12;
  const requiredCommissionUSD = Math.round((annualOfferedWage * (agent.commissionPct / 100)));

  const diffRatio = effectiveOfferedWage / Math.max(1, expectedWage);
  let satisfactionScore = Math.min(100, Math.max(0, Math.round(diffRatio * 85)));

  let isAccepted = effectiveOfferedWage >= minAcceptableWage;
  let agentQuote = '';
  let reasonText = '';

  if (isAccepted) {
    satisfactionScore = Math.min(100, satisfactionScore + 15);
    if (agent.personality === 'CODICIOSO') {
      agentQuote = `¡Negocio cerrado! Aceptamos los ${formatMoneyAmount(offeredWageUSD, leagueId)}/mes. Ha sido un placer negociar con ustedes.`;
      reasonText = `El representante ${agent.name} (${agent.agencyName}) ha firmado el contrato de ${player.name} satisfecho con las pretensiones económicas.`;
    } else if (agent.personality === 'COMPRENSIVO') {
      agentQuote = `Excelente propuesta. ${player.name} continuará vistiendo la camiseta por ${yearsToOffer} años más.`;
      reasonText = `El agente comprensivo valoró la estabilidad del proyecto y aceptó la oferta.`;
    } else if (agent.personality === 'DESARROLLO') {
      agentQuote = `Aceptamos. Confiamos en que el cuerpo técnico le dará los minutos necesarios a mi representado para consolidar su carrera.`;
      reasonText = `El representante aceptó la renovación priorizando el desarrollo deportivo de ${player.name}.`;
    } else if (agent.personality === 'SUPER_AGENTE') {
      agentQuote = `Contrato firmado. Esta renovación demuestra que el club quiere competir al más alto nivel continental.`;
      reasonText = `El súper agente ratificó el acuerdo para asegurar a una de las estrellas de la plantilla.`;
    } else {
      agentQuote = `Aceptamos las condiciones planteadas. Mi cliente estampará su firma de inmediato.`;
      reasonText = `Acuerdo alcanzado por ${yearsToOffer} años de contrato.`;
    }
  } else {
    if (agent.personality === 'CODICIOSO' || agent.personality === 'SUPER_AGENTE') {
      agentQuote = `¡Esta oferta es inaceptable para un jugador de esta calidad! Mi representado no firmará por menos de ${formatMoneyAmount(Math.round(expectedWage), leagueId)}/mes.`;
      reasonText = `Rechazado: El representante codicioso exije al menos ${formatMoneyAmount(Math.round(expectedWage), leagueId)} / mes y prima de firma aceptable.`;
    } else if (agent.personality === 'DESARROLLO') {
      agentQuote = `La suma propuesta no refleja la importancia que mi cliente debe tener en el equipo. Exigimos al menos ${formatMoneyAmount(Math.round(expectedWage), leagueId)}/mes y compromiso de minutos.`;
      reasonText = `Rechazado: El agente exige mejores condiciones económicas y protagonismo para su cliente.`;
    } else {
      agentQuote = `Consideramos que la propuesta queda por debajo del valor de mercado. Solicitamos ${formatMoneyAmount(Math.round(expectedWage), leagueId)}/mes para cerrar el trato.`;
      reasonText = `Rechazado: La propuesta no satisface las expectativas mínimas del representante.`;
    }
  }

  return {
    isAccepted,
    agentQuote,
    requiredMinimumWageUSD: Math.round(expectedWage),
    requiredCommissionUSD,
    agentFeePct: agent.commissionPct,
    reasonText,
    satisfactionScore
  };
}

var _personalityConfigs: Record<AgentPersonality, {
  label: string;
  badgeColor: string;
  description: string;
  quotes: string[];
  greedMultiplier: number;
  minCommissionPct: number;
  maxCommissionPct: number;
  patienceRating: number;
  demandsMinutes: boolean;
}> | null = null;

export function getPersonalityConfigs(): Record<AgentPersonality, {
  label: string;
  badgeColor: string;
  description: string;
  quotes: string[];
  greedMultiplier: number;
  minCommissionPct: number;
  maxCommissionPct: number;
  patienceRating: number;
  demandsMinutes: boolean;
}> {
  if (!_personalityConfigs) {
    _personalityConfigs = {
      CODICIOSO: {
        label: 'Codicioso',
        badgeColor: 'bg-amber-950/80 text-amber-300 border-amber-700/80',
        description: 'Prioriza el dinero por encima de todo. Exige sueldos altos, primas abultadas y comisiones elevadas. Pierde la paciencia si las ofertas son bajas.',
        quotes: [
          'El talento de mi representado no se regala. Si quieren asegurar su firma, la oferta económica debe estar a la altura.',
          'Tenemos propuestas de otros clubes sobre la mesa. Si no mejoran la suma mensual y la comisión, nos iremos.',
          'En el fútbol profesional el valor se demuestra en el cheque. Queremos números de jugador estelar.'
        ],
        greedMultiplier: 1.30,
        minCommissionPct: 10,
        maxCommissionPct: 15,
        patienceRating: 3,
        demandsMinutes: false
      },
      COMPRENSIVO: {
        label: 'Comprensivo',
        badgeColor: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/80',
        description: 'Busca un trato justo e igualitario. Valora la estabilidad del club y el bienestar del jugador antes que exprimir hasta el último dólar.',
        quotes: [
          'Mi cliente se siente feliz en la institución. Estamos dispuestos a ajustar Pretensiones por un proyecto serio a largo plazo.',
          'Entendemos las limitaciones presupuestarias del club. Busquemos un punto medio en el salario.',
          'La tranquilidad y continuidad deportiva son lo más importante para mi representado en esta etapa.'
        ],
        greedMultiplier: 0.98,
        minCommissionPct: 5,
        maxCommissionPct: 7,
        patienceRating: 9,
        demandsMinutes: false
      },
      DESARROLLO: {
        label: 'Enfoque en Desarrollo y Minutos',
        badgeColor: 'bg-cyan-950/80 text-cyan-300 border-cyan-700/80',
        description: 'Le importa el crecimiento deportivo y los minutos en cancha del futbolista. Exige protagonismo y rodaje en el primer equipo.',
        quotes: [
          'A mi cliente no le sirve estar en el banquillo cobrando bien. Exigimos garantías de minutos y minutos de calidad.',
          'Para renovar necesitamos ver un compromiso claro del cuerpo técnico con la titularidad de mi representado.',
          'El dinero viene después; hoy lo primordial es la progresión, el rodaje futbolístico y el protagonismo en el campo.'
        ],
        greedMultiplier: 1.05,
        minCommissionPct: 6,
        maxCommissionPct: 8,
        patienceRating: 7,
        demandsMinutes: true
      },
      EXIGENTE: {
        label: 'Exigente & Protector',
        badgeColor: 'bg-purple-950/80 text-purple-300 border-purple-700/80',
        description: 'Protege celosamente los intereses del jugador. Exige buenas condiciones laborales, proyectos ambiciosos y bonos por logros.',
        quotes: [
          'Mi representado es un pilar del equipo. Exigimos un contrato a la altura de su jerarquía y cláusulas de protección.',
          'No aceptaremos ofertas por debajo de la media de la liga. Queremos condiciones de primer nivel.',
          'Buscamos un proyecto deportivo con aspiraciones reales de título, no solo promesas vacías.'
        ],
        greedMultiplier: 1.18,
        minCommissionPct: 8,
        maxCommissionPct: 11,
        patienceRating: 5,
        demandsMinutes: false
      },
      SUPER_AGENTE: {
        label: 'Súper Agente Élite',
        badgeColor: 'bg-rose-950/80 text-rose-300 border-rose-700/80',
        description: 'Representa a figuras de alto perfil. Exige comisiones top y primas de firma importantes, pero maneja contactos con clubes de nivel internacional.',
        quotes: [
          'Manejo a las máximas estrellas del continente. Si quieren mantener a mi representado, la oferta debe ser de clase mundial.',
          'Las grandes contrataciones requieren grandes inversiones. Mi comisión refleja el prestigio y gestión que aporto.',
          'Mi cliente atrae patrocinadores y miradas de todo el país. La propuesta debe reflejar ese impacto mediático.'
        ],
        greedMultiplier: 1.35,
        minCommissionPct: 12,
        maxCommissionPct: 15,
        patienceRating: 4,
        demandsMinutes: true
      }
    };
  }
  return _personalityConfigs;
}
