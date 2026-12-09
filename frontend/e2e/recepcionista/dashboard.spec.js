import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

test('REC-B01 métricas reales y agenda del día', async ({ recepcionista: page }) => {
  const dashboard = await api(page, 'GET', 'dashboard/');
  expect(dashboard.status).toBe(200);
  expect(dashboard.body).toMatchObject({ mode: 'api', role: 'RECEPCIONISTA' });
  const metrics = Object.fromEntries(dashboard.body.metrics.map((m) => [m.id, m.value]));
  expect(metrics).toMatchObject(manifest.dashboard);

  const card = (label) => page.locator('.dashboard-metric').filter({ hasText: label });
  await expect(card('Citas de hoy').locator('.dashboard-metric-value')).toHaveText('1');
  await expect(card('Pacientes').locator('.dashboard-metric-value')).toHaveText('2');
  await expect(card('Citas pendientes').locator('.dashboard-metric-value')).toHaveText('2');

  // La sección y el contenedor desplazable comparten nombre accesible.
  const agenda = page.locator('.dashboard-table-scroll').getByRole('table');
  await expect(agenda).toBeVisible();
  await expect(agenda.getByRole('row', { name: /En proceso/ })).toHaveCount(1);
  await expect(agenda).toContainText('ÁngelaQA López Prueba');
  await expect(agenda).not.toContainText('Cancelada');
  expect(dashboard.body.appointments).toHaveLength(1);
  expect(dashboard.body.appointments[0]).toMatchObject({ status: 'EN_PROCESO', date: manifest.today });
});

test('REC-B02 accesos del rol de recepción', async ({ recepcionista: page }) => {
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  for (const label of ['Pacientes', 'Fisioterapeutas', 'Servicios y precios', 'Citas', 'Agenda', 'Notificaciones']) {
    await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await expect(nav.getByRole('link', { name: 'Usuarios y roles', exact: true })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Reportes', exact: true })).toHaveCount(0);
  await expect(page.locator('section[aria-labelledby="dashboard-modules-title"]')).toHaveCount(0);
});

test('REC-B03 actualización del panel sin datos clínicos', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const response = page.waitForResponse((r) => r.url().endsWith('/api/v1/dashboard/') && r.request().method() === 'GET');
  await page.getByRole('button', { name: 'Actualizar panel', exact: true }).click();
  expect((await response).status()).toBe(200);
  const dashboard = await api(page, 'GET', 'dashboard/');
  expect(dashboard.status).toBe(200);
  const payload = JSON.stringify(dashboard.body);
  expect(payload).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
  for (const key of ['diagnostico', 'valoracion_inicial', 'observaciones', 'antecedentes_medicos']) {
    expect(payload).not.toContain(key);
  }
  await expect(page.locator('main')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
  expect(businessSnapshot()).toEqual(before);
});
