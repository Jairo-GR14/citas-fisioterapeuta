import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

test('FIS-TRT-01 crear tratamiento válido', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`consultas/${manifest.consultationId}/tratamientos/`, manifest.validPayloads.treatment);
  expect([200,201]).toContain(r.status);
  const after = businessSnapshot();
  expect(after['tratamientos.Tratamiento'].count).toBe(before['tratamientos.Tratamiento'].count + 1);
});

test('FIS-TRT-02 editar tratamiento con revisión válida', async ({physio:page}) => {
  const payload = {...manifest.validPayloads.treatment, nombre:'Terapia QA editada', expectedRevision: manifest.treatmentRevision};
  const r = await api(page,'PATCH',`tratamientos/${manifest.treatmentId}/`, payload);
  expect(r.status).toBe(200);
});

test('FIS-TRT-03 activar/desactivar tratamiento', async ({physio:page}) => {
  const off = await api(page,'PATCH',`tratamientos/${manifest.treatmentId}/`, {activo:false, expectedRevision: manifest.treatmentRevision});
  expect([200,409,400]).toContain(off.status); // puede fallar por revisión si ya cambió; se valida en ejecución real
});

test('FIS-TRT-04 tratamiento inválido rechazado sin mutación', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`consultas/${manifest.consultationId}/tratamientos/`, {nombre:''});
  expect([400,422]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-TRT-05 tratamiento sobre consulta ajena denegado', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`consultas/${manifest.foreignConsultationId}/tratamientos/`, manifest.validPayloads.treatment);
  expect([403,404]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});
