import { AppError } from '../../domain/errors.js';

// Proyecciones de los serializadores Django, nunca de los modelos completos.
export const malformed = () => { throw new AppError('BAD_RESPONSE', 'Django devolvió datos con un formato inesperado.'); };
const text = (value) => typeof value === 'string' ? value : malformed();
const nullableText = (value) => value === null ? null : text(value);
const integer = (value) => Number.isSafeInteger(value) ? value : malformed();
const bool = (value) => typeof value === 'boolean' ? value : malformed();
export function isId(value) {
  return (typeof value === 'string' && /^[1-9]\d*$/.test(value))
    || (Number.isSafeInteger(value) && value > 0);
}
const id = (value) => isId(value) ? String(value) : malformed();
export const time = (value) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text(value)) ? value : malformed();
export const rows = (value, map) => Array.isArray(value) ? value.map(map) : malformed();

function dto(shape) {
  return (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) malformed();
    return Object.fromEntries(Object.entries(shape).map(([key, convert]) => [key, convert(value[key])]));
  };
}

const person = { id, nombre: text, apellidos: text, displayName: text, activo: bool };
export const patient = dto({ ...person, username: text, email: text, telefono: text, fecha_nacimiento: nullableText,
  direccion: text, contacto_emergencia: text, telefono_emergencia: text });
const professional = dto({ ...person, especialidad: text, cedula_profesional: text, descripcion: text,
  fecha_registro: nullableText });
const contact = dto({ email: text, telefono: text });
export function physio(value) {
  const item = professional(value);
  if (!Object.hasOwn(value, 'contacto')) return item;
  const contacto = contact(value.contacto);
  return { ...item, contacto, ...contacto };
}
export const schedule = dto({ id, fisioterapeuta: id, dia_semana: integer, hora_inicio: time, hora_fin: time, activo: bool });
export const appointment = dto({ id, patientId: id, patientName: text, physiotherapistId: id, physiotherapistName: text,
  serviceId: id, serviceName: text, date: text, time, status: text, estimatedCostCents: integer,
  duracion_minutos: integer, motivo: nullableText });
export const calendarEvent = dto({ id, title: text, start: text, end: text, url: nullableText, backgroundColor: text,
  borderColor: text, textColor: text, extendedProps: dto({ estado: text, paciente: text, fisioterapeuta: text,
    servicio: text, duracion_minutos: integer }) });
export const patientOption = dto({ id, name: text });
export const physioOption = dto({ id, name: text, especialidad: text });
export const serviceOption = dto({ id, name: text, duration: integer, priceCents: integer });
