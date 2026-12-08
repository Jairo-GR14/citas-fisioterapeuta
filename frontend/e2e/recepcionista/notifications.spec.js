import { test, expect, api, manifest, login } from './fixtures.js';

test('REC-G01 contador, lectura individual y persistencia', async ({ recepcionista: page }) => {
  await page.goto('/notificaciones');
  await expect(page.getByRole('heading', { name: 'Sin leer: 2', exact: true })).toBeVisible();
  await expect(page.locator('.completion-records li')).toHaveCount(2);
  await expect(page.locator('main')).toContainText('QA Aviso recepción uno');
  await expect(page.locator('main')).toContainText('QA Aviso recepción dos');
  await expect(page.locator('main')).not.toContainText('QA AJENA');

  const listed = await api(page, 'GET', 'notificaciones/');
  expect(listed.status).toBe(200);
  expect(listed.body.unreadCount).toBe(2);
  const target = listed.body.items.find((item) => !item.leida);
  const row = page.locator('.completion-records li').filter({ hasText: target.titulo });
  const read = page.waitForResponse((r) => r.url().endsWith(`/api/v1/notificaciones/${target.id}/leer/`)
    && r.request().method() === 'POST');
  await row.getByRole('button', { name: 'Marcar como leída', exact: true }).click();
  expect((await read).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Sin leer: 1', exact: true })).toBeVisible();
  await expect(row).toContainText('Leída');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sin leer: 1', exact: true })).toBeVisible();
  await expect(page.locator('.completion-records li').filter({ hasText: target.titulo })).toContainText('Leída');
  const persisted = await api(page, 'GET', 'notificaciones/');
  expect(persisted.status).toBe(200);
  expect(persisted.body.unreadCount).toBe(1);
  expect(persisted.body.items.find((item) => item.id === target.id)?.leida).toBe(true);
});

test('REC-G02 aislamiento de avisos y lectura masiva', async ({ recepcionista: page }) => {
  await page.goto('/notificaciones');
  // La base se reinicia por módulo, no por caso: G01 puede haber leído un aviso.
  const initial = await api(page, 'GET', 'notificaciones/');
  expect(initial.status).toBe(200);
  expect(initial.body.items).toHaveLength(2);
  expect(initial.body.items.map((item) => item.titulo).sort()).toEqual(
    ['QA Aviso recepción uno', 'QA Aviso recepción dos'].sort());
  expect(initial.body.unreadCount).toBeGreaterThan(0);
  expect(initial.body.unreadCount).toBe(initial.body.items.filter((item) => !item.leida).length);
  await expect(page.getByRole('heading', { name: `Sin leer: ${initial.body.unreadCount}`, exact: true })).toBeVisible();

  // El endpoint valida primero un objeto JSON; sin cuerpo devuelve 400 antes del control de propietario.
  const foreign = await api(page, 'POST', `notificaciones/${manifest.foreignNotification}/leer/`, {});
  expect(foreign.status).toBe(404);
  expect(foreign.body.error.code).toBe('NOT_FOUND');

  const markAll = page.waitForResponse((r) => r.url().endsWith('/api/v1/notificaciones/leer-todas/')
    && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Marcar todas como leídas', exact: true }).click();
  expect((await markAll).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Sin leer: 0', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marcar todas como leídas', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sin leer: 0', exact: true })).toBeVisible();
  await expect(page.locator('main')).not.toContainText('QA AJENA');
  const persisted = await api(page, 'GET', 'notificaciones/');
  expect(persisted.status).toBe(200);
  expect(persisted.body.unreadCount).toBe(0);
  expect(persisted.body.items).toHaveLength(2);
  expect(persisted.body.items.every((item) => item.leida)).toBe(true);

  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL('/login');
  expect((await login(page, 'qa.recep.other')).status()).toBe(200);
  await page.goto('/notificaciones');
  await expect(page.getByRole('heading', { name: 'Sin leer: 1', exact: true })).toBeVisible();
  await expect(page.locator('main')).toContainText('QA AJENA');
  await expect(page.locator('main')).not.toContainText('QA Aviso recepción');
  const other = await api(page, 'GET', 'notificaciones/');
  expect(other.status).toBe(200);
  expect(other.body.unreadCount).toBe(1);
  expect(other.body.items).toHaveLength(1);
  expect(other.body.items[0]).toMatchObject({ titulo: 'QA AJENA', leida: false });
});
