import { ClubProfile, Player, ScheduledMatch, Mentality, Formation, MatchEvent, LiveMatchPlayerState, MatchState } from '../types';
import { getStoredPlayerStats } from './playerStats';

const INJURY_NAMES = [
  'Tirón en el isquiotibial',
  'Esguince de tobillo',
  'Sobrecarga muscular',
  'Contusión en la rodilla',
  'Golpe en el aductor'
];

export function createInitialMatchState(
  match: ScheduledMatch,
  homeRoster: Player[],
  awayRoster: Player[],
  userClubId: string
): MatchState {
  const statsMap = getStoredPlayerStats();

  const pickStarters = (pool: Player[]) => {
    // 1. Check if user has explicitly selected exactly 11 starters
    const explicitStarters = pool.filter(p => p.isStarter);
    
    if (explicitStarters.length === 11) {
      const bench = pool.filter(p => !explicitStarters.find(s => s.id === p.id))
                         .sort((a, b) => b.rating - a.rating);
      return { starters: explicitStarters, bench };
    }

    // 2. Otherwise, use auto-pick logic (4-4-2)
    const sorted = [...pool].sort((a, b) => b.rating - a.rating);
    
    // Target 4-4-2
    const target = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    const starters: Player[] = [];
    const bench: Player[] = [];
    
    // Group by position
    const byPos: Record<string, Player[]> = { POR: [], DEF: [], MED: [], DEL: [] };
    sorted.forEach(p => {
      if (byPos[p.position]) byPos[p.position].push(p);
      else bench.push(p); // shouldn't happen
    });

    // Pick for target
    for (const pos of ['POR', 'DEF', 'MED', 'DEL'] as const) {
      const needed = target[pos];
      const available = byPos[pos];
      starters.push(...available.slice(0, needed));
      bench.push(...available.slice(needed));
    }

    // If we don't have 11 starters (due to lack of depth in a position), fill with best from bench
    while (starters.length < 11 && bench.length > 0) {
      starters.push(bench.shift()!);
    }

    return { starters, bench };
  };

  const getMatchSquad = (roster: Player[]) => {
    const available = roster.filter(p => !statsMap[p.id]?.isSuspended && !statsMap[p.id]?.isInjured);
    const pool = available.length >= 11 ? available : roster;
    return pickStarters(pool);
  };

  const homeSquad = getMatchSquad(homeRoster);
  const awaySquad = getMatchSquad(awayRoster);

  // We want to pass starters ordered by position so they display correctly on the pitch
  const orderStarters = (starters: Player[]) => {
    const posOrder: Record<string, number> = { POR: 1, DEF: 2, MED: 3, DEL: 4 };
    return starters.sort((a, b) => {
      if (posOrder[a.position] !== posOrder[b.position]) return posOrder[a.position] - posOrder[b.position];
      return b.rating - a.rating;
    });
  };

  const homeStarters = orderStarters(homeSquad.starters);
  const homeSubstitutes = homeSquad.bench.slice(0, 7);

  const awayStarters = orderStarters(awaySquad.starters);
  const awaySubstitutes = awaySquad.bench.slice(0, 7);

  const mapToState = (p: Player): LiveMatchPlayerState => ({
    player: p,
    stamina: 100,
    ratingMatch: 6.0 + (Math.random() * 0.8),
    goals: 0,
    assists: 0,
    yellowCard: false,
    redCard: false,
    injured: false,
    isSubbedOut: false,
    isSubbedIn: false
  });

  const isUserHome = match.homeTeam.id === userClubId;

  return {
    match,
    minute: 0,
    status: 'PRE_MATCH',
    speed: 1,
    homeScore: 0,
    awayScore: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homePossession: 50,
    awayPossession: 50,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,

    homeMentality: isUserHome ? 'balanced' : 'balanced',
    awayMentality: isUserHome ? 'balanced' : 'balanced',
    homeFormation: '4-4-2',
    awayFormation: '4-4-2',

    homeLineup: homeStarters.map(mapToState),
    awayLineup: awayStarters.map(mapToState),
    homeBench: homeSubstitutes.map(mapToState),
    awayBench: awaySubstitutes.map(mapToState),

    homeSubsUsed: 0,
    awaySubsUsed: 0,
    ...calculateMatchEfficiencies(match.homeTeam.rating, match.awayTeam.rating),

    events: [
      {
        id: 'start_0',
        minute: 0,
        type: 'whistle',
        team: 'home',
        title: '¡Silbatazo Inicial!',
        description: `Arranca el partido en el ${match.stadium} entre ${match.homeTeam.name} y ${match.awayTeam.name}.`
      }
    ]
  };
}

