import { ClubProfile } from '../types';
import { ALL_DATABASE_CLUBS } from '../data/clubs';

const findClubCache = new Map<string, ClubProfile | undefined>();

// Precompute normalized database club names for fast lookups
interface NormalizedClub {
  club: ClubProfile;
  idLower: string;
  nameNorm: string;
  shortNorm: string;
  aliasNorm: string;
  refNorm: string;
}

let normalizedClubsCache: NormalizedClub[] = [];

function getNormalizedClubs(): NormalizedClub[] {
  if (normalizedClubsCache.length === 0 && ALL_DATABASE_CLUBS.length > 0) {
    normalizedClubsCache = ALL_DATABASE_CLUBS.map(c => ({
      club: c,
      idLower: c.id.toLowerCase(),
      nameNorm: c.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      shortNorm: c.shortName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      aliasNorm: c.alias.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      refNorm: c.realReferenceHint ? c.realReferenceHint.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : ''
    }));
  }
  return normalizedClubsCache;
}

export function clearFindClubCache(): void {
  findClubCache.clear();
}

export function findClubByNameOrHint(name: string): ClubProfile | undefined {
  if (!name) return undefined;
  if (findClubCache.has(name)) {
    return findClubCache.get(name);
  }

  const raw = name.trim();
  const norm = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Guard against generic placeholders, round headers, or ultra-short labels
  if (/^(grupo|ganador|perdedor|equipo|tbd|por definir|clasificado|subcampeon|campeon|llave|m\d+|jornada|fecha|matchday|partido)\b/i.test(norm)) {
    findClubCache.set(name, undefined);
    return undefined;
  }

  const normClubs = getNormalizedClubs();

  // 1. Exact ID or Name match
  const exact = normClubs.find(c => {
    return c.idLower === norm || c.nameNorm === norm || c.shortNorm === norm || c.aliasNorm === norm;
  });
  if (exact) {
    findClubCache.set(name, exact.club);
    return exact.club;
  }

  // 2. Comprehensive Alias & Keyword Mapping Dictionary
  const KEYWORD_MAP: Record<string, string> = {
    // Guatemala
    cremas: 'cremas',
    comunicaciones: 'cremas',
    albos: 'cremas',
    rojos: 'rojos',
    municipal: 'rojos',
    escarlatas: 'rojos',
    antigua: 'antigua',
    coloniales: 'antigua',
    xelaju: 'xelaju',
    chivos: 'xelaju',
    coban: 'coban',
    guastatoya: 'guastatoya',
    malacateco: 'malacateco',
    marquense: 'marquense',
    achuapa: 'achuapa',
    mixco: 'mixco',
    xinabajul: 'xinabajul',
    zacapa: 'zacapa',

    // Costa Rica
    saprissa: 'saprissa',
    morados: 'saprissa',
    alajuela: 'alajuelense',
    alajuelense: 'alajuelense',
    manudos: 'alajuelense',
    heredia: 'herediano',
    herediano: 'herediano',
    florenses: 'herediano',
    cartagines: 'cartagines',
    guanacasteca: 'guanacasteca',
    sancarlos: 'san_carlos',
    liberia: 'liberia',
    puntarenas: 'puntarenas',
    perezzeledon: 'perez_zeledon',
    sportingsj: 'sporting_cr',
    santosguapiles: 'santos_guapiles',
    santaana: 'santa_ana_cr',

    // Honduras
    olimpia: 'olimpia',
    albosdelolimpo: 'olimpia',
    motagua: 'motagua',
    aguilasazules: 'motagua',
    ciclon: 'motagua',
    marathon: 'marathon',
    verdolagas: 'marathon',
    realespana: 'real_espana',
    espana: 'real_espana',
    aurinegros: 'real_espana',
    vida: 'vida',
    victoria: 'victoria',
    olancho: 'olancho',
    upnfm: 'upnfm',
    juticalpa: 'juticalpa',
    genesis: 'genesis',
    platensehn: 'platense_hn',

    // El Salvador
    alianza: 'alianza_elsalvador',
    cuscatlecos: 'alianza_elsalvador',
    fas: 'fas_santa_ana',
    santanecos: 'fas_santa_ana',
    aguila: 'aguila_san_miguel',
    sanmiguel: 'aguila_san_miguel',
    emplumados: 'aguila_san_miguel',
    firpo: 'firpo_usulutan',
    pamperos: 'firpo_usulutan',
    metapan: 'metapan',
    caleros: 'metapan',
    limeno: 'limeno',
    platensesv: 'platense_sv',
    oncedep: 'once_deportivo',
    dragon: 'dragon',
    fuertesf: 'fuerte_san_francisco',
    cacahuatique: 'cacahuatique',
    santatecla: 'santa_tecla',

    // Panamá
    tauro: 'tauro_panama',
    cai: 'cai_panama',
    independiente: 'cai_panama',
    vikingos: 'cai_panama',
    plazamador: 'plaza_amador',
    sanfrancisco: 'san_francisco_panama',
    monjes: 'san_francisco_panama',
    arabeunido: 'arabe_unido',
    sportingsm: 'sporting_sm',
    alianzapa: 'alianza_panama',
    herrera: 'herrera',
    universitario: 'universitario_pa',
    potros: 'potros_del_este',
    umecit: 'umecit',
    veraguas: 'veraguas',

    // Nicaragua
    realesteli: 'real_esteli',
    esteli: 'real_esteli',
    trendelnorte: 'real_esteli',
    diriangen: 'diriangen',
    caciques: 'diriangen',
    managua: 'managua_fc',
    leonesazules: 'managua_fc',
    sebaco: 'sebaco',
    ferretti: 'ferretti',
    ocotal: 'ocotal',
    unan: 'unan_managua',
    jalapa: 'jalapa',
    matagalpa: 'matagalpa',

    // México
    america: 'club_america',
    aguilascapitalinas: 'club_america',
    monterrey: 'monterrey_rayados',
    rayados: 'monterrey_rayados',
    tigres: 'tigres_uanl',
    chivas: 'guadalajara_chivas',
    cruzazul: 'cruz_azul',
    pumas: 'pumas_unam',
    toluca: 'toluca_diablos',
    pachuca: 'pachuca_tuzos',
    santoslaguna: 'santos_laguna',
    leon: 'leon_esmeraldas',
    atlas: 'atlas_rojinegros',
    tijuana: 'tijuana_xolos',
    puebla: 'puebla_camoteros',
    necaxa: 'necaxa_rayos',
    mazatlan: 'mazatlan_canoneros',
    juarez: 'juarez_bravos',
    queretaro: 'queretaro_gallos',
    sanluis: 'atletico_san_luis',

    // USA
    intermiami: 'inter_miami_cf',
    miami: 'inter_miami_cf',
    flamingos: 'inter_miami_cf',
    lafc: 'lafc_black_gold',
    galaxy: 'la_galaxy_galaxicos',
    columbus: 'columbus_crew',
    seattle: 'seattle_sounders',
    cincinnati: 'fc_cincinnati_naranjas',
    atlanta: 'atlanta_united_cinco',
    philadelphia: 'philadelphia_union',
    nycfc: 'new_york_city_fc',
    redbulls: 'new_york_red_bulls',

    // Argentina
    river: 'river_plate',
    riverplate: 'river_plate',
    boca: 'boca_juniors',
    bocajuniors: 'boca_juniors',
    racing: 'racing_club',
    independiente_arg: 'independiente_avellaneda',
    sanlorenzo: 'san_lorenzo',

    // España
    realmadrid: 'madrid_blancos',
    madrid: 'madrid_blancos',
    barcelona: 'barcelona_blaugrana',
    barca: 'barcelona_blaugrana',
    atletico: 'atletico_madrid',
    sevilla: 'sevilla_fc'
  };

  const stripped = norm.replace(/[^a-z0-9]/g, '');
  if (stripped.length >= 3) {
    for (const [kw, targetId] of Object.entries(KEYWORD_MAP)) {
      if (stripped === kw || (stripped.length >= 4 && kw === stripped) || (kw.length >= 4 && stripped.includes(kw))) {
        const found = normClubs.find(c => c.idLower === targetId);
        if (found) {
          findClubCache.set(name, found.club);
          return found.club;
        }
      }
    }
  }

  // 3. Substring & Token Overlap Search (only for names >= 4 chars)
  if (norm.length >= 4) {
    const tokenMatch = normClubs.find(c => {
      const cNorm = c.nameNorm;
      const cRef = c.refNorm;
      return (cNorm.length >= 4 && norm === cNorm) || (cNorm.length >= 5 && (cNorm.includes(norm) || norm.includes(cNorm))) || (cRef.length >= 4 && (cRef.includes(norm) || norm.includes(cRef)));
    });
    if (tokenMatch) {
      findClubCache.set(name, tokenMatch.club);
      return tokenMatch.club;
    }
  }

  // 4. Return synthetic ClubProfile preserving authentic identity
  const initials = raw.split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase() || 'CLB';
  const syntheticClub = {
    id: `synthetic_${stripped.slice(0, 16)}`,
    leagueId: 'international',
    leagueName: 'Competición Internacional',
    confederationId: 'concacaf' as const,
    name: raw,
    realReferenceHint: raw,
    alias: raw,
    shortName: initials,
    country: 'Internacional',
    countryFlag: '🌎',
    department: '',
    city: '',
    stadium: `Estadio ${raw}`,
    stadiumCapacity: '25,000 espectadores',
    budgetFormatted: '$ 450,000',
    wageBudgetFormatted: '$ 25,000 / mes',
    primaryColor: '#2563eb',
    secondaryColor: '#1e293b',
    rating: 64,
    titles: 5,
    leaguePoints: 0,
    leaguePlayed: 0,
    goalDiff: 0,
    players: []
  };

  findClubCache.set(name, syntheticClub);
  return syntheticClub;
}

