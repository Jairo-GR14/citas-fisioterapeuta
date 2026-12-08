// Solo consume ejecuciones registradas de UNA corrida. No descubre ni mezcla historiales.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { root, frontend, python, qaDocs, registryArg, validateRegistry, writeJSON, readJSON } from './paths.mjs';
import { summarize } from '../admin/counts.mjs';

const registryFile = registryArg(), registry = validateRegistry(registryFile);
const out = path.join(qaDocs, 'evidencias', 'recepcionista', registry.id);
mkdirSync(out, { recursive: true });
if (existsSync(path.join(out, 'resumen.json'))) {
  const previous = path.join(out, 'consolidation-history', new Date().toISOString().replace(/[:.]/g, '-'));
  mkdirSync(previous, { recursive: true });
  for (const name of ['resumen.json', 'audit.json', 'corrida.json'])
    if (existsSync(path.join(out, name))) cpSync(path.join(out, name), path.join(previous, name));
}
const events = [];
for (const run of registry.runs) {
  const source = path.join(run.directory, 'export-sanitized');
  if (!run.sanitized && !existsSync(source) && run.status === 'completed') {
    const recovery = spawnSync(python, ['e2e/recepcionista/sanitize_trace.py', '--export-run', run.directory],
      { cwd: frontend, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    registry.infrastructureHistory ??= [];
    registry.infrastructureHistory.push({ module: run.module, type: 'evidence-export-retry',
      previousErrors: [...run.infrastructureErrors], recovered: recovery.status === 0, time: new Date().toISOString() });
    if (recovery.status === 0) {
      run.sanitized = true;
      run.infrastructureErrors = run.infrastructureErrors.filter((e) => e !== 'Saneamiento/exportación fallido; evidencia en cuarentena');
    }
    writeJSON(registryFile, registry);
  }
  if (!run.sanitized || !existsSync(path.join(source, 'sanitization.json'))) {
    run.infrastructureErrors.push('Sin evidencia saneada: publicación bloqueada');
    const metadata = path.join(run.directory, 'private', 'events.jsonl');
    if (existsSync(metadata)) for (const line of readFileSync(metadata, 'utf8').split('\n').filter(Boolean)) {
      try {
        const e = JSON.parse(line);
        if (['testBegin', 'testEnd'].includes(e.type) && registry.plan.some((p) => p.id === e.id))
          events.push({ type: e.type, id: e.id, module: run.module, retry: Number.isInteger(e.retry) ? e.retry : 0,
            ...(['passed', 'failed', 'timedOut', 'skipped', 'interrupted'].includes(e.status) ? { status: e.status } : {}) });
      } catch {}
    }
    continue;
  }
  const destination = path.join(out, run.module);
  if (!existsSync(destination)) cpSync(source, destination, { recursive: true, errorOnExist: true });
  const eventFile = path.join(source, 'events.jsonl');
  if (existsSync(eventFile)) {
    for (const line of readFileSync(eventFile, 'utf8').split('\n').filter(Boolean)) {
      const event = JSON.parse(line);
      if (event.type === 'infrastructureError') run.infrastructureErrors.push(event.message);
      events.push({ ...event, module: run.module });
    }
  }
}
const summary = { schema: 2, campaignId: registry.id, reference: registry.reference, createdAt: registry.createdAt,
  scope: registry.scope, ...summarize(registry.plan, registry.runs, events) };
const inventoryFile = path.join(registry.directory, 'inventory', 'private', 'selected.json');
summary.planningComplete = existsSync(inventoryFile)
  && JSON.stringify(readJSON(inventoryFile).map((t) => t.id)) === JSON.stringify(registry.plan.map((t) => t.id))
  && registry.plan.length > 0;
if (!summary.planningComplete) {
  summary.planned = null; summary.notExecuted = null; summary.blocked = null;
  summary.infrastructureErrors.push('Inventario obligatorio no verificable: cobertura pendiente desconocida');
}
summary.infrastructureErrors.push(...registry.infrastructureErrors);
if (registry.status !== 'completed') summary.infrastructureErrors.push('Registro de corrida no finalizado');
if (summary.infrastructureErrors.length) summary.verdict = 'NO APROBADO';
const computedVerdict = summary.verdict;
summary.verdict = 'NO APROBADO'; summary.evidenceAudit = 'pending';
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
function publish() {
  writeJSON(path.join(out, 'resumen.json'), summary);
  writeJSON(path.join(out, 'corrida.json'), { id: registry.id, reference: registry.reference, scope: registry.scope,
    plan: registry.plan, runs: registry.runs.map((r) => ({ module: r.module, status: r.status, exitCode: r.exitCode,
      selectedIds: r.selectedIds, sanitized: r.sanitized, blockedReason: r.blockedReason })),
    infrastructureHistory: (registry.infrastructureHistory ?? []).map((e) => ({
      module: e.module, type: e.type, recovered: e.recovered, time: e.time })) });
  writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="es"><meta charset="utf-8"><title>QA recepcionista</title>
<style>body{font:16px system-ui;max-width:1200px;margin:30px auto}td,th{border:1px solid #ddd;padding:8px;text-align:left}table{border-collapse:collapse}</style>
<h1>Recepcionista: ${summary.verdict}</h1><p>Corrida ${esc(registry.id)} · commit ${esc(registry.reference)}</p>
<p>Planificados ${summary.planned}; ejecutados ${summary.executed}; aprobados ${summary.passed}; fallidos ${summary.failed};
omitidos ${summary.skipped}; bloqueados ${summary.blocked}; interrumpidos ${summary.interrupted}; no ejecutados ${summary.notExecuted}.
Intentos ${summary.attempts}; reintentos ${summary.retries}; flaky ${summary.flaky}. Auditoría: ${summary.evidenceAudit}.</p>
<h2>Reportes originales saneados</h2><ul>${registry.runs.filter((r) => r.sanitized).map((r) => `<li><a href="${r.module}/html/index.html">${r.module}</a></li>`).join('')}</ul>
<h2>Casos obligatorios</h2><table><tr><th>Caso</th><th>Estado</th><th>Intentos</th></tr>${summary.cases.map((c) => `<tr><td>${esc(c.title)}</td><td>${c.status}</td><td>${c.attempts.length}</td></tr>`).join('')}</table></html>`);
}
function audit() {
  const result = spawnSync(python, ['e2e/recepcionista/audit_artifacts.py', '--registry', registryFile, '--seal'],
    { cwd: frontend, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  process.stdout.write(result.stdout ?? '');
  return result.status === 0;
}
publish();
if (audit()) { summary.evidenceAudit = 'passed'; summary.verdict = computedVerdict; }
else { summary.evidenceAudit = 'failed'; summary.infrastructureErrors.push('Auditoría de evidencia fallida'); }
publish();
if (!audit()) {
  summary.evidenceAudit = 'failed'; summary.verdict = 'NO APROBADO';
  publish(); audit();
}
const relative = path.relative(qaDocs, out).replaceAll('\\', '/');
writeJSON(path.join(qaDocs, 'evidencias', 'recepcionista', 'latest.json'), { campaignId: registry.id, path: relative,
  verdict: summary.verdict, evidenceAudit: summary.evidenceAudit });
writeFileSync(path.join(qaDocs, 'MATRIZ_QA_RECEPCIONISTA.md'), `# Matriz QA recepcionista — corrida ${registry.id}

Referencia ${registry.reference}. [HTML](${relative}/index.html), [JSON](${relative}/resumen.json).
Dictamen automático: **${summary.verdict}**. Auditoría: ${summary.evidenceAudit}.
Planificados ${summary.planned}; ejecutados ${summary.executed}; PASS ${summary.passed}; FAIL ${summary.failed};
omitidos ${summary.skipped}; bloqueados ${summary.blocked}; interrumpidos ${summary.interrupted}; no ejecutados ${summary.notExecuted}.
Intentos ${summary.attempts}; reintentos ${summary.retries}. Los intentos se conservan dentro de cada caso en el JSON.

| Caso | Resultado | Intentos |
|---|---|---|
${summary.cases.map((c) => `| ${c.title.replaceAll('|', '/')} | ${c.status} | ${c.attempts.length} |`).join('\n')}
`);
console.log(JSON.stringify({ campaignId: summary.campaignId, verdict: summary.verdict, planned: summary.planned,
  executed: summary.executed, passed: summary.passed, failed: summary.failed, skipped: summary.skipped, blocked: summary.blocked,
  interrupted: summary.interrupted, notExecuted: summary.notExecuted, attempts: summary.attempts, retries: summary.retries,
  evidenceAudit: summary.evidenceAudit, report: path.join(out, 'index.html') }, null, 2));
process.exitCode = summary.verdict === 'APROBADO' ? 0 : 1;
