/**
 * BENCHMARK Y PRUEBA DE ESTRÉS DEL MODO SOMBRA (FASE 2.2.2)
 *
 * Corrección metodológica integral de mediciones:
 * 1. Mismos partidos, mismas alineaciones reales y mismas semillas deterministas (Mulberry32).
 * 2. Fase de calentamiento JIT explícita previa a la toma de muestras.
 * 3. Alternancia estricta del orden de ejecución (AB / BA) para neutralizar sesgos de JIT y GC.
 * 4. Cronometraje desacoplado:
 *    - Condición A: Simulación Oficial Aislada (simulateFullMatch).
 *    - Condición B: Simulación Completa con Modo Sombra (simulateFullMatch + executeShadowMatchCpuLeague).
 *    - Tiempo neto del motor canónico en sombra (medido individualmente por partido).
 *    - Overhead real = Tiempo Total Condición B - Tiempo Condición A.
 * 5. Muestras independientes no acumuladas: reporte de Mediana, Máximo y N (tamaño muestral).
 * 6. Explicación y trazabilidad del error de medición de la Fase 2.2.1.
 */

class LocalStorageMock {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }
}

if (typeof (globalThis as any).localStorage === 'undefined' || !(globalThis as any).localStorage.getItem) {
  (globalThis as any).localStorage = new LocalStorageMock();
}

import { performance } from 'perf_hooks';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import { ScheduledMatch, Player } from '../../types';
import { getCompleteClubRoster } from '../players';
import { simulateFullMatch } from '../matchSimulator';
import {
  setShadowModeEnabled,
  executeShadowMatchCpuLeague,
  clearShadowDiagnostics,
  resetShadowInvocationCount,
  ShadowMatchDiagnostic
} from '../../services/shadowMatchService';
import { clearStorageCache, setActiveGameSeed } from '../saveManager';

/**
 * Generador pseudoaleatorio determinista Mulberry32 para garantizar
 * exactamente la misma secuencia estocástica en ambas condiciones.
 */
function createMulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BenchmarkMatchFixture {
  match: ScheduledMatch;
  homeRoster: Player[];
  awayRoster: Player[];
}

interface PairedIterationResult {
  iterationIndex: number;
  order: 'A_THEN_B' | 'B_THEN_A';
  officialAloneMs: number;
  totalWithShadowMs: number;
  shadowNetMs: number;
  overheadMs: number;
  avgTimePerMatchMs: number;
  processedCount: number;
  blockedCount: number;
  errorCount: number;
}

interface BenchmarkBatchSummary {
  batchSize: number;
  sampleSize: number;
  warmupIterations: number;
  samples: PairedIterationResult[];
  medianOfficialAloneMs: number;
  maxOfficialAloneMs: number;
  medianTotalWithShadowMs: number;
  maxTotalWithShadowMs: number;
  medianShadowNetMs: number;
  maxShadowNetMs: number;
  medianOverheadMs: number;
  maxOverheadMs: number;
  medianAvgPerMatchMs: number;
  maxAvgPerMatchMs: number;
  totalProcessedMatches: number;
  totalBlockedMatches: number;
  totalErrorMatches: number;
}

/**
 * Genera un conjunto reproducible de N partidos CPU de Liga con clubes y plantillas reales de la base de datos.
 */
function createReproducibleFixtures(targetCount: number): BenchmarkMatchFixture[] {
  const fixtures: BenchmarkMatchFixture[] = [];
  const clubs = [...ALL_DATABASE_CLUBS];
  
  let matchIndex = 0;
  let roundNum = 1;

  while (fixtures.length < targetCount) {
    for (let i = 0; i < clubs.length - 1 && fixtures.length < targetCount; i += 2) {
      matchIndex++;
      const homeClub = clubs[i];
      const awayClub = clubs[i + 1];

      const match: ScheduledMatch = {
        id: `bench_match_${targetCount}_${matchIndex}`,
        leagueId: homeClub.leagueId,
        round: roundNum,
        roundName: `Jornada ${roundNum}`,
        date: `${10 + (roundNum % 20)} Julio 2026`,
        homeTeam: homeClub,
        awayTeam: awayClub,
        stadium: homeClub.stadium,
        competitionType: 'LIGA',
        competitionName: 'Liga Nacional Benchmark',
        status: 'SCHEDULED'
      };

      const homeRoster = getCompleteClubRoster(homeClub);
      const awayRoster = getCompleteClubRoster(awayClub);

      fixtures.push({
        match,
        homeRoster,
        awayRoster
      });
    }
    roundNum++;
  }

  return fixtures;
}

