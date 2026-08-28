import { ConfederationInfo } from '../../types';

export const CONFEDERATIONS: ConfederationInfo[] = [
  {
    id: 'concacaf',
    name: 'Confederación de Norte, Centroamérica y el Caribe',
    shortName: 'CONCACAF',
    region: 'Norte & Centroamérica',
    iconFlag: '🌎',
    leaguesCount: 10
  },
  {
    id: 'conmebol',
    name: 'Confederación Sudamericana de Fútbol',
    shortName: 'CONMEBOL',
    region: 'Sudamérica',
    iconFlag: '🏆',
    leaguesCount: 1
  },
  {
    id: 'uefa',
    name: 'Unión de Asociaciones de Fútbol Europeas',
    shortName: 'UEFA',
    region: 'Europa',
    iconFlag: '⭐',
    leaguesCount: 1
  },
  {
    id: 'caf',
    name: 'Confederación Africana de Fútbol',
    shortName: 'CAF',
    region: 'África',
    iconFlag: '🌍',
    leaguesCount: 0
  },
  {
    id: 'afc',
    name: 'Confederación Asiática de Fútbol',
    shortName: 'AFC',
    region: 'Asia & Oriente Medio',
    iconFlag: '🌏',
    leaguesCount: 0
  },
  {
    id: 'ofc',
    name: 'Confederación de Fútbol de Oceanía',
    shortName: 'OFC',
    region: 'Oceanía',
    iconFlag: '🌊',
    leaguesCount: 0
  },
  {
    id: 'fifa',
    name: 'Federación Internacional de Fútbol Asociación',
    shortName: 'FIFA',
    region: 'Mundial',
    iconFlag: '🌐',
    leaguesCount: 0
  }
];
