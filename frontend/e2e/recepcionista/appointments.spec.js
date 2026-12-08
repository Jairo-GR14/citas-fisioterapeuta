import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

async function selectBooking(page, date) {
  await expect(page.getByLabel(/^Paciente/).locator('option')).toHaveCount(3);
  await page.getByLabel(/^Paciente/).selectOption(String(manifest.patient));
  await page.getByLabel(/^Fisioterapeuta/).selectOption(String(manifest.physio));
  await page.getByLabel(/^Servicio/).selectOption(String(manifest.service));
  await page.getByLabel('Fecha', { exact: true }).fill(date);
  return page.getByLabel(/^Hora disponible/);
}

test('REC-F01 listado y filtros de citas', async ({ recepcionista: page }) => {
  await page.goto('/citas');
  await expect(page.locator('.appointments-count')).toContainText('5 cita(s)');
  await expect(page.locator('tbody tr')).toHaveCount(5);

  await page.getByLabel('Fecha', { exact: true }).fill(manifest.date);
  // El label envuelve el select; su nombre accesible puede incluir las opciones.
  const stateFilter = page.locator('.appointments-filters').getByRole('combobox');
  await expect(stateFilter).toHaveCount(1);
  await stateFilter.selectOption('PROGRAMADA');
  await expect(stateFilter).toHaveValue('PROGRAMADA');
  const response = page.waitForResponse((r) => r.url().includes('/api/v1/citas/?')
    && r.url().includes('estado=PROGRAMADA') && r.request().method() === 'GET');
  await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.appointments-count')).toContainText('1 cita(s)');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.getByRole('row', { name: /Programada/ })).toBeVisible();

  await page.getByRole('button', { name: 'Limpiar', exact: true }).click();
  await expect(page.locator('.appointments-count')).toContainText('5 cita(s)');
  await expect(page.locator('tbody tr')).toHaveCount(5);
});

test('REC-F02 búsqueda de citas por paciente y servicio', async ({ recepcionista: page }) => {
  await page.goto('/citas');
  await expect(page.locator('tbody tr')).toHaveCount(5);

  for (const query of ['ÁngelaQA', 'ÁngelaQA López Prueba', 'QA Terapia base']) {
    await page.getByLabel('Buscar nombre o servicio').fill(query);
    const response = page.waitForResponse((r) => r.url().includes('/api/v1/citas/?buscar=')
      && r.request().method() === 'GET');
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    expect((await response).status()).toBe(200);
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await expect(page.getByRole('row', { name: /ÁngelaQA López Prueba/ }).first()).toBeVisible();
  }
});

