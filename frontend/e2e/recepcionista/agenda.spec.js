import { test, expect, api, manifest } from './fixtures.js';

async function selectBooking(page, date) {
  await expect(page.getByLabel(/^Paciente/).locator('option')).toHaveCount(3);
  await page.getByLabel(/^Paciente/).selectOption(String(manifest.patient));
  await page.getByLabel(/^Fisioterapeuta/).selectOption(String(manifest.physio));
  await page.getByLabel(/^Servicio/).selectOption(String(manifest.service));
  await page.getByLabel('Fecha', { exact: true }).fill(date);
  return page.getByLabel(/^Hora disponible/);
}

test('REC-E01 agenda diaria con detalle de la cita', async ({ recepcionista: page }) => {
  await page.goto('/agenda');
  await page.getByLabel('Consultar fecha', { exact: true }).fill(manifest.date);
  await expect(page.getByRole('button', { name: 'Mes', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const event = page.locator(`.calendar-event[href="/citas/${manifest.appointments.PROGRAMADA}"]`);
  await expect(event).toBeVisible();
  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await expect(event).toBeVisible();
  await expect(page.locator('.calendar-cell')).toHaveCount(7);
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.getByRole('row', { name: /Programada/ })).toHaveCount(1);
  await page.getByRole('button', { name: 'Día', exact: true }).click();
  await expect(page.locator('.appointments-day')).toBeVisible();
  const row = page.getByRole('row', { name: /Programada/ });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('ÁngelaQA López Prueba');
  await row.getByRole('link', { name: 'Ver detalle' }).click();
  await expect(page).toHaveURL(new RegExp(`/citas/${manifest.appointments.PROGRAMADA}$`));
  await expect(page.locator('.appointments-details')).toContainText('QA Rehabilitación');
});

test('REC-E02 disponibilidad coherente con Django', async ({ recepcionista: page }) => {
  const date = manifest.date;
  const response = await api(page, 'GET', `citas/disponibilidad/?fisioterapeuta_id=${manifest.physio}`
    + `&servicio_id=${manifest.service}&fecha=${date}`);
  expect(response.status).toBe(200);
  expect(response.body).toMatchObject({ ok: true, date, durationMinutes: 60 });
  expect(response.body.items).toContain('12:00');
  expect(response.body.items).not.toContain('10:00');
  expect(response.body.items).not.toContain('07:00');

  await page.goto('/citas/nueva');
  const times = await selectBooking(page, date);
  await expect(times.locator('option[value="12:00"]')).toHaveCount(1);
  const values = await times.locator('option').evaluateAll((options) => options.map((o) => o.value));
  expect(values).not.toContain('10:00');
  expect(values).not.toContain('07:00');
  await times.selectOption('12:00');
  await expect(page.getByRole('button', { name: 'Agendar cita', exact: true })).toBeEnabled();
});

test('REC-E03 estados administrativos visibles en el calendario', async ({ recepcionista: page }) => {
  await page.goto('/agenda');
  await page.getByRole('button', { name: 'Día', exact: true }).click();
  const response = page.waitForResponse((r) => r.url().includes('/api/v1/citas/calendario/')
    && new URL(r.url()).searchParams.get('start') === manifest.appointmentDates.CANCELADA
    && r.request().method() === 'GET');
  await page.getByLabel('Consultar fecha', { exact: true }).fill(manifest.appointmentDates.CANCELADA);
  expect((await response).status()).toBe(200);
  const row = page.getByRole('row', { name: /Cancelada/ });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('09:00');
});
