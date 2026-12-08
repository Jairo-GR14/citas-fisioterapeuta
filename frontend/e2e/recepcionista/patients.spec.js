import { test, expect, api, manifest, newPatient, businessSnapshot } from './fixtures.js';

for (const [field, query] of [
  ['nombre', 'ÁngelaQA'], ['apellidos', 'López Prueba'], ['nombre completo', 'ÁngelaQA López Prueba'],
  ['usuario', 'qa.patient'], ['correo', 'qa.patient@example.invalid'], ['teléfono', '5550101234'],
]) {
  test(`REC-C01 búsqueda de paciente por ${field}`, async ({ recepcionista: page }) => {
    await page.goto('/pacientes');
    await page.getByLabel('Buscar pacientes', { exact: true }).fill(query);
    const response = page.waitForResponse((r) => r.url().includes('/api/v1/pacientes/?buscar=')
      && r.request().method() === 'GET');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    expect((await response).status()).toBe(200);
    await expect(page.getByRole('row', { name: /ÁngelaQA López Prueba/ })).toBeVisible();
  });
}

test('REC-C02 alta, detalle, edición y persistencia del paciente', async ({ recepcionista: page }) => {
  const url = await newPatient(page, 'recepcioncrud');
  await expect(page.getByRole('heading', { name: 'QA recepcioncrud Prueba Recepción', exact: true })).toBeVisible();
  await page.goto(`${url}/editar`);
  await page.locator('[name=telefono]').fill('5550998877');
  const response = page.waitForResponse((r) => r.url().includes(`/api/v1/pacientes/${url.split('/').pop()}/`)
    && r.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page).toHaveURL(url);
  await page.reload();
  await expect(page.locator('.masters-details')).toContainText('5550998877');
  const stored = await api(page, 'GET', url.slice(1) + '/');
  expect(stored.status).toBe(200);
  expect(stored.body.item).toMatchObject({ telefono: '5550998877', activo: true });
  await expect(page.getByRole('link', { name: 'Editar datos', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Desactivar paciente', exact: true })).toHaveCount(0);
});

test('REC-C03 recepción no puede desactivar pacientes', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  await page.goto(`/pacientes/${manifest.patient}`);
  await expect(page.getByRole('heading', { name: 'Detalle de paciente', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Desactivar paciente', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Desactivar paciente/ })).toHaveCount(0);

  await page.goto(`/pacientes/${manifest.patient}/desactivar`);
  await expect(page).toHaveURL('/acceso-denegado');
  await expect(page.getByRole('heading', { name: 'Acceso denegado', exact: true })).toBeVisible();

  const denied = await api(page, 'PATCH', `pacientes/${manifest.patient}/estado/`, { activo: false });
  expect(denied.status).toBe(403);
  expect(denied.body.error.code).toBe('FORBIDDEN');
  expect((await api(page, 'GET', `pacientes/${manifest.patient}/`)).body.item.activo).toBe(true);
  expect(businessSnapshot()).toEqual(before);
});

test('REC-C04 alta duplicada rechazada sin crear cuenta', async ({ recepcionista: page }) => {
  const before = (await api(page, 'GET', 'pacientes/')).body.items.length;
  await page.goto('/pacientes/nuevo');
  await page.locator('[name=nombre]').fill('QA Duplicado');
  await page.locator('[name=apellidos]').fill('Prueba Recepción');
  await page.locator('[name=username]').fill('qa.patient');
  await page.locator('[name=email]').fill('qa.patient@example.invalid');
  await page.locator('[name=password1]').fill('Ficticio-QA-2026!x');
  await page.locator('[name=password2]').fill('Ficticio-QA-2026!x');
  const response = page.waitForResponse((r) => r.url().endsWith('/api/v1/pacientes/') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  expect((await response).status()).toBe(409);
  await expect(page.getByRole('alert').filter({ hasText: 'No se pudo guardar' })).toBeVisible();
  expect((await api(page, 'GET', 'pacientes/')).body.items.length).toBe(before);
  await expect(page).toHaveURL('/pacientes/nuevo');
});

test('REC-C05 ficha de paciente sin expediente clínico', async ({ recepcionista: page }) => {
  await page.goto(`/pacientes/${manifest.patient}`);
  await expect(page.locator('.masters-details')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
  await expect(page.locator('main')).not.toContainText('Antecedentes médicos');
  const detail = await api(page, 'GET', `pacientes/${manifest.patient}/`);
  expect(detail.status).toBe(200);
  expect(JSON.stringify(detail.body)).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
  expect(detail.body.item).not.toHaveProperty('antecedentes_medicos');
  const listing = await api(page, 'GET', 'pacientes/');
  expect(JSON.stringify(listing.body)).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
});
