import { getDetailedReport } from './report-detail.js';
import { AppError } from '../../domain/errors.js';
import { validateRating } from '../../domain/schemas/completion.js';
import { isId, malformed, rows } from './salazar-dto.js';

const states = ['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO', 'FINALIZADA', 'CANCELADA'];
const text = v => typeof v === 'string' ? v : malformed();
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : malformed();
const id = v => isId(v) ? String(v) : malformed();
const inputId = v => { if (!isId(v)) throw new AppError('VALIDATION_ERROR', 'Identificador inválido.'); return String(v); };
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v ? v : malformed();
const timestamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && /(?:Z|[+-]\d{2}:\d{2})$/.test(v) && Number.isFinite(Date.parse(v)) ? v : malformed();
const identity = (p, user) => {
  if (p?.mode !== 'api' || p.role !== user.role || id(p.userId) !== String(user.id)) malformed();
  return p;
};
function notification(n) {
  if (!n || !['CITA', 'RECORDATORIO', 'SISTEMA'].includes(n.tipo) || typeof n.leida !== 'boolean') malformed();
  return { id: id(n.id), tipo: n.tipo, titulo: text(n.titulo), mensaje: text(n.mensaje), leida: n.leida,
    fecha_creacion: timestamp(n.fecha_creacion), fecha_lectura: n.fecha_lectura === null ? null : timestamp(n.fecha_lectura) };
}
function rating(r) {
  if (!r || !Number.isInteger(r.puntuacion) || r.puntuacion < 1 || r.puntuacion > 5) malformed();
  return { id: id(r.id), puntuacion: r.puntuacion, comentario: text(r.comentario) };
}
function ratedAppointment(r) {
  if (!r) malformed();
  return { appointmentId: id(r.appointmentId), serviceName: text(r.serviceName), fecha: date(r.fecha),
    calificacion: r.calificacion === null ? null : rating(r.calificacion) };
}
function report(r) {
  if (!r || !r.statusCounts || Object.keys(r.statusCounts).length !== states.length) malformed();
  const result = Object.fromEntries(['patients', 'physiotherapists', 'services', 'appointments', 'totalFinalCompletedCents', 'completedWithoutFinalCost', 'ratingsCount'].map(k => [k, count(r[k])]));
  const average = r.averageRating;
  if ((result.ratingsCount === 0 && average !== null) || (result.ratingsCount > 0 && (typeof average !== 'number' || !Number.isFinite(average) || average < 1 || average > 5))) malformed();
  const statusCounts = Object.fromEntries(states.map(s => [s, count(r.statusCounts[s])]));
  if (Object.values(statusCounts).reduce((a,b)=>a+b,0) !== result.appointments || result.completedWithoutFinalCost > statusCounts.FINALIZADA) malformed();
  return {...result, statusCounts, averageRating: average};
}
function profile(payload, user) {
  const p = payload?.user;
  if (!p || id(p.id) !== String(user.id) || p.role !== user.role || p.activo !== true) malformed();
  const result = Object.fromEntries(['username','first_name','last_name','email','telefono'].map(k => [k,text(p[k])]));
  if (user.role === 'PACIENTE' && p.patientDetails !== null) {
    const details = p.patientDetails;
    if (!details || typeof details !== 'object' || Array.isArray(details)) malformed();
    const birth = text(details.fecha_nacimiento);
    if (birth) date(birth);
    return {...result, fecha_nacimiento: birth, ...Object.fromEntries(['direccion','contacto_emergencia','telefono_emergencia'].map(k=>[k,text(details[k])]))};
  }
  if (p.patientDetails !== null) malformed();
  return result;
}
export function createCompletionApiRepository(transport) {
  const request = async (user, path, options) => identity(await transport.request(path, options), user);
  return Object.freeze({
    async getOwnProfile(user) {
      return profile(await transport.request('/auth/profile/'), user);
    },
    async updateOwnProfile(user, data) {
      return profile(await transport.request('/auth/profile/', {method:'PATCH',body:data}), user);
    },
    async changeOwnPassword(user, data) {
      const result = await transport.request('/auth/change-password/', {method:'POST',body:data});
      if (result?.ok !== true) malformed();
      return {ok:true};
    },
    async listMyNotifications(user) {
      const p = await request(user, '/notificaciones/');
      return { items: rows(p.items, notification), unreadCount: count(p.unreadCount), mode: 'api' };
    },
    async markNotificationRead(user, { id: key } = {}) {
      const target = inputId(key);
      const p = await request(user, `/notificaciones/${target}/leer/`, {method:'POST',body:{}});
      const item = notification(p.item);
      if (item.id !== target || !item.leida) malformed();
      return {item, unreadCount: count(p.unreadCount), mode:'api'};
    },
    async markAllNotificationsRead(user) {
      const p = await request(user, '/notificaciones/leer-todas/', {method:'POST',body:{}});
      return {updated: count(p.updated), unreadCount: count(p.unreadCount), mode:'api'};
    },
    async listMyRatings(user) {
      const p = await request(user, '/calificaciones/me/');
      return {items: rows(p.items, ratedAppointment), mode:'api'};
    },
    async saveRating(user, {appointmentId, data} = {}) {
      const target = inputId(appointmentId);
      const valid = validateRating(data);
      if (!valid.valid) throw new AppError('VALIDATION_ERROR', 'Corrige la calificación.', valid.errors);
      const p = await request(user, `/citas/${target}/calificacion/`, {method:'POST',body:valid.values});
      if (id(p.item?.appointmentId) !== target) malformed();
      return {item:rating(p.item), mode:'api'};
    },
    async getDetailedReport(user, args) {
      return getDetailedReport(transport, user, args);
    },
    async getBasicReport(user) {
      const p = await request(user, '/reportes/resumen/');
      return {item:report(p.item), referenceDate:date(p.referenceDate), mode:'api'};
    },
  });
}
