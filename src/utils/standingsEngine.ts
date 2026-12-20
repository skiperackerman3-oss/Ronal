import { ClubProfile, ScheduledMatch, StandingRow } from '../types';
import { isRegularSeasonLeagueMatch } from './canonicalMatchOrchestrator';

/**
 * Motor canónico y puro para el cálculo de la tabla de posiciones de una liga.
 *
 * @param clubs Lista completa de clubes pertenecientes a la liga.
 * @param matches Lista de partidos del calendario regular.
 * @returns Array ordenado canónicamente de StandingRow con posiciones 1..N asignadas.
 */
export function calculateLeagueStandings(
  clubs: ClubProfile[],
  matches: ScheduledMatch[]
): StandingRow[] {
  const tableMap = new Map<string, StandingRow>();

  clubs.forEach((club) => {
    tableMap.set(club.id, {
      position: 0,
      club,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
    });
  });

  matches.forEach((m) => {
    if (
      m.competitionType === 'LIGA' &&
      isRegularSeasonLeagueMatch(m) &&
      m.status === 'FINISHED' &&
      m.homeScore !== undefined &&
      m.awayScore !== undefined
    ) {
      const homeRow = tableMap.get(m.homeTeam.id);
      const awayRow = tableMap.get(m.awayTeam.id);

      if (homeRow && awayRow) {
        homeRow.played += 1;
        awayRow.played += 1;

        homeRow.gf += m.homeScore;
        homeRow.ga += m.awayScore;
        homeRow.gd = homeRow.gf - homeRow.ga;

        awayRow.gf += m.awayScore;
        awayRow.ga += m.homeScore;
        awayRow.gd = awayRow.gf - awayRow.ga;

        if (m.homeScore > m.awayScore) {
          homeRow.won += 1;
          homeRow.points += 3;
          awayRow.lost += 1;
        } else if (m.homeScore < m.awayScore) {
          awayRow.won += 1;
          awayRow.points += 3;
          homeRow.lost += 1;
        } else {
          homeRow.drawn += 1;
          homeRow.points += 1;
          awayRow.drawn += 1;
          awayRow.points += 1;
        }
      }
    }
  });

  const rows = Array.from(tableMap.values());

  // Desempate canónico:
  // 1. Puntos DESC
  // 2. Diferencia de Goles (GD) DESC
  // 3. Goles a Favor (GF) DESC
  // 4. Club Rating DESC
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.club.rating - a.club.rating;
  });

  // Asignar posición canónica 1..N
  rows.forEach((row, index) => {
    row.position = index + 1;
  });

  return rows;
}
