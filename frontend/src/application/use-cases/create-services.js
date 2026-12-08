import { validateLogin } from '../../domain/schemas/login.js';
import { AppError } from '../../domain/errors.js';
import { deriveDashboard } from '../../domain/dashboard.js';
import { createMasterUseCases } from './create-master-services.js';
import { createAppointmentUseCases } from './create-appointment-services.js';
import { createClinicalUseCases } from './create-clinical-services.js';
import { createCompletionUseCases } from './create-completion-services.js';

/** @param {{sessionRepository: import('../ports/repositories.js').SessionRepository,
 * dashboardRepository: import('../ports/repositories.js').DashboardRepository}} dependencies */
export function createUseCases({ sessionRepository, dashboardRepository, ...masterDependencies }) {
  // Generation changes on invocation, not completion: invalidate in-flight reads
  // even while the asynchronous logout/login operation is still pending.
  let generation = 0;
  const completion = masterDependencies.completionApiRepository;
  const completionCall = (name, roles) => async (args) => {
    const requestedGeneration = generation;
    const session = await sessionRepository.getSession();
    if (requestedGeneration !== generation || !session || session.mode !== 'api') throw new AppError('UNAUTHENTICATED', 'Inicia sesión nuevamente.');
    if (!roles.includes(session.user.role)) throw new AppError('FORBIDDEN', 'Acceso no autorizado.');
    const assertCurrent = async () => {
      const current = await sessionRepository.getSession();
      if (requestedGeneration !== generation || !current || current.mode !== 'api' || current.user.id !== session.user.id || current.user.role !== session.user.role || current.user.patientId !== session.user.patientId || current.user.physiotherapistId !== session.user.physiotherapistId) {
        throw new AppError('UNAUTHENTICATED', 'La sesión cambió. Vuelve a consultar.');
      }
    };
    let result;
    try { result = await completion[name](session.user, args); }
    catch (error) { await assertCurrent(); throw error; }
    await assertCurrent();
    return result;
  };
  const allRoles = ['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE'];
  return Object.freeze({
    ...(completion ? {
      listMyNotifications: completionCall('listMyNotifications', allRoles),
      markNotificationRead: completionCall('markNotificationRead', allRoles),
      markAllNotificationsRead: completionCall('markAllNotificationsRead', allRoles),
      listMyRatings: completionCall('listMyRatings', ['PACIENTE']),
      saveRating: completionCall('saveRating', ['PACIENTE']),
      getBasicReport: completionCall('getBasicReport', ['ADMINISTRADOR']),
      getDetailedReport: completionCall('getDetailedReport', ['ADMINISTRADOR']),
      getOwnProfile: completionCall('getOwnProfile', allRoles),
      updateOwnProfile: completionCall('updateOwnProfile', allRoles),
      changeOwnPassword: completionCall('changeOwnPassword', allRoles),
      requestRecovery: async (data) => {
        const result = await sessionRepository.request('/auth/recovery/', { method: 'POST', body: {email: data?.email} });
        if (result?.ok !== true) throw new AppError('BAD_RESPONSE', 'Respuesta inesperada de recuperación.');
        return {ok: true};
      },
      confirmRecovery: async (data) => {
        const body = Object.fromEntries(['uid','token','new_password','confirm'].map(k => [k, data?.[k]]));
        const result = await sessionRepository.request('/auth/recovery/confirm/', { method: 'POST', body });
        if (result?.ok !== true) throw new AppError('BAD_RESPONSE', 'Respuesta inesperada de recuperación.');
        return {ok: true};
      },
      getClinicContact: async () => {
        const result = await sessionRepository.request('/contacto-prioritario/');
        if (typeof result?.phone !== 'string' || typeof result?.email !== 'string' ||
            (result.phone && !/^\+?[0-9]{7,15}$/.test(result.phone)) ||
            (result.email && (result.email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(result.email)))) {
          throw new AppError('BAD_RESPONSE', 'Contacto no válido.');
        }
        return {phone: result.phone, email: result.email};
      },
      registerPatient: async (data) => {
        const result = await sessionRepository.request('/auth/register/', { method: 'POST', body: data });
        if (result?.ok !== true) throw new AppError('BAD_RESPONSE', 'No se confirmó el registro.');
        return { ok: true };
      },
    } : {}),
    // M?todos de la API real de Salazar.
    // Django conserva la autorizaci?n y validaci?n de cada endpoint.
    ...(masterDependencies.salazarRepository
      ? { ...masterDependencies.salazarRepository }
      : {}),
    ...(masterDependencies.serviceApiRepository ?? {}),
    ...(masterDependencies.consultationApiRepository ?? {}),
    ...(masterDependencies.recipesApiRepository ?? {}),
    ...(masterDependencies.followupApiRepository ?? {}),
    ...(masterDependencies.completionRepository && masterDependencies.masterContextRepository ? createCompletionUseCases({
      ...masterDependencies, sessionRepository, getGeneration: () => generation,
    }) : {}),
    ...(masterDependencies.clinicalRepository && masterDependencies.masterContextRepository ? createClinicalUseCases({
      ...masterDependencies, sessionRepository, getGeneration: () => generation,
    }) : {}),
    ...(masterDependencies.appointmentRepository && masterDependencies.masterContextRepository ? createAppointmentUseCases({
      ...masterDependencies, sessionRepository, getGeneration: () => generation,
    }) : {}),
    ...(masterDependencies.masterContextRepository ? createMasterUseCases({
      ...masterDependencies, sessionRepository, getGeneration: () => generation,
    }) : {}),
    async login(input) {
      generation++;
      const result = validateLogin(input);
      if (!result.valid) throw new AppError('VALIDATION_ERROR', 'Revisa los campos.', result.errors);
      return sessionRepository.login(result.values);
    },
    async logout() {
      generation++;
      return sessionRepository.logout();
    },
    async getSession() {
      return sessionRepository.getSession();
    },
    async getDashboard({ scenario = 'default' } = {}) {
      const requestedGeneration = generation;
      const session = await sessionRepository.getSession();
      if (!session) throw new AppError('UNAUTHENTICATED', 'Inicia sesión para consultar el panel.');
      if (!['default', 'empty', 'error'].includes(scenario)) {
        throw new AppError('VALIDATION_ERROR', 'Escenario de demostración no válido.');
      }
      const assertCurrent = async () => {
        const current = await sessionRepository.getSession();
        if (requestedGeneration !== generation || !current || current.user.id !== session.user.id || current.user.role !== session.user.role ||
            current.user.patientId !== session.user.patientId || current.user.physiotherapistId !== session.user.physiotherapistId) {
          throw new AppError('UNAUTHENTICATED', 'La sesión cambió. Vuelve a consultar el panel.');
        }
      };
      let snapshot;
      try {
        if (session.mode === 'api') {
          if (scenario !== 'default' || typeof dashboardRepository.getRealSnapshot !== 'function') {
            throw new AppError('VALIDATION_ERROR', 'El panel real no admite escenarios simulados.');
          }
          snapshot = await dashboardRepository.getRealSnapshot(session.user);
        } else {
          snapshot = await dashboardRepository.getSnapshot(scenario);
        }
      } catch (error) {
        await assertCurrent();
        throw error;
      }
      await assertCurrent();
      return session.mode === 'api' ? snapshot : deriveDashboard(snapshot, session.user, scenario);
    },
  });
}
