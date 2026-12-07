import { AppError } from '../errors.js';
import { APPOINTMENT_STATES, minutesFromTime, weekdayForDate } from './appointments.js';
import { validatePatientCreate, validatePatientEdit } from './patients.js';
import { validatePhysiotherapistCreate, validatePhysiotherapistEdit } from './physiotherapists.js';

export const CANCELLATION_REASONS = Object.freeze({
  cambio_horario: 'Cambio de horario', problemas_personales: 'Problemas personales',
  ya_no_necesita: 'Ya no necesito la cita', otro: 'Otro',
});

export function clinicToday(date = new Date()) {
  // Mismo huso que timezone.localdate() en config/settings.py.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function invalid(key, message) {
  throw new AppError('VALIDATION_ERROR', 'Revisa los campos.', { [key]: message });
}

function object(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) invalid('_form', 'Se requiere un objeto.');
  return data;
}

function only(data, fields) {
  for (const key of Object.keys(object(data))) {
    if (!fields.includes(key)) invalid('_form', 'El formulario contiene campos no permitidos.');
  }
}

export function resourceId(value, key = 'id') {
  const text = typeof value === 'string' ? value.trim() : Number.isSafeInteger(value) ? String(value) : '';
  if (!/^\d{1,18}$/.test(text) || /^0+$/.test(text)) invalid(key, 'Indica un identificador válido.');
  return text.replace(/^0+/, '');
}

export function bool(value, key) {
  if (typeof value !== 'boolean') invalid(key, 'Se requiere un valor booleano.');
  return value;
}

function isoDate(value, key) {
  if (weekdayForDate(value) === null) invalid(key, 'Indica una fecha válida (AAAA-MM-DD).');
  return value;
}

function time(value, key) {
  if (minutesFromTime(value) === null) invalid(key, 'Indica una hora válida (HH:MM).');
  return value;
}

export function filters({ buscar = '', fecha = '', estado = '' } = {}, appointment = false) {
  if (typeof buscar !== 'string' || [...buscar.trim()].length > 120) invalid('buscar', 'Usa como máximo 120 caracteres.');
  if (!appointment) return { buscar: buscar.trim() };
  if (estado !== '' && !APPOINTMENT_STATES.includes(estado)) invalid('estado', 'Estado desconocido.');
  return { buscar: buscar.trim(), fecha: fecha === '' ? '' : isoDate(fecha, 'fecha'), estado };
}

export const calendarDate = (fecha) => isoDate(fecha, 'fecha');

export function masterData(data, patient, edit = false) {
  object(data);
  if (patient && Object.hasOwn(data, 'antecedentes_medicos')) {
    throw new AppError('POLICY_REQUIRED', 'La política de antecedentes médicos está pendiente.');
  }
  if (edit && !Object.keys(data).length) invalid('_form', 'Indica los cambios que deseas guardar.');
  const validator = patient ? (edit ? validatePatientEdit : validatePatientCreate)
    : (edit ? validatePhysiotherapistEdit : validatePhysiotherapistCreate);
  const result = validator(data, { today: clinicToday(), partial: edit });
  if (!result.valid) throw new AppError('VALIDATION_ERROR', 'Revisa los campos.', result.errors);
  return result.values;
}

export function scheduleData(data, partial = false) {
  only(data, ['dia_semana', 'hora_inicio', 'hora_fin', 'activo']);
  if (!Object.keys(data).length) invalid('_form', 'Indica los datos de la jornada.');
  const values = {};
  if (!partial || Object.hasOwn(data, 'dia_semana')) {
    const day = data.dia_semana;
    if (!(typeof day === 'string' || typeof day === 'number') || !/^[1-7]$/.test(String(day))) {
      invalid('dia_semana', 'Selecciona un día entre 1 y 7.');
    }
    values.dia_semana = Number(day);
  }
  for (const key of ['hora_inicio', 'hora_fin']) if (!partial || Object.hasOwn(data, key)) values[key] = time(data[key], key);
  if (values.hora_inicio && values.hora_fin && values.hora_inicio >= values.hora_fin) invalid('hora_fin', 'La hora final debe ser posterior al inicio.');
  if (Object.hasOwn(data, 'activo')) values.activo = bool(data.activo, 'activo');
  return values;
}

export function bookingData(data, edit = false) {
  const ids = edit ? ['fisioterapeutaId', 'serviceId', 'motivo'] : ['patientId', 'physiotherapistId', 'serviceId', 'motivo'];
  only(data, [...ids, 'date', 'time', 'observaciones']);
  if (!Object.keys(data).length) invalid('_form', 'Indica los datos de la cita.');
  const values = {};
  for (const key of ids) if (!edit || Object.hasOwn(data, key)) values[key] = resourceId(data[key], key);
  if (!edit || Object.hasOwn(data, 'date')) values.date = isoDate(data.date, 'date');
  if (!edit || Object.hasOwn(data, 'time')) values.time = time(data.time, 'time');
  if (Object.hasOwn(data, 'observaciones')) {
    if (typeof data.observaciones !== 'string' || data.observaciones.includes('\0')) invalid('observaciones', 'Introduce texto válido.');
    values.observaciones = data.observaciones.trim();
  }
  // El servidor decide pasado, duración, solapamiento y disponibilidad; sin reloj de demo.
  return values;
}

export function slotQuery({ patientId, physiotherapistId, serviceId, date, excludeId }) {
  return { patientId: resourceId(patientId, 'patientId'), physiotherapistId: resourceId(physiotherapistId, 'physiotherapistId'),
    serviceId: resourceId(serviceId, 'serviceId'), date: isoDate(date, 'date'),
    ...(excludeId != null && { excludeId: resourceId(excludeId, 'excludeId') }) };
}

export function cancellationReason(reason) {
  if (reason == null || reason === '') return {};
  if (typeof reason !== 'string' || !Object.hasOwn(CANCELLATION_REASONS, reason)) invalid('motivo_cancelacion', 'Motivo de cancelación no válido.');
  return { motivo_cancelacion: reason };
}
