import { AppError } from '../../domain/errors.js';
import { REFERENCE_DATE, REFERENCE_TIME } from '../../domain/dashboard.js';
import { validateBookingInput, weekdayForDate, minutesFromTime, APPOINTMENT_STATES } from '../../domain/schemas/appointments.js';

const A = 'ADMINISTRADOR'; const R = 'RECEPCIONISTA'; const F = 'FISIOTERAPEUTA'; const P = 'PACIENTE';
const fail = (code, message, errors = {}) => { throw new AppError(code, message, errors); };
const label = (r) => `${r.nombre ?? r.name ?? ''} ${r.apellidos ?? ''}`.trim();
const envelope = (item) => ({ item, mode: 'mock', referenceDate: REFERENCE_DATE });
const listEnvelope = (items) => ({ items, mode: 'mock', referenceDate: REFERENCE_DATE });
const select = (obj, keys) => Object.fromEntries(keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]));
const fields = ['id', 'patientId', 'patientName', 'physiotherapistId', 'physiotherapistName', 'serviceId', 'serviceName',
  'date', 'time', 'status', 'estimatedCostCents', 'duracion_minutos'];
const allowedFor = (row, user) => [A, R].includes(user.role)
  || (user.role === P && row.patientId === user.patientId)
  || (user.role === F && row.physiotherapistId === user.physiotherapistId);
const appointmentDTO = (row) => select(row, fields);

