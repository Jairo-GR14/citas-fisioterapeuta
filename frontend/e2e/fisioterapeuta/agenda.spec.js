import { test, expect, api, manifest } from './fixtures.js';

test('FIS-AGD-01 dashboard fisioterapeuta carga métricas propias', async ({physio:page}) => {
  const dash = await api(page,'GET','dashboard/');
  expect(dash.status).toBe(200);
  expect(dash.body.role).toBe('FISIOTERAPEUTA');
  await expect(page.locator('.dashboard-metric').first()).toBeVisible();
  await page.screenshot({path:test.info().outputPath('dashboard-fisio.png'),fullPage:true});
});

test('FIS-AGD-02 agenda diaria muestra citas propias', async ({physio:page}) => {
  await page.goto('/agenda');
  await expect(page).toHaveURL('/agenda');
  await expect(page.locator('main')).toContainText(/agenda|cita/i);
  const list = await api(page,'GET','citas/?fecha=' + manifest.today);
  expect(list.status).toBe(200);
});

test('FIS-AGD-03 detalle cita propia visible', async ({physio:page}) => {
  const id = manifest.appointments.IN_PROGRESS;
  await page.goto(`/citas/${id}`);
  await expect(page.locator('main')).toContainText(/detalle|cita|estado/i);
  const r = await api(page,'GET',`citas/${id}/`);
  expect(r.status).toBe(200);
  expect(String(r.body.item.id)).toBe(String(id));
});

test('FIS-AGD-04 cita ajena no expone datos y queda denegada', async ({physio:page}) => {
  const r = await api(page,'GET',`citas/${manifest.foreignAppointmentId}/`);
  expect([403,404]).toContain(r.status);
  expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_OTHER_PATIENT');
});

test('FIS-AGD-05 listado pacientes relacionados no expone ajeno sensible', async ({physio:page}) => {
  await page.goto('/pacientes');
  const r = await api(page,'GET','pacientes/');
  expect(r.status).toBe(200);
  const text = JSON.stringify(r.body);
  expect(text).not.toContain('QA_PRIVATE_OTHER_PATIENT');
});