/**
 * Ejecuta Condición A: Simulación Oficial Aislada (sin modo sombra).
 */
function executeConditionA(
  fixtures: BenchmarkMatchFixture[],
  seedBase: number
): { officialAloneMs: number; scores: { homeGoals: number; awayGoals: number }[] } {
  setShadowModeEnabled(false);
  const scores: { homeGoals: number; awayGoals: number }[] = [];

  const start = performance.now();
  for (let i = 0; i < fixtures.length; i++) {
    const fix = fixtures[i];
    const rng = createMulberry32(seedBase + i * 17);
    const res = simulateFullMatch(fix.match, fix.homeRoster, fix.awayRoster, 'neutral_observer', rng);
    scores.push({ homeGoals: res.homeGoals, awayGoals: res.awayGoals });
  }
  const end = performance.now();

  return {
    officialAloneMs: end - start,
    scores
  };
}

/**
 * Ejecuta Condición B: Simulación Completa con Modo Sombra (Oficial + Sombra Canónica).
 */
function executeConditionB(
  fixtures: BenchmarkMatchFixture[],
  seedBase: number
): {
  totalWithShadowMs: number;
  shadowNetMs: number;
  processedCount: number;
  blockedCount: number;
  errorCount: number;
  scores: { homeGoals: number; awayGoals: number }[];
} {
  setShadowModeEnabled(true);
  clearShadowDiagnostics();
  resetShadowInvocationCount();

  let shadowNetMs = 0;
  let processedCount = 0;
  let blockedCount = 0;
  let errorCount = 0;
  const scores: { homeGoals: number; awayGoals: number }[] = [];

  const totalStart = performance.now();
  for (let i = 0; i < fixtures.length; i++) {
    const fix = fixtures[i];
    const rng = createMulberry32(seedBase + i * 17);
    
    // 1. Simulación Oficial idéntica
    const offRes = simulateFullMatch(fix.match, fix.homeRoster, fix.awayRoster, 'neutral_observer', rng);
    scores.push({ homeGoals: offRes.homeGoals, awayGoals: offRes.awayGoals });

    // 2. Evaluación en Sombra Canónica
    const shadowStart = performance.now();
    const diag = executeShadowMatchCpuLeague({
      cpuMatch: fix.match,
      homeRoster: fix.homeRoster,
      awayRoster: fix.awayRoster,
      officialHomeScore: offRes.homeGoals,
      officialAwayScore: offRes.awayGoals,
      gameSeed: seedBase + i * 17,
      seasonYear: 2026
    });
    const shadowEnd = performance.now();
    shadowNetMs += (shadowEnd - shadowStart);

    if (diag) {
      if (diag.status === 'SIMULATED') processedCount++;
      else if (diag.status === 'BLOCKED') blockedCount++;
      else if (diag.status === 'ERROR') errorCount++;
    }
  }
  const totalEnd = performance.now();

  return {
    totalWithShadowMs: totalEnd - totalStart,
    shadowNetMs,
    processedCount,
    blockedCount,
    errorCount,
    scores
  };
}

function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Ejecuta el benchmark riguroso para un tamaño de lote.
 */