test('REC-F03 detalle administrativo sin acciones clínicas', async ({ recepcionista: page }) => {
  await page.goto(`/citas/${manifest.appointments.PROGRAMADA}`);
  await expect(page.getByRole('heading', { name: 'Detalle de cita', exact: true })).toBeVisible();
  await expect(page.locator('.appointments-details')).toContainText('QA Rehabilitación');
  await expect(page.locator('.appointments-details')).toContainText('$450.25 MXN');
  await expect(page.getByText('Programada', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirmar cita', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reprogramar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancelar cita', exact: true })).toBeVisible();
  await expect(page.getByLabel('Motivo de cancelación (opcional)')).toBeVisible();
  await expect(page.getByRole('button', { name: /Iniciar atención|Finalizar atención/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Consulta y seguimiento', exact: true })).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
});

test('REC-F04 reserva, confirmación, reprogramación y cancelación', async ({ recepcionista: page }) => {
  await page.goto('/citas/nueva');
  const times = await selectBooking(page, manifest.bookingDate);
  await page.getByLabel(/^Motivo de consulta/).selectOption(String(manifest.reason));
  await expect(times.locator('option[value="12:00"]')).toHaveCount(1);
  await times.selectOption('12:00');
  const create = page.waitForResponse((r) => r.url().endsWith('/api/v1/citas/')
    && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Agendar cita', exact: true }).click();
  expect((await create).status()).toBe(201);
  await expect(page).toHaveURL(/\/citas\/\d+$/);
  const id = new URL(page.url()).pathname.split('/').pop();
  expect((await api(page, 'GET', `citas/${id}/`)).body.item).toMatchObject({ status: 'PROGRAMADA' });

  const confirm = page.waitForResponse((r) => r.url().endsWith(`/api/v1/citas/${id}/estado/`)
    && r.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Confirmar cita', exact: true }).click();
  expect((await confirm).status()).toBe(200);
  await expect(page).toHaveURL('/citas');
  // Alert de la interfaz utiliza .ui-alert, no role=alert.
  await expect(page.locator('.ui-alert').getByText('Cita actualizada: Confirmada.', { exact: true })).toBeVisible();
  expect((await api(page, 'GET', `citas/${id}/`)).body.item.status).toBe('CONFIRMADA');

  await page.goto(`/citas/${id}`);
  await expect(page.getByRole('link', { name: 'Reprogramar', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Reprogramar', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/citas/${id}/reprogramar$`));
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue(manifest.bookingDate);
  const rescheduleTimes = page.getByLabel(/^Hora disponible/);
  await expect(rescheduleTimes.locator('option[value="13:00"]')).toHaveCount(1);
  await rescheduleTimes.selectOption('13:00');
  const reschedule = page.waitForResponse((r) => r.url().endsWith(`/api/v1/citas/${id}/`)
    && r.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Guardar nueva fecha', exact: true }).click();
  expect((await reschedule).status()).toBe(200);
  await expect(page).toHaveURL(new RegExp(`/citas/${id}$`));
  expect((await api(page, 'GET', `citas/${id}/`)).body.item).toMatchObject({ status: 'PROGRAMADA', time: '13:00' });

  page.once('dialog', (dialog) => dialog.accept());
  const cancel = page.waitForResponse((r) => r.url().endsWith(`/api/v1/citas/${id}/estado/`)
    && r.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Cancelar cita', exact: true }).click();
  expect((await cancel).status()).toBe(200);
  await expect(page).toHaveURL('/citas');
  await expect(page.locator('.ui-alert').getByText('Cita actualizada: Cancelada.', { exact: true })).toBeVisible();
  expect((await api(page, 'GET', `citas/${id}/`)).body.item.status).toBe('CANCELADA');
});

test('REC-F05 reserva inválida rechazada sin efectos en el negocio', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const payload = manifest.validPayloads.appointmentCreate;
  const occupied = await api(page, 'POST', 'citas/', { ...payload, date: manifest.date, time: '10:00' });
  // CitaForm detecta el solapamiento antes del guardado (400 VALIDATION_ERROR).
  // El 409 se reserva para un conflicto durante el guardado.
  expect(occupied.status).toBe(400);
  expect(occupied.body.error.code).toBe('VALIDATION_ERROR');
  expect(businessSnapshot()).toEqual(before);
  const outside = await api(page, 'POST', 'citas/', { ...payload, time: '07:00' });
  expect(outside.status).toBe(400);
  expect(outside.body.error.code).toBe('VALIDATION_ERROR');
  expect(businessSnapshot()).toEqual(before);

  await page.goto('/citas/nueva');
  const times = await selectBooking(page, manifest.date);
  await expect(times.locator('option[value="12:00"]')).toHaveCount(1);
  const values = await times.locator('option').evaluateAll((options) => options.map((o) => o.value));
  expect(values).not.toContain('10:00');
  expect(values).not.toContain('07:00');
  expect(businessSnapshot()).toEqual(before);
});

test('REC-F06 transición clínica directa rechazada', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const id = manifest.appointments.CONFIRMADA;
  for (const estado of ['EN_PROCESO', 'FINALIZADA']) {
    const response = await api(page, 'PATCH', `citas/${id}/estado/`, { estado });
    expect(response.status, estado).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  }
  expect((await api(page, 'GET', `citas/${id}/`)).body.item.status).toBe('CONFIRMADA');
  expect(businessSnapshot()).toEqual(before);
});
