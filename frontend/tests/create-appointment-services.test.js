import assert from 'node:assert/strict';
import test from 'node:test';
import { createServices } from '../src/di/container.js';

const credentials = (role) => ({ username: `${role}.demo`, password: 'Demo123!' });
const make = () => createServices({ latency: 300, sleep: async () => {} });
const next = { patientId: 'patient-2', physiotherapistId: 'physio-1', serviceId: 'service-2', date: '2026-12-07', time: '09:00' };

for (const role of ['admin', 'recepcion', 'fisio', 'paciente']) {
  test(`${role}: lista muestra solo los registros autorizados`, async () => {
    const app = make(); await app.login(credentials(role));
    const data = (await app.listAppointments()).items;
    assert.ok(data.length > 0);
    if (role === 'fisio') assert.ok(data.every((a) => a.physiotherapistId === 'physio-1'));
    if (role === 'paciente') assert.ok(data.every((a) => a.patientId === 'patient-1'));
    assert.ok(data.every((a) => !Object.hasOwn(a, 'antecedentes_medicos')));
    if (role !== 'paciente') assert.ok(!data.some((a) => Object.hasOwn(a, 'password')));
  });
}
test('admin puede reservar, el dashboard ve los cambios; reload en DI restaura los datos mock', async () => {
  const app = make(); await app.login(credentials('admin'));
  const before = (await app.listAppointments()).items.length;
  const slots = await app.getAvailableSlots({ patientId: 'patient-2', physiotherapistId: 'physio-1', serviceId: 'service-2', date: '2026-12-07' });
  assert.ok(slots.items.includes('09:00'));
  const created = (await app.createAppointment({ data: next })).item;
  assert.equal(created.status, 'PROGRAMADA');
  assert.equal(created.estimatedCostCents, 35000);
  assert.equal((await app.listAppointments()).items.length, before + 1);
  assert.equal((await app.getAppointment({ id: created.id })).item.id, created.id);
  const duplicate = app.createAppointment({ data: next });
  await assert.rejects(duplicate, (e) => e.code === 'CONFLICT');
  const overlappingPatient = app.createAppointment({ data: { ...next, physiotherapistId: 'physio-2', time: '09:15' } });
  await assert.rejects(overlappingPatient, (e) => e.code === 'CONFLICT');
  const confirmed = (await app.changeAppointmentStatus({ id: created.id, expectedStatus: 'PROGRAMADA', nextStatus: 'CONFIRMADA' })).item;
  assert.equal(confirmed.status, 'CONFIRMADA');
  await assert.rejects(app.changeAppointmentStatus({ id: created.id, expectedStatus: 'PROGRAMADA', nextStatus: 'CANCELADA' }), (e) => e.code === 'CONFLICT');
  const moved = (await app.rescheduleAppointment({ id: created.id, data: { date: '2026-12-07', time: '11:00' } })).item;
  assert.equal(moved.status, 'PROGRAMADA');
  assert.equal(moved.time, '11:00');
  assert.equal((await app.getDashboard()).metrics?.length >= 0, true);
  const reloaded = make(); await reloaded.login(credentials('admin'));
  assert.equal((await reloaded.listAppointments()).items.length, before);
});
test('paciente solo reserva para sÃ­, no puede ver ni modificar otra cita', async () => {
  const app = make(); await app.login(credentials('paciente'));
  await assert.rejects(app.createAppointment({ data: next }), (e) => e.code === 'FORBIDDEN');
  await assert.rejects(app.getAppointment({ id: 'appointment-2' }), (e) => e.code === 'NOT_FOUND');
  await assert.rejects(app.getAvailableSlots({ ...next, patientId: 'patient-2' }), (e) => e.code === 'FORBIDDEN');
  const own = (await app.createAppointment({ data: { ...next, patientId: 'patient-1' } })).item;
  assert.equal(own.patientId, 'patient-1');
  await assert.rejects(app.changeAppointmentStatus({ id: own.id, expectedStatus: 'PROGRAMADA', nextStatus: 'CONFIRMADA' }), (e) => e.code === 'FORBIDDEN');
  const cancelled = await app.changeAppointmentStatus({ id: own.id, expectedStatus: 'PROGRAMADA', nextStatus: 'CANCELADA' });
  assert.equal(cancelled.item.status, 'CANCELADA');
});
test('recepciÃ³n confirma o cancela, sin iniciar la atenciÃ³n', async () => {
  const app = make(); await app.login(credentials('recepcion'));
  await assert.rejects(app.changeAppointmentStatus({ id: 'appointment-1', expectedStatus: 'CONFIRMADA', nextStatus: 'EN_PROCESO' }), (e) => e.code === 'FORBIDDEN');
  const cancelled = await app.changeAppointmentStatus({ id: 'appointment-2', expectedStatus: 'PROGRAMADA', nextStatus: 'CANCELADA' });
  assert.equal(cancelled.item.status, 'CANCELADA');
  await assert.rejects(app.createAppointment({ data: { ...next, status: 'CONFIRMADA' } }), (e) => e.code === 'VALIDATION_ERROR');
});
test('fisioterapeuta solo puede iniciar/finalizar citas propias; nunca crear', async () => {
  const app = make(); await app.login(credentials('fisio'));
  await assert.rejects(app.createAppointment({ data: next }), (e) => e.code === 'FORBIDDEN');
  await assert.rejects(app.getAppointment({ id: 'appointment-4' }), (e) => e.code === 'NOT_FOUND');
  const started = await app.changeAppointmentStatus({ id: 'appointment-1', expectedStatus: 'CONFIRMADA', nextStatus: 'EN_PROCESO' });
  assert.equal(started.item.status, 'EN_PROCESO');
  const finished = await app.changeAppointmentStatus({ id: 'appointment-1', expectedStatus: 'EN_PROCESO', nextStatus: 'FINALIZADA' });
  assert.equal(finished.item.status, 'FINALIZADA');
  await assert.rejects(app.changeAppointmentStatus({ id: 'appointment-1', expectedStatus: 'FINALIZADA', nextStatus: 'PROGRAMADA' }), (e) => e.code === 'FORBIDDEN');
});
test('logout invalida writes pendientes sin commit', async () => {
  const pendingResolves = [];
  let entered;
  const waitForWrite = new Promise((resolve) => { entered = resolve; });
  let hold = false;
  const app = createServices({ latency: 300, sleep: () => !hold ? Promise.resolve()
    : new Promise((resolve) => { pendingResolves.push(resolve); entered(); }) });
  await app.login(credentials('admin'));
  hold = true;
  const pending = app.createAppointment({ data: next });
  await waitForWrite;
  const releaseWrite = pendingResolves.shift();
  const logout = app.logout();
  releaseWrite();
  await assert.rejects(pending, (e) => e.code === 'UNAUTHENTICATED');
  // Finish the artificial delayed logout too, avoiding dangling operations.
  for (let i = 0; i < 10 && !pendingResolves.length; i++) await Promise.resolve();
  assert.equal(pendingResolves.length, 1);
  pendingResolves.shift()();
  await logout;
});
test('no se puede reservar fuera de jornada ni sobre ventana ocupada', async () => {
  const app = make(); await app.login(credentials('admin'));
  await assert.rejects(app.createAppointment({ data: { ...next, date: '2026-12-08' } }), (e) => e.code === 'CONFLICT');
  await assert.rejects(app.createAppointment({ data: { ...next, date: '2026-12-05', time: '10:00' } }), (e) => e.code === 'CONFLICT');
  await assert.rejects(app.createAppointment({ data: { ...next, time: '09:10' } }), (e) => e.code === 'VALIDATION_ERROR');
  await assert.rejects(app.createAppointment({ data: { ...next, serviceId: 'service-5' } }), (e) => e.code === 'CONFLICT');
});

