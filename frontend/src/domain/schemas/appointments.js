import { REFERENCE_DATE, REFERENCE_TIME } from '../dashboard.js';

export const APPOINTMENT_STATES = Object.freeze(['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO', 'FINALIZADA', 'CANCELADA']);
export const APPOINTMENT_STATUS_LABELS = Object.freeze({
  PROGRAMADA: 'Programada', CONFIRMADA: 'Confirmada', EN_PROCESO: 'En proceso',
  FINALIZADA: 'Finalizada', CANCELADA: 'Cancelada',
});
export const WORK_INTERVAL_MINUTES = 15;

export function minutesFromTime(time) {
  if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
export function timeFromMinutes(value) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}
export function weekdayForDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.getUTCDay() || 7; // Jornadas Django: lunes=1 ... domingo=7.
}
export function futureReference(date, time) {
  return `${date}T${time}` >= `${REFERENCE_DATE}T${REFERENCE_TIME}`;
}

// Fail closed: no arbitrary status, price, user identity or clinical information in appointment input.
export function validateBookingInput(data, { reschedule = false } = {}) {
  const errors = {};
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { valid: false, values: {}, errors: { _form: 'Se requiere un objeto.' } };
  const fields = reschedule ? ['date', 'time'] : ['patientId', 'physiotherapistId', 'serviceId', 'date', 'time'];
  for (const key of Object.keys(data)) if (!fields.includes(key)) errors._form = 'El formulario contiene campos no autorizados.';
  const values = {};
  for (const key of fields) {
    if (typeof data[key] !== 'string' || !data[key].trim() || data[key].trim().length > 128) errors[key] = 'Selecciona una opción válida.';
    else values[key] = data[key].trim();
  }
  if (values.date && weekdayForDate(values.date) === null) errors.date = 'Indica una fecha real en formato AAAA-MM-DD.';
  if (values.time && minutesFromTime(values.time) === null) errors.time = 'Indica una hora válida.';
  if (values.time && minutesFromTime(values.time) !== null && minutesFromTime(values.time) % WORK_INTERVAL_MINUTES !== 0) errors.time = 'El horario debe iniciar cada 15 minutos.';
  if (values.date && values.time && !errors.date && !errors.time && !futureReference(values.date, values.time)) {
    errors.date = 'El horario ya pasó respecto a la fecha de referencia de la demostración.';
  }
  return { valid: Object.keys(errors).length === 0, values, errors };
}

export function slotStartTimes({ schedules, date, duration, appointments = [], physiotherapistId, excludeId, patientId }) {
  const weekday = weekdayForDate(date);
  if (weekday === null || !Number.isInteger(duration) || duration < 1 || duration > 600) return [];
  const occupied = appointments.filter((a) => a.id !== excludeId && ['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO'].includes(a.status)
    && a.date === date && (a.physiotherapistId === physiotherapistId || (patientId && a.patientId === patientId)));
  const slots = new Set();
  for (const s of schedules) {
    if (!s.activo || s.fisioterapeutaId !== physiotherapistId || s.dia_semana !== weekday) continue;
    const start = minutesFromTime(s.hora_inicio);
    const end = minutesFromTime(s.hora_fin);
    if (start === null || end === null || start >= end) continue;
    for (let time = Math.ceil(start / WORK_INTERVAL_MINUTES) * WORK_INTERVAL_MINUTES;
      time + duration <= end; time += WORK_INTERVAL_MINUTES) {
      const label = timeFromMinutes(time);
      if (!futureReference(date, label)) continue;
      const overlaps = occupied.some((a) => {
        const bookedStart = minutesFromTime(a.time);
        if (bookedStart === null) return false;
        const bookedEnd = bookedStart + (a.duracion_minutos ?? 60);
        return time < bookedEnd && time + duration > bookedStart;
      });
      if (!overlaps) slots.add(label);
    }
  }
  return [...slots].sort();
}
