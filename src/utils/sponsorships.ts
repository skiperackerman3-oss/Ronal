import { ClubProfile } from '../types';
import { LEAGUE_ECONOMIES, calculateClubFinancials, calculateClubBaselineProjection, getTierBudgetLimits } from './finance';
import { getClubFacilityData, formatMoneyAmount } from './clubService';
import { getItemForCurrentSave, setItemForCurrentSave, getGlobalStorageItem } from './saveManager';

export type SponsorshipCategory = 
  | 'main_shirt' 
  | 'kit_supplier' 
  | 'sleeve_back' 
  | 'training_shorts' 
  | 'stadium_naming' 
  | 'led_pitchside';

export interface SponsorContract {
  id: string;
  slotId: SponsorshipCategory;
  slotName: string;
  brandName: string;
  industry: string;
  logoIcon: string;
  requiredPrestige: number; // 0 to 100
  annualPayoutUSD: number;
  monthlyPayoutUSD: number;
  signingBonusUSD: number;
  titleBonusUSD: number;
  durationYears: number;
  yearsRemaining: number;
  specialPerkDescription?: string;
  status: 'active' | 'available' | 'locked';
  negotiationAttemptsLeft: number;
  isCustomEnhanced?: boolean;
}

export interface ClubPrestigeBreakdown {
  score: number; // 0 to 100
  grade: string; // e.g. 'Élite Mundial (Tier 1)'
  gradeColor: string;
  factors: {
    ratingPoints: number; // max 40
    titlesPoints: number; // max 25
    stadiumPoints: number; // max 15
    marketingPoints: number; // max 20
  };
  commercialReputationText: string;
}

/**
 * Calculates a club's commercial prestige (0 - 100) based on:
 * 1. Team OVR rating (up to 40 pts)
 * 2. Historic titles & trophies (up to 25 pts)
 * 3. Stadium capacity & fanbase (up to 15 pts)
 * 4. Marketing facility level (up to 20 pts)
 */
export function calculateClubPrestige(club: ClubProfile): ClubPrestigeBreakdown {
  const facilities = getClubFacilityData(club);
  const mktLevel = facilities.marketing.level || 1;
  const titles = club.titles || 0;
  const rating = club.rating || 50;

  // 1. Rating Points (40 max)
  // Rating 40 -> 8 pts, Rating 65 -> 22 pts, Rating 80 -> 32 pts, Rating 92+ -> 40 pts
  const ratingPoints = Math.min(40, Math.max(5, Math.round(((rating - 35) / 57) * 40)));

  // 2. Titles Points (25 max)
  // 1 title -> 3 pts, 10 titles -> 15 pts, 30+ titles -> 25 pts
  const titlesPoints = Math.min(25, Math.round(titles * 0.85));

  // 3. Stadium Points (15 max)
  const capacityStr = club.stadiumCapacity || '5,000';
  const capacity = parseInt(capacityStr.replace(/[^0-9]/g, ''), 10) || 5000;
  // 2k -> 2 pts, 15k -> 7 pts, 40k -> 11 pts, 80k+ -> 15 pts
  const stadiumPoints = Math.min(15, Math.max(2, Math.round((Math.log10(capacity) - 3) * 7.5)));

  // 4. Marketing Facility Points (20 max)
  const marketingPoints = Math.min(20, mktLevel * 2.5);

  const totalScore = Math.min(100, Math.max(12, Math.round(ratingPoints + titlesPoints + stadiumPoints + marketingPoints)));

  let grade = 'Semiprofesional Comunitario';
  let gradeColor = 'text-stone-400 bg-stone-900/80 border-stone-700';
  let commercialReputationText = 'Atractivo publicitario local y comunitario.';

  if (totalScore >= 90) {
    grade = 'Titán de Élite Mundial';
    gradeColor = 'text-amber-300 bg-amber-950/80 border-amber-500/60';
    commercialReputationText = 'Marca global codiciada por las corporaciones más poderosas del planeta.';
  } else if (totalScore >= 78) {
    grade = 'Potencia Continental de Primer Orden';
    gradeColor = 'text-sky-300 bg-sky-950/80 border-sky-500/60';
    commercialReputationText = 'Gran alcance televisivo continental y alta cotización de activos publicitarios.';
  } else if (totalScore >= 65) {
    grade = 'Referente Nacional Consolidado';
    gradeColor = 'text-emerald-300 bg-emerald-950/80 border-emerald-500/60';
    commercialReputationText = 'Club insignia con sólida penetración en el mercado nacional y marcas líderes.';
  } else if (totalScore >= 50) {
    grade = 'Tradición y Arraigo Regional';
    gradeColor = 'text-indigo-300 bg-indigo-950/80 border-indigo-500/60';
    commercialReputationText = 'Buena fidelidad de hinchada regional y patrocinadores de consumo masivo.';
  } else if (totalScore >= 35) {
    grade = 'Crecimiento Deportivo y Local';
    gradeColor = 'text-teal-300 bg-teal-950/80 border-teal-500/60';
    commercialReputationText = 'Proyección emergente orientada a comercios y marcas regionales.';
  }

  return {
    score: totalScore,
    grade,
    gradeColor,
    factors: {
      ratingPoints,
      titlesPoints,
      stadiumPoints,
      marketingPoints
    },
    commercialReputationText
  };
}

