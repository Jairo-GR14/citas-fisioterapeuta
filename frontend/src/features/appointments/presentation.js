import { REFERENCE_DATE, REFERENCE_TIME } from '../../domain/dashboard.js';
import { APPOINTMENT_STATUS_LABELS, minutesFromTime, weekdayForDate } from '../../domain/schemas/appointments.js';

export const CLINIC_ZONE = 'America/Mexico_City'; // config/settings.py
export const CANCELLATION_REASONS = Object.freeze({
  cambio_horario: 'Cambio de horario',
  problemas_personales: 'Problemas personales',
  ya_no_necesita: 'Ya no necesito la cita',
  otro: 'Otro',
});
const manager = (role) => ['ADMINISTRADOR', 'RECEPCIONISTA'].includes(role);
export const canBook = (role) => manager(role) || role === 'PACIENTE';
export const validReasonId = (id) => typeof id === 'string' && /^[0-9]{1,18}$/.test(id) && /[1-9]/.test(id);

const clinicClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: CLINIC_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function appointmentClock(api, instant = new Date()) {
  if (!api) return { date: REFERENCE_DATE, time: REFERENCE_TIME };
  const p = Object.fromEntries(clinicClock.formatToParts(instant).map(({ type, value }) => [type, value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function futureSlot(date, time, api, instant) {
  if (weekdayForDate(date) === null || minutesFromTime(time) === null) return false;
  const now = appointmentClock(api, instant);
  const start = `${date}T${time}`;
  const current = `${now.date}T${now.time}`;
  return api ? start > current : start >= current;
}

export function actionsFor(row, user, api, instant) {
  const ownPatient = user.role === 'PACIENTE' && !!user.patientId && String(row.patientId) === String(user.patientId);
  const ownTherapist = user.role === 'FISIOTERAPEUTA' && !!user.physiotherapistId && String(row.physiotherapistId) === String(user.physiotherapistId);
  const future = futureSlot(row.date, row.time, api, instant);
  const active = ['PROGRAMADA', 'CONFIRMADA'].includes(row.status);
  return {
    // La API valida el nuevo turno, no exige que el anterior siga en el futuro.
    manage: (manager(user.role) || ownPatient) && active && (api || future),
    confirm: manager(user.role) && row.status === 'PROGRAMADA' && future,
    // cita_estado aplica ROLES_AGENDAR antes de evaluar la transición.
    start: !api && ownTherapist && row.status === 'CONFIRMADA',
    finish: !api && ownTherapist && row.status === 'EN_PROCESO',
  };
}

export function calendarRow({ id, start, end, extendedProps: props }) {
  // El endpoint combina fecha/hora de la clínica sin offset. No usar Date:
  // convertirlos por la zona del navegador desplazaría citas entre días.
  const [date, time] = start.split('T');
  const [endDate, endTime] = end.split('T');
  const status = Object.keys(APPOINTMENT_STATUS_LABELS).find((s) => APPOINTMENT_STATUS_LABELS[s] === props.estado) || props.estado;
  return { id, date, time, endLabel: endDate === date ? endTime : `${endDate} ${endTime}`,
    patientName: props.paciente, physiotherapistName: props.fisioterapeuta, serviceName: props.servicio, status };
}
