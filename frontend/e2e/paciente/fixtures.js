import { expect } from '@playwright/test';

export const USERNAME = 'qa.paciente';
export const PASSWORD = process.env.QA_PACIENTE_PASSWORD;
export const FRONTEND = process.env.QA_PACIENTE_BASE_URL || 'http://localhost:5173';

export async function login(page) {
  if (!PASSWORD) throw new Error('Falta QA_PACIENTE_PASSWORD en el entorno.');
  await page.goto('/login');
  await page.locator('input[name="username"]').fill(USERNAME);
  await page.locator('input[name="password"]').fill(PASSWORD);
  const responsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/auth/login/' && response.request().method() === 'POST'
  );
  await page.locator('button[type="submit"]').click();
  const response = await responsePromise;
  expect(response.status(), 'Django debe aceptar el login de QA').toBe(200);
  await expect(page).toHaveURL(/\/panel\/paciente\/?$/);
  const me = await api(page, '/api/v1/auth/me/');
  expect(me.status).toBe(200);
  expect(me.body?.user?.username).toBe(USERNAME);
  expect(me.body?.user?.role).toBe('PACIENTE');
  expect(String(me.body?.user?.id)).toBe('1');
  expect(String(me.body?.user?.patientId)).toBe('1');
}

export async function api(page, route, method = 'GET', payload, options = {}) {
  return page.evaluate(async ({ route, method, payload, csrf }) => {
    const headers = {};
    if (method !== 'GET' && csrf) {
      const tokenResponse = await fetch('/api/v1/auth/csrf/', {
        credentials: 'same-origin', cache: 'no-store',
      });
      const tokenBody = await tokenResponse.json();
      if (!tokenResponse.ok || typeof tokenBody?.csrfToken !== 'string' || !tokenBody.csrfToken) {
        return { status: tokenResponse.status, body: tokenBody, csrfUnavailable: true };
      }
      headers['X-CSRFToken'] = tokenBody.csrfToken;
      headers['Content-Type'] = 'application/json';
    } else if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(route, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
    const raw = await response.text();
    let body;
    try { body = raw ? JSON.parse(raw) : null; } catch { body = { raw }; }
    return { status: response.status, body, raw };
  }, { route, method, payload, csrf: options.csrf !== false });
}

export async function selectLabeled(page, scope, labelPrefix, value) {
  const labels = page.locator(`${scope} label`);
  const label = labels.filter({ hasText: new RegExp(`^\\s*${escapeRegExp(labelPrefix)}`) }).first();
  await expect(label, `No se encontró la etiqueta ${labelPrefix}`).toBeVisible();
  const control = label.locator('select, input').first();
  if (await control.getAttribute('type') === 'date') await control.fill(value);
  else await control.selectOption(value);
}

export function expectSafeError(result, statuses, codes) {
  expect(statuses).toContain(result.status);
  expect(result.body?.error?.code).toBeTruthy();
  expect(codes).toContain(result.body.error.code);
  expect(Object.keys(result.body || {})).toEqual(['error']);
  expect(JSON.stringify(result.body)).not.toMatch(/qa\.paciente\.otro|Paciente QA B|QA_PRIV_|Domicilio ficticio QA B|Contacto ficticio QA B/);
}

export function noPrivateMarkers(value) {
  expect(JSON.stringify(value)).not.toContain('QA_PRIV_');
  expect(JSON.stringify(value)).not.toContain('Domicilio ficticio QA B');
  expect(JSON.stringify(value)).not.toContain('qa.paciente.otro');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