export function createAppointmentUseCases({ appointmentRepository, sessionRepository, masterContextRepository, getGeneration }) {
  async function actor() {
    const generation = getGeneration();
    const session = await sessionRepository.getSession();
    if (!session) fail('UNAUTHENTICATED', 'Inicia sesión para utilizar la agenda.');
    const { user } = session;
    const assertCurrent = () => {
      if (getGeneration() !== generation) fail('UNAUTHENTICATED', 'La sesión cambió.');
      masterContextRepository.assertSession(user.id);
    };
    assertCurrent();
    if (![A, R, F, P].includes(user.role)) fail('FORBIDDEN', 'Rol no reconocido.');
    return { user, assertCurrent };
  }
  function requireRole(ctx, roles) {
    if (!roles.includes(ctx.user.role)) fail('FORBIDDEN', 'No tienes permiso para esta operación.');
  }
  async function read(ctx, work) {
    try { const value = await work(); ctx.assertCurrent(); return value; }
    catch (error) { ctx.assertCurrent(); throw error; }
  }
  const findPatient = (catalog, id) => catalog.patients.find((row) => row.id === id);
  const findPhysio = (catalog, id) => catalog.physiotherapists.find((row) => row.id === id);
  const isActive = (row) => row?.activo && masterContextRepository.getAccount(row.userId)?.activo
    && masterContextRepository.getAccount(row.userId)?.profileActivo;
  function validate(data, options) {
    const result = validateBookingInput(data, options);
    if (!result.valid) fail('VALIDATION_ERROR', 'Revisa los datos de la cita.', result.errors);
    return result.values;
  }
  function checkDateFilter(date) {
    if (date && weekdayForDate(date) === null) fail('VALIDATION_ERROR', 'Filtro de fecha inválido.');
  }
  return Object.freeze({
    async listAppointments({ buscar = '', fecha = '', estado = '' } = {}) {
      const ctx = await actor();
      if (typeof buscar !== 'string' || buscar.length > 120 || typeof estado !== 'string' ||
        (estado && !APPOINTMENT_STATES.includes(estado))) fail('VALIDATION_ERROR', 'Filtros de cita inválidos.');
      checkDateFilter(fecha);
      const records = await read(ctx, () => appointmentRepository.list());
      const term = buscar.trim().toLocaleLowerCase('es-MX');
      return listEnvelope(records.filter((r) => allowedFor(r, ctx.user))
        .filter((r) => !fecha || r.date === fecha).filter((r) => !estado || r.status === estado)
        .filter((r) => !term || [r.patientName, r.physiotherapistName, r.serviceName].some((s) => String(s || '').toLocaleLowerCase('es-MX').includes(term)))
        .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
        .map(appointmentDTO));
    },
    async getAppointment({ id }) {
      const ctx = await actor();
      const record = await read(ctx, () => appointmentRepository.get(id));
      if (!allowedFor(record, ctx.user)) fail('NOT_FOUND', 'Cita no disponible.');
      return envelope(appointmentDTO(record));
    },
    async getBookingOptions() {
      const ctx = await actor(); requireRole(ctx, [A, R, P]);
      const catalog = await read(ctx, () => appointmentRepository.catalog());
      const patients = [A, R].includes(ctx.user.role)
        ? catalog.patients.filter(isActive)
        : catalog.patients.filter((p) => p.id === ctx.user.patientId && isActive(p));
      return { ...listEnvelope([]),
        patients: patients.map((p) => ({ id: p.id, name: label(p) })),
        physiotherapists: catalog.physiotherapists.filter(isActive).map((p) => ({ id: p.id, name: label(p), especialidad: p.especialidad })),
        services: catalog.services.filter((s) => s.activo).map((s) => ({ id: s.id, name: s.nombre,
          duration: s.duracion_minutos ?? 60, priceCents: s.precioBaseCents })),
      };
    },
    async getAvailableSlots({ patientId, physiotherapistId, serviceId, date, excludeId } = {}) {
      const ctx = await actor(); requireRole(ctx, [A, R, P]);
      const candidate = validate({ patientId, physiotherapistId, serviceId, date, time: '09:00' });
      // The date validator checks the reference date. 09:00 is only a harmless validation sentinel.
      const catalog = await read(ctx, () => appointmentRepository.catalog());
      if (!findPatient(catalog, candidate.patientId) || !findPhysio(catalog, candidate.physiotherapistId)) {
        fail('NOT_FOUND', 'Paciente o profesional no disponible.');
      }
      if (ctx.user.role === P && ctx.user.patientId !== candidate.patientId) fail('FORBIDDEN', 'Solo puedes reservar tus propias citas.');
      if (excludeId) {
        const current = await read(ctx, () => appointmentRepository.get(excludeId));
        if (!allowedFor(current, ctx.user) || current.patientId !== candidate.patientId ||
          current.physiotherapistId !== candidate.physiotherapistId ||
          (current.serviceId ?? catalog.services.find((s) => s.nombre === current.serviceName)?.id) !== candidate.serviceId) {
          fail('FORBIDDEN', 'No puedes consultar horarios para esta modificación.');
        }
      }
      const slots = await read(ctx, () => appointmentRepository.slots({ ...candidate, excludeId }));
      return { ...listEnvelope(slots), date: candidate.date, durationMinutes: catalog.services.find((s) => s.id === candidate.serviceId)?.duracion_minutos ?? 60 };
    },
    async createAppointment({ data }) {
      const ctx = await actor(); requireRole(ctx, [A, R, P]);
      const values = validate(data);
      if (ctx.user.role === P && ctx.user.patientId !== values.patientId) fail('FORBIDDEN', 'Solo puedes reservar tus propias citas.');
      return envelope(appointmentDTO(await read(ctx, () => appointmentRepository.create(values, ctx.assertCurrent))));
    },
    async rescheduleAppointment({ id, data }) {
      const ctx = await actor(); requireRole(ctx, [A, R, P]);
      const current = await read(ctx, () => appointmentRepository.get(id));
      if (!allowedFor(current, ctx.user)) fail('NOT_FOUND', 'Cita no disponible.');
      if (!['PROGRAMADA', 'CONFIRMADA'].includes(current.status) ||
        `${current.date}T${current.time}` < `${REFERENCE_DATE}T${REFERENCE_TIME}`) fail('CONFLICT', 'Esta cita no admite reprogramación.');
      return envelope(appointmentDTO(await read(ctx, () => appointmentRepository.reschedule(id, validate(data, { reschedule: true }), ctx.assertCurrent))));
    },
    async changeAppointmentStatus({ id, expectedStatus, nextStatus }) {
      const ctx = await actor();
      const current = await read(ctx, () => appointmentRepository.get(id));
      if (!allowedFor(current, ctx.user)) fail('NOT_FOUND', 'Cita no disponible.');
      if (typeof expectedStatus !== 'string' || expectedStatus !== current.status || !APPOINTMENT_STATES.includes(nextStatus)) {
        fail('CONFLICT', 'El estado cambió o la transición solicitada es inválida.');
      }
      const future = `${current.date}T${current.time}` >= `${REFERENCE_DATE}T${REFERENCE_TIME}`;
      const canConfirm = [A, R].includes(ctx.user.role) && future && current.status === 'PROGRAMADA' && nextStatus === 'CONFIRMADA';
      const canCancel = [A, R, P].includes(ctx.user.role) && future &&
        ['PROGRAMADA', 'CONFIRMADA'].includes(current.status) && nextStatus === 'CANCELADA';
      const canStart = ctx.user.role === F && current.status === 'CONFIRMADA' && nextStatus === 'EN_PROCESO';
      const canFinish = ctx.user.role === F && current.status === 'EN_PROCESO' && nextStatus === 'FINALIZADA';
      if (!(canConfirm || canCancel || canStart || canFinish)) fail('FORBIDDEN', 'Transición no permitida para tu rol y estado.');
      return envelope(appointmentDTO(await read(ctx, () => appointmentRepository.changeStatus(id, expectedStatus, nextStatus, ctx.assertCurrent))));
    },
  });
}
