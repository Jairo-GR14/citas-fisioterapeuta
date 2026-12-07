import { AppError } from '../../domain/errors.js';
import { appointment, calendarEvent, isId, malformed, patient, patientOption, physio, physioOption,
  rows, schedule, serviceOption, time } from './salazar-dto.js';

const PATIENTS = '/pacientes/';
const PHYSIOS = '/fisioterapeutas/';
const APPOINTMENTS = '/citas/';
const mode = 'api';
const itemResult = (item) => ({ item, mode, referenceDate: null });
const listResult = (items) => ({ items, mode, referenceDate: null });
const invalid = (message) => { throw new AppError('VALIDATION_ERROR', message); };
const idText = (id) => isId(id) ? String(id) : invalid('El identificador no es válido.');
const detail = (collection, id) => `${collection}${idText(id)}/`;
const schedules = (id) => `${detail(PHYSIOS, id)}horarios/`;
const query = (path, filters) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v != null && v !== ''));
  return params.size ? `${path}?${params}` : path;
};
const account = ['username', 'password1', 'password2'];
const person = ['nombre', 'apellidos', 'email', 'telefono'];
const patientFields = [...person, 'fecha_nacimiento', 'direccion', 'contacto_emergencia', 'telefono_emergencia'];
const physioFields = [...person, 'especialidad', 'cedula_profesional', 'descripcion'];
const scheduleFields = ['dia_semana', 'hora_inicio', 'hora_fin', 'activo'];

function body(data, allowed, ids = []) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some((k) => !allowed.includes(k))) {
    invalid('El formulario contiene campos no admitidos.');
  }
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, ids.includes(k) ? idText(v) : v]));
}

function dayAfter(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) invalid('Se requiere una fecha válida.');
  const date = new Date(`${fecha}T00:00:00Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== fecha) invalid('Se requiere una fecha válida.');
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function createSalazarRepository(sessionRepository) {
  if (typeof sessionRepository?.request !== 'function') throw new TypeError('Se requiere el transporte de la sesión Django.');
  const request = (path, options) => sessionRepository.request(path, options);
  const list = async (path, map) => listResult(rows((await request(path))?.items, map));
  const one = async (path, map, options) => itemResult(map((await request(path, options))?.item));
  const write = (method, data) => ({ method, body: data, csrf: true });
  const patchState = (resource, map, activo) => one(`${resource}estado/`, map, write('PATCH', { activo }));
  const setPatientActive = ({ id, activo }) => patchState(detail(PATIENTS, id), patient, activo);

  return Object.freeze({
    listPatients: ({ buscar } = {}) => list(query(PATIENTS, { buscar }), patient),
    getPatient: ({ id }) => one(detail(PATIENTS, id), patient),
    createPatient: ({ data }) => one(PATIENTS, patient, write('POST', body(data, [...account, ...patientFields]))),
    updatePatient: ({ id, data }) => one(detail(PATIENTS, id), patient, write('PATCH', body(data, patientFields))),
    setPatientActive,
    deactivatePatient: ({ id }) => setPatientActive({ id, activo: false }),

    listPhysiotherapists: ({ buscar } = {}) => list(query(PHYSIOS, { buscar }), physio),
    getPhysiotherapist: ({ id }) => one(detail(PHYSIOS, id), physio),
    createPhysiotherapist: ({ data }) => one(PHYSIOS, physio, write('POST', body(data, [...account, ...physioFields]))),
    updatePhysiotherapist: ({ id, data }) => one(detail(PHYSIOS, id), physio, write('PATCH', body(data, physioFields))),
    setPhysiotherapistActive: ({ id, activo }) => patchState(detail(PHYSIOS, id), physio, activo),

    getPhysiotherapistSchedule: ({ id }) => list(schedules(id), schedule),
    createSchedule: ({ id, data }) => one(schedules(id), schedule, write('POST', body(data, scheduleFields))),
    updateSchedule: ({ id, horarioId, data }) => one(detail(schedules(id), horarioId), schedule, write('PATCH', body(data, scheduleFields))),
    setScheduleActive: ({ id, horarioId, activo }) => patchState(detail(schedules(id), horarioId), schedule, activo),

    listAppointments: ({ buscar, fecha, estado } = {}) => list(query(APPOINTMENTS, { buscar, fecha, estado }), appointment),
    getAppointment: ({ id }) => one(detail(APPOINTMENTS, id), appointment),
    listCalendar: ({ fecha }) => list(query(`${APPOINTMENTS}calendario/`, { start: fecha, end: dayAfter(fecha) }), calendarEvent),
    async getBookingOptions() {
      const options = await request(`${APPOINTMENTS}opciones/`);
      return { ...listResult([]), patients: rows(options?.patients, patientOption),
        physiotherapists: rows(options?.physiotherapists, physioOption), services: rows(options?.services, serviceOption),
        motivos: rows(options?.motivos, (item) => {
          if (!isId(item?.id) || typeof item?.name !== 'string' || !item.name.trim()) malformed();
          return { id: String(item.id), name: item.name };
        }) };
    },
    async getAvailableSlots({ physiotherapistId, serviceId, date }) {
      // El backend no acepta excluir una cita ni filtrar por paciente.
      const data = await request(query(`${APPOINTMENTS}disponibilidad/`, {
        fisioterapeuta_id: idText(physiotherapistId), servicio_id: idText(serviceId), fecha: date,
      }));
      if (data?.ok !== true || data.date !== date || !Number.isSafeInteger(data.durationMinutes)) malformed();
      return { ...listResult(rows(data.items, time)), date: data.date, durationMinutes: data.durationMinutes };
    },
    createAppointment({ data }) {
      const ids = ['patientId', 'physiotherapistId', 'serviceId', 'motivo'];
      return one(APPOINTMENTS, appointment, write('POST', body(data, [...ids, 'date', 'time', 'observaciones'], ids)));
    },
    rescheduleAppointment({ id, data }) {
      const ids = ['physiotherapistId', 'serviceId', 'motivo'];
      const payload = body(data, [...ids, 'date', 'time', 'observaciones'], ids);
      if (Object.hasOwn(payload, 'physiotherapistId')) {
        payload.fisioterapeutaId = payload.physiotherapistId;
        delete payload.physiotherapistId;
      }
      return one(detail(APPOINTMENTS, id), appointment, write('PATCH', payload));
    },
    changeAppointmentStatus({ id, nextStatus, motivo_cancelacion }) {
      const payload = { estado: nextStatus };
      if (motivo_cancelacion !== undefined) payload.motivo_cancelacion = motivo_cancelacion;
      return one(`${detail(APPOINTMENTS, id)}estado/`, appointment, write('PATCH', payload));
    },
  });
}
