/**
 * CALENDARIO Y FECHAS ALINEADAS - COPA CENTROAMERICANA DE CONCACAF
 * Ubicación: src/competitions/Internacionales/Concacaf/CopaCentroamericana/schedule.ts
 */

export interface CentroamericanaRoundSchedule {
  roundNumber: number;
  stageName: string;
  shortLabel: string;
  isKnockout: boolean;
  isVuelta?: boolean;
  knockoutPhase?: 'QF' | 'SF' | 'FINAL' | 'PLAYIN';
}

export const COPA_CENTROAMERICANA_SCHEDULE: CentroamericanaRoundSchedule[] = [
  // FASE DE GRUPOS (5 Jornadas en semestre Apertura)
  { roundNumber: 3, stageName: 'Fase de Grupos • Jornada 1', shortLabel: 'Jornada 1', isKnockout: false },
  { roundNumber: 5, stageName: 'Fase de Grupos • Jornada 2', shortLabel: 'Jornada 2', isKnockout: false },
  { roundNumber: 7, stageName: 'Fase de Grupos • Jornada 3', shortLabel: 'Jornada 3', isKnockout: false },
  { roundNumber: 9, stageName: 'Fase de Grupos • Jornada 4', shortLabel: 'Jornada 4', isKnockout: false },
  { roundNumber: 10, stageName: 'Fase de Grupos • Jornada 5', shortLabel: 'Jornada 5', isKnockout: false },

  // CUARTOS DE FINAL (Ida y Vuelta)
  { roundNumber: 12, stageName: 'Cuartos de Final (Ida)', shortLabel: 'Cuartos (Ida)', isKnockout: true, isVuelta: false, knockoutPhase: 'QF' },
  { roundNumber: 13, stageName: 'Cuartos de Final (Vuelta)', shortLabel: 'Cuartos (Vuelta)', isKnockout: true, isVuelta: true, knockoutPhase: 'QF' },

  // SEMIFINALES Y REPECHAJE PLAY-IN (Ida y Vuelta)
  { roundNumber: 15, stageName: 'Semifinales y Repechaje (Ida)', shortLabel: 'Semis/Play-in (Ida)', isKnockout: true, isVuelta: false, knockoutPhase: 'SF' },
  { roundNumber: 16, stageName: 'Semifinales y Repechaje (Vuelta)', shortLabel: 'Semis/Play-in (Vuelta)', isKnockout: true, isVuelta: true, knockoutPhase: 'SF' },

  // GRAN FINAL (Ida y Vuelta)
  { roundNumber: 17, stageName: 'Gran Final (Ida)', shortLabel: 'Final (Ida)', isKnockout: true, isVuelta: false, knockoutPhase: 'FINAL' },
  { roundNumber: 18, stageName: 'Gran Final (Vuelta)', shortLabel: 'Final (Vuelta)', isKnockout: true, isVuelta: true, knockoutPhase: 'FINAL' }
];

/**
 * Genera la fecha oficial determinística de un partido internacional (Jueves por la noche)
 * alineada con el calendario de la temporada.
 */
export function getCentroamericanaDate(
  roundNumber: number,
  seasonYear: number = 2026,
  tournamentType: string = 'Apertura'
): string {
  const startMonth = tournamentType === 'Clausura' ? 0 : 6; // Julio para Apertura
  const yearOffset = tournamentType === 'Clausura' ? 1 : 0;
  const startDay = 10;

  // Fecha base de la temporada (UTC)
  const baseDate = new Date(Date.UTC(seasonYear + yearOffset, startMonth, startDay));
  
  // Base por jornada (+7 días por número de ronda)
  const matchDate = new Date(baseDate);
  matchDate.setUTCDate(baseDate.getUTCDate() + (roundNumber - 1) * 7);
  
  // Desplazamiento fijo para competición internacional (Jueves = +4 días tras la base de fin de semana)
  matchDate.setUTCDate(matchDate.getUTCDate() + 4);

  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const daysOfWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  return `${daysOfWeek[matchDate.getUTCDay()]} ${matchDate.getUTCDate().toString().padStart(2, '0')} ${months[matchDate.getUTCMonth()]} ${matchDate.getUTCFullYear()}`;
}

export function isCentroamericanaMatchday(roundNumber: number): boolean {
  return COPA_CENTROAMERICANA_SCHEDULE.some(s => s.roundNumber === roundNumber);
}

export function getCentroamericanaScheduleForRound(roundNumber: number): CentroamericanaRoundSchedule | undefined {
  return COPA_CENTROAMERICANA_SCHEDULE.find(s => s.roundNumber === roundNumber);
}
