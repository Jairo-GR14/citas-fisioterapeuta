import { test, expect, api, manifest } from './fixtures.js';

test('REC-D01 fisioterapeutas de solo lectura y contacto oculto en la interfaz', async ({ recepcionista: page }) => {
  await page.goto('/fisioterapeutas');
  await page.getByLabel('Buscar fisioterapeutas', { exact: true }).fill('ElenaQA');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  const row = page.getByRole('row', { name: /ElenaQA Profesional/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Rehabilitación ficticia');
  await expect(row).toContainText('QA-123');

  await row.getByRole('link', { name: /Ver detalle/ }).click();
  await expect(page.getByRole('heading', { name: 'Detalle de fisioterapeuta', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'ElenaQA Profesional', exact: true })).toBeVisible();
  await expect(page.locator('.masters-details')).toContainText('Rehabilitación ficticia');
  await expect(page.locator('.masters-details')).toContainText('QA-123');
  await expect(page.getByRole('link', { name: 'Editar datos', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Desactivar profesional/ })).toHaveCount(0);

  // Contrato efectivo: la interfaz oculta el contacto al rol de recepción.
  await expect(page.locator('main')).not.toContainText('qa.physio@example.invalid');
  await expect(page.locator('main')).not.toContainText('5550101234');

  // La API sí entrega el contacto: divergencia documentada como incidencia, no corregida.
  const detail = await api(page, 'GET', `fisioterapeutas/${manifest.physio}/`);
  expect(detail.status).toBe(200);
  expect(detail.body.item.contacto).toMatchObject({ email: 'qa.physio@example.invalid', telefono: '5550101234' });
});

test('REC-D02 servicios de solo lectura con precio y duración', async ({ recepcionista: page }) => {
  await page.goto('/servicios');
  await page.getByLabel('Buscar servicios', { exact: true }).fill('QA Terapia base');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  const row = page.getByRole('row', { name: /QA Terapia base/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText('$450.25 MXN');
  await expect(row).toContainText('60 minutos');

  await row.getByRole('link', { name: /Ver detalle/ }).click();
  await expect(page.getByRole('heading', { name: 'Detalle de servicio', exact: true })).toBeVisible();
  await expect(page.locator('.masters-details')).toContainText('$450.25 MXN');
  await expect(page.locator('.masters-details')).toContainText('60 minutos');
  await expect(page.getByRole('link', { name: 'Editar datos', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Desactivar servicio/ })).toHaveCount(0);

  const detail = await api(page, 'GET', `servicios/${manifest.service}/`);
  expect(detail.status).toBe(200);
  expect(detail.body.item).toMatchObject({ precioBaseCents: 45025, duracion_minutos: 60, activo: true });
});

test('REC-D03 jornadas del fisioterapeuta de solo lectura', async ({ recepcionista: page }) => {
  await page.goto(`/fisioterapeutas/${manifest.physio}/horarios`);
  await expect(page.getByRole('heading', { name: 'Horarios del fisioterapeuta', exact: true })).toBeVisible();
  const region = page.getByRole('region', { name: 'Horarios activos' });
  await expect(region).toBeVisible();
  await expect(region.locator('tbody tr')).toHaveCount(7);
  for (const day of ['Lunes', 'Miércoles', 'Sábado', 'Domingo']) {
    await expect(region.getByRole('row', { name: new RegExp(day) })).toContainText('08:00');
  }
  await expect(page.locator('table thead th', { hasText: 'Acciones' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Registrar horario', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Registrar horario/ })).toHaveCount(0);
});

test('REC-D04 listados de catálogo sin enlaces de alta para recepción', async ({ recepcionista: page }) => {
  for (const [route, forbidden] of [
    ['/fisioterapeutas', 'Registrar fisioterapeuta'],
    ['/servicios', 'Registrar servicio'],
  ]) {
    await page.goto(route);
    await expect(page.locator('main table')).toBeVisible();
    await expect(page.getByRole('link', { name: forbidden, exact: true })).toHaveCount(0);
  }
});