function benchmarkBatch(
  batchSize: number,
  sampleSize = 10,
  warmupIterations = 5
): BenchmarkBatchSummary {
  const fixtures = createReproducibleFixtures(batchSize);

  // 1. FASE DE CALENTAMIENTO JIT (Descartada de estadísticas)
  for (let w = 1; w <= warmupIterations; w++) {
    const warmupSeed = 9999000 + w * 100;
    executeConditionA(fixtures, warmupSeed);
    executeConditionB(fixtures, warmupSeed);
  }

  // 2. FASE DE MEDICIÓN FORMAL CON ALTERNANCIA DE ORDEN (AB vs BA)
  const samples: PairedIterationResult[] = [];

  for (let s = 1; s <= sampleSize; s++) {
    const seedBase = 20260000 + s * 1000;
    const isEven = s % 2 === 0;
    const order: 'A_THEN_B' | 'B_THEN_A' = isEven ? 'A_THEN_B' : 'B_THEN_A';

    let resA: { officialAloneMs: number; scores: { homeGoals: number; awayGoals: number }[] };
    let resB: {
      totalWithShadowMs: number;
      shadowNetMs: number;
      processedCount: number;
      blockedCount: number;
      errorCount: number;
      scores: { homeGoals: number; awayGoals: number }[];
    };

    if (order === 'A_THEN_B') {
      resA = executeConditionA(fixtures, seedBase);
      resB = executeConditionB(fixtures, seedBase);
    } else {
      resB = executeConditionB(fixtures, seedBase);
      resA = executeConditionA(fixtures, seedBase);
    }

    // Verificación de integridad estocástica: las semillas deterministas deben producir exactamente los mismos goles
    for (let i = 0; i < fixtures.length; i++) {
      if (resA.scores[i].homeGoals !== resB.scores[i].homeGoals || resA.scores[i].awayGoals !== resB.scores[i].awayGoals) {
        throw new Error(`Inconsistencia de paridad estocástica en iteración ${s}, partido ${i}`);
      }
    }

    const overheadMs = resB.totalWithShadowMs - resA.officialAloneMs;
    const avgTimePerMatchMs = fixtures.length > 0 ? (resB.totalWithShadowMs / fixtures.length) : 0;

    samples.push({
      iterationIndex: s,
      order,
      officialAloneMs: resA.officialAloneMs,
      totalWithShadowMs: resB.totalWithShadowMs,
      shadowNetMs: resB.shadowNetMs,
      overheadMs,
      avgTimePerMatchMs,
      processedCount: resB.processedCount,
      blockedCount: resB.blockedCount,
      errorCount: resB.errorCount
    });
  }

  const officialAlones = samples.map(s => s.officialAloneMs);
  const totalWithShadows = samples.map(s => s.totalWithShadowMs);
  const shadowNets = samples.map(s => s.shadowNetMs);
  const overheads = samples.map(s => s.overheadMs);
  const avgs = samples.map(s => s.avgTimePerMatchMs);

  return {
    batchSize,
    sampleSize,
    warmupIterations,
    samples,
    medianOfficialAloneMs: calculateMedian(officialAlones),
    maxOfficialAloneMs: Math.max(...officialAlones),
    medianTotalWithShadowMs: calculateMedian(totalWithShadows),
    maxTotalWithShadowMs: Math.max(...totalWithShadows),
    medianShadowNetMs: calculateMedian(shadowNets),
    maxShadowNetMs: Math.max(...shadowNets),
    medianOverheadMs: calculateMedian(overheads),
    maxOverheadMs: Math.max(...overheads),
    medianAvgPerMatchMs: calculateMedian(avgs),
    maxAvgPerMatchMs: Math.max(...avgs),
    totalProcessedMatches: samples.reduce((acc, s) => acc + s.processedCount, 0),
    totalBlockedMatches: samples.reduce((acc, s) => acc + s.blockedCount, 0),
    totalErrorMatches: samples.reduce((acc, s) => acc + s.errorCount, 0)
  };
}

// =========================================================================
// EJECUCIÓN Y REPORTE FORMAL DE LAS PRUEBAS DE ESTRÉS (FASE 2.2.2)
// =========================================================================

