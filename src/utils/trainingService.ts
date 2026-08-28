export interface TrainingLevelConfig {
  level: number;
  name: string;
  description: string;
  youthQuality: number;
  maxStaff: number;
  upkeepCostUSD: number;
  upgradeCostUSD: number;
  image: string;
}

export const TRAINING_LEVELS_CONFIG: TrainingLevelConfig[] = [
  {
    level: 1,
    name: 'Cancha Rústica de Tierra',
    description: 'Instalaciones comunales básicas con una cancha de tierra para el desarrollo inicial.',
    youthQuality: 14,
    maxStaff: 4,
    upkeepCostUSD: 1500,
    upgradeCostUSD: 2800000,
    image: '/training/lvl1.jpg'
  },
  {
    level: 2,
    name: 'Canchas de Entrenamiento Básicas',
    description: 'Dos canchas de césped natural bien mantenidas para mejorar la técnica y resistencia.',
    youthQuality: 24,
    maxStaff: 6,
    upkeepCostUSD: 4500,
    upgradeCostUSD: 6500000,
    image: '/training/lvl2.jpg'
  },
  {
    level: 3,
    name: 'Complejo Deportivo Regional',
    description: 'Múltiples canchas de entrenamiento con mejores instalaciones para análisis táctico.',
    youthQuality: 34,
    maxStaff: 8,
    upkeepCostUSD: 10000,
    upgradeCostUSD: 14000000,
    image: '/training/lvl3.jpg'
  },
  {
    level: 4,
    name: 'Centro de Alto Rendimiento',
    description: 'Infraestructura profesional avanzada con gimnasio, oficinas y canchas de alta tecnología.',
    youthQuality: 44,
    maxStaff: 10,
    upkeepCostUSD: 18000,
    upgradeCostUSD: 26000000,
    image: '/training/lvl4.jpg'
  },
  {
    level: 5,
    name: 'Ciudad Deportiva de Élite Mundial',
    description: 'El pináculo del desarrollo deportivo, con instalaciones de élite, residencias y lo último en innovación.',
    youthQuality: 60,
    maxStaff: 14,
    upkeepCostUSD: 35000,
    upgradeCostUSD: 45000000,
    image: '/training/lvl5.jpg'
  }
];

export function getTrainingLevelConfig(level: number): TrainingLevelConfig {
  const boundedLevel = Math.max(1, Math.min(5, level));
  return TRAINING_LEVELS_CONFIG.find(l => l.level === boundedLevel) || TRAINING_LEVELS_CONFIG[0];
}
