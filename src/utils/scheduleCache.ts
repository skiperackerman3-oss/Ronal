import { ScheduledMatch } from '../types';
import { getActiveGameSeed } from './saveManager';

export const scheduleCache = new Map<string, ScheduledMatch[]>();
let lastScheduleCacheSeed: string | null = null;

export function syncScheduleCacheWithActiveSeed(): void {
  const activeSeed = getActiveGameSeed() || null;
  if (lastScheduleCacheSeed !== activeSeed) {
    scheduleCache.clear();
    lastScheduleCacheSeed = activeSeed;
  }
}

export function clearScheduleCache(): void {
  scheduleCache.clear();
  lastScheduleCacheSeed = null;
}

export function getRoundDate(
  roundNumber: number,
  fixtureType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL' = 'LIGA',
  seasonYear = 2026,
  tournamentType = 'Apertura',
  matchIndex = 0
): string {
  // Apertura: Inicio Julio (Mes 6)
  // Clausura: Inicio Enero (Mes 0)
  const startMonth = tournamentType === 'Clausura' ? 0 : 6;
  const yearOffset = tournamentType === 'Clausura' ? 1 : 0;

  // Base: Primera jornada el día 10 del mes de inicio
  const startDay = 10;
  // Use UTC to avoid timezone shifts
  const baseDate = new Date(Date.UTC(seasonYear + yearOffset, startMonth, startDay));

  // Calcular la fecha absoluta para esta jornada (7 días después por cada jornada)
  const roundDate = new Date(baseDate);
  roundDate.setUTCDate(baseDate.getUTCDate() + (roundNumber - 1) * 7);

  // Aplicar offsets fijos según tipo de partido.
  // IMPORTANTE: NO usamos += sobre roundDate directamente si no es necesario para evitar deriva.
  // Usamos el valor original calculado de roundDate + offset.
  const finalMatchDate = new Date(roundDate);

  if (fixtureType === 'COPA_NACIONAL') {
    finalMatchDate.setUTCDate(roundDate.getUTCDate() + 3); // Miércoles
  } else if (fixtureType === 'INTERNACIONAL') {
    finalMatchDate.setUTCDate(roundDate.getUTCDate() + 4); // Jueves
  } else {
    // LIGA: Distribución fin de semana (Sáb/Dom)
    const isSunday = matchIndex % 2 === 1;
    finalMatchDate.setUTCDate(roundDate.getUTCDate() + (isSunday ? 1 : 0));
  }

  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const daysOfWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  return `${daysOfWeek[finalMatchDate.getUTCDay()]} ${finalMatchDate.getUTCDate().toString().padStart(2, '0')} ${months[finalMatchDate.getUTCMonth()]} ${finalMatchDate.getUTCFullYear()}`;
}