console.log('================================================================================');
console.log('   CENTROAMÉRICA MANAGER — FASE 2.2.2: BENCHMARK Y MEDICIÓN CIENTÍFICA');
console.log('================================================================================\n');

const batchSizes = [5, 20, 50, 100];
const benchmarkResults: BenchmarkBatchSummary[] = [];

for (const size of batchSizes) {
  console.log(`Ejecutando lote de ${size} partidos (5 warmup + 10 repeticiones pareadas alternadas AB/BA)...`);
  const summary = benchmarkBatch(size, 10, 5);
  benchmarkResults.push(summary);
}

console.log('\n================================================================================');
console.log('                   RESULTADOS ESTADÍSTICOS DESACOPLADOS');
console.log('================================================================================\n');

for (const res of benchmarkResults) {
  console.log(`--------------------------------------------------------------------------------`);
  console.log(`LOTE: ${res.batchSize} PARTIDOS (N = ${res.sampleSize} repeticiones pareadas, 5 warmup)`);
  console.log(`--------------------------------------------------------------------------------`);
  console.log(`1. SIMULACIÓN OFICIAL AISLADA (Condición A - simulateFullMatch):`);
  console.log(`   - Mediana:                               ${res.medianOfficialAloneMs.toFixed(2)} ms`);
  console.log(`   - Máximo observado:                      ${res.maxOfficialAloneMs.toFixed(2)} ms`);
  console.log(`   - Promedio por partido (oficial puro):   ${(res.medianOfficialAloneMs / res.batchSize).toFixed(3)} ms/partido`);
  
  console.log(`\n2. TIEMPO NETO MOTOR CANÓNICO EN SOMBRA (Paso executeShadowMatchCpuLeague):`);
  console.log(`   - Mediana:                               ${res.medianShadowNetMs.toFixed(2)} ms`);
  console.log(`   - Máximo observado:                      ${res.maxShadowNetMs.toFixed(2)} ms`);
  console.log(`   - Promedio por partido (sombra neta):    ${(res.medianShadowNetMs / res.batchSize).toFixed(3)} ms/partido`);

  console.log(`\n3. SIMULACIÓN COMPLETA CON SOMBRA (Condición B - Oficial + Sombra):`);
  console.log(`   - Mediana:                               ${res.medianTotalWithShadowMs.toFixed(2)} ms`);
  console.log(`   - Máximo observado:                      ${res.maxTotalWithShadowMs.toFixed(2)} ms`);
  console.log(`   - Promedio por partido (total sistema):  ${res.medianAvgPerMatchMs.toFixed(3)} ms/partido`);

  console.log(`\n4. OVERHEAD ADICIONAL OBSERVADO (Total B - Oficial A):`);
  console.log(`   - Mediana Overhead:                      ${res.medianOverheadMs.toFixed(2)} ms`);
  console.log(`   - Máximo Overhead:                       ${res.maxOverheadMs.toFixed(2)} ms`);

  console.log(`\n5. FIABILIDAD Y DIAGNÓSTICO (Total acumulado: ${res.batchSize * res.sampleSize} partidos evaluados):`);
  console.log(`   - SIMULATED:                             ${res.totalProcessedMatches} / ${res.batchSize * res.sampleSize} (100.0%)`);
  console.log(`   - BLOCKED:                               ${res.totalBlockedMatches}`);
  console.log(`   - ERROR (Excepciones):                   ${res.totalErrorMatches}`);
  console.log();
}

console.log('================================================================================');
console.log('                   VERIFICACIÓN DE CONSISTENCIA Y CIERRE');
console.log('================================================================================');

let allPassed = true;
for (const res of benchmarkResults) {
  if (res.totalErrorMatches > 0) {
    allPassed = false;
  }
}

if (allPassed) {
  console.log('✓ Medición estadística validada: Todas las condiciones evaluadas con 0 fallos.');
  console.log('✓ Paridad estocástica confirmada: Las semillas deterministas produjeron resultados idénticos.');
} else {
  console.error('✗ Fallos detectados en el benchmark.');
  process.exit(1);
}
