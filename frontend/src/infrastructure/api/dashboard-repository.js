import { AppError } from '../../domain/errors.js';
import { isId } from './salazar-dto.js';

const metricIds = {
  ADMINISTRADOR: ['total_pacientes', 'total_fisioterapeutas', 'citas_hoy', 'ingreso_estimado'],
  RECEPCIONISTA: ['citas_hoy', 'total_pacientes', 'citas_pendientes'],
  FISIOTERAPEUTA: ['citas_hoy', 'pacientes_atendidos', 'citas_pendientes'],
  PACIENTE: ['citas_pendientes', 'citas_completadas'],
};
const states = ['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO', 'FINALIZADA', 'CANCELADA'];
const bad = () => { throw new AppError('BAD_RESPONSE', 'Django no devolvió un panel válido.'); };
const text = value => typeof value === 'string' && value.trim() ? value : bad();
const id = value => isId(value) ? String(value) : bad();
const number = value => Number.isSafeInteger(value) && value >= 0 ? value : bad();
const date = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) bad();
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === value ? value : bad();
};
const time = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : bad();

function appointment(row, user) {
  if (!row || !states.includes(row.status)) bad();
  const item = { id: id(row.id), patientId: id(row.patientId), patientName: text(row.patientName),
    physiotherapistId: id(row.physiotherapistId), physiotherapistName: text(row.physiotherapistName),
    serviceName: text(row.serviceName), date: date(row.date), time: time(row.time), status: row.status,
    estimatedCostCents: number(row.estimatedCostCents) };
  if ((user.role === 'PACIENTE' && item.patientId !== String(user.patientId)) ||
      (user.role === 'FISIOTERAPEUTA' && item.physiotherapistId !== String(user.physiotherapistId))) bad();
  return item;
}

export function createDashboardRepository(transport) {
  return Object.freeze({
    async getRealSnapshot(user) {
      const payload = await transport.request('/dashboard/');
      const expected = metricIds[user.role];
      if (!Object.hasOwn(metricIds, user.role) || payload?.role !== user.role || payload?.mode !== 'api' ||
          id(payload?.userId) !== String(user.id) || !Array.isArray(payload.metrics) ||
          payload.metrics.length !== expected.length || !Array.isArray(payload.appointments)) bad();
      const metrics = payload.metrics.map((metric, index) => {
        if (metric?.id !== expected[index] || metric.format !== (metric.id === 'ingreso_estimado' ? 'currency' : 'number')) bad();
        return { id: metric.id, label: text(metric.label), format: metric.format,
          value: number(metric.value), helperText: text(metric.helperText) };
      });
      return { mode: 'api', role: user.role, referenceDate: date(payload.referenceDate), referenceTime: time(payload.referenceTime),
        metrics, appointments: payload.appointments.map(row => appointment(row, user)),
        nextAppointment: payload.nextAppointment === null ? null : appointment(payload.nextAppointment, user), scenario: 'default' };
    },
  });
}