/**
 * Returns regional sponsor brand catalogues tailored by confederation & league country.
 */
function getRegionalSponsorPool(leagueId: string): Record<SponsorshipCategory, { brands: { name: string; industry: string; icon: string; perk: string }[] }> {
  // Common multi-national brands for elite tiers
  const isElite = ['spain', 'england', 'germany', 'italy', 'france'].includes(leagueId);
  const isMexicoUSA = ['mexico', 'usa'].includes(leagueId);
  const isSouthAmerica = ['argentina', 'brazil', 'colombia', 'chile', 'uruguay'].includes(leagueId);
  const isBelize = leagueId === 'belize';

  if (isElite) {
    return {
      main_shirt: {
        brands: [
          { name: 'Emirates Airways Global', industry: 'Aerolíneas & Turismo', icon: '✈️', perk: '+12% en ventas internacionales de elásticas' },
          { name: 'Spotify Music Streaming', industry: 'Entretenimiento & Audio', icon: '🎧', perk: '+15% impacto de marca en público joven' },
          { name: 'BMW Mobility Group', industry: 'Automotriz de Alta Gama', icon: '🚗', perk: '+10% bonificación en partidos estelares' },
          { name: 'Deutsche Telekom 5G', industry: 'Telecomunicaciones Global', icon: '📡', perk: '+8% regalías en transmisiones digitales' },
          { name: 'Rakuten eCommerce Group', industry: 'Tecnología & Comercio', icon: '🛍️', perk: '+10% en tienda digital oficial' }
        ]
      },
      kit_supplier: {
        brands: [
          { name: 'Nike Sportswear Elite', industry: 'Equipamiento Técnico Deportivo', icon: '⚡', perk: '+20% en regalías directas de camisetas' },
          { name: 'Adidas Performance Football', industry: 'Equipamiento Técnico Deportivo', icon: '👟', perk: '+18% en ventas oficiales de indumentaria' },
          { name: 'Puma Football Heritage', industry: 'Equipamiento Técnico Deportivo', icon: '🐆', perk: '+15% en catálogo de prendas oficiales' },
          { name: 'Castore Athletic Precision', industry: 'Indumentaria Deportiva Premium', icon: '🦅', perk: '+12% bono de diseño exclusivo' }
        ]
      },
      sleeve_back: {
        brands: [
          { name: 'Visit Rwanda Tourism & Eco', industry: 'Turismo Internacional', icon: '🌍', perk: '+10% ingresos de hospitalidad VIP' },
          { name: 'Expedia Travel Experiences', industry: 'Plataforma de Viajes', icon: '🧳', perk: '+8% reducción en logística de giras' },
          { name: 'Socios Fan Token Network', industry: 'Fintech & Fan Engagement', icon: '🪙', perk: '+5% ingresos por interacción de fans' }
        ]
      },
      training_shorts: {
        brands: [
          { name: 'Gatorade Hydration Lab', industry: 'Nutrición Deportiva & Bebidas', icon: '⚡', perk: '+5% recuperación física del plantel' },
          { name: 'Monster Energy Performance', industry: 'Bebidas Energéticas', icon: '🔋', perk: '+6% bono de rendimiento' },
          { name: 'Trivago Hospitality Search', industry: 'Servicios de Alojamiento', icon: '🏨', perk: '+4% optimización en concentraciones' }
        ]
      },
      stadium_naming: {
        brands: [
          { name: 'Allianz Insurance Arena Group', industry: 'Seguros & Finanzas Global', icon: '🏟️', perk: '+15% ingresos por eventos y aforo VIP' },
          { name: 'Etihad World Stadium Rights', industry: 'Corporación Multinacional', icon: '🏢', perk: '+20% proyección en días de partido' },
          { name: 'Oracle Cloud Stadium Solutions', industry: 'Infraestructura Tecnológica', icon: '☁️', perk: '+10% modernización de ticketing' }
        ]
      },
      led_pitchside: {
        brands: [
          { name: 'PlayStation Interactive Games', industry: 'Videojuegos & Multimedia', icon: '🎮', perk: '+8% visibilidad en repeticiones de goles' },
          { name: 'Heineken 0.0 Matchday Partner', industry: 'Bebidas & Patrocinio Deportivo', icon: '🍺', perk: '+10% en concesiones del estadio' },
          { name: 'Mastercard Priceless Moments', industry: 'Sistemas de Pago', icon: '💳', perk: '+6% facturación en boleterías' }
        ]
      }
    };
  }

  if (isMexicoUSA) {
    return {
      main_shirt: {
        brands: [
          { name: 'BBVA Continental México', industry: 'Banca & Servicios Financieros', icon: '🏦', perk: '+10% ingresos de ticketing y abonos' },
          { name: 'Grupo Bimbo Panificación', industry: 'Alimentos & Consumo Masivo', icon: '🍞', perk: '+12% ventas en graderíos y tienda' },
          { name: 'Telcel Red 5G Nacional', industry: 'Telecomunicaciones y Datos', icon: '📱', perk: '+10% difusión en medios digitales' },
          { name: 'Corona Cervecería Modelo', industry: 'Bebidas Tradicionales', icon: '🍺', perk: '+15% consumo en días de partido' },
          { name: 'Caliente.mx Sportsbook', industry: 'Entretenimiento Deportivo', icon: '🎰', perk: '+14% bono en clásicos y liguilla' }
        ]
      },
      kit_supplier: {
        brands: [
          { name: 'Puma México Performance', industry: 'Indumentaria Deportiva', icon: '🐆', perk: '+15% regalías de camiseta' },
          { name: 'Charly Fútbol Nacional', industry: 'Indumentaria Deportiva', icon: '👕', perk: '+16% distribución en tiendas nacionales' },
          { name: 'Pirma Sports de México', industry: 'Calzado & Textil Deportivo', icon: '👟', perk: '+14% bono por uniformes juveniles' },
          { name: 'Adidas Continental', industry: 'Indumentaria Deportiva', icon: '⚡', perk: '+18% impacto de marca' }
        ]
      },
      sleeve_back: {
        brands: [
          { name: 'OXXO Tiendas de Conveniencia', industry: 'Comercio Retail', icon: '🏪', perk: '+8% presencia en venta de entradas' },
          { name: 'Mobil Lubricantes y Combustibles', industry: 'Energía & Automotriz', icon: '⛽', perk: '+7% subsidio en transportación' },
          { name: 'Aeroméxico Líneas Aéreas', industry: 'Transporte Aéreo', icon: '✈️', perk: '+9% comodidad en viajes largos' }
        ]
      },
      training_shorts: {
        brands: [
          { name: 'Electrolit Hidratación Médica', industry: 'Bebidas Isotónicas', icon: '💧', perk: '+6% recuperación de futbolistas' },
          { name: 'Interjet Servicios Corporativos', industry: 'Logística y Servicios', icon: '📦', perk: '+5% soporte operativo' }
        ]
      },
      stadium_naming: {
        brands: [
          { name: 'Estadio Banorte Financiero', industry: 'Banca y Seguros', icon: '🏟️', perk: '+12% rentabilidad por taquilla' },
          { name: 'Akron Recinto Deportivo', industry: 'Energía e Industria', icon: '🏢', perk: '+10% mantenimiento integral del campo' }
        ]
      },
      led_pitchside: {
        brands: [
          { name: 'Totalplay Fibra Óptica', industry: 'Internet & TV por Cable', icon: '📺', perk: '+8% señal en cabinas de prensa' },
          { name: 'Cerveza Tecate Palco Oficial', industry: 'Bebidas y Fan Zones', icon: '🍻', perk: '+12% consumo en terrazas' }
        ]
      }
    };
  }

  if (isSouthAmerica) {
    return {
      main_shirt: {
        brands: [
          { name: 'Banco Santander Río / Continental', industry: 'Banca e Inversiones', icon: '🏦', perk: '+10% abonos bancarizados' },
          { name: 'Cerveza Quilmes / Brahma Oficial', industry: 'Bebidas e Hinchada', icon: '🍺', perk: '+14% ambiente en gradas y tribunas' },
          { name: 'Personal / Claro Red Móvil', industry: 'Telecomunicaciones', icon: '📶', perk: '+9% suscripciones en app del club' },
          { name: 'YPF / Petrobras Energía', industry: 'Petróleo y Combustibles', icon: '⛽', perk: '+11% respaldo institucional' }
        ]
      },
      kit_supplier: {
        brands: [
          { name: 'Umbro Football Tradition', industry: 'Indumentaria Deportiva', icon: '⚽', perk: '+15% distribución en el país' },
          { name: 'Kappa Authentic Calcio', industry: 'Indumentaria Deportiva', icon: '👕', perk: '+14% diseños de colección histórica' },
          { name: 'Puma Sudamérica', industry: 'Indumentaria Deportiva', icon: '🐆', perk: '+16% regalías de venta oficial' },
          { name: 'Penalty Equipamiento Pro', industry: 'Textil & Balones', icon: '⚽', perk: '+12% balones para divisiones formativas' }
        ]
      },
      sleeve_back: {
        brands: [
          { name: 'DirecTV Latin America Go', industry: 'Televisión Satelital', icon: '📡', perk: '+8% bonificación en copas internacionales' },
          { name: 'Mercado Libre Envíos', industry: 'Comercio Electrónico', icon: '📦', perk: '+10% envíos express de camisetas' }
        ]
      },
      training_shorts: {
        brands: [
          { name: 'Powerade Rehidratación', industry: 'Bebidas Deportivas', icon: '⚡', perk: '+5% resistencia en doble jornada' },
          { name: 'Farmacias Ahumada / Farmacity', industry: 'Salud y Farmacia', icon: '💊', perk: '+6% insumos médicos para el club' }
        ]
      },
      stadium_naming: {
        brands: [
          { name: 'Estadio Mas Monumental / Arena Bank', industry: 'Servicios Financieros', icon: '🏟️', perk: '+14% ingresos por hospitality' },
          { name: 'Arena Itaú / Macro Parque', industry: 'Banca y Seguros', icon: '🏢', perk: '+12% fondos para infraestructura' }
        ]
      },
      led_pitchside: {
        brands: [
          { name: 'Codere Apuestas Deportivas', industry: 'Entretenimiento & Juego', icon: '🎲', perk: '+10% prima en transmisiones de TV' },
          { name: 'Flybondi Viajes Nacionales', industry: 'Transporte Aéreo Low Cost', icon: '✈️', perk: '+7% ahorro en traslados de visitante' }
        ]
      }
    };
  }

  if (isBelize) {
    return {
      main_shirt: {
        brands: [
          { name: 'Belikin Beer & Beverages', industry: 'Bebidas Nacionales de Belice', icon: '🍺', perk: '+12% apoyo en partidos de local' },
          { name: 'Belize Telemedia Digi 4G', industry: 'Telecomunicaciones Nacionales', icon: '📱', perk: '+10% difusión en transmisiones locales' },
          { name: 'The Belize Bank Limited', industry: 'Servicios Bancarios', icon: '🏦', perk: '+9% estabilidad de tesorería' },
          { name: 'Atlantic Bank Group', industry: 'Banca y Crédito Comercial', icon: '💳', perk: '+8% anticipos de fondos' }
        ]
      },
      kit_supplier: {
        brands: [
          { name: 'Joma Sports Caribbean', industry: 'Indumentaria Deportiva', icon: '👕', perk: '+12% uniformes para todas las categorías' },
          { name: 'Givova Caribbean Kit', industry: 'Textil Deportivo', icon: '🎽', perk: '+10% stock de entrenamiento' },
          { name: 'Keuka Belize Athletics', industry: 'Equipamiento Regional', icon: '👟', perk: '+8% calzado y accesorios' }
        ]
      },
      sleeve_back: {
        brands: [
          { name: 'Bowen & Bowen Bottling', industry: 'Distribución y Embotelladora', icon: '🥤', perk: '+7% hidratación gratuita en prácticas' },
          { name: 'Smart Belize Mobile', industry: 'Telefonía Celular', icon: '📶', perk: '+6% conectividad en el estadio' }
        ]
      },
      training_shorts: {
        brands: [
          { name: 'Benny’s Home & Hardware', industry: 'Materiales y Construcción', icon: '🔨', perk: '+5% apoyo en mejoras de vestuarios' },
          { name: 'Brodies Supermarket', industry: 'Alimentos y Supermercados', icon: '🛒', perk: '+5% meriendas nutritivas del plantel' }
        ]
      },
      stadium_naming: {
        brands: [
          { name: 'Belize Sugar Industries Park', industry: 'Industria Agropecuaria', icon: '🏟️', perk: '+8% cuidado del césped del campo' },
          { name: 'Caye Caulker Express Field', industry: 'Transporte Marítimo y Turismo', icon: '🚤', perk: '+6% entradas combinadas con turismo' }
        ]
      },
      led_pitchside: {
        brands: [
          { name: 'Courts Belize Home Living', industry: 'Muebles y Electrodomésticos', icon: '🛋️', perk: '+6% ambientación en sala de prensa' },
          { name: 'Tropic Air Belize', industry: 'Aviación Nacional', icon: '🛩️', perk: '+7% tarifas preferenciales en vuelos internos' }
        ]
      }
    };
  }

  // DEFAULT: Central America (Guatemala, Costa Rica, Honduras, El Salvador, Panama, Nicaragua)
  return {
    main_shirt: {
      brands: [
        { name: 'Banrural El Banco del Desarrollo', industry: 'Banca y Microfinanzas', icon: '🏦', perk: '+12% fidelización de hinchada popular' },
        { name: 'Cerveza Gallo / Imperial de Tradición', industry: 'Cervecería Nacional', icon: '🍺', perk: '+15% ambiente y ventas en estadio' },
        { name: 'Claro / Tigo Conectividad Total', industry: 'Telecomunicaciones y Fibra', icon: '📶', perk: '+10% streaming y notas de prensa' },
        { name: 'Cementos Progreso / Fortaleza', industry: 'Construcción y Materiales', icon: '🏗️', perk: '+14% aporte en graderíos y obras' },
        { name: 'Pollo Campero / Alimentos Sabrosos', industry: 'Cadena de Restaurantes', icon: '🍗', perk: '+11% promociones con entradas' }
      ]
    },
    kit_supplier: {
      brands: [
        { name: 'Joma Sport Centroamérica', industry: 'Indumentaria Deportiva Española', icon: '👕', perk: '+15% distribución en tiendas deportivas' },
        { name: 'Umbro Classic Football', industry: 'Indumentaria Internacional', icon: '👟', perk: '+16% elásticas para torneos de Concacaf' },
        { name: 'Kelme Garra y Calidad', industry: 'Textil & Calzado Deportivo', icon: '🐾', perk: '+14% ropa térmica de entrenamiento' },
        { name: 'Doremi / Textil Nacional Pro', industry: 'Indumentaria Regional', icon: '🎽', perk: '+12% abastecimiento ágil de indumentaria' }
      ]
    },
    sleeve_back: {
      brands: [
        { name: 'Pepsi / Coca-Cola Embotelladora', industry: 'Refrescos y Bebidas Carbonatadas', icon: '🥤', perk: '+9% consumo en entretiempos' },
        { name: 'Bantrab / Banco Nacional de Costa Rica', industry: 'Banca y Préstamos', icon: '💳', perk: '+8% beneficios en nóminas salariales' },
        { name: 'Pinturas Corona / Protecto', industry: 'Recubrimientos y Hogar', icon: '🎨', perk: '+7% pintura para instalaciones' }
      ]
    },
    training_shorts: {
      brands: [
        { name: 'Gatorade Centroamérica', industry: 'Bebidas Isotónicas Deportivas', icon: '⚡', perk: '+6% menor fatiga en partidos consecutivos' },
        { name: 'Farmacias Batres / Fischel', industry: 'Salud y Farmacia', icon: '💊', perk: '+7% botiquín médico de élite' },
        { name: 'Agua Pura Salvavidas / Cristal', industry: 'Agua Purificada', icon: '💧', perk: '+5% hidratación constante en todas las series' }
      ]
    },
    stadium_naming: {
      brands: [
        { name: 'Parque Comercial Doroteo & Progreso', industry: 'Desarrollo Inmobiliario', icon: '🏟️', perk: '+12% ingresos comerciales en el estadio' },
        { name: 'Estadio Financiero G&T Continental', industry: 'Banca y Seguros', icon: '🏢', perk: '+10% modernización de accesos y torniquetes' }
      ]
    },
    led_pitchside: {
      brands: [
        { name: 'Supermercados La Torre / Pali', industry: 'Alimentos y Supermercados', icon: '🛒', perk: '+8% canje en días festivos' },
        { name: 'Micoope Cooperativas Unidas', industry: 'Cooperativismo y Ahorro', icon: '🤝', perk: '+7% convenios con socios del club' }
      ]
    }
  };
}

