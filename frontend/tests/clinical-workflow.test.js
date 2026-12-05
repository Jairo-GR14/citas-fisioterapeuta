import assert from 'node:assert/strict';
import test from 'node:test';
import { createServices } from '../src/di/container.js';
import { validateConsultation, validateTreatment, validateProgress } from '../src/domain/schemas/clinical.js';

const make = () => createServices({ latency: 300, sleep: async () => {} });
const login = (app, name) => app.login({ username: `${name}.demo`, password: 'Demo123!' });
const consultation = { valoracion_inicial: 'Valoración completamente ficticia.', diagnostico: 'Solo un diagnóstico de prueba.',
  informacion_atencion: 'Registro de actividades de demostración.', observaciones: '' };
const treatment = { nombre: 'Ejemplo de terapia', descripcion: 'Descripción ficticia del tratamiento.',
  objetivo: 'Objetivo ficticio de ejemplo.', fecha_inicio: '2026-12-04', fecha_fin: null, activo: true };
const progress = { movilidad: 'Movilidad simulada de prueba.', nivel_dolor: 4,
  ejercicios_realizados: 'Ejercicios ficticios de demostración.', avances: 'Evolución simulada.',
  observaciones: '', recomendaciones: 'Solo ejemplo, no una indicación real.' };
async function start(app) {
  await login(app, 'fisio');
  await app.changeAppointmentStatus({ id: 'appointment-1', expectedStatus: 'CONFIRMADA', nextStatus: 'EN_PROCESO' });
}

