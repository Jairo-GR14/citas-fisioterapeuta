import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

test('FIS-REC-01 crear receta/indicación válida', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`recetas/consulta/${manifest.consultationId}/`, manifest.validPayloads.recipe);
  expect([200,201]).toContain(r.status);
  expect(businessSnapshot()['recetas.Receta'].count).toBe(before['recetas.Receta'].count + 1);
});

test('FIS-REC-02 receta inválida rechazada', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`recetas/consulta/${manifest.consultationId}/`, {indicaciones:''});
  expect([400,422]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-REC-03 historial clínico/consulta finalizada visible y sin edición peligrosa', async ({physio:page}) => {
  await page.goto(`/clinica/citas/${manifest.appointments.DONE}`);
  const r = await api(page,'GET',`consultas/${manifest.consultationDoneId}/`);
  expect(r.status).toBe(200);
  const before = businessSnapshot();
  const edit = await api(page,'PATCH',`consultas/${manifest.consultationDoneId}/valoracion/`, manifest.validPayloads.assessment);
  expect([400,403,409]).toContain(edit.status);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-REC-04 receta sobre consulta ajena denegada', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`recetas/consulta/${manifest.foreignConsultationId}/`, manifest.validPayloads.recipe);
  expect([403,404]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});
