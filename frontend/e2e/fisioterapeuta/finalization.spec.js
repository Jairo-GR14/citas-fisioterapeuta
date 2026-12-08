import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

test('FIS-FIN-01 finalización rechazada sin requisitos clínicos completos', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`consultas/${manifest.incompleteConsultationId}/finalizar/`, {costoFinalCents:45025});
  expect([400,409]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-FIN-02 finalización válida con costo final', async ({physio:page}) => {
  const r = await api(page,'POST',`consultas/${manifest.consultationId}/finalizar/`, {costoFinalCents:45025});
  expect(r.status).toBe(200);
  const detail = await api(page,'GET',`consultas/${manifest.consultationId}/`);
  expect(detail.status).toBe(200);
  expect(detail.body.item.consultationStatus).toBe('FINALIZADA');
});

test('FIS-FIN-03 no permite cambios posteriores tras finalizar', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'PATCH',`consultas/${manifest.consultationDoneId}/valoracion/`, manifest.validPayloads.assessment);
  expect([400,403,409]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-FIN-04 costo final inválido rechazado', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`consultas/${manifest.incompleteConsultationId}/finalizar/`, {costoFinalCents:-1});
  expect([400,422]).toContain(r.status);
  expect(businessSnapshot()).toEqual(before);
});
