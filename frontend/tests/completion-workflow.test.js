import assert from 'node:assert/strict';
import test from 'node:test';
import { createServices } from '../src/di/container.js';
import { validateIndication, validateRating } from '../src/domain/schemas/completion.js';
import { COMPLETION_ROUTES, completionLinksForSession, routeTitle, routeAccess } from '../src/features/navigation/routes.js';

const creds = (role) => ({ username: `${role}.demo`, password: 'Demo123!' });
const fresh = () => createServices({ latency: 300, sleep: async () => {} });
const note = { tipo: 'INDICACION', titulo: 'Prueba de demostración', contenido: 'Ejercicios ficticios registrados para prueba.', recomendaciones: '', proxima_revision: null };
const rating = { puntuacion: 4, comentario: 'Atención ficticia de ejemplo.' };
for (const role of ['admin', 'recepcion', 'fisio', 'paciente']) {
  test(`complementos: sesión y notificaciones limitadas al rol ${role}`, async () => {
    const app = fresh(); await app.login(creds(role));
    const notices = (await app.listMyNotifications()).items;
    assert.ok(notices.length);
    assert.ok(notices.every((n) => !Object.hasOwn(n, 'diagnostico') && !Object.hasOwn(n, 'password')));
    if (role === 'fisio') assert.ok(!notices.some((n) => n.appointmentId === 'appointment-4'));
    if (role === 'paciente') assert.ok(!notices.some((n) => n.appointmentId === 'appointment-2'));
  });
}
test('acceso clínico: únicamente el profesional asignado puede guardar indicación', async () => {
  const app = fresh(); await app.login(creds('fisio'));
  await assert.rejects(app.saveIndication({ appointmentId: 'appointment-4', data: note }), (e) => e.code === 'NOT_FOUND');
  await assert.rejects(app.saveIndication({ appointmentId: 'appointment-1', data: note }), (e) => e.code === 'CONFLICT');
  await app.changeAppointmentStatus({ id: 'appointment-1', expectedStatus: 'CONFIRMADA', nextStatus: 'EN_PROCESO' });
  await assert.rejects(app.saveIndication({ appointmentId: 'appointment-1', data: note }), (e) => e.code === 'CONFLICT');
  await app.saveConsultation({ appointmentId: 'appointment-1', expectedRevision: null, data: {
    valoracion_inicial: 'Evaluación ficticia completa', diagnostico: 'Diagnóstico de prueba', informacion_atencion: 'Atención ficticia en proceso', observaciones: '' } });
  const saved = (await app.saveIndication({ appointmentId: 'appointment-1', data: note })).item;
  assert.equal(saved.tipo, 'INDICACION'); assert.equal(saved.revision, 1);
  assert.equal((await app.listCaseIndications({ appointmentId: 'appointment-1' })).items.length, 1);
  await assert.rejects(app.saveIndication({ appointmentId: 'appointment-1', id: saved.id, expectedRevision: 99, data: note }), (e) => e.code === 'CONFLICT');
  const edited = (await app.saveIndication({ appointmentId: 'appointment-1', id: saved.id, expectedRevision: 1,
    data: { ...note, tipo: 'RECETA', contenido: 'Receta ficticia redactada por el fisioterapeuta.' } })).item;
  assert.equal(edited.revision, 2);
  await app.logout(); await app.login(creds('paciente'));
  const received = (await app.getMyIndications()).items;
  assert.equal(received.length, 1); assert.equal(received[0].tipo, 'RECETA');
  assert.equal(Object.hasOwn(received[0], 'revision'), false);
  await assert.rejects(app.saveIndication({ appointmentId: 'appointment-1', data: note }), (e) => e.code === 'FORBIDDEN');
});
test('usuarios administrativos y recepción no acceden a indicaciones clínicas', async () => {
  for (const role of ['admin', 'recepcion']) {
    const app = fresh(); await app.login(creds(role));
    await assert.rejects(app.listCaseIndications({ appointmentId: 'appointment-1' }), (e) => e.code === 'FORBIDDEN');
    await assert.rejects(app.getMyIndications(), (e) => e.code === 'FORBIDDEN');
    await assert.rejects(app.saveIndication({ appointmentId: 'appointment-1', data: note }), (e) => e.code === 'FORBIDDEN');
  }
});
test('validación de textos y prevención de atributos inyectados', () => {
  assert.equal(validateIndication(note).valid, true);
  assert.equal(validateIndication({ ...note, patientId: 'patient-2' }).valid, false);
  assert.equal(validateIndication({ ...note, contenido: '' }).valid, false);
  assert.equal(validateIndication({ ...note, proxima_revision: '2026-02-30' }).valid, false);
  assert.equal(validateRating({ ...rating, puntuacion: 7 }).valid, false);
  assert.equal(validateRating({ ...rating, appointmentId: 'appointment-2' }).valid, false);
});
test('calificación solo de citas propias finalizadas; una sola por atención', async () => {
  const app = fresh(); await app.login(creds('paciente'));
  const list = await app.listMyRatings(); assert.ok(list.items.some((r) => r.appointmentId === 'appointment-3'));
  await assert.rejects(app.saveRating({ appointmentId: 'appointment-2', data: rating }), (e) => e.code === 'NOT_FOUND');
  await assert.rejects(app.saveRating({ appointmentId: 'appointment-1', data: rating }), (e) => e.code === 'CONFLICT');
  const saved = (await app.saveRating({ appointmentId: 'appointment-3', data: rating })).item;
  assert.equal(saved.puntuacion, 4);
  await assert.rejects(app.saveRating({ appointmentId: 'appointment-3', data: rating }), (e) => e.code === 'CONFLICT');
  assert.equal((await app.listMyRatings()).items.find((r) => r.appointmentId === 'appointment-3').calificacion.puntuacion, 4);
  await app.logout(); await app.login(creds('admin'));
  const report = (await app.getBasicReport()).item;
  assert.equal(report.ratingsCount, 1); assert.equal(report.averageRating, 4);
  assert.ok(report.totalEstimatedCompletedCents > 0);
  assert.ok(!Object.hasOwn(report, 'consultations'));
});
test('reportes bloqueados por rol y por sesión anónima', async () => {
  const app = fresh();
  await assert.rejects(app.getBasicReport(), (e) => e.code === 'UNAUTHENTICATED');
  await app.login(creds('recepcion'));
  await assert.rejects(app.getBasicReport(), (e) => e.code === 'FORBIDDEN');
  await app.logout(); await app.login(creds('fisio'));
  await assert.rejects(app.getBasicReport(), (e) => e.code === 'FORBIDDEN');
  await app.logout(); await app.login(creds('paciente'));
  await assert.rejects(app.getBasicReport(), (e) => e.code === 'FORBIDDEN');
});
test('cambios no persisten tras crear un contenedor mock nuevo', async () => {
  const a = fresh(); await a.login(creds('paciente'));
  await a.saveRating({ appointmentId: 'appointment-3', data: rating });
  const b = fresh(); await b.login(creds('paciente'));
  assert.equal((await b.listMyRatings()).items.find((r) => r.appointmentId === 'appointment-3').calificacion, null);
});
test('escritura pendiente cancelada al cerrar sesión', async () => {
  const holds = []; let entered;
  const onWrite = new Promise((resolve) => { entered = resolve; });
  let hold = false;
  const app = createServices({ latency: 300, sleep: () => hold ? new Promise((resolve) => { holds.push(resolve); entered(); }) : Promise.resolve() });
  await app.login(creds('paciente')); hold = true;
  const pending = app.saveRating({ appointmentId: 'appointment-3', data: rating });
  await onWrite;
  const release = holds.shift();
  const logout = app.logout();
  release(); await assert.rejects(pending, (e) => e.code === 'UNAUTHENTICATED');
  for (let i = 0; i < 10 && !holds.length; i++) await Promise.resolve();
  if (holds.length) holds.shift()();
  await logout;
});
test('cinco rutas nuevas con permisos; sin colisiones de rutas', () => {
  assert.equal(COMPLETION_ROUTES.length, 5);
  assert.equal(new Set(COMPLETION_ROUTES.map((r) => r.path)).size, 5);
  assert.equal(routeTitle('/mis-indicaciones'), 'Mis indicaciones');
  assert.equal(routeTitle('/indicaciones/citas/appointment-1'), 'Indicaciones y recetas');
  assert.equal(routeAccess({ session: { user: { role: 'ADMINISTRADOR' } }, loading: false,
    roles: COMPLETION_ROUTES[0].roles }), '/acceso-denegado');
  assert.equal(completionLinksForSession({ user: { role: 'PACIENTE' } }).some((l) => l.to === '/mis-calificaciones'), true);
  assert.equal(completionLinksForSession({ user: { role: 'RECEPCIONISTA' } }).some((l) => l.to === '/reportes'), false);
});
