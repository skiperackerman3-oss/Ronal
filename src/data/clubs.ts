import { ClubProfile, GridMenuItem, LeagueInfo } from '../types';
import { registry } from '../utils/finance';
import {
  ALL_LEAGUES,
  ALL_DATABASE_CLUBS,
  MEXICO_CLUBS,
  USA_CLUBS,
  CANADA_CLUBS,
  GUATEMALA_CLUBS,
  COSTARICA_CLUBS,
  HONDURAS_CLUBS,
  PANAMA_CLUBS,
  ELSALVADOR_CLUBS,
  NICARAGUA_CLUBS,
  BELIZE_CLUBS,
  CONFEDERATIONS,
  ALL_TOURNAMENT_RULES,
  ALL_INTERNATIONAL_COMPETITIONS
} from './confederations';

// Re-export confederation database ecosystem
export * from './confederations';

export const LEAGUES: LeagueInfo[] = ALL_LEAGUES;

export const MEXICO_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'mexico');
export const USA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'usa');
export const CANADA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'canada');
export const GUATEMALA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala');
export const COSTA_RICA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'costarica');
export const HONDURAS_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'honduras');
export const PANAMA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'panama');
export const EL_SALVADOR_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'elsalvador');
export const NICARAGUA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'nicaragua');
export const BELIZE_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'belize');
export const ARGENTINA_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'argentina');
export const SPAIN_LEAGUE_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'spain');

export const ALL_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS;
export const CENTRAL_CLUBS: ClubProfile[] = ALL_DATABASE_CLUBS;

registry.allClubs = ALL_DATABASE_CLUBS;


export const GRID_MENU_ITEMS: GridMenuItem[] = [
  {
    id: 'plantilla',
    title: 'Plantilla',
    subtitle: 'Jugadores y contratos',
    iconName: 'Users',
    badge: '25',
    isCore: true
  },
  {
    id: 'calendario',
    title: 'Calendario',
    subtitle: 'Liga y copas',
    iconName: 'Calendar',
    badge: 'J1',
    isCore: true
  },
  {
    id: 'mundo',
    title: 'Mundo',
    subtitle: 'Ligas y Países',
    iconName: 'Globe',
    badge: 'Ver',
    isCore: true
  },
  {
    id: 'copas',
    title: 'Copas',
    subtitle: 'Nacional y Contin.',
    iconName: 'Shield',
    badge: '1/4',
    isCore: true
  },
  {
    id: 'fichajes',
    title: 'Transferencias',
    subtitle: 'Comprar y vender',
    iconName: 'ArrowLeftRight',
    badge: 'Abierto',
    isCore: true
  },
  {
    id: 'economia',
    title: 'Finanzas',
    subtitle: 'Presupuesto e ingresos',
    iconName: 'Wallet',
    badge: 'OK',
    isCore: true
  },
  {
    id: 'entrenamiento',
    title: 'Entrenar',
    subtitle: 'Mejorar jugadores',
    iconName: 'Dumbbell',
    isCore: false
  },
  {
    id: 'estadio',
    title: 'Instalaciones',
    subtitle: 'Estadio 🏟️, Entrenamiento ⚽, Enfermería 🏥',
    iconName: 'Building2',
    isCore: true
  },
  {
    id: 'cantera',
    title: 'Cantera',
    subtitle: 'Fuerzas Básicas & Talentos',
    iconName: 'Sprout',
    badge: 'Sub-19',
    isCore: true
  },
  {
    id: 'estadisticas',
    title: 'Estadísticas',
    subtitle: 'Goleadores y datos',
    iconName: 'BarChart3',
    isCore: false
  },
  {
    id: 'historia',
    title: 'Historia',
    subtitle: 'Récords y campeones',
    iconName: 'Scroll',
    isCore: false
  },
  {
    id: 'premios',
    title: 'Premios',
    subtitle: 'Distinciones',
    iconName: 'Award',
    isCore: false
  },
  {
    id: 'noticias',
    title: 'Noticias',
    subtitle: 'Eventos del club',
    iconName: 'Newspaper',
    badge: '3',
    isCore: false
  }
];