test('schema consulta: solo campos permitidos y texto acotado', () => {
  assert.equal(validateConsultation(consultation).valid, true);
  assert.equal(validateConsultation({ ...consultation, patientId: 'patient-2' }).valid, false);
  assert.equal(validateConsultation({ ...consultation, diagnostico: '' }).valid, false);
  assert.equal(validateConsultation({ ...consultation, observaciones: 12 }).valid, false);
});
test('schema tratamiento: fechas, activo booleano y campos obligatorios', () => {
  assert.equal(validateTreatment(treatment).valid, true);
  assert.equal(validateTreatment({ ...treatment, activo: 'true' }).valid, false);
  assert.equal(validateTreatment({ ...treatment, fecha_fin: '2026-12-03' }).valid, false);
  assert.equal(validateTreatment({ ...treatment, fecha_inicio: '2026-02-30' }).valid, false);
});
test('schema progreso: dolor entero 0–10 y límites contra inyección', () => {
  assert.equal(validateProgress(progress).valid, true);
  assert.equal(validateProgress({ ...progress, nivel_dolor: 11 }).valid, false);
  assert.equal(validateProgress({ ...progress, nivel_dolor: '4' }).valid, false);
  assert.equal(validateProgress({ ...progress, diagnostico: 'No autorizado' }).valid, false);
});
for (const role of ['admin', 'recepcion']) {
  test(`${role} no consulta expedientes, tratamientos ni progreso`, async () => {
    const app = make(); await login(app, role);
    for (const operation of [() => app.listClinicalCases(), () => app.getClinicalCase({ appointmentId: 'appointment-3' }),
      () => app.getMyClinicalProgress(), () => app.saveConsultation({ appointmentId: 'appointment-6', data: consultation }),
      () => app.saveTreatment({ consultationId: 'consultation-1', data: treatment }),
      () => app.saveProgress({ consultationId: 'consultation-1', data: progress })]) {
      await assert.rejects(operation(), (e) => e.code === 'FORBIDDEN');
    }
  });
}
test('paciente ve solo su tratamiento y progreso; no consulta notas clínicas completas', async () => {
  const app = make(); await login(app, 'paciente');
  const result = await app.getMyClinicalProgress();
  assert.equal(result.items.length, 2);
  assert.equal(result.treatments.length, 1);
  assert.ok(result.items.every((r) => r.patientId === undefined && r.diagnostico === undefined && r.observaciones === undefined));
  assert.ok(result.treatments.every((r) => r.patientId === undefined && r.revision === undefined));
  await assert.rejects(app.getClinicalCase({ appointmentId: 'appointment-3' }), (e) => e.code === 'FORBIDDEN');
  await assert.rejects(app.saveProgress({ consultationId: 'consultation-1', data: progress }), (e) => e.code === 'FORBIDDEN');
});
test('fisioterapeuta solo ve casos propios y campos clínicos explícitos', async () => {
  const app = make(); await login(app, 'fisio');
  const list = await app.listClinicalCases();
  assert.ok(list.items.length > 0);
  assert.ok(list.items.every((r) => r.physiotherapistId === 'physio-1'));
  const item = (await app.getClinicalCase({ appointmentId: 'appointment-3' })).item;
  assert.equal(item.consultation.id, 'consultation-1');
  assert.ok(item.treatments.some((x) => x.id === 'treatment-1'));
  await assert.rejects(app.getClinicalCase({ appointmentId: 'appointment-4' }), (e) => e.code === 'NOT_FOUND');
  await assert.rejects(app.saveTreatment({ consultationId: 'no-existe', data: treatment }), (e) => e.code === 'NOT_FOUND');
  await assert.rejects(app.saveProgress({ consultationId: 'no-existe', data: progress }), (e) => e.code === 'NOT_FOUND');
});
test('no se permite valoración hasta iniciar atención y solo para profesional asignado', async () => {
  const app = make(); await login(app, 'fisio');
  await assert.rejects(app.saveConsultation({ appointmentId: 'appointment-1', data: consultation }), (e) => e.code === 'CONFLICT');
  await assert.rejects(app.saveConsultation({ appointmentId: 'appointment-4', data: consultation }), (e) => e.code === 'NOT_FOUND');
  await assert.rejects(app.saveConsultation({ appointmentId: 'appointment-3', data: consultation }), (e) => e.code === 'CONFLICT');
});
test('profesional registra valoración, la edita con revisión optimista, no duplica', async () => {
  const app = make(); await start(app);
  const first = (await app.saveConsultation({ appointmentId: 'appointment-1', data: consultation })).item;
  assert.equal(first.revision, 1);
  const read = (await app.getClinicalCase({ appointmentId: 'appointment-1' })).item;
  assert.equal(read.consultation.id, first.id);
  await assert.rejects(app.saveConsultation({ appointmentId: 'appointment-1', data: consultation }), (e) => e.code === 'CONFLICT');
  const edited = (await app.saveConsultation({ appointmentId: 'appointment-1', data: { ...consultation, observaciones: 'Cambio ficticio' }, expectedRevision: 1 })).item;
  assert.equal(edited.revision, 2);
  await assert.rejects(app.saveConsultation({ appointmentId: 'appointment-1', data: consultation, expectedRevision: 1 }), (e) => e.code === 'CONFLICT');
});
test('tratamiento asociado a consulta propia, edición y versión contra escrituras obsoletas', async () => {
  const app = make(); await start(app);
  const c = (await app.saveConsultation({ appointmentId: 'appointment-1', data: consultation })).item;
  const item = (await app.saveTreatment({ consultationId: c.id, data: treatment })).item;
  assert.equal(item.patientId, 'patient-1'); assert.equal(item.revision, 1);
  const edit = (await app.saveTreatment({ consultationId: c.id, id: item.id, expectedRevision: 1, data: { ...treatment, objetivo: 'Nuevo objetivo ficticio.' } })).item;
  assert.equal(edit.revision, 2);
  await assert.rejects(app.saveTreatment({ consultationId: c.id, id: item.id, expectedRevision: 1, data: treatment }), (e) => e.code === 'CONFLICT');
  await assert.rejects(app.saveTreatment({ consultationId: 'consultation-2', id: item.id, expectedRevision: 2, data: treatment }), (e) => e.code === 'NOT_FOUND');
});
test('progreso único por consulta con edición, dolor válido y visibilidad de paciente', async () => {
  const app = make(); await start(app);
  const c = (await app.saveConsultation({ appointmentId: 'appointment-1', data: consultation })).item;
  const result = (await app.saveProgress({ consultationId: c.id, data: progress })).item;
  assert.equal(result.nivel_dolor, 4);
  await assert.rejects(app.saveProgress({ consultationId: c.id, data: progress }), (e) => e.code === 'CONFLICT');
  const updated = (await app.saveProgress({ consultationId: c.id, id: result.id, expectedRevision: 1, data: { ...progress, nivel_dolor: 2 } })).item;
  assert.equal(updated.revision, 2);
  await assert.rejects(app.saveProgress({ consultationId: c.id, id: result.id, expectedRevision: 1, data: progress }), (e) => e.code === 'CONFLICT');
  await app.logout(); await login(app, 'paciente');
  const mine = await app.getMyClinicalProgress();
  assert.ok(mine.items.some((r) => r.id === result.id && r.nivel_dolor === 2));
});
test('datos clínicos no cruzan al dashboard ni al perfil administrativo', async () => {
  const app = make(); await login(app, 'admin');
  const patient = (await app.getPatient({ id: 'patient-1' })).item;
  assert.equal(Object.hasOwn(patient, 'antecedentes_medicos'), false);
  const dashboard = await app.getDashboard();
  assert.equal(JSON.stringify(dashboard).includes('Valoración simulada'), false);
  assert.equal(JSON.stringify(dashboard).includes('Diagnóstico de prueba'), false);
});
test('sesión cerrada bloquea escrituras clínicas pendientes, sin commit', async () => {
  const resolvers = [];
  let held;
  const notified = new Promise((resolve) => { held = resolve; });
  let hold = false;
  const app = createServices({ latency: 300, sleep: () => hold ? new Promise((resolve) => {
    resolvers.push(resolve); held();
  }) : Promise.resolve() });
  await start(app);
  hold = true;
  const pending = app.saveConsultation({ appointmentId: 'appointment-1', data: consultation });
  await notified;
  const exit = app.logout();
  while (resolvers.length) resolvers.shift()();
  await assert.rejects(pending, (e) => e.code === 'UNAUTHENTICATED');
  // The logout's own artificial wait may have been queued after the first flush.
  for (let i = 0; i < 10 && !resolvers.length; i++) await Promise.resolve();
  if (resolvers.length) resolvers.shift()();
  await exit;
  hold = false;
  await login(app, 'fisio');
  assert.equal((await app.getClinicalCase({ appointmentId: 'appointment-1' })).item.consultation, null);
});