export const SPONSOR_SLOT_DEFINITIONS: { id: SponsorshipCategory; name: string; description: string; importance: string; baseShareOfSponsorship: number }[] = [
  {
    id: 'main_shirt',
    name: 'Patrocinador Principal (Frontal de Camiseta)',
    description: 'El activo comercial más visible y prestigioso en el pecho de la camiseta.',
    importance: 'Crítico (45% del total comercial)',
    baseShareOfSponsorship: 0.45
  },
  {
    id: 'kit_supplier',
    name: 'Proveedor Técnico / Indumentaria (Kit Maker)',
    description: 'Marca deportiva oficial que suministra uniformes, indumentaria de concentración y balones.',
    importance: 'Alto (22% del total comercial)',
    baseShareOfSponsorship: 0.22
  },
  {
    id: 'sleeve_back',
    name: 'Patrocinador de Mangas y Dorsal Inferior',
    description: 'Espacio publicitario en la manga izquierda y bajo el dorsal de los futbolistas.',
    importance: 'Medio (13% del total comercial)',
    baseShareOfSponsorship: 0.13
  },
  {
    id: 'training_shorts',
    name: 'Pantalones de Juego y Ropa de Entrenamiento',
    description: 'Publicidad en el pantaloncillo oficial y uniformes de práctica diaria.',
    importance: 'Medio (8% del total comercial)',
    baseShareOfSponsorship: 0.08
  },
  {
    id: 'stadium_naming',
    name: 'Naming Rights del Estadio (Nombre Comercial)',
    description: 'Derecho a renombrar o asociar una marca prestigiosa al estadio oficial del club.',
    importance: 'Especial (15% del total comercial)',
    baseShareOfSponsorship: 0.15
  },
  {
    id: 'led_pitchside',
    name: 'Vallas LED, Paneles y Publicidad en Cancha',
    description: 'Anunciantes perimétricos, zona mixta y pantallas del estadio en partidos de local.',
    importance: 'Flexible (7% del total comercial)',
    baseShareOfSponsorship: 0.07
  }
];