function calculateMatchEfficiencies(homeRating: number, awayRating: number) {
  // Minor random form variation (0.92 to 1.08)
  let homeEfficiency = 0.92 + Math.random() * 0.16;
  let awayEfficiency = 0.92 + Math.random() * 0.16;

  // 10% FACTOR DAVID CONTRA GOLIAT:
  // Decidimos aquí si este es un partido de David vs Goliat (10% de los partidos).
  // Para no mutar el estado y usar las variables canónicas, utilizamos el signo negativo 
  // para guardar la bandera. La evaluación de OVR se hará dinámicamente en simulateMatchMinute.
  if (Math.random() < 0.10) {
    homeEfficiency *= -1;
    awayEfficiency *= -1;
  }

  return { homeEfficiency, awayEfficiency };
}

export function simulateMatchMinute(state: MatchState): MatchState {
  if (state.status === 'FINISHED' || state.minute >= 90) {
    if (state.minute >= 90 && state.status !== 'FINISHED') {
      const allPlayers = [
        ...state.homeLineup,
        ...state.awayLineup
      ];
      // Pick highest rated player as MVP
      const best = [...allPlayers].sort((a, b) => (b.goals * 3 + b.assists * 2 + b.ratingMatch) - (a.goals * 3 + a.assists * 2 + a.ratingMatch))[0];

      return {
        ...state,
        status: 'FINISHED',
        mvpPlayer: best?.player,
        events: [
          ...state.events,
          {
            id: `end_${Date.now()}`,
            minute: 90,
            type: 'whistle',
            team: 'home',
            title: '¡Final del Partido!',
            description: `Termina el encuentro. Marcador final: ${state.match.homeTeam.name} ${state.homeScore} - ${state.awayScore} ${state.match.awayTeam.name}.`
          }
        ]
      };
    }
    return state;
  }

  const nextMinute = state.minute + 1;
  const events: MatchEvent[] = [...state.events];

  // 1. Mentality multiplier logic
  const mentalityMult = (m: Mentality) => {
    switch (m) {
      case 'defensive': return { attack: 0.6, defense: 1.4, fouls: 1.2 };
      case 'balanced': return { attack: 1.0, defense: 1.0, fouls: 1.0 };
      case 'attacking': return { attack: 1.35, defense: 0.8, fouls: 1.1 };
      case 'ultra_attacking': return { attack: 1.7, defense: 0.6, fouls: 1.3 };
    }
  };

  const hMult = mentalityMult(state.homeMentality);
  const aMult = mentalityMult(state.awayMentality);

  // 1. Red Card Penalties (10% weight: -20% generation, +25% vulnerability per red card)
  const homeRedCardPenalty = Math.max(0.1, 1 - (state.homeRedCards * 0.22));
  const awayRedCardPenalty = Math.max(0.1, 1 - (state.awayRedCards * 0.22));

  // 2. Efficiency / Chaos Factor (persisted in state)
  let rawHomeEff = state.homeEfficiency ?? 1.0;
  let rawAwayEff = state.awayEfficiency ?? 1.0;

  const isDavidMatch = rawHomeEff < 0 && rawAwayEff < 0;

  let homeEfficiency = Math.abs(rawHomeEff);
  let awayEfficiency = Math.abs(rawAwayEff);

  // 3. Effective Ratings for Starting XI (70% dominant weight)
  const homeXIOvr = Math.round(state.homeLineup.reduce((acc, p) => acc + p.player.rating, 0) / Math.max(1, state.homeLineup.length));
  const awayXIOvr = Math.round(state.awayLineup.reduce((acc, p) => acc + p.player.rating, 0) / Math.max(1, state.awayLineup.length));

  // 10% FACTOR DAVID CONTRA GOLIAT (Evaluado dinámicamente con el XI actual)
  if (isDavidMatch) {
    const ratingGap = homeXIOvr - awayXIOvr;
    if (ratingGap > 5) {
      // Away is underdog: David effect
      awayEfficiency *= 1.35;
      homeEfficiency *= 0.75;
    } else if (ratingGap < -5) {
      // Home is underdog: David effect
      homeEfficiency *= 1.35;
      awayEfficiency *= 0.75;
    }
  }

  // 4. Localía (10% boost to home side)
  const homeLocalAdvantage = 2.8;
  const effectiveXiDiff = (homeXIOvr + homeLocalAdvantage) - awayXIOvr;

  const homePossessionPower = (homeXIOvr + homeLocalAdvantage) * hMult.attack * homeRedCardPenalty;
  const awayPossessionPower = awayXIOvr * aMult.attack * awayRedCardPenalty;

  // Dynamic Weighting Rule:
  // - SI HAY EXPULSIONES: 70% OVR | 10% Expulsiones | 10% Localía | 10% Sorpresa
  // - SI NO HAY EXPULSIONES: 80% OVR | 10% Localía | 10% Sorpresa
  const hasLiveRedCards = state.homeRedCards > 0 || state.awayRedCards > 0;
  const ovrPosWeight = hasLiveRedCards ? 0.65 : 0.78;

  // Possession calculation governed dynamically by OVR weight (80% vs 70%) + 10% Localía + (10% Red Cards if present)
  const posDiff = (homePossessionPower - awayPossessionPower) * ovrPosWeight;
  const rawPos = 50 + posDiff + (Math.sin(nextMinute * 0.3) * 2.5);
  const homePossession = Math.min(84, Math.max(16, Math.round(rawPos)));
  const awayPossession = 100 - homePossession;

  let homeScore = state.homeScore;
  let awayScore = state.awayScore;
  let homeShots = state.homeShots;
  let awayShots = state.awayShots;
  let homeShotsOnTarget = state.homeShotsOnTarget;
  let awayShotsOnTarget = state.awayShotsOnTarget;
  let homeFouls = state.homeFouls;
  let awayFouls = state.awayFouls;
  let homeYellowCards = state.homeYellowCards;
  let awayYellowCards = state.awayYellowCards;
  let homeRedCards = state.homeRedCards;
  let awayRedCards = state.awayRedCards;

  const homeLineup = [...state.homeLineup];
  const awayLineup = [...state.awayLineup];

  // Random event roll for this minute (0 to 100)
  const eventRoll = Math.random() * 100;

  // 10% Localía boost & 10% Red card vulnerability
  const homeLocalAttackBonus = 1.10;
  const awayLocalDefenseBonus = 1.08;
  const homeVulnerability = 1 + (state.homeRedCards * 0.22);
  const awayVulnerability = 1 + (state.awayRedCards * 0.22);

  // New non-linear OVR curve
  const diffBoost = Math.atan(effectiveXiDiff / 18) * 0.13;

  const homeShotProb = 10.5 * (homePossession / 50) * hMult.attack * homeRedCardPenalty * homeEfficiency * homeLocalAttackBonus;
  const awayShotProb = 9.5 * (awayPossession / 50) * aMult.attack * awayRedCardPenalty * awayEfficiency;

  // Helper to pick random active player by position
  const pickActivePlayer = (lineup: LiveMatchPlayerState[], posTypes?: string[]) => {
    const active = lineup.filter(p => !p.isSubbedOut && !p.redCard);
    if (!active.length) return undefined;
    if (posTypes) {
      const posFiltered = active.filter(p => posTypes.includes(p.player.position));
      if (posFiltered.length) return posFiltered[Math.floor(Math.random() * posFiltered.length)];
    }
    return active[Math.floor(Math.random() * active.length)];
  };

  // Check Home Attack
  if (eventRoll < homeShotProb) {
    homeShots++;
    const targetRoll = Math.random();
    // Home target accuracy: base 0.42, modified by non-linear ratings curve
    const homeTargetProb = Math.min(0.70, Math.max(0.10, 0.42 + diffBoost));
    const isTarget = targetRoll < homeTargetProb;
    
    if (isTarget) {
      homeShotsOnTarget++;
      // Score prob affected by away vulnerability and ratings curve
      const homeGoalProb = Math.min(0.60, Math.max(0.10, 0.25 + diffBoost)) * awayVulnerability;
      const isGoal = Math.random() < homeGoalProb;
      if (isGoal) {
        homeScore++;
        const scorerState = pickActivePlayer(homeLineup, ['DEL', 'MED']) || homeLineup[0];
        const assistState = pickActivePlayer(homeLineup, ['MED', 'DEF', 'DEL']);

        if (scorerState) {
          scorerState.goals++;
          scorerState.ratingMatch = Math.min(10, scorerState.ratingMatch + 1.2);
        }
        if (assistState && assistState !== scorerState) {
          assistState.assists++;
          assistState.ratingMatch = Math.min(10, assistState.ratingMatch + 0.6);
        }

        const isUnderdogHeroic = effectiveXiDiff < -5;
        const goalDescriptions = [
          isUnderdogHeroic ? `¡¡HISTÓRICO!! ${scorerState?.player.name} marca un gol heroico contra todo pronóstico para ${state.match.homeTeam.name}!` : `¡${scorerState?.player.name} define con maestría para ${state.match.homeTeam.name}! ${assistState ? `Pase magistral de ${assistState.player.name}.` : ''}`,
          `¡GOLAAAAAZO! ${scorerState?.player.name} saca un latigazo imparable que infla las redes.`,
          `¡Cabezazo certero de ${scorerState?.player.name} tras un centro preciso de ${assistState?.player.name || 'la banda'}!`,
          `¡En un descuido de la defensa, ${scorerState?.player.name} no perdona y marca el primero para los locales!`
        ];

        events.push({
          id: `goal_${nextMinute}_${Date.now()}`,
          minute: nextMinute,
          type: 'goal',
          team: 'home',
          title: isUnderdogHeroic ? '⚡ ¡¡¡CAMPANADA HISTÓRICA DEL LOCAL!!!' : '⚽ ¡¡¡GOOOOOOL DE LOCAL!!!',
          description: goalDescriptions[Math.floor(Math.random() * goalDescriptions.length)],
          scorer: scorerState?.player,
          assist: assistState?.player
        });
      } else {
        events.push({
          id: `shot_${nextMinute}_${Date.now()}`,
          minute: nextMinute,
          type: 'shot',
          team: 'home',
          title: '🧤 ¡Atajada del Guardameta!',
          description: `¡Qué reflejos! El portero visitante vuela para desviar el disparo de ${pickActivePlayer(homeLineup)?.player.name || state.match.homeTeam.name}.`
        });
      }
    } else {
      const missDescriptions = [
        `Disparo de larga distancia de ${state.match.homeTeam.name} que se va muy por encima del travesaño.`,
        `¡Cerca! ${pickActivePlayer(homeLineup)?.player.name || 'El atacante'} remata de cabeza pero el balón se va desviado.`,
        `Centro peligroso al área que nadie logra conectar. Se salva la visita.`
      ];
      events.push({
        id: `miss_${nextMinute}_${Date.now()}`,
        minute: nextMinute,
        type: 'text',
        team: 'home',
        title: '⚠️ Aviso del Local',
        description: missDescriptions[Math.floor(Math.random() * missDescriptions.length)]
      });
    }
  } 
  // Check Away Attack
  else if (eventRoll < homeShotProb + awayShotProb) {
    awayShots++;
    const targetRoll = Math.random();
    // Away target accuracy: base 0.42, modified by non-linear ratings curve
    const awayTargetProb = Math.min(0.70, Math.max(0.10, 0.42 - diffBoost));
    const isTarget = targetRoll < awayTargetProb;
    
    if (isTarget) {
      awayShotsOnTarget++;
      // Score prob affected by home vulnerability, ratings curve and home defense bonus
      const awayGoalProb = Math.min(0.60, Math.max(0.10, 0.25 - diffBoost)) * homeVulnerability / awayLocalDefenseBonus;
      const isGoal = Math.random() < awayGoalProb;
      if (isGoal) {
        awayScore++;
        const scorerState = pickActivePlayer(awayLineup, ['DEL', 'MED']) || awayLineup[0];
        const assistState = pickActivePlayer(awayLineup, ['MED', 'DEF', 'DEL']);

        if (scorerState) {
          scorerState.goals++;
          scorerState.ratingMatch = Math.min(10, scorerState.ratingMatch + 1.2);
        }
        if (assistState && assistState !== scorerState) {
          assistState.assists++;
          assistState.ratingMatch = Math.min(10, assistState.ratingMatch + 0.6);
        }

        const isUnderdogHeroic = effectiveXiDiff > 5;
        const goalDescriptions = [
          isUnderdogHeroic ? `¡¡HAZAÑA DE DAVID CONTRA GOLIAT!! ${scorerState?.player.name} marca un gol legendario de visita para ${state.match.awayTeam.name}!` : `¡${scorerState?.player.name} silencia el estadio con una gran definición para ${state.match.awayTeam.name}!`,
          `¡Contragolpe letal! ${scorerState?.player.name} vacuna a la defensa contraria.`,
          `¡Zapatazo desde fuera del área! ${scorerState?.player.name} marca un gol de antología.`,
          `¡El visitante se pone en ventaja! ${scorerState?.player.name} aprovecha un rebote en el área.`
        ];

        events.push({
          id: `goal_${nextMinute}_${Date.now()}`,
          minute: nextMinute,
          type: 'goal',
          team: 'away',
          title: isUnderdogHeroic ? '⚡ ¡¡¡CAMPANADA VISITANTE!!!' : '⚽ ¡¡¡GOOOOOOL VISITANTE!!!',
          description: goalDescriptions[Math.floor(Math.random() * goalDescriptions.length)],
          scorer: scorerState?.player,
          assist: assistState?.player
        });
      } else {
        events.push({
          id: `shot_${nextMinute}_${Date.now()}`,
          minute: nextMinute,
          type: 'shot',
          team: 'away',
          title: '🧤 Parada del Portero',
          description: `¡Espectacular! El portero local evita el gol visitante con una estirada providencial.`
        });
      }
    } else {
      events.push({
        id: `miss_${nextMinute}_${Date.now()}`,
        minute: nextMinute,
        type: 'text',
        team: 'away',
        title: '⚠️ Ocasión Visitante',
        description: `Remate de ${state.match.awayTeam.name} que se pierde por la línea de fondo sin mayor peligro.`
      });
    }
  }

  // Foul & Yellow/Red Card Simulation (~12% chance of foul)
  if (Math.random() < 0.12) {
    const isHomeFoul = Math.random() < (0.5 * hMult.fouls);
    if (isHomeFoul) {
      homeFouls++;
      if (Math.random() < 0.18) { // Yellow card roll
        const cardTarget = pickActivePlayer(homeLineup, ['DEF', 'MED']);
        if (cardTarget) {
          if (cardTarget.yellowCard) {
            // Second yellow -> Red card!
            cardTarget.redCard = true;
            homeRedCards++;
            cardTarget.ratingMatch = Math.max(3.0, cardTarget.ratingMatch - 2.5);
            events.push({
              id: `red_${nextMinute}_${Date.now()}`,
              minute: nextMinute,
              type: 'red',
              team: 'home',
              title: '🟥 ¡TARJETA ROJA Y EXPULSIÓN!',
              description: `¡Segunda tarjeta amarilla para ${cardTarget.player.name}! ${state.match.homeTeam.name} se queda con 10 hombres.`,
              cardPlayer: cardTarget.player
            });
          } else {
            cardTarget.yellowCard = true;
            homeYellowCards++;
            events.push({
              id: `yellow_${nextMinute}_${Date.now()}`,
              minute: nextMinute,
              type: 'yellow',
              team: 'home',
              title: '🟨 Tarjeta Amarilla',
              description: `Amonestación para ${cardTarget.player.name} de ${state.match.homeTeam.name} por entrada a destiempo.`,
              cardPlayer: cardTarget.player
            });
          }
        }
      }
    } else {
      awayFouls++;
      if (Math.random() < 0.18) {
        const cardTarget = pickActivePlayer(awayLineup, ['DEF', 'MED']);
        if (cardTarget) {
          if (cardTarget.yellowCard) {
            cardTarget.redCard = true;
            awayRedCards++;
            cardTarget.ratingMatch = Math.max(3.0, cardTarget.ratingMatch - 2.5);
            events.push({
              id: `red_${nextMinute}_${Date.now()}`,
              minute: nextMinute,
              type: 'red',
              team: 'away',
              title: '🟥 ¡TARJETA ROJA Y EXPULSIÓN!',
              description: `¡Expulsado ${cardTarget.player.name} en ${state.match.awayTeam.name} por doble amonestación!`,
              cardPlayer: cardTarget.player
            });
          } else {
            cardTarget.yellowCard = true;
            awayYellowCards++;
            events.push({
              id: `yellow_${nextMinute}_${Date.now()}`,
              minute: nextMinute,
              type: 'yellow',
              team: 'away',
              title: '🟨 Tarjeta Amarilla',
              description: `Sanción disciplinaria para ${cardTarget.player.name} de ${state.match.awayTeam.name}.`,
              cardPlayer: cardTarget.player
            });
          }
        }
      }
    }
  }

  // Injury Simulation (~1.5% chance per match)
  if (Math.random() < 0.012) {
    const isHomeInjury = Math.random() < 0.5;
    const targetLineup = isHomeInjury ? homeLineup : awayLineup;
    const injuredTarget = pickActivePlayer(targetLineup);

    if (injuredTarget && !injuredTarget.injured) {
      injuredTarget.injured = true;
      const injuryName = INJURY_NAMES[Math.floor(Math.random() * INJURY_NAMES.length)];
      events.push({
        id: `inj_${nextMinute}_${Date.now()}`,
        minute: nextMinute,
        type: 'injury',
        team: isHomeInjury ? 'home' : 'away',
        title: '🚑 ¡Atención Médica en Terreno!',
        description: `¡${injuredTarget.player.name} cae lesionado! (${injuryName}). Requiere sustitución inmediata.`,
        injuredPlayer: injuredTarget.player
      });
    }
  }

  // Stamina reduction
  homeLineup.forEach(p => {
    if (!p.isSubbedOut) p.stamina = Math.max(30, p.stamina - 0.7);
  });
  awayLineup.forEach(p => {
    if (!p.isSubbedOut) p.stamina = Math.max(30, p.stamina - 0.7);
  });

  return {
    ...state,
    minute: nextMinute,
    homeScore,
    awayScore,
    homeShots,
    awayShots,
    homeShotsOnTarget,
    awayShotsOnTarget,
    homePossession,
    awayPossession,
    homeFouls,
    awayFouls,
    homeYellowCards,
    awayYellowCards,
    homeRedCards,
    awayRedCards,
    homeLineup,
    awayLineup,
    events
  };
}

