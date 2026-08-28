export interface MedicalLevelConfig {
  level: number;
  name: string;
  description: string;
  injuryRecoveryPct: number;
  physicalPreventionPct: number;
  upkeepCostUSD: number;
  upgradeCostUSD: number;
  image: string;
}

export const MEDICAL_LEVELS_CONFIG: MedicalLevelConfig[] = [
  {
    level: 1,
    name: 'Dispensario y Primeros Auxilios',
    description: 'Atención básica de urgencias con camilla, botiquín y primeros auxilios para contusiones leves.',
    injuryRecoveryPct: 10,
    physicalPreventionPct: 5,
    upkeepCostUSD: 1200,
    upgradeCostUSD: 2800000,
    image: '/medical/lvl1.jpg'
  },
  {
    level: 2,
    name: 'Sala de Fisioterapia y Masajes',
    description: 'Equipamiento de fisioterapia, ultrasonido y masajes para acelerar la descarga muscular.',
    injuryRecoveryPct: 20,
    physicalPreventionPct: 10,
    upkeepCostUSD: 3800,
    upgradeCostUSD: 6500000,
    image: '/medical/lvl2.jpg'
  },
  {
    level: 3,
    name: 'Clínica de Rehabilitación y Kinesiología',
    description: 'Hidroterapia, botas de compresión y monitorización clínica para rehabilitar lesiones con rapidez.',
    injuryRecoveryPct: 35,
    physicalPreventionPct: 18,
    upkeepCostUSD: 8500,
    upgradeCostUSD: 14000000,
    image: '/medical/lvl3.jpg'
  },
  {
    level: 4,
    name: 'Centro Médico de Alto Rendimiento',
    description: 'Cámaras hiperbáricas, crioterapia de cuerpo entero y biomecánica avanzada para prevención y salud.',
    injuryRecoveryPct: 50,
    physicalPreventionPct: 28,
    upkeepCostUSD: 16000,
    upgradeCostUSD: 26000000,
    image: '/medical/lvl4.jpg'
  },
  {
    level: 5,
    name: 'Instituto Traumatológico de Élite Mundial',
    description: 'Resonador magnético propio, quirófano deportivo y laboratorio de medicina de vanguardia mundial.',
    injuryRecoveryPct: 70,
    physicalPreventionPct: 40,
    upkeepCostUSD: 32000,
    upgradeCostUSD: 45000000,
    image: '/medical/lvl5.jpg'
  }
];

export function getMedicalLevelConfig(level: number): MedicalLevelConfig {
  const boundedLevel = Math.max(1, Math.min(5, level));
  return MEDICAL_LEVELS_CONFIG.find(l => l.level === boundedLevel) || MEDICAL_LEVELS_CONFIG[0];
}
