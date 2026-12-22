import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const suites = [
  // 14 suites existentes en src/utils/__tests__/
  'src/utils/__tests__/blockedMatchLifecycle.test.ts',
  'src/utils/__tests__/blockedMatchPersistence.test.ts',
  'src/utils/__tests__/cacheKeyAndHistoricalIntegrity.test.ts',
  'src/utils/__tests__/canonicalCpuLeagueIntegration.test.ts',
  'src/utils/__tests__/canonicalMatchEngine.test.ts',
  'src/utils/__tests__/canonicalRealIntegrationVerification.test.ts',
  'src/utils/__tests__/canonicalSeasonFunctionalTest.test.ts',
  'src/utils/__tests__/canonicalStandingsBlocked.test.ts',
  'src/utils/__tests__/matchLineupAdapter.test.ts',
  'src/utils/__tests__/players.test.ts',
  'src/utils/__tests__/scheduleCacheAndIntegrityAudit.test.ts',
  'src/utils/__tests__/shadowMatchEngine.test.ts',
  'src/utils/__tests__/shadowPilotPhase25.test.ts',
  'src/utils/__tests__/uiMatchStatusDisplay.test.ts',
  'src/utils/__tests__/shadowStressBenchmark.ts',
  // Suites raíz reparadas y vigentes
  'test_schedule.ts',
  'test_stats.ts',
  'test_stats_isolation.ts',
  // Nuevas suites de Etapa 1
  'src/utils/__tests__/saveManagerIsolation.test.ts',
  'src/utils/__tests__/liguillaFinalAndSeasonTransition.test.ts',
  // Fase 3 — StorageAdapter
  'src/utils/__tests__/storageAdapterFase3.test.ts',
  // Fase 4B — PlayerStats cache/batching & fast roster clone
  'src/utils/__tests__/playerStatsBatchingFase4B.test.ts',
  // Paso 1 — Unificación de Motores (Propuesta 1A)
  'src/utils/__tests__/unifiedMatchEngine.test.ts'
];

const tsxBin = path.join(rootDir, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');

let passed = 0;
let failed = 0;
const failures = [];

console.log(`Ejecutando ${suites.length} suites de pruebas...\n`);

for (const suite of suites) {
  const start = Date.now();
  const res = spawnSync(tsxBin, [suite], {
    cwd: rootDir,
    stdio: 'pipe',
    encoding: 'utf8',
    timeout: 900_000
  });
  const elapsedMs = Date.now() - start;

  if (res.status === 0) {
    passed++;
    console.log(`  PASS  ${suite} (${elapsedMs} ms)`);
  } else {
    failed++;
    failures.push({ suite, status: res.status, stdout: res.stdout, stderr: res.stderr });
    console.error(`  FAIL  ${suite} (exit=${res.status}, ${elapsedMs} ms)`);
  }
}

console.log(`\nResumen: ${passed}/${suites.length} suites pasaron, ${failed} fallaron.`);

if (failed > 0) {
  console.error('\nDetalles de fallos:');
  for (const f of failures) {
    console.error(`\n--- ${f.suite} (exit=${f.status}) ---`);
    if (f.stdout) console.error(f.stdout.slice(-1500));
    if (f.stderr) console.error(f.stderr.slice(-1500));
  }
  process.exit(1);
}

process.exit(0);