/**
 * Initializes or loads dynamic sponsor contracts for a club, guaranteeing strict economic realism.
 */
export function getClubSponsorshipContracts(club: ClubProfile): SponsorContract[] {
  const cacheKey = `sponsorships_${club.id}`;
  const saved = getItemForCurrentSave(cacheKey);

  const prestige = calculateClubPrestige(club);
  const fin = calculateClubBaselineProjection(club);
  const pool = getRegionalSponsorPool(club.leagueId);

  // Total baseline sponsorship money from finance engine
  const targetTotalSponsorUSD = Math.max(1000, fin.sponsorshipsUSD);

  let userClubId = '';
  try {
    userClubId = getGlobalStorageItem('cm_saved_club') || '';
  } catch {}

  if (saved) {
    try {
      const parsed: SponsorContract[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length >= SPONSOR_SLOT_DEFINITIONS.length) {
        return parsed;
      }
    } catch {
      // re-initialize
    }
  }

  // Generate initial contracts tailored to the club's status
  const contracts: SponsorContract[] = SPONSOR_SLOT_DEFINITIONS.map((slot, index) => {
    const slotPool = pool[slot.id]?.brands || [];
    const brandInfo = slotPool[index % slotPool.length] || {
      name: `Patrocinador Comercial ${index + 1}`,
      industry: 'Servicios Generales',
      icon: '🏢',
      perk: '+5% ingresos adicionales'
    };

    // Calculate realistic financial values according to slot weight
    const slotBaseAnnual = Math.round(targetTotalSponsorUSD * slot.baseShareOfSponsorship);
    const monthlyPayout = Math.round(slotBaseAnnual / 12);
    const signingBonus = Math.round(slotBaseAnnual * 0.20); // 20% upfront signing bonus
    const titleBonus = Math.round(slotBaseAnnual * 0.25); // 25% title bonus

    // Required prestige threshold for this slot
    const requiredPrestige = slot.id === 'main_shirt' 
      ? Math.max(15, prestige.score - 10)
      : slot.id === 'stadium_naming'
      ? Math.max(30, prestige.score - 5)
      : Math.max(10, prestige.score - 15);

    // Initial status: Most clubs start with their main shirt, kit and sleeve signed
    // For CPU clubs, ALL slots start as active so they receive 100% of baseline sponsorships
    const isPlayer = club.id === userClubId;
    const isSignedByDefault = !isPlayer || slot.id === 'main_shirt' || slot.id === 'kit_supplier' || slot.id === 'sleeve_back';
    const status: 'active' | 'available' | 'locked' = isSignedByDefault 
      ? 'active' 
      : prestige.score >= requiredPrestige 
      ? 'available' 
      : 'locked';

    return {
      id: `spon_${club.id}_${slot.id}`,
      slotId: slot.id,
      slotName: slot.name,
      brandName: brandInfo.name,
      industry: brandInfo.industry,
      logoIcon: brandInfo.icon,
      requiredPrestige,
      annualPayoutUSD: slotBaseAnnual,
      monthlyPayoutUSD: monthlyPayout,
      signingBonusUSD: signingBonus,
      titleBonusUSD: titleBonus,
      durationYears: 2,
      yearsRemaining: isSignedByDefault ? 2 : 0,
      specialPerkDescription: brandInfo.perk,
      status,
      negotiationAttemptsLeft: 3,
      isCustomEnhanced: false
    };
  });

  try {
    setItemForCurrentSave(cacheKey, JSON.stringify(contracts));
  } catch {}

  return contracts;
}

