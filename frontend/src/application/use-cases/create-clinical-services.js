import { AppError } from '../../domain/errors.js';
import { REFERENCE_DATE } from '../../domain/dashboard.js';
import { validateConsultation, validateTreatment, validateProgress } from '../../domain/schemas/clinical.js';

const F = 'FISIOTERAPEUTA'; const P = 'PACIENTE';
const fail = (code, message, fields = {}) => { throw new AppError(code, message, fields); };
const pick = (obj, keys) => !obj ? null : Object.fromEntries(keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]));
const apptKeys = ['id', 'date', 'time', 'status', 'patientId', 'patientName', 'physiotherapistId', 'physiotherapistName', 'serviceName'];
const consultationKeys = ['id', 'appointmentId', 'patientId', 'physiotherapistId', 'fecha', 'valoracion_inicial', 'diagnostico', 'informacion_atencion', 'observaciones', 'revision'];
const treatmentKeys = ['id', 'consultationId', 'patientId', 'nombre', 'descripcion', 'objetivo', 'fecha_inicio', 'fecha_fin', 'activo', 'revision'];
const progressKeys = ['id', 'consultationId', 'patientId', 'fecha', 'movilidad', 'nivel_dolor', 'ejercicios_realizados', 'avances', 'observaciones', 'recomendaciones', 'revision'];
const patientTreatmentKeys = ['id', 'consultationId', 'nombre', 'descripcion', 'objetivo', 'fecha_inicio', 'fecha_fin', 'activo'];
const patientProgressKeys = ['id', 'consultationId', 'fecha', 'movilidad', 'nivel_dolor', 'ejercicios_realizados', 'avances', 'recomendaciones'];
const envelope = (item) => ({ item, mode: 'mock', referenceDate: REFERENCE_DATE });
const listEnvelope = (items) => ({ items, mode: 'mock', referenceDate: REFERENCE_DATE });