export function normalizeTeamName(name: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,\-_/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSameTeam(nameA: string, nameB: string): boolean {
  if (!nameA || !nameB) return false;
  const nA = normalizeTeamName(nameA);
  const nB = normalizeTeamName(nameB);
  if (nA === nB) return true;

  const isPlaceholder = (s: string) => /^(grupo|ganador|perdedor|equipo|tbd|por definir|clasificado|subcampeon|campeon|llave|m\d+|jornada|fecha|matchday|partido)\b/i.test(s);
  if (isPlaceholder(nA) || isPlaceholder(nB)) return false;

  // Clean common prefixes
  const cleanPrefixes = (s: string) => {
    return s
      .replace(/^(c\.?d\.?|s\.?d\.?|c\.?s\.?|a\.?d\.?|f\.?c\.?|d\.?|deportivo|club deportivo|asociacion deportiva|social y deportivo)\s+/i, '')
      .replace(/\s+(f\.?c\.?|c\.?d\.?)$/i, '')
      .trim();
  };

  const cA = cleanPrefixes(nA);
  const cB = cleanPrefixes(nB);
  if (cA === cB) return true;
  if (cA.length >= 4 && cB.length >= 4 && (cA.includes(cB) || cB.includes(cA))) return true;

  // Check resolved database club ID match
  const clubA = findClubByNameOrHint(nameA);
  const clubB = findClubByNameOrHint(nameB);
  if (clubA && clubB && clubA.id === clubB.id) return true;

  return false;
}
