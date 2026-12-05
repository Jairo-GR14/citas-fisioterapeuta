import { AppError } from '../../domain/errors.js';
import { slotStartTimes } from '../../domain/schemas/appointments.js';

const clone = (item) => structuredClone(item);
const fail = (code, message, fields = {}) => { throw new AppError(code, message, fields); };

export function createAppointmentRepositories({ store, wait }) {
  let idCounter = 0;
  const find = (rows, id) => rows.find((r) => r.id === id) ?? fail('NOT_FOUND', 'Cita no encontrada.');
  function available({ patientId, physiotherapistId, serviceId, date, excludeId }) {
    const patient = find(store.patients, patientId);
    const physio = find(store.physiotherapists, physiotherapistId);
    const service = find(store.services, serviceId);
    const isActive = (item) => item.activo && store.accounts.some((a) => a.id === item.userId && a.activo && a.profileActivo);
    if (!isActive(patient)) fail('CONFLICT', 'El paciente no está activo.');
    if (!isActive(physio)) fail('CONFLICT', 'El fisioterapeuta no está activo.');
    if (!service.activo) fail('CONFLICT', 'El servicio no está activo.');
    return slotStartTimes({ schedules: store.schedules, appointments: store.appointments, date,
      duration: service.duracion_minutos ?? 60, physiotherapistId, patientId, excludeId });
  }
  const repository = {
    async list() { await wait(); return clone(store.appointments); },
    async get(id) { await wait(); return clone(find(store.appointments, id)); },
    async catalog() {
      await wait();
      return clone({ patients: store.patients, physiotherapists: store.physiotherapists, services: store.services });
    },
    async slots(options) { await wait(); return available(options); },
    async create(data, assertCurrent) {
      await wait(); assertCurrent();
      const slots = available(data);
      if (!slots.includes(data.time)) fail('CONFLICT', 'El horario ya no está libre o queda fuera de la jornada.', { time: 'Elige otro horario disponible.' });
      const service = find(store.services, data.serviceId);
      const patient = find(store.patients, data.patientId);
      const physio = find(store.physiotherapists, data.physiotherapistId);
      const row = {
        ...data, id: `appointment-new-${++idCounter}`, status: 'PROGRAMADA',
        patientName: `${patient.nombre} ${patient.apellidos}`.trim(),
        physiotherapistName: `${physio.nombre} ${physio.apellidos}`.trim(),
        serviceName: service.nombre, estimatedCostCents: service.precioBaseCents,
        duracion_minutos: service.duracion_minutos ?? 60,
        createdOrder: Math.max(0, ...store.appointments.map((a) => a.createdOrder || 0)) + 1,
      };
      store.appointments.push(row);
      return clone(row);
    },
    async reschedule(id, data, assertCurrent) {
      await wait(); assertCurrent();
      const current = find(store.appointments, id);
      if (!['PROGRAMADA', 'CONFIRMADA'].includes(current.status)) fail('CONFLICT', 'Esta cita no admite reprogramación.');
      if (current.date === data.date && current.time === data.time) fail('VALIDATION_ERROR', 'Elige una fecha u hora diferente.');
      const serviceId = current.serviceId ?? store.services.find((s) => s.nombre === current.serviceName)?.id;
      if (!serviceId) fail('CONFLICT', 'La cita no tiene un servicio disponible para reprogramar.');
      const slots = available({ patientId: current.patientId, physiotherapistId: current.physiotherapistId,
        serviceId, date: data.date, excludeId: id });
      if (!slots.includes(data.time)) fail('CONFLICT', 'El nuevo horario no está libre o queda fuera de jornada.', { time: 'Elige otro horario.' });
      Object.assign(current, data, { status: 'PROGRAMADA' }); // Previous confirmation must be renewed.
      return clone(current);
    },
    async changeStatus(id, expectedStatus, nextStatus, assertCurrent) {
      await wait(); assertCurrent();
      const row = find(store.appointments, id);
      if (row.status !== expectedStatus) fail('CONFLICT', 'El estado de la cita cambió. Actualiza el detalle.');
      row.status = nextStatus;
      return clone(row);
    },
  };
  return { appointmentRepository: repository };
}