export function createClinicalUseCases({ clinicalRepository, sessionRepository, masterContextRepository, getGeneration }) {
  async function actor(roles) {
    const gen = getGeneration();
    const session = await sessionRepository.getSession();
    if (!session) fail('UNAUTHENTICATED', 'Inicia sesión para acceder al seguimiento.');
    const user = session.user;
    const assertCurrent = () => {
      if (getGeneration() !== gen) fail('UNAUTHENTICATED', 'La sesión cambió.');
      masterContextRepository.assertSession(user.id);
    };
    assertCurrent();
    if (!roles.includes(user.role)) fail('FORBIDDEN', 'No tienes permiso para consultar información clínica.');
    return { user, assertCurrent };
  }
  async function load(ctx, work) {
    try { const result = await work(); ctx.assertCurrent(); return result; }
    catch (error) { ctx.assertCurrent(); throw error; }
  }
  function authorizeCase(ctx, bundle) {
    if (ctx.user.physiotherapistId !== bundle.appointment.physiotherapistId) {
      fail('NOT_FOUND', 'La consulta no está asignada a este profesional.');
    }
    return bundle;
  }
  function validate(data, validator) {
    const v = validator(data);
    if (!v.valid) fail('VALIDATION_ERROR', 'Corrige los campos del formulario.', v.errors);
    return v.values;
  }
  function validateRevision(value, allowNull = true) {
    if (!(allowNull && value === null) && (!Number.isInteger(value) || value < 1)) {
      fail('VALIDATION_ERROR', 'Versión del registro inválida.');
    }
  }
  const serializeCase = (bundle) => ({ appointment: pick(bundle.appointment, apptKeys),
    consultation: pick(bundle.consultation, consultationKeys),
    treatments: bundle.treatments.map((r) => pick(r, treatmentKeys)),
    progress: bundle.progress.map((r) => pick(r, progressKeys)) });
  return Object.freeze({
    async listClinicalCases() {
      const ctx = await actor([F]);
      const rows = await load(ctx, () => clinicalRepository.listAppointments());
      return listEnvelope(rows.filter((r) => r.physiotherapistId === ctx.user.physiotherapistId &&
        ['CONFIRMADA', 'EN_PROCESO', 'FINALIZADA'].includes(r.status))
        .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
        .map((r) => pick(r, apptKeys)));
    },
    async getClinicalCase({ appointmentId }) {
      const ctx = await actor([F]);
      const bundle = authorizeCase(ctx, await load(ctx, () => clinicalRepository.getCase(appointmentId)));
      return envelope(serializeCase(bundle));
    },
    async saveConsultation({ appointmentId, data, expectedRevision = null }) {
      const ctx = await actor([F]);
      const values = validate(data, validateConsultation);
      validateRevision(expectedRevision);
      const bundle = authorizeCase(ctx, await load(ctx, () => clinicalRepository.getCase(appointmentId)));
      if (bundle.appointment.status !== 'EN_PROCESO') fail('CONFLICT', 'Primero inicia la atención de esta cita.');
      if (bundle.consultation && expectedRevision !== bundle.consultation.revision) {
        fail('CONFLICT', 'Los datos clínicos cambiaron. Actualiza antes de guardar.');
      }
      if (!bundle.consultation && expectedRevision !== null) fail('CONFLICT', 'Valoración no encontrada.');
      return envelope(pick(await load(ctx, () => clinicalRepository.saveConsultation(appointmentId, values, expectedRevision, ctx.assertCurrent)), consultationKeys));
    },
    async saveTreatment({ consultationId, id = null, expectedRevision = null, data }) {
      const ctx = await actor([F]);
      const values = validate(data, validateTreatment);
      validateRevision(expectedRevision);
      if (!id && expectedRevision !== null || id && expectedRevision === null) fail('VALIDATION_ERROR', 'Versión de tratamiento inválida.');
      const rows = await load(ctx, () => clinicalRepository.listAppointments());
      // The consultation is looked up through assigned appointments; never trust a client-supplied professional/patient ID.
      const bundle = await findAuthorizedConsultation(ctx, consultationId, rows);
      if (id && !bundle.treatments.some((x) => x.id === id)) fail('NOT_FOUND', 'Tratamiento no encontrado.');
      return envelope(pick(await load(ctx, () => clinicalRepository.saveTreatment({ consultationId, id, expectedRevision, data: values }, ctx.assertCurrent)), treatmentKeys));
    },
    async saveProgress({ consultationId, id = null, expectedRevision = null, data }) {
      const ctx = await actor([F]);
      const values = validate(data, validateProgress);
      validateRevision(expectedRevision);
      if (!id && expectedRevision !== null || id && expectedRevision === null) fail('VALIDATION_ERROR', 'Versión de progreso inválida.');
      const rows = await load(ctx, () => clinicalRepository.listAppointments());
      const bundle = await findAuthorizedConsultation(ctx, consultationId, rows);
      if (id && !bundle.progress.some((x) => x.id === id)) fail('NOT_FOUND', 'Progreso no encontrado.');
      return envelope(pick(await load(ctx, () => clinicalRepository.saveProgress({ consultationId, id, expectedRevision, data: values }, ctx.assertCurrent)), progressKeys));
    },
    async getMyClinicalProgress() {
      const ctx = await actor([P]);
      if (!ctx.user.patientId) fail('NOT_FOUND', 'No hay expediente asociado a esta cuenta.');
      const history = await load(ctx, () => clinicalRepository.myHistory(ctx.user.patientId));
      return { ...listEnvelope(history.progress.map((r) => pick(r, patientProgressKeys))
        .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))),
      treatments: history.treatments.map((r) => pick(r, patientTreatmentKeys)) };
    },
  });
  async function findAuthorizedConsultation(ctx, consultationId, rows) {
    // Iterate only appointments assigned to this professional, exposing nothing about others.
    for (const apt of rows.filter((a) => a.physiotherapistId === ctx.user.physiotherapistId)) {
      const bundle = await load(ctx, () => clinicalRepository.getCase(apt.id));
      if (bundle.consultation?.id === consultationId) return bundle;
    }
    fail('NOT_FOUND', 'Consulta no encontrada para este profesional.');
  }
}
