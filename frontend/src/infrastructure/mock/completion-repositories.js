import { AppError } from '../../domain/errors.js';
const copy = (v) => structuredClone(v);
const fail = (code, message) => { throw new AppError(code, message); };

export function createCompletionRepositories({ store, wait }) {
  let indicationIndex = 0;
  let ratingIndex = 0;
  return { completionRepository: {
    async getAppointment(id) { await wait(); return copy(store.appointments.find((x) => x.id === id) ?? null); },
    async getConsultation(appointmentId) { await wait(); return copy(store.consultations.find((x) => x.appointmentId === appointmentId) ?? null); },
    async listIndications() { await wait(); return copy(store.indications); },
    async saveIndication({ appointmentId, id, expectedRevision, data }, assertCurrent) {
      await wait(); assertCurrent();
      const a = store.appointments.find((x) => x.id === appointmentId) ?? fail('NOT_FOUND', 'Cita no encontrada.');
      const c = store.consultations.find((x) => x.appointmentId === appointmentId) ?? fail('CONFLICT', 'La cita aún no tiene una valoración.');
      if (a.status !== 'EN_PROCESO') fail('CONFLICT', 'Las indicaciones se editan durante la atención en proceso.');
      if (!id) {
        if (expectedRevision !== null) fail('CONFLICT', 'La indicación cambió.');
        const row = { id: `indication-new-${++indicationIndex}`, appointmentId, consultationId: c.id,
          patientId: a.patientId, physiotherapistId: a.physiotherapistId,
          fecha: a.date, ...data, revision: 1 };
        store.indications.push(row); return copy(row);
      }
      const row = store.indications.find((x) => x.id === id && x.appointmentId === appointmentId) ?? fail('NOT_FOUND', 'Indicación no encontrada.');
      if (row.revision !== expectedRevision) fail('CONFLICT', 'La indicación fue modificada. Vuelve a cargarla.');
      Object.assign(row, data, { revision: row.revision + 1 }); return copy(row);
    },
    async listRatings() { await wait(); return copy(store.ratings); },
    async saveRating({ appointmentId, data }, assertCurrent) {
      await wait(); assertCurrent();
      const a = store.appointments.find((x) => x.id === appointmentId) ?? fail('NOT_FOUND', 'Cita no encontrada.');
      if (a.status !== 'FINALIZADA') fail('CONFLICT', 'Solo puedes calificar citas finalizadas.');
      if (store.ratings.some((r) => r.appointmentId === appointmentId)) fail('CONFLICT', 'Esta cita ya tiene una calificación.');
      const row = { id: `rating-new-${++ratingIndex}`, appointmentId, patientId: a.patientId,
        physiotherapistId: a.physiotherapistId, fecha: a.date, ...data };
      store.ratings.push(row); return copy(row);
    },
    async snapshot() { await wait(); return copy({ patients: store.patients, physiotherapists: store.physiotherapists,
      services: store.services, appointments: store.appointments, ratings: store.ratings }); },
  } };
}
