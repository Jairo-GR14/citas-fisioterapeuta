import { test as base, expect } from '@playwright/test';
import { readFileSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { python, frontend } from './paths.mjs';

export const manifest = JSON.parse(readFileSync(path.join(process.env.QA_REC_RUN_DIR, 'manifest.json'), 'utf8'));
export const PATIENT_PASSWORD = 'Ficticio-QA-2026!x';
export { expect };

export async function login(page, username = 'qa.recep', password = process.env.QA_REC_PASSWORD) {
  await page.goto('/login');
  await page.locator('[name=username]').fill(username);
  await page.locator('[name=password]').fill(password);
  const response = page.waitForResponse((r) => r.url().endsWith('/auth/login/') && r.request().method() === 'POST');
  await page.getByRole('button', { name: /Iniciar sesión|Entrar/ }).click();
  return response;
}

export async function api(page, method, route, data) {
  return page.evaluate(async ({ method, route, data }) => {
    const token = (await (await fetch('/api/v1/auth/csrf/')).json()).csrfToken;
    const r = await fetch('/api/v1/' + route, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    });
    return { status: r.status, body: await r.json() };
  }, { method, route, data });
}

export function businessSnapshot() {
  const r = spawnSync(python, ['e2e/recepcionista/snapshot.py'], { cwd: frontend, env: process.env, encoding: 'utf8' });
  if (r.status !== 0) throw Error('Oráculo de integridad QA no disponible');
  return JSON.parse(r.stdout);
}

export async function fillNamed(page, data) {
  for (const [name, value] of Object.entries(data)) await page.locator(`[name="${name}"]`).fill(value);
}

export async function newPatient(page, tag) {
  await page.goto('/pacientes/nuevo');
  await fillNamed(page, {
    nombre: `QA ${tag}`, apellidos: 'Prueba Recepción', username: `qa.${tag}`,
    email: `qa.${tag}@example.invalid`, password1: PATIENT_PASSWORD, password2: PATIENT_PASSWORD,
    telefono: '5550112233', fecha_nacimiento: '1990-05-10',
  });
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(/\/pacientes\/\d+$/);
  return new URL(page.url()).pathname;
}

export const test = base.extend({
  evidenceGuard: [async ({ page, context }, use, testInfo) => {
    const known = new Set(), tasks = new Set(), network = [], errors = [];
    const remember = (value) => {
      if (typeof value !== 'string' || !value || known.has(value)) return;
      known.add(value); appendFileSync(process.env.QA_REC_SECRETS, JSON.stringify(value) + '\n');
    };
    remember(process.env.QA_REC_PASSWORD);
    const pending = (promise) => { tasks.add(promise); promise.finally(() => tasks.delete(promise)).catch(() => {}); };
    const captureHeaders = (headers) => {
      for (const [name, value] of Object.entries(headers)) {
        if (/^(cookie|set-cookie|authorization|proxy-authorization|x-csrftoken|x-csrf-token|x-api-key)$/i.test(name)) {
          remember(value);
          if (/cookie/i.test(name)) for (const part of value.split(/[;\n]/)) {
            const pair = part.trim().match(/^(?:qa_recepcionista_session|sessionid|csrftoken)=([^;]+)/i);
            if (pair) remember(pair[1]);
          }
        }
      }
    };
    const secretsInObject = (value) => {
      if (!value || typeof value !== 'object') return;
      for (const [key, item] of Object.entries(value)) {
        if (/password|csrf.?token|access.?token|refresh.?token|authorization|api.?key|secret/i.test(key)) remember(item);
        else secretsInObject(item);
      }
    };
    const onRequest = (request) => {
      pending((async () => {
        captureHeaders(await request.allHeaders());
        try { secretsInObject(request.postDataJSON()); } catch {}
        const url = new URL(request.url());
        for (const [key, value] of url.searchParams) if (/token|password|secret|key/i.test(key)) remember(value);
      })());
    };
    const onResponse = (response) => {
      pending((async () => {
        captureHeaders(await response.allHeaders());
        if (new URL(response.url()).pathname.startsWith('/api/v1/auth/')) {
          try { secretsInObject(await response.json()); } catch {}
        }
        for (const cookie of await context.cookies()) remember(cookie.value);
      })());
      if (response.url().includes('/api/v1/')) network.push({ path: new URL(response.url()).pathname,
        method: response.request().method(), status: response.status() });
    };
    context.on('request', onRequest); context.on('response', onResponse);
    page.on('pageerror', (e) => errors.push({ type: 'pageerror', message: e.message }));
    page.on('console', (m) => { if (m.type() === 'error') errors.push({ type: 'console', message: m.text() }); });
    page.on('requestfailed', (r) => network.push({ path: new URL(r.url()).pathname, method: r.method(), failure: r.failure()?.errorText }));
    await context.tracing.start({ screenshots: false, snapshots: false, sources: false });
    const original = page.screenshot.bind(page);
    page.screenshot = async (options = {}) => {
      await Promise.allSettled([...tasks]);
      const visible = await page.locator('body').innerText();
      if ([...known].some((s) => s.length >= 8 && visible.includes(s))) throw Error('Captura en cuarentena: secreto visible');
      const image = await original({ ...options, mask: [page.locator('input, textarea, [data-qa-sensitive]'), ...(options.mask ?? [])] });
      appendFileSync(process.env.QA_REC_SCREENSHOTS, JSON.stringify({
        sha256: createHash('sha256').update(image).digest('hex'),
        policy: 'masked-inputs-no-visible-known-secrets', testId: testInfo.testId }) + '\n');
      return image;
    };
    try { await use(); } finally {
      await Promise.allSettled([...tasks]);
      for (const cookie of await context.cookies()) remember(cookie.value);
      if (testInfo.status !== testInfo.expectedStatus) {
        const screenshot = testInfo.outputPath('failure-masked.png');
        try {
          await page.screenshot({ path: screenshot, fullPage: true });
          await testInfo.attach('failure-masked', { path: screenshot, contentType: 'image/png' });
        } catch {}
        const trace = testInfo.outputPath('trace.zip');
        await context.tracing.stop({ path: trace });
        await testInfo.attach('trace-actions', { path: trace, contentType: 'application/zip' });
      } else await context.tracing.stop();
      context.off('request', onRequest); context.off('response', onResponse);
      while (tasks.size) await Promise.allSettled([...tasks]);
      page.screenshot = original;
      await testInfo.attach('api-sanitized', { body: JSON.stringify(network, null, 2), contentType: 'application/json' });
      await testInfo.attach('browser-errors', { body: JSON.stringify(errors, null, 2), contentType: 'application/json' });
    }
  }, { auto: true }],

  recepcionista: async ({ page, evidenceGuard }, use) => {
    expect((await login(page)).status()).toBe(200);
    await expect(page).toHaveURL('/panel/recepcionista');
    await use(page);
  },
});
