import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeReport } from './test-report.js';

const startedAt = new Date();
const reports = resolve('reports');
await mkdir(reports, { recursive: true });
const stamp = startedAt.toISOString().replace(/[:.]/g, '-');
const directory = await mkdtemp(resolve(reports, stamp + '-'));
const env = { ...process.env, TEST_REPORT_DIR: directory };

function run(entrypoint, args) {
  const result = spawnSync(process.execPath, [fileURLToPath(entrypoint), ...args], { env, stdio: 'inherit' });
  if (result.error) {
    console.error(result.error.message);
  }
  return result.status ?? 1;
}

const vitest = new URL('vitest.mjs', import.meta.resolve('vitest/package.json'));
const playwright = import.meta.resolve('@playwright/test/cli');
const vitestExitCode = run(vitest, [
  'run', '--coverage.enabled', '--reporter=default', '--reporter=json',
  '--outputFile=' + resolve(directory, 'vitest.json'),
]);
const playwrightExitCode = run(playwright, ['test']);
const duration = Date.now() - startedAt.getTime();

try {
  await writeReport(directory, { startedAt, duration, vitestExitCode, playwrightExitCode });
  console.log('HTML і PDF звіти: ' + directory);
  process.exitCode = vitestExitCode || playwrightExitCode;
} catch (error) {
  console.error('Помилка генерації звіту:', error);
  process.exitCode = vitestExitCode || playwrightExitCode || 1;
}
