import assert from 'node:assert/strict';
import test from 'node:test';
import { validateBookingInput, weekdayForDate, minutesFromTime, slotStartTimes } from './appointments.js';

const sample = { patientId: 'patient-1', physiotherapistId: 'physio-1', serviceId: 'service-1', date: '2026-12-07', time: '09:00' };
test('fecha de la semana y calendario real sin timezone local', () => {
  assert.equal(weekdayForDate('2026-12-07'), 1);
  assert.equal(weekdayForDate('2026-12-06'), 7);
  assert.equal(weekdayForDate('2026-02-29'), null);
  assert.equal(weekdayForDate('2028-02-29'), 2);
  assert.equal(weekdayForDate('2026-13-01'), null);
  assert.equal(minutesFromTime('24:00'), null);
});
test('reserva rechaza precio/estado/clinica inyectados, fechas pasadas y minutos arbitrarios', () => {
  assert.equal(validateBookingInput(sample).valid, true);
  for (const extra of ['status', 'estimatedCostCents', 'antecedentes_medicos', 'role']) {
    assert.equal(validateBookingInput({ ...sample, [extra]: 'value' }).valid, false);
  }
  assert.equal(validateBookingInput({ ...sample, time: '09:07' }).valid, false);
  assert.equal(validateBookingInput({ ...sample, date: '2026-12-03' }).valid, false);
  assert.equal(validateBookingInput({ ...sample, date: '2026-12-32' }).valid, false);
  assert.equal(validateBookingInput({ date: sample.date, time: '10:00' }, { reschedule: true }).valid, true);
  assert.equal(validateBookingInput(sample, { reschedule: true }).valid, false);
});
test('ventanas respetan jornadas, duracion y citas solapadas, mismo paciente y 15 min', () => {
  const schedule = [{ fisioterapeutaId: 'physio-1', activo: true, dia_semana: 1, hora_inicio: '09:00', hora_fin: '12:00' }];
  const occupied = [{ id: 'a', patientId: 'patient-2', physiotherapistId: 'physio-1', status: 'CONFIRMADA',
    date: '2026-12-07', time: '10:00', duracion_minutos: 60 }];
  const q = { schedules: schedule, appointments: occupied, patientId: 'patient-1', physiotherapistId: 'physio-1',
    date: '2026-12-07', duration: 60 };
  const times = slotStartTimes(q);
  assert.ok(times.includes('09:00'));
  assert.ok(!times.includes('09:15'));
  assert.ok(!times.includes('10:00'));
  assert.ok(!times.includes('10:45'));
  assert.ok(times.includes('11:00'));
  assert.ok(!times.includes('11:15'));
  assert.ok(slotStartTimes({ ...q, excludeId: 'a' }).includes('10:00'));
  assert.deepEqual(slotStartTimes({ ...q, date: '2026-12-08' }), []);
  assert.deepEqual(slotStartTimes({ ...q, duration: 500 }), []);
  const otherPhysio = [{ ...occupied[0], physiotherapistId: 'physio-2', patientId: 'patient-1' }];
  assert.ok(!slotStartTimes({ ...q, appointments: otherPhysio }).includes('10:00'));
  assert.ok(slotStartTimes({ ...q, appointments: [{ ...occupied[0], status: 'CANCELADA' }] }).includes('10:00'));
});
