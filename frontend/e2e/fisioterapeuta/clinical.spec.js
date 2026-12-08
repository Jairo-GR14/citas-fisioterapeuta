import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

test('FIS-CLN-01 listado atención clínica carga casos asignados', async ({physio:page}) => {
  await page.goto('/clinica');
  await expect(page).toHaveURL('/clinica');
  const r = await api(page,'GET','consultas/');
  expect(r.status).toBe(200);
  expect(Array.isArray(r.body.items)).toBeTruthy();
});

test('FIS-CLN-02 abrir caso clínico asignado', async ({physio:page}) => {
  await page.goto(`/clinica/citas/${manifest.appointments.IN_PROGRESS}`);
  await expect(page.locator('main')).toContainText(/consulta|seguimiento|valoración|tratamiento/i);
  const r = await api(page,'GET',`consultas/${manifest.consultationId}/`);
  expect(r.status).toBe(200);
  expect(String(r.body.item.id)).toBe(String(manifest.consultationId));
});

test('FIS-CLN-03 iniciar consulta válida en ventana permitida', async ({physio:page}) => {
  const id = String(manifest.appointments.START_OK);
  const initial = await api(page,'GET',`citas/${id}/`);
  expect(initial.status).toBe(200);
  expect(initial.body.item.status).toBe('CONFIRMADA');
  const before = businessSnapshot();
  const r = await api(page,'POST','consultas/',{appointmentId:id});
  expect(r.status).toBe(201);
  expect(r.body.item.appointmentId).toBe(id);
  expect(r.body.item.consultationStatus).toBe('EN_PROCESO');
  expect(r.body.item.status).toBe('EN_PROCESO');
  const persisted = await api(page,'GET',`consultas/${r.body.item.id}/`);
  expect(persisted.status).toBe(200);
  expect(persisted.body.item).toMatchObject({appointmentId:id,status:'EN_PROCESO',consultationStatus:'EN_PROCESO'});
  const appointment = await api(page,'GET',`citas/${id}/`);
  expect(appointment.status).toBe(200);
  expect(appointment.body.item.status).toBe('EN_PROCESO');
  const after = businessSnapshot();
  expect(after['consultas.Consulta'].count).toBe(before['consultas.Consulta'].count + 1);
});

test('FIS-CLN-04 iniciar consulta inválida por ventana/estado rechazada sin mutación', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST','consultas/',{appointmentId:String(manifest.appointments.FUTURE)});
  expect([400,403,409]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-CLN-05 guardar valoración clínica válida', async ({physio:page}) => {
  const r = await api(page,'PATCH',`consultas/${manifest.consultationId}/valoracion/`, manifest.validPayloads.assessment);
  expect(r.status).toBe(200);
  const detail = await api(page,'GET',`consultas/${manifest.consultationId}/`);
  expect(detail.status).toBe(200);
  expect(detail.body.item.valoracionInicial || detail.body.item.diagnostico || detail.body.item.clinicalNotesRestricted).toBeTruthy();
});

test('FIS-CLN-06 valoración parcial permitida; tipo inválido y cierre incompleto no mutan', async ({physio:page}) => {
  const id = manifest.incompleteConsultationId;
  const route = `consultas/${id}/valoracion/`;
  const partial = await api(page,'PATCH',route,{valoracion_inicial:'Valoración parcial QA'});
  expect(partial.status).toBe(200);
  const detail = await api(page,'GET',`consultas/${id}/`);
  expect(detail.status).toBe(200);
  expect(detail.body.item.valoracionInicial).toBe('Valoración parcial QA');
  expect(detail.body.item.diagnostico).toBe('');
  const before = businessSnapshot();
  const invalid = await api(page,'PATCH',route,{diagnostico:123});
  expect(invalid.status).toBe(400);
  expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  expect(businessSnapshot()).toEqual(before);
  const close = await api(page,'POST',`consultas/${id}/finalizar/`,{costoFinalCents:45025});
  expect(close.status).toBe(400);
  expect(close.body.error.code).toBe('VALIDATION_ERROR');
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-CLN-07 consulta/caso ajeno denegado', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'GET',`consultas/${manifest.foreignConsultationId}/`);
  expect([403,404]).toContain(r.status);
  expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_OTHER_PATIENT');
  expect(businessSnapshot()).toEqual(before);
});
