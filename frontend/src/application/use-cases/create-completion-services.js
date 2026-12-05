import { AppError } from '../../domain/errors.js';
import { REFERENCE_DATE } from '../../domain/dashboard.js';
import { validateIndication, validateRating } from '../../domain/schemas/completion.js';

const A = 'ADMINISTRADOR', R = 'RECEPCIONISTA', F = 'FISIOTERAPEUTA', P = 'PACIENTE';
const fail = (code, message, fields = {}) => { throw new AppError(code, message, fields); };
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]));
const indicationsPublic = ['id', 'appointmentId', 'fecha', 'tipo', 'titulo', 'contenido', 'recomendaciones', 'proxima_revision'];
const indicationsProfessional = [...indicationsPublic, 'revision'];
const ratingsPublic = ['id', 'appointmentId', 'fecha', 'puntuacion', 'comentario'];
const envelope = (items) => ({ items, mode: 'mock', referenceDate: REFERENCE_DATE });
export function createCompletionUseCases({ completionRepository, sessionRepository, masterContextRepository, getGeneration }) {
  async function actor(roles) {
    const gen = getGeneration();
    const session = await sessionRepository.getSession();
    if (!session) fail('UNAUTHENTICATED', 'Inicia sesión para continuar.');
    const user = session.user;
    const assertCurrent = () => { if (gen !== getGeneration()) fail('UNAUTHENTICATED', 'La sesión cambió.'); masterContextRepository.assertSession(user.id); };
    assertCurrent();
    if (!roles.includes(user.role)) fail('FORBIDDEN', 'Tu cuenta no tiene permiso para esta operación.');
    return { user, assertCurrent };
  }
  async function load(ctx, fn) { try { const result = await fn(); ctx.assertCurrent(); return result; } catch (e) { ctx.assertCurrent(); throw e; } }
  const verifyProfessional = (ctx, a) => {
    if (!a || a.physiotherapistId !== ctx.user.physiotherapistId) fail('NOT_FOUND', 'Atención no encontrada.');
    return a;
  };
  return Object.freeze({
    async listCaseIndications({ appointmentId }) {
      const ctx = await actor([F]);
      verifyProfessional(ctx, await load(ctx, () => completionRepository.getAppointment(appointmentId)));
      const all = await load(ctx, () => completionRepository.listIndications());
      return envelope(all.filter((x) => x.appointmentId === appointmentId).map((x) => pick(x, indicationsProfessional)));
    },
    async saveIndication({ appointmentId, id = null, expectedRevision = null, data }) {
      const ctx = await actor([F]);
      const check = validateIndication(data);
      if (!check.valid) fail('VALIDATION_ERROR', 'Revisa los campos.', check.errors);
      if (id && (!Number.isInteger(expectedRevision) || expectedRevision < 1) || !id && expectedRevision !== null) fail('VALIDATION_ERROR', 'Versión inválida.');
      const a = verifyProfessional(ctx, await load(ctx, () => completionRepository.getAppointment(appointmentId)));
      if (a.status !== 'EN_PROCESO') fail('CONFLICT', 'Primero inicia la atención para crear indicaciones.');
      const c = await load(ctx, () => completionRepository.getConsultation(appointmentId));
      if (!c) fail('CONFLICT', 'Registra una valoración antes de agregar indicaciones.');
      const row = await load(ctx, () => completionRepository.saveIndication({ appointmentId, id, expectedRevision, data: check.values }, ctx.assertCurrent));
      return { item: pick(row, indicationsProfessional), mode: 'mock' };
    },
    async getMyIndications() {
      const ctx = await actor([P]);
      const all = await load(ctx, () => completionRepository.listIndications());
      return envelope(all.filter((x) => x.patientId === ctx.user.patientId)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)).map((x) => pick(x, indicationsPublic)));
    },
    async listMyRatings() {
      const ctx = await actor([P]);
      const snap = await load(ctx, () => completionRepository.snapshot());
      const own = snap.appointments.filter((x) => x.patientId === ctx.user.patientId && x.status === 'FINALIZADA');
      const ratings = snap.ratings.filter((x) => x.patientId === ctx.user.patientId);
      return { ...envelope(own.map((x) => ({ appointmentId: x.id, fecha: x.date,
        serviceName: x.serviceName, calificacion: ratings.find((r) => r.appointmentId === x.id)
          ? pick(ratings.find((r) => r.appointmentId === x.id), ratingsPublic) : null }))),
      pendientes: own.filter((x) => !ratings.some((r) => r.appointmentId === x.id)).length };
    },
    async saveRating({ appointmentId, data }) {
      const ctx = await actor([P]);
      const check = validateRating(data);
      if (!check.valid) fail('VALIDATION_ERROR', 'Corrige la calificación.', check.errors);
      const a = await load(ctx, () => completionRepository.getAppointment(appointmentId));
      if (!a || a.patientId !== ctx.user.patientId) fail('NOT_FOUND', 'Cita no encontrada.');
      const row = await load(ctx, () => completionRepository.saveRating({ appointmentId, data: check.values }, ctx.assertCurrent));
      return { item: pick(row, ratingsPublic), mode: 'mock' };
    },
    async listMyNotifications() {
      const ctx = await actor([A, R, F, P]);
      const snap = await load(ctx, () => completionRepository.snapshot());
      const appointments = snap.appointments.filter((a) => ctx.user.role === P ? a.patientId === ctx.user.patientId
        : ctx.user.role === F ? a.physiotherapistId === ctx.user.physiotherapistId : true);
      const statuses = { PROGRAMADA: 'Cita programada', CONFIRMADA: 'Cita confirmada', EN_PROCESO: 'Atención en proceso', FINALIZADA: 'Atención finalizada', CANCELADA: 'Cita cancelada' };
      return envelope(appointments.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)).slice(0, 30)
        .map((a) => ({ id: `notice-${a.id}`, appointmentId: a.id, fecha: a.date, hora: a.time,
          titulo: statuses[a.status] ?? 'Actualización de cita', descripcion: a.serviceName,
          estado: a.status })));
    },
    async getBasicReport() {
      const ctx = await actor([A]);
      const snap = await load(ctx, () => completionRepository.snapshot());
      const states = ['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO', 'FINALIZADA', 'CANCELADA'];
      const statusCounts = Object.fromEntries(states.map((s) => [s, snap.appointments.filter((a) => a.status === s).length]));
      const totalEstimatedCompletedCents = snap.appointments.filter((a) => a.status === 'FINALIZADA')
        .reduce((sum, a) => sum + (a.estimatedCostCents || 0), 0);
      const avgRating = snap.ratings.length ? snap.ratings.reduce((sum, r) => sum + r.puntuacion, 0) / snap.ratings.length : null;
      return { item: { patients: snap.patients.filter((x) => x.activo !== false).length,
        physiotherapists: snap.physiotherapists.filter((x) => x.activo !== false).length,
        services: snap.services.filter((x) => x.activo !== false).length,
        appointments: snap.appointments.length, statusCounts, totalEstimatedCompletedCents,
        ratingsCount: snap.ratings.length, averageRating: avgRating }, mode: 'mock', referenceDate: REFERENCE_DATE };
    },
  });
}
