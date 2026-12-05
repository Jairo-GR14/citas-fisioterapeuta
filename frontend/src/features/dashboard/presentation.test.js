import test from 'node:test';
import assert from 'node:assert/strict';
import { appointmentStates, dashboardVariants, formatCurrency, formatLocalDate, formatMetric } from './presentation.js';

test('four independent role variants keep source-specific agendas and modules', () => {
  assert.deepEqual(Object.keys(dashboardVariants).sort(), ['ADMINISTRADOR', 'FISIOTERAPEUTA', 'PACIENTE', 'RECEPCIONISTA']);
  assert.equal(new Set(Object.values(dashboardVariants).map((value) => value.title)).size, 4);
  assert.equal(dashboardVariants.ADMINISTRADOR.agendaTitle, 'Citas recientes');
  assert.equal(dashboardVariants.FISIOTERAPEUTA.agendaTitle, 'Mis citas del día');
  assert.equal(dashboardVariants.PACIENTE.agendaTitle, 'Mis próximas citas');
  assert.ok(dashboardVariants.RECEPCIONISTA.modules.includes('Registrar paciente'));
});

test('integer cents become MXN, without rounding to whole pesos', () => {
  assert.match(formatCurrency(35000), /350\.00/);
  assert.match(formatCurrency(40125), /401\.25/);
  assert.match(formatMetric({ format: 'currency', value: 40125 }), /401\.25.*MXN/);
  assert.equal(formatMetric({ format: 'number', value: 5 }), '5');
  assert.match(formatCurrency(0), /0\.00/);
});

test('calendar date formatting preserves local fixed date, including DST boundaries', () => {
  assert.equal(formatLocalDate('2026-12-04'), '04/12/2026');
  assert.equal(formatLocalDate('2026-03-08'), '08/03/2026');
  assert.equal(formatLocalDate('2026-01-01'), '01/01/2026');
});

test('all five appointment states have explicit non-color labels', () => {
  assert.deepEqual(Object.keys(appointmentStates), ['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO', 'FINALIZADA', 'CANCELADA']);
  for (const state of Object.values(appointmentStates)) {
    assert.ok(state.label.length > 0);
    assert.ok(state.tone.length > 0);
  }
});