export function substitutePlayer(
  state: MatchState,
  team: 'home' | 'away',
  playerOutId: string,
  playerInId: string
): MatchState {
  const isHome = team === 'home';
  const lineup = isHome ? state.homeLineup.map(p => ({ ...p })) : state.awayLineup.map(p => ({ ...p }));
  const bench = isHome ? state.homeBench.map(p => ({ ...p })) : state.awayBench.map(p => ({ ...p }));
  const subsUsed = isHome ? state.homeSubsUsed : state.awaySubsUsed;

  if (subsUsed >= 5) return state; // Max 5 subs

  const outIndex = lineup.findIndex(p => p.player.id === playerOutId);
  const inIndex = bench.findIndex(p => p.player.id === playerInId);

  if (outIndex === -1 || inIndex === -1) return state;

  const outPlayer = lineup[outIndex];
  const inPlayer = bench[inIndex];

  outPlayer.isSubbedOut = true;
  inPlayer.isSubbedIn = true;
  inPlayer.stamina = 100;

  // Swap bench and lineup
  lineup[outIndex] = inPlayer;
  bench[inIndex] = outPlayer;

  const event: MatchEvent = {
    id: `sub_${state.minute}_${Date.now()}`,
    minute: state.minute,
    type: 'sub',
    team,
    title: '🔄 Sustitución Táctica',
    description: `Cambio en ${isHome ? state.match.homeTeam.name : state.match.awayTeam.name}: Sale ${outPlayer.player.name} e ingresa ${inPlayer.player.name}.`,
    subIn: inPlayer.player,
    subOut: outPlayer.player
  };

  return {
    ...state,
    ...(isHome ? {
      homeLineup: lineup,
      homeBench: bench,
      homeSubsUsed: subsUsed + 1
    } : {
      awayLineup: lineup,
      awayBench: bench,
      awaySubsUsed: subsUsed + 1
    }),
    events: [...state.events, event]
  };
}
