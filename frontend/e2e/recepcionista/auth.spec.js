import { test, expect, login, api } from './fixtures.js';

test('REC-A01 credenciales incorrectas rechazadas en React y Django', async ({ page }) => {
  const response = await login(page, 'qa.recep', 'QA-invalid-not-a-credential');
  expect(response.status()).toBe(401);
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await expect(page).toHaveURL('/login');
});

test('REC-A02 login real, panel de recepción y persistencia', async ({ page }) => {
  const response = await login(page);
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL('/panel/recepcionista');
  await expect(page.getByRole('heading', { name: 'Panel de Recepción', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Panel de Recepción', exact: true })).toBeVisible();
  const me = await api(page, 'GET', 'auth/me/');
  expect(me.status).toBe(200);
  expect(me.body.user).toMatchObject({ username: 'qa.recep', role: 'RECEPCIONISTA', activo: true });
});

test('REC-A03 panel y menú derivados de API real de recepción', async ({ page }) => {
  await login(page);
  const dashboard = await api(page, 'GET', 'dashboard/');
  expect(dashboard.status).toBe(200);
  expect(dashboard.body).toMatchObject({ mode: 'api', role: 'RECEPCIONISTA' });
  const nav = page.getByRole('navigation');
  for (const label of ['Mi panel', 'Pacientes', 'Fisioterapeutas', 'Servicios y precios',
    'Citas', 'Agenda diaria', 'Notificaciones']) {
    await expect(nav.getByRole('link', { name: label, exact: false })).toBeVisible();
  }
  await expect(nav.getByRole('link', { name: 'Reportes', exact: false })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Atención clínica', exact: false })).toHaveCount(0);
});

test('REC-A04 logout bloquea React y Django y persiste al recargar', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/pacientes');
  await expect(page).toHaveURL('/login');
  expect((await api(page, 'GET', 'auth/me/')).status).toBe(401);
  await page.reload();
  await expect(page).toHaveURL('/login');
});

test('REC-A05 raíz redirige al panel de recepción', async ({ page }) => {
  await login(page);
  await page.goto('/');
  await expect(page).toHaveURL('/panel/recepcionista');
});
