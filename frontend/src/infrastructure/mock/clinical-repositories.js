import { AppError } from '../../domain/errors.js';
import { REFERENCE_DATE } from '../../domain/dashboard.js';

const fail = (code, message) => { throw new AppError(code, message); };
const copy = (row) => structuredClone(row);

// One shared in-memory store with appointments. Only the use-case layer can expose DTOs.
export function createClinicalRepositories({ store, wait }) {
  let consultationCount = 0;
  let treatmentCount = 0;
  let progressCount = 0;
  const appointment = (id) => store.appointments.find((x) => x.id === id) ?? fail('NOT_FOUND', 'Cita no encontrada.');
  const consultation = (id) => store.consultations.find((x) => x.id === id) ?? fail('NOT_FOUND', 'Consulta no encontrada.');
  const treatment = (id) => store.treatments.find((x) => x.id === id) ?? fail('NOT_FOUND', 'Tratamiento no encontrado.');
  const progress = (id) => store.progress.find((x) => x.id === id) ?? fail('NOT_FOUND', 'Progreso no encontrado.');
  const currentConsultation = (id) => store.consultations.find((x) => x.appointmentId === id) ?? null;
  const validConsultation = (id) => {
    const c = consultation(id);
    const a = appointment(c.appointmentId);
    if (c.patientId !== a.patientId || c.physiotherapistId !== a.physiotherapistId) fail('CONFLICT', 'Relación clínica inconsistente.');
    return { c, a };
  };
  const caseBundle = (id) => {
    const a = appointment(id);
    const c = currentConsultation(id);
    return copy({ appointment: a, consultation: c,
      treatments: c ? store.treatments.filter((x) => x.consultationId === c.id) : [],
      progress: c ? store.progress.filter((x) => x.consultationId === c.id) : [],
    });
  };
  return { clinicalRepository: {
    async listAppointments() { await wait(); return copy(store.appointments); },
    async getCase(appointmentId) { await wait(); return caseBundle(appointmentId); },
    async saveConsultation(appointmentId, data, expectedRevision, assertCurrent) {
      await wait(); assertCurrent();
      const a = appointment(appointmentId);
      if (a.status !== 'EN_PROCESO') fail('CONFLICT', 'La cita debe estar en proceso para registrar una valoración.');
      const found = currentConsultation(appointmentId);
      if (found) {
        if (expectedRevision !== found.revision) fail('CONFLICT', 'La valoración cambió. Actualiza la pantalla.');
        Object.assign(found, data, { revision: found.revision + 1 });
        return copy(found);
      }
      if (expectedRevision !== null) fail('CONFLICT', 'La valoración fue registrada por otra operación.');
      const row = { id: `consultation-new-${++consultationCount}`, appointmentId, patientId: a.patientId,
        physiotherapistId: a.physiotherapistId, fecha: a.date, ...data, revision: 1 };
      store.consultations.push(row);
      return copy(row);
    },
    async saveTreatment({ consultationId, id = null, expectedRevision = null, data }, assertCurrent) {
      await wait(); assertCurrent();
      const { c } = validConsultation(consultationId);
      if (!id) {
        const row = { id: `treatment-new-${++treatmentCount}`, consultationId,
          patientId: c.patientId, physiotherapistId: c.physiotherapistId, ...data, revision: 1 };
        store.treatments.push(row); return copy(row);
      }
      const row = treatment(id);
      if (row.consultationId !== consultationId) fail('NOT_FOUND', 'Tratamiento no asociado a esta consulta.');
      if (row.revision !== expectedRevision) fail('CONFLICT', 'El tratamiento cambió. Actualiza la pantalla.');
      Object.assign(row, data, { revision: row.revision + 1 }); return copy(row);
    },
    async saveProgress({ consultationId, id = null, expectedRevision = null, data }, assertCurrent) {
      await wait(); assertCurrent();
      const { c } = validConsultation(consultationId);
      const existing = store.progress.find((x) => x.consultationId === consultationId);
      if (!id) {
        if (existing) fail('CONFLICT', 'Esta consulta ya tiene progreso. Edita el registro existente.');
        const row = { id: `progress-new-${++progressCount}`, consultationId,
          patientId: c.patientId, physiotherapistId: c.physiotherapistId,
          fecha: c.fecha || REFERENCE_DATE, ...data, revision: 1 };
        store.progress.push(row); return copy(row);
      }
      const row = progress(id);
      if (row.consultationId !== consultationId) fail('NOT_FOUND', 'El progreso no corresponde a esta consulta.');
      if (row.revision !== expectedRevision) fail('CONFLICT', 'El registro de progreso cambió. Actualiza la pantalla.');
      Object.assign(row, data, { revision: row.revision + 1 }); return copy(row);
    },
    async myHistory(patientId) {
      await wait();
      return copy({
        progress: store.progress.filter((x) => x.patientId === patientId),
        treatments: store.treatments.filter((x) => x.patientId === patientId),
      });
    },
  } };
}
