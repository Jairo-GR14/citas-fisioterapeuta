import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

async function currentRevision(page){
  const r = await api(page,'GET',`consultas/${manifest.consultationId}/progreso/`);
  expect(r.status).toBe(200);
  expect(typeof r.body.item.revision).toBe('string');
  expect(r.body.item.revision.length).toBeGreaterThan(0);
  return r.body.item.revision;
}

test('FIS-PRG-01 crear progreso válido', async ({physio:page}) => {
  const before = businessSnapshot();
  // usa consulta incompleta para POST progreso permitido
  const r = await api(page,'POST',`consultas/${manifest.incompleteConsultationId}/progreso/`, manifest.validPayloads.progress);
  expect([200,201]).toContain(r.status);
  const after = businessSnapshot();
  expect(after['progreso.Progreso'].count).toBe(before['progreso.Progreso'].count + 1);
});

test('FIS-PRG-02 editar progreso con revisión válida', async ({physio:page}) => {
  const previous = await currentRevision(page);
  const r = await api(page,'PATCH',`consultas/${manifest.consultationId}/progreso/`, {...manifest.validPayloads.progress, nivel_dolor:5, expectedRevision:previous});
  expect(r.status).toBe(200);
  const persisted = await api(page,'GET',`consultas/${manifest.consultationId}/progreso/`);
  expect(persisted.status).toBe(200);
  expect(persisted.body.item.nivel_dolor).toBe(5);
  expect(persisted.body.item.revision).not.toBe(previous);
});

test('FIS-PRG-03 dolor fuera de rango -1 rechazado', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'PATCH',`consultas/${manifest.consultationId}/progreso/`, {...manifest.validPayloads.progress, nivel_dolor:-1, expectedRevision: await currentRevision(page)});
  expect(r.status).toBe(400);
  expect(r.body.error.code).toBe('VALIDATION_ERROR');
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-PRG-04 dolor fuera de rango 11 rechazado', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'PATCH',`consultas/${manifest.consultationId}/progreso/`, {...manifest.validPayloads.progress, nivel_dolor:11, expectedRevision: await currentRevision(page)});
  expect(r.status).toBe(400);
  expect(r.body.error.code).toBe('VALIDATION_ERROR');
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-PRG-05 duplicado de progreso rechazado por consulta', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'POST',`consultas/${manifest.consultationId}/progreso/`, manifest.validPayloads.progress);
  expect(r.status).toBe(409);
  expect(r.body.error.code).toBe('CONFLICT');
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-PRG-06 revisión obsoleta/concurrencia rechazada', async ({physio:page}) => {
  const stale = await currentRevision(page);
  const first = await api(page,'PATCH',`consultas/${manifest.consultationId}/progreso/`, {...manifest.validPayloads.progress,nivel_dolor:6,expectedRevision:stale});
  expect(first.status).toBe(200);
  expect(await currentRevision(page)).not.toBe(stale);
  const before = businessSnapshot();
  const r = await api(page,'PATCH',`consultas/${manifest.consultationId}/progreso/`, {...manifest.validPayloads.progress, nivel_dolor:2, expectedRevision: stale});
  expect(r.status).toBe(409);
  expect(r.body.error.code).toBe('CONFLICT');
  expect(businessSnapshot()).toEqual(before);
});
