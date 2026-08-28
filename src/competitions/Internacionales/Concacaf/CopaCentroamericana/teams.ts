/**
 * CLUBES PARTICIPANTES Y GRUPOS OFICIALES - COPA CENTROAMERICANA DE CONCACAF
 * Ubicación: src/competitions/Internacionales/Concacaf/CopaCentroamericana/teams.ts
 */

export interface CentroamericanaRawGroup {
  name: string;
  letter: 'A' | 'B' | 'C' | 'D';
  teams: {
    teamName: string;
    teamFlag: string;
    country: string;
    clubIdHint?: string;
  }[];
}

export const COPA_CENTROAMERICANA_GROUPS: CentroamericanaRawGroup[] = [
  {
    name: 'Grupo A',
    letter: 'A',
    teams: [
      { teamName: 'Liga Deportiva Manudos', teamFlag: '🇨🇷', country: 'Costa Rica', clubIdHint: 'alajuelense' },
      { teamName: 'C.D. Cremas Capital', teamFlag: '🇬🇹', country: 'Guatemala', clubIdHint: 'cremas' },
      { teamName: 'C.D. Verdolagas del Norte', teamFlag: '🇭🇳', country: 'Honduras', clubIdHint: 'marathon' },
      { teamName: 'Alianza Albos Cuscatlecos', teamFlag: '🇸🇻', country: 'El Salvador', clubIdHint: 'alianza' },
      { teamName: 'C.D. Pamperos Toros de Usulután', teamFlag: '🇸🇻', country: 'El Salvador', clubIdHint: 'firpo' }
    ]
  },
  {
    name: 'Grupo B',
    letter: 'B',
    teams: [
      { teamName: 'S.D. Morados del Valle', teamFlag: '🇨🇷', country: 'Costa Rica', clubIdHint: 'saprissa' },
      { teamName: 'Antigua Coloniales F.C.', teamFlag: '🇬🇹', country: 'Guatemala', clubIdHint: 'antigua' },
      { teamName: 'C.D. Albos del Olimpo', teamFlag: '🇭🇳', country: 'Honduras', clubIdHint: 'olimpia' },
      { teamName: 'C.D. Águilas de San Miguel', teamFlag: '🇸🇻', country: 'El Salvador', clubIdHint: 'aguila' },
      { teamName: 'C.A.I. Vikingos del Oeste', teamFlag: '🇵🇦', country: 'Panamá', clubIdHint: 'cai' }
    ]
  },
  {
    name: 'Grupo C',
    letter: 'C',
    teams: [
      { teamName: 'C.S. Huracán Herediano', teamFlag: '🇨🇷', country: 'Costa Rica', clubIdHint: 'herediano' },
      { teamName: 'C.D. Águilas Azules', teamFlag: '🇭🇳', country: 'Honduras', clubIdHint: 'motagua' },
      { teamName: 'C.D. Toros de Pedregal', teamFlag: '🇵🇦', country: 'Panamá', clubIdHint: 'tauro' },
      { teamName: 'Caciques de Diriamba F.C.', teamFlag: '🇳🇮', country: 'Nicaragua', clubIdHint: 'diriangen' },
      { teamName: 'Monjes de La Chorrera', teamFlag: '🇵🇦', country: 'Panamá', clubIdHint: 'san_francisco' }
    ]
  },
  {
    name: 'Grupo D',
    letter: 'D',
    teams: [
      { teamName: 'Real Tren del Norte de Estelí', teamFlag: '🇳🇮', country: 'Nicaragua', clubIdHint: 'real_esteli' },
      { teamName: 'A.D. Marineros Guanacastecos', teamFlag: '🇨🇷', country: 'Costa Rica', clubIdHint: 'guanacasteca' },
      { teamName: 'C.S. Rojos de la Ciudad', teamFlag: '🇬🇹', country: 'Guatemala', clubIdHint: 'rojos' },
      { teamName: 'Leones Azules de la Capital', teamFlag: '🇳🇮', country: 'Nicaragua', clubIdHint: 'managua' },
      { teamName: 'Real España Aurinegro', teamFlag: '🇭🇳', country: 'Honduras', clubIdHint: 'real_espana' }
    ]
  }
];

export const HISTORICAL_CHAMPIONS_CENTROAMERICANA = [
  { year: 2025, champion: 'Liga Deportiva Manudos', championFlag: '🇨🇷', runnerUp: 'Real Tren del Norte de Estelí', runnerUpFlag: '🇳🇮', score: '3-0 (Global)' },
  { year: 2024, champion: 'Liga Deportiva Manudos', championFlag: '🇨🇷', runnerUp: 'Real Tren del Norte de Estelí', runnerUpFlag: '🇳🇮', score: '4-1 (Global)' },
  { year: 2023, champion: 'Liga Deportiva Manudos', championFlag: '🇨🇷', runnerUp: 'Real Tren del Norte de Estelí', runnerUpFlag: '🇳🇮', score: '4-1 (Global)' }
];
