import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { chromium } from '@playwright/test';

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const statusLabels = { passed: 'Успішний', failed: 'Невдалий', skipped: 'Пропущений' };

function escapeHtml(value) {
  return stripVTControlCharacters(String(value ?? '')).replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

async function readJson(filename) {
  try {
    return JSON.parse(await readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

function vitestTests(report) {
  return (report?.testResults ?? []).flatMap((file) => file.assertionResults.map((test) => ({
    type: /[/\\]integration[/\\]/.test(file.name) ? 'Integration' : 'Unit',
    name: test.fullName,
    status: ['passed', 'failed'].includes(test.status) ? test.status : 'skipped',
    duration: test.duration,
    errors: test.failureMessages ?? [],
    attachments: [],
  })));
}

function playwrightTests(suites) {
  const tests = [];
  for (const suite of suites) {
    tests.push(...playwrightTests(suite.suites ?? []));
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        const result = test.results.at(-1);
        const status = test.status === 'skipped' ? 'skipped' : test.status === 'unexpected' ? 'failed' : 'passed';
        tests.push({
          type: 'E2E',
          name: spec.title,
          status,
          duration: result?.duration,
          errors: (result?.errors ?? []).map((error) => error.message ?? error.stack),
          attachments: result?.attachments ?? [],
        });
      }
    }
  }
  return tests;
}

function durationLabel(duration) {
  if (duration === undefined) return '—';
  return (duration / 1000).toFixed(2) + ' с';
}

function diagnosticText(value) {
  const workspace = process.cwd().replaceAll('\\', '/');
  const workspaceUrl = pathToFileURL(process.cwd()).href;
  return String(value ?? '').split('\n').flatMap((line) => {
    if (!/^\s+at\s/.test(line)) return [line];
    const path = line.replaceAll('\\', '/');
    if (!/\/(?:src|tests)\//.test(path) || path.includes('/node_modules/')) return [];
    return [path.replaceAll(workspaceUrl, '.').replaceAll(workspace, '.')];
  }).join('\n').replace(/\n-{4,}\s*$/, '').trimEnd();
}

function attachmentLinks(directory, attachments) {
  return attachments.flatMap(({ path, name }) => {
    if (!path) return [];
    const localPath = relative(directory, resolve(path));
    const segments = localPath.split(/[/\\]/);
    if (isAbsolute(localPath) || segments[0] === '..') return [];
    const url = segments.map(encodeURIComponent).join('/');
    return `<a href="${escapeHtml(url)}">${escapeHtml(name === 'trace' ? 'Траса Playwright' : name === 'screenshot' ? 'Знімок екрана' : name)}</a>`;
  }).join(' · ');
}

function renderHtml(directory, tests, coverage, diagnostics, { startedAt, duration, vitestExitCode, playwrightExitCode }) {
  const levels = ['Unit', 'Integration', 'E2E'];
  const failures = tests.filter(({ status }) => status === 'failed');
  const executionFailed = vitestExitCode !== 0 || playwrightExitCode !== 0;
  const date = new Intl.DateTimeFormat('uk-UA', {
    dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/Kyiv',
  }).format(startedAt);

  const summaryRows = levels.map((level) => {
    const cases = tests.filter(({ type }) => type === level);
    const columns = Object.keys(statusLabels).map((status) => {
      return `<td>${cases.filter((test) => test.status === status).length}</td>`;
    }).join('');
    return `<tr><th scope="row">${level}</th>${columns}</tr>`;
  }).join('');

  const testRows = tests.map((test) => `
    <tr><td>${test.type}</td><td>${escapeHtml(test.name)}</td>
    <td class="${test.status}">${statusLabels[test.status]}</td><td>${durationLabel(test.duration)}</td></tr>`).join('');

  const failureDetails = failures.map((test) => `
    <article class="failure">
      <h3>${test.type} · ${escapeHtml(test.name)}</h3>
      ${test.errors.map((error) => `<pre>${escapeHtml(diagnosticText(error))}</pre>`).join('')}
      ${test.attachments.length ? `<p>${attachmentLinks(directory, test.attachments)}</p>` : ''}
    </article>`).join('');

  const coverageMarkup = coverage
    ? `Рядки <strong>${coverage.lines.pct}%</strong> (${coverage.lines.covered}/${coverage.lines.total}) ·
       Гілки <strong>${coverage.branches.pct}%</strong> (${coverage.branches.covered}/${coverage.branches.total})`
    : 'Дані про покриття відсутні.';

  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Звіт автоматизованого тестування</title>
<style>
  @page {
    size: A4;
    margin: 15mm;
    @bottom-right {
      content: counter(page) " / " counter(pages);
      font: 9pt Arial, sans-serif;
      color: #565e57;
    }
  }
  * { box-sizing: border-box; }
  body { font: 14px/1.45 Arial, sans-serif; margin: 0; color: #1f2d24; background: #f4f6f1; }
  main { max-width: 900px; margin: 30px auto; padding: 32px; background: white; }
  header { padding-bottom: 16px; border-bottom: 2px solid #254a35; }
  h1 { font-size: 29px; line-height: 1.15; margin: 0 0 10px; }
  h2 { font-size: 19px; margin: 24px 0 10px; break-after: avoid; }
  h3 { font-size: 14px; margin: 0 0 8px; break-after: avoid; }
  p { margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; text-align: left; font-variant-numeric: tabular-nums; }
  td, th { padding: 6px 9px; border-bottom: 1px solid #dbe2db; vertical-align: top; }
  thead { background: #edf3ed; }
  tr { break-inside: avoid; }
  .passed { color: #225531; }
  .failed { color: #8e2923; }
  .skipped { color: #565e57; }
  .failure { border: 1px solid #ead0cd; border-radius: 8px; padding: 12px; margin-block: 10px; break-inside: avoid; }
  pre { margin: 8px 0; padding: 8px; background: #f7f3f1; font-size: 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
  a { color: #225531; }
  @media print {
    body { font-size: 11px; background: white; }
    main { padding: 0; margin: 0; }
    h2 { margin-top: 18px; }
    td, th { padding: 4px 7px; }
    .failure { padding: 9px; margin-block: 7px; }
    pre { line-height: 1.25; }
  }
</style>
</head>
<body><main>
<header>
  <h1>Звіт автоматизованого тестування</h1>
  <p>Трекер завдань · ${date}</p>
  <p><strong class="${executionFailed ? 'failed' : 'passed'}">${executionFailed ? 'Перевірки не пройдено' : 'Усі перевірки пройдено'}</strong> · ${durationLabel(duration)}</p>
</header>
<section><h2>Підсумки запуску</h2>
  <table><thead><tr><th>Рівень</th><th>Успішні</th><th>Невдалі</th><th>Пропущені</th></tr></thead>
    <tbody>${summaryRows}</tbody></table>
  <p>Коди завершення команд: Vitest ${vitestExitCode}, Playwright ${playwrightExitCode}.</p>
</section>
<section><h2>Покриття модульних та інтеграційних тестів</h2><p>${coverageMarkup}</p></section>
${diagnostics.length ? `<section><h2>Помилки запуску</h2>${diagnostics.map((error) => `<pre>${escapeHtml(diagnosticText(error))}</pre>`).join('')}</section>` : ''}
${failures.length ? `<section><h2>Невдалі сценарії</h2>${failureDetails}</section>` : ''}
<section><h2>Результати сценаріїв</h2>
  <table><thead><tr><th>Рівень</th><th>Сценарій</th><th>Результат</th><th>Час</th></tr></thead>
    <tbody>${testRows}</tbody></table>
</section>
</main></body></html>`;
}

export async function writeReport(directory, run) {
  const [vitest, playwright, coverage] = await Promise.all([
    readJson(resolve(directory, 'vitest.json')),
    readJson(resolve(directory, 'playwright.json')),
    readJson(resolve(directory, 'coverage', 'coverage-summary.json')),
  ]);
  const tests = [...vitestTests(vitest), ...playwrightTests(playwright?.suites ?? [])];
  const diagnostics = (vitest?.testResults ?? [])
    .filter((file) => file.status === 'failed' && file.assertionResults.length === 0)
    .map((file) => file.message || file.name);
  diagnostics.push(...(playwright?.errors ?? []).map((error) => error.message ?? error.stack));
  if (!vitest) diagnostics.push('Vitest не записав результати. Перегляньте журнал запуску.');
  if (!playwright) diagnostics.push('Playwright не записав результати. Перегляньте журнал запуску.');

  const html = renderHtml(directory, tests, coverage?.total, diagnostics, run);
  await writeFile(resolve(directory, 'test-report.html'), html);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({ path: resolve(directory, 'test-report.pdf'), preferCSSPageSize: true, printBackground: true });
  } finally {
    await browser.close();
  }
}