/**
 * Saves updated sponsor contracts to persistent storage.
 */
export function saveClubSponsorshipContracts(clubId: string, contracts: SponsorContract[]) {
  try {
    setItemForCurrentSave(`sponsorships_${clubId}`, JSON.stringify(contracts));
  } catch {}
}

export interface NegotiationResult {
  success: boolean;
  type: 'accepted' | 'upgraded' | 'counter_rejected' | 'upfront_boosted' | 'terminated';
  message: string;
  updatedContract: SponsorContract;
  immediateCashBonusUSD: number;
}

/**
 * Executes an interactive negotiation with a sponsor candidate.
 */
export function negotiateSponsorshipDeal(
  club: ClubProfile,
  contract: SponsorContract,
  action: 'accept_standard' | 'demand_raise' | 'demand_signing_cash' | 'terminate'
): NegotiationResult {
  const prestige = calculateClubPrestige(club);
  const facilities = getClubFacilityData(club);
  const mktLevel = facilities.marketing.level || 1;

  // 1. Termination
  if (action === 'terminate') {
    const updated: SponsorContract = {
      ...contract,
      status: 'available',
      yearsRemaining: 0,
      negotiationAttemptsLeft: 3,
      isCustomEnhanced: false
    };
    return {
      success: true,
      type: 'terminated',
      message: `Contrato publicitario con ${contract.brandName} cancelado. El espacio "${contract.slotName}" queda libre para nuevas negociaciones comerciales.`,
      updatedContract: updated,
      immediateCashBonusUSD: 0
    };
  }

  // 2. Accept Standard Offer
  if (action === 'accept_standard') {
    const bonus = contract.signingBonusUSD > 0 ? contract.signingBonusUSD : Math.max(1000, Math.round(contract.annualPayoutUSD * 0.25));
    const updated: SponsorContract = {
      ...contract,
      signingBonusUSD: bonus,
      status: 'active',
      yearsRemaining: contract.durationYears,
      negotiationAttemptsLeft: 0
    };
    return {
      success: true,
      type: 'accepted',
      message: `¡Contrato con ${contract.brandName} firmado exitosamente por ${contract.durationYears} temporadas! Prima de firma de $${bonus.toLocaleString()} ingresada a tesorería.`,
      updatedContract: updated,
      immediateCashBonusUSD: bonus
    };
  }

  // 3. Demand Annual Raise (+15% to +22% payout)
  if (action === 'demand_raise') {
    const prestigeAdvantage = prestige.score - contract.requiredPrestige; // Positive means we have leverage
    const mktBonus = mktLevel * 4;
    const successProbability = Math.min(92, Math.max(15, 50 + prestigeAdvantage * 1.5 + mktBonus));
    const roll = Math.random() * 100;

    if (roll <= successProbability) {
      // SUCCESS!
      const raisePct = 0.18; // +18%
      const newAnnual = Math.round(contract.annualPayoutUSD * (1 + raisePct));
      const newMonthly = Math.round(newAnnual / 12);
      const newSigning = Math.round(contract.signingBonusUSD * 1.2);
      const newTitle = Math.round(contract.titleBonusUSD * 1.25);

      const updated: SponsorContract = {
        ...contract,
        annualPayoutUSD: newAnnual,
        monthlyPayoutUSD: newMonthly,
        signingBonusUSD: newSigning,
        titleBonusUSD: newTitle,
        status: 'active',
        yearsRemaining: contract.durationYears,
        negotiationAttemptsLeft: 0,
        isCustomEnhanced: true
      };

      return {
        success: true,
        type: 'upgraded',
        message: `¡Negociación Triunfal! ${contract.brandName} aceptó la cláusula de prestigio (+18% anual). Se firmó el acuerdo comercial definitivo.`,
        updatedContract: updated,
        immediateCashBonusUSD: newSigning
      };
    } else {
      // FAILED RAISE, but they still keep standard offer
      const attemptsLeft = Math.max(0, contract.negotiationAttemptsLeft - 1);
      const updated: SponsorContract = {
        ...contract,
        negotiationAttemptsLeft: attemptsLeft
      };

      return {
        success: false,
        type: 'counter_rejected',
        message: `La junta directiva de ${contract.brandName} rechazó la exigencia de aumento. Mantienen su oferta económica base.`,
        updatedContract: updated,
        immediateCashBonusUSD: 0
      };
    }
  }

  // 4. Demand Higher Upfront Cash (Increases Signing Bonus by shifting annual payout)
  if (action === 'demand_signing_cash') {
    const boostedSigning = Math.round(contract.signingBonusUSD * 1.75); // 75% more cash upfront
    const newAnnual = Math.round(contract.annualPayoutUSD * 0.90); // slightly smaller annual
    const newMonthly = Math.round(newAnnual / 12);

    const updated: SponsorContract = {
      ...contract,
      annualPayoutUSD: newAnnual,
      monthlyPayoutUSD: newMonthly,
      signingBonusUSD: boostedSigning,
      status: 'active',
      yearsRemaining: contract.durationYears,
      negotiationAttemptsLeft: 0,
      isCustomEnhanced: true
    };

    return {
      success: true,
      type: 'upfront_boosted',
      message: `¡Acuerdo Financiero Sellado! ${contract.brandName} aceptó adelantar liquidez inmediata en la prima de firma a cambio de una ligera deducción en la cuota mensual.`,
      updatedContract: updated,
      immediateCashBonusUSD: boostedSigning
    };
  }

  return {
    success: false,
    type: 'counter_rejected',
    message: 'Operación no válida.',
    updatedContract: contract,
    immediateCashBonusUSD: 0
  };
}

export function advanceSponsorshipsForNewSeason(club: ClubProfile) {
  const contracts = getClubSponsorshipContracts(club);
  const updated = contracts.map(c => {
    if (c.status === 'active' && c.yearsRemaining > 0) {
      const rem = c.yearsRemaining - 1;
      if (rem <= 0) {
        return { ...c, status: 'available' as const, yearsRemaining: 0 };
      }
      return { ...c, yearsRemaining: rem };
    }
    return c;
  });
  saveClubSponsorshipContracts(club.id, updated);
}
